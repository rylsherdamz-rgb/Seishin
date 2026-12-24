import { AppState, Platform } from "react-native";
import { create } from "zustand";
import * as FileSystem from "expo-file-system/legacy";
import { settingsStorage } from "./mmkv";
import { useSettingsStore } from "./settings-store";
import { catalogByFile, notEnoughSpace, type CatalogModel } from "@/services/model-catalog";
import { notTextChatReason } from "@/services/gguf-check";
import { loadModel, unloadModel } from "@/services/local-llama";

/**
 * Downloads and on-disk models for the model gallery. Files live in
 * `<documents>/Models/`; a download writes `<file>.part` and is renamed only
 * once complete, so a half-written file is never offered as a model.
 */

export type DownloadStatus = "downloading" | "paused" | "error";

export interface DownloadState {
  status: DownloadStatus;
  written: number;
  total: number;
  error?: string;
}

export interface LocalModel {
  file: string;
  path: string;
  bytes: number;
}

interface ModelStore {
  downloads: Record<string, DownloadState>;
  installed: LocalModel[];
  freeBytes: number;
  refresh: () => Promise<void>;
  download: (model: CatalogModel) => Promise<void>;
  pause: (file: string) => Promise<void>;
  cancel: (file: string) => Promise<void>;
  remove: (file: string) => Promise<void>;
  use: (path: string) => Promise<void>;
  importFile: (uri: string, name: string) => Promise<string>;
}

// iOS: models can be downloaded again, so they stay out of iCloud backups
// (Apple's storage guideline). Android: documents, as before.
export const MODELS_DIR = `${Platform.OS === "ios" ? FileSystem.cacheDirectory : FileSystem.documentDirectory}Models/`;
const RESUME_KEY = "modelDownloadsResume";
const PROGRESS_MS = 300;

const tasks = new Map<string, FileSystem.DownloadResumable>();

type Saved = Record<string, { url: string; resumeData?: string; written: number; total: number }>;
function readSaved(): Saved {
  try { return JSON.parse(settingsStorage.getString(RESUME_KEY) || "{}"); } catch { return {}; }
}
function writeSaved(next: Saved) {
  if (Object.keys(next).length) settingsStorage.set(RESUME_KEY, JSON.stringify(next));
  else settingsStorage.remove(RESUME_KEY);
}

/**
 * Android resumes with an HTTP Range from the bytes already in the .part file
 * (its resumeData is just that byte count), so a download cut off by the OS
 * killing the app carries on instead of starting over. iOS resume data is an
 * opaque token that only exists after a pause (see the AppState hook below).
 */
async function androidResumePoint(file: string): Promise<number> {
  if (Platform.OS !== "android") return 0;
  const info = await FileSystem.getInfoAsync(`${MODELS_DIR}${file}.part`).catch(() => null);
  return info?.exists ? (info as { size?: number }).size ?? 0 : 0;
}

async function ensureDir() {
  await FileSystem.makeDirectoryAsync(MODELS_DIR, { intermediates: true }).catch(() => {});
}

function message(e: unknown, fallback: string) {
  return e instanceof Error && e.message ? e.message : fallback;
}

export const useModelStore = create<ModelStore>((set, get) => {
  const patch = (file: string, next: DownloadState | null) =>
    set((s) => {
      const downloads = { ...s.downloads };
      if (next) downloads[file] = next; else delete downloads[file];
      return { downloads };
    });

  async function run(model: CatalogModel, task: FileSystem.DownloadResumable, resume: boolean) {
    tasks.set(model.file, task);
    try {
      const res = resume ? await task.resumeAsync() : await task.downloadAsync();
      // undefined = paused; pause() already recorded the state.
      if (!res) return;
      if (res.status < 200 || res.status >= 300) throw new Error(`Server answered ${res.status}`);
      await FileSystem.moveAsync({ from: `${MODELS_DIR}${model.file}.part`, to: `${MODELS_DIR}${model.file}` });
      const saved = readSaved(); delete saved[model.file]; writeSaved(saved);
      patch(model.file, null);
      await get().refresh();
    } catch (e) {
      if (tasks.get(model.file) !== task) return; // cancelled
      const cur = get().downloads[model.file];
      patch(model.file, { status: "error", written: cur?.written ?? 0, total: model.bytes, error: message(e, "Download failed. Check your connection and try again.") });
    } finally {
      if (tasks.get(model.file) === task) tasks.delete(model.file);
    }
  }

  return {
    downloads: {},
    installed: [],
    freeBytes: 0,

    refresh: async () => {
      await ensureDir();
      const names = await FileSystem.readDirectoryAsync(MODELS_DIR).catch(() => [] as string[]);
      const installed: LocalModel[] = [];
      for (const name of names) {
        if (!name.toLowerCase().endsWith(".gguf")) continue;
        const info = await FileSystem.getInfoAsync(`${MODELS_DIR}${name}`);
        installed.push({ file: name, path: `${MODELS_DIR}${name}`, bytes: info.exists ? (info as { size?: number }).size ?? 0 : 0 });
      }
      installed.sort((a, b) => a.file.localeCompare(b.file));
      const freeBytes = await FileSystem.getFreeDiskStorageAsync().catch(() => 0);
      // Downloads interrupted by the app closing come back as paused.
      const saved = readSaved();
      const downloads = { ...get().downloads };
      for (const [file, s] of Object.entries(saved)) {
        if (tasks.has(file) || downloads[file]) continue;
        const onDisk = await androidResumePoint(file);
        downloads[file] = { status: "paused", written: onDisk || (s.resumeData ? s.written : 0), total: s.total };
      }
      set({ installed, freeBytes, downloads });
    },

    download: async (model) => {
      if (tasks.has(model.file)) return;
      await ensureDir();
      const stored = readSaved()[model.file];
      const onDisk = !stored?.resumeData ? await androidResumePoint(model.file) : 0;
      const saved = onDisk > 0 ? { url: stored?.url ?? model.url, resumeData: String(onDisk), written: onDisk, total: model.bytes } : stored;
      const written = saved?.resumeData ? saved.written : 0;
      const free = await FileSystem.getFreeDiskStorageAsync().catch(() => Number.MAX_SAFE_INTEGER);
      const noRoom = notEnoughSpace(model.bytes, free, written);
      if (noRoom) {
        patch(model.file, { status: "error", written, total: model.bytes, error: noRoom });
        return;
      }

      let last = 0;
      const onProgress = ({ totalBytesWritten, totalBytesExpectedToWrite }: FileSystem.DownloadProgressData) => {
        const now = Date.now();
        if (now - last < PROGRESS_MS) return;
        last = now;
        patch(model.file, { status: "downloading", written: totalBytesWritten, total: totalBytesExpectedToWrite > 0 ? totalBytesExpectedToWrite : model.bytes });
      };

      const part = `${MODELS_DIR}${model.file}.part`;
      if (!saved?.resumeData) await FileSystem.deleteAsync(part, { idempotent: true });
      const task = FileSystem.createDownloadResumable(saved?.url ?? model.url, part, {}, onProgress, saved?.resumeData);
      patch(model.file, { status: "downloading", written, total: model.bytes });
      writeSaved({ ...readSaved(), [model.file]: { url: model.url, resumeData: saved?.resumeData, written, total: model.bytes } });
      await run(model, task, !!saved?.resumeData);
    },

    pause: async (file) => {
      const task = tasks.get(file);
      if (!task) return;
      const cur = get().downloads[file];
      try {
        const state = await task.pauseAsync();
        writeSaved({ ...readSaved(), [file]: { url: state.url, resumeData: state.resumeData, written: cur?.written ?? 0, total: cur?.total ?? 0 } });
        patch(file, { status: "paused", written: cur?.written ?? 0, total: cur?.total ?? 0 });
      } catch (e) {
        patch(file, { status: "error", written: cur?.written ?? 0, total: cur?.total ?? 0, error: message(e, "Could not pause") });
      }
    },

    cancel: async (file) => {
      const task = tasks.get(file);
      tasks.delete(file);
      if (task) await task.pauseAsync().catch(() => {});
      await FileSystem.deleteAsync(`${MODELS_DIR}${file}.part`, { idempotent: true });
      const saved = readSaved(); delete saved[file]; writeSaved(saved);
      patch(file, null);
      await get().refresh();
    },

    remove: async (file) => {
      const path = `${MODELS_DIR}${file}`;
      const settings = useSettingsStore.getState();
      if (settings.modelPath === path) {
        await unloadModel().catch(() => {});
        settings.setModelPath(null);
      }
      await FileSystem.deleteAsync(path, { idempotent: true });
      await get().refresh();
    },

    use: async (path) => {
      useSettingsStore.getState().setModelPath(path);
      await loadModel(path);
    },

    importFile: async (uri, name) => {
      const reason = notTextChatReason(name);
      if (reason) throw new Error(reason);
      await ensureDir();
      const dest = `${MODELS_DIR}${name}`;
      // A picker copy already inside the app's cache is moved, not copied twice.
      const ours = !!FileSystem.cacheDirectory && uri.startsWith(FileSystem.cacheDirectory);
      if (ours) await FileSystem.moveAsync({ from: uri, to: dest });
      else await FileSystem.copyAsync({ from: uri, to: dest });
      await get().refresh();
      return dest;
    },
  };
});

/**
 * iOS stops an app's network work soon after it leaves the screen, and only a
 * paused download leaves a resume token. So downloads pause when Seishin goes
 * to the background and pick up again when it comes back. Android keeps
 * downloading in the background (and resumes from the .part file if killed).
 */
if (Platform.OS === "ios") {
  const autoPaused = new Set<string>();
  AppState.addEventListener("change", (state) => {
    const store = useModelStore.getState();
    if (state === "background") {
      for (const file of tasks.keys()) {
        autoPaused.add(file);
        store.pause(file);
      }
    } else if (state === "active" && autoPaused.size) {
      const files = [...autoPaused];
      autoPaused.clear();
      for (const file of files) {
        const model = catalogByFile(file);
        if (model && store.downloads[file]?.status === "paused") store.download(model);
      }
    }
  });
}
