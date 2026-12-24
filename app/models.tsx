import { memo, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Platform, View, Text, TouchableOpacity, ScrollView, ActivityIndicator, AppState } from "react-native";
import { Stack, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as DocumentPicker from "expo-document-picker";
import Feather from "@expo/vector-icons/Feather";
import { BACK_ICON } from "@/components/ui/PushedHeader";
import { useColors } from "@/theme/ThemeProvider";
import { useSettingsStore } from "@/stores/settings-store";
import { useModelStore, type LocalModel } from "@/stores/model-store";
import {
  MODEL_CATALOG, catalogByFile, filterCatalog, formatSize,
  type CatalogFilter, type CatalogModel,
} from "@/services/model-catalog";
import { getModelState, onModelStateChange, unloadModel } from "@/services/local-llama";
import { Chip } from "@/components/ui/Chip";
import { AlertDialog } from "@/components/ui/AlertDialog";

type IconName = React.ComponentProps<typeof Feather>["name"];

/** Lifts 32–36pt pills to the 44pt minimum touch target. */
const HIT = { top: 8, bottom: 8, left: 6, right: 6 };

const FILTERS: { id: CatalogFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "fast", label: "Fastest" },
  { id: "tools", label: "Tool use" },
  { id: "quality", label: "Best quality" },
];

const subscribe = (fn: () => void) => onModelStateChange(fn);
function useLlama() {
  const state = useSyncExternalStore(subscribe, () => getModelState().state);
  const progress = useSyncExternalStore(subscribe, () => getModelState().progress);
  const error = useSyncExternalStore(subscribe, () => getModelState().error);
  return { state, progress, error };
}

const displayName = (file: string) => catalogByFile(file)?.name ?? file.replace(/\.gguf$/i, "");

/** Browse, download, switch and delete on-device models. */
export default function ModelGalleryScreen() {
  const C = useColors();
  const insets = useSafeAreaInsets();
  const installed = useModelStore((s) => s.installed);
  const freeBytes = useModelStore((s) => s.freeBytes);
  const refresh = useModelStore((s) => s.refresh);
  const importFile = useModelStore((s) => s.importFile);
  const [filter, setFilter] = useState<CatalogFilter>("all");
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    refresh();
    // Free space changes outside the app; re-read when we come back.
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") refresh(); });
    return () => sub.remove();
  }, [refresh]);

  const installedFiles = useMemo(() => new Set(installed.map((m) => m.file)), [installed]);
  const catalog = useMemo(
    () => filterCatalog(MODEL_CATALOG, filter).filter((m) => !installedFiles.has(m.file)),
    [filter, installedFiles],
  );
  const usedBytes = useMemo(() => installed.reduce((n, m) => n + m.bytes, 0), [installed]);

  const pickFile = useCallback(async () => {
    try {
      // iOS only grants brief access to a picked file, so let the picker copy it
      // in (the store then moves that copy). Android reads the original.
      const res = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: Platform.OS === "ios" });
      if (res.canceled || !res.assets?.length) return;
      const a = res.assets[0];
      setImporting(true);
      await importFile(a.uri, a.name || `model-${Date.now()}.gguf`);
    } catch (e) {
      setNotice({ title: "Could not import", message: e instanceof Error ? e.message : "Try picking the file again." });
    } finally {
      setImporting(false);
    }
  }, [importFile]);

  return (
    <View className="flex-1 bg-white">
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-row items-center h-14 px-1">
        <TouchableOpacity onPress={() => router.back()} hitSlop={4} accessibilityRole="button" accessibilityLabel="Back" className="w-[44px] h-[44px] items-center justify-center">
          <Feather name={BACK_ICON} size={22} color={C.ink800} />
        </TouchableOpacity>
        <Text className="text-lg font-bold text-black flex-1" accessibilityRole="header">Model gallery</Text>
        <TouchableOpacity onPress={pickFile} disabled={importing} accessibilityRole="button" accessibilityLabel="Import a GGUF file" accessibilityState={{ disabled: importing, busy: importing }} className="h-[44px] px-3 flex-row items-center gap-1.5">
          {importing ? <ActivityIndicator size="small" color={C.ink500} /> : <Feather name="folder-plus" size={18} color={C.ink800} />}
          <Text className="text-sm font-semibold text-black">Import</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: insets.bottom + 32, gap: 12 }} showsVerticalScrollIndicator={false}>
        <Text className="text-sm text-ink-600 px-1 leading-5">
          Models run on this phone: private, offline, free. Smaller models answer faster; bigger ones follow multi-step requests better.
        </Text>

        <ActiveModel />

        <View className="flex-row items-center justify-between px-1 mt-2">
          <Text className="text-xs font-semibold text-ink-400 uppercase tracking-wider">On this phone</Text>
          <Text className="text-xs text-ink-500">{formatSize(usedBytes)} used · {formatSize(freeBytes)} free</Text>
        </View>
        {installed.length === 0 ? (
          <View className="rounded-[20px] border border-dashed border-ink-200 p-5 items-center">
            <Feather name="download-cloud" size={22} color={C.ink400} />
            <Text className="text-sm text-ink-500 mt-2 text-center">No models yet. Download one below, or import a .gguf file.</Text>
          </View>
        ) : (
          installed.map((m) => <InstalledRow key={m.file} model={m} onError={setNotice} />)
        )}

        <Text className="text-xs font-semibold text-ink-400 uppercase tracking-wider px-1 mt-4">Download</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 2 }}>
          {FILTERS.map((f) => (
            <Chip key={f.id} label={f.label} active={filter === f.id} onPress={() => setFilter(f.id)} />
          ))}
        </ScrollView>
        {catalog.map((m) => <CatalogCard key={m.id} model={m} />)}
        {catalog.length === 0 && (
          <Text className="text-sm text-ink-500 text-center py-6">Every model in this group is already on your phone.</Text>
        )}

        <Text className="text-xs text-ink-500 px-1 mt-2">
          {Platform.OS === "ios"
            ? "Downloads come from Hugging Face. They pause when you leave Seishin and continue when you come back."
            : "Downloads come from Hugging Face and keep going in the background. If one stops, tap Resume to carry on where it left off."}
        </Text>
      </ScrollView>

      <AlertDialog visible={notice !== null} onClose={() => setNotice(null)} title={notice?.title} message={notice?.message} />
    </View>
  );
}

function ActiveModel() {
  const C = useColors();
  const modelPath = useSettingsStore((s) => s.modelPath);
  const { state, progress, error } = useLlama();
  const use = useModelStore((s) => s.use);

  if (!modelPath) {
    return (
      <View className="rounded-[20px] bg-ink-50 p-4 flex-row items-center gap-3">
        <View className="w-10 h-10 rounded-full bg-white items-center justify-center"><Feather name="cpu" size={18} color={C.ink500} /></View>
        <View className="flex-1">
          <Text className="text-sm font-semibold text-black">No model selected</Text>
          <Text className="text-xs text-ink-500 mt-0.5">Start with Qwen3 1.7B: it suits most phones.</Text>
        </View>
      </View>
    );
  }

  const name = displayName(modelPath.split("/").pop() ?? "");
  const status: { icon: IconName; text: string } =
    state === "ready" ? { icon: "check-circle", text: "Loaded · ready to chat" }
    : state === "loading" ? { icon: "loader", text: `Loading… ${progress}%` }
    : state === "error" ? { icon: "alert-circle", text: error ?? "Couldn't load" }
    : { icon: "moon", text: "Not loaded · loads when you open the agent" };

  // The card is an inverted surface (bg-black = ink), so it flips with the
  // theme. Body text uses the page colour (text-white) at full or reduced
  // opacity; red text on a light inverted card (dark themes) fails contrast,
  // so errors keep the danger icon but render the message in page ink.
  return (
    <View className="rounded-[20px] bg-black p-4" accessibilityLiveRegion="polite">
      <View className="flex-row items-center gap-3">
        <View className="w-10 h-10 rounded-full bg-white/15 items-center justify-center">
          <Feather name="cpu" size={18} color={C.white} />
        </View>
        <View className="flex-1">
          <Text className="text-xs font-semibold uppercase tracking-wider text-white opacity-70">Active model</Text>
          <Text className="text-base font-bold text-white" numberOfLines={1}>{name}</Text>
        </View>
      </View>
      <View className="flex-row items-center gap-1.5 mt-3">
        {state === "loading" ? (
          <ActivityIndicator size="small" color={C.white} />
        ) : (
          <Feather name={status.icon} size={13} color={state === "error" ? C.danger : C.white} />
        )}
        <Text className={`text-xs flex-1 text-white ${state === "error" ? "" : "opacity-80"}`} numberOfLines={2}>{status.text}</Text>
      </View>
      {state === "loading" && (
        <View className="h-1.5 bg-white/20 rounded-full overflow-hidden mt-2">
          <View className="h-full bg-white rounded-full" style={{ width: `${progress}%` }} />
        </View>
      )}
      <View className="flex-row gap-2 mt-4">
        {state === "ready" ? (
          <>
            <PillButton dark icon="message-circle" label="Chat" onPress={() => router.navigate("/agent")} />
            <PillButton dark ghost icon="power" label="Unload" onPress={() => { unloadModel().catch(() => {}); }} />
          </>
        ) : state !== "loading" ? (
          <PillButton dark icon="play" label={state === "error" ? "Retry" : "Load now"} onPress={() => { use(modelPath).catch(() => {}); }} />
        ) : null}
      </View>
    </View>
  );
}

const InstalledRow = memo(function InstalledRow({ model, onError }: { model: LocalModel; onError: (n: { title: string; message: string }) => void }) {
  const C = useColors();
  const active = useSettingsStore((s) => s.modelPath === model.path);
  const use = useModelStore((s) => s.use);
  const remove = useModelStore((s) => s.remove);
  const [confirm, setConfirm] = useState(false);
  const meta = catalogByFile(model.file);

  const onUse = () => use(model.path).catch((e) =>
    onError({ title: "Couldn't load this model", message: e instanceof Error ? e.message : "Try another model." }));

  return (
    <View className={`rounded-[20px] p-4 flex-row items-center gap-3 ${active ? "bg-ink-50 border border-black" : "bg-white border border-ink-100"}`}>
      <View className="flex-1">
        <Text className="text-sm font-semibold text-black" numberOfLines={1}>{displayName(model.file)}</Text>
        <Text className="text-xs text-ink-500 mt-0.5">
          {formatSize(model.bytes)}{meta ? ` · ${meta.params} · needs ~${meta.ramGb} GB RAM` : " · imported"}
        </Text>
      </View>
      {active ? (
        <View className="flex-row items-center gap-1 px-2.5 h-[32px] rounded-full bg-black" accessible accessibilityLabel="In use">
          <Feather name="check" size={12} color={C.white} />
          <Text className="text-xs font-semibold text-white">In use</Text>
        </View>
      ) : (
        <TouchableOpacity onPress={onUse} hitSlop={HIT} accessibilityRole="button" accessibilityLabel={`Use ${displayName(model.file)}`} className="px-4 h-[32px] rounded-full border border-black items-center justify-center">
          <Text className="text-xs font-semibold text-black">Use</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity onPress={() => setConfirm(true)} accessibilityRole="button" accessibilityLabel={`Delete ${displayName(model.file)}`} hitSlop={6} className="w-[36px] h-[36px] items-center justify-center">
        <Feather name="trash-2" size={16} color={C.ink400} />
      </TouchableOpacity>
      <AlertDialog
        visible={confirm}
        onClose={() => setConfirm(false)}
        title="Delete model?"
        message={`Frees ${formatSize(model.bytes)}. You can download it again later.`}
        confirmLabel="Delete"
        confirmDestructive
        onConfirm={() => { setConfirm(false); remove(model.file); }}
      />
    </View>
  );
});

/** Each card reads only its own download, so progress re-renders one card. */
const CatalogCard = memo(function CatalogCard({ model }: { model: CatalogModel }) {
  const C = useColors();
  const dl = useModelStore((s) => s.downloads[model.file]);
  const download = useModelStore((s) => s.download);
  const pause = useModelStore((s) => s.pause);
  const cancel = useModelStore((s) => s.cancel);
  const pct = dl && dl.total > 0 ? Math.min(100, Math.round((dl.written / dl.total) * 100)) : 0;
  const tags = model.tags.filter((t) => t !== "Recommended");
  const progressText = !dl ? ""
    : dl.status === "error" ? (dl.error ?? "Download failed")
    : dl.status === "downloading" && dl.written === 0 ? "Starting…"
    : `${dl.status === "paused" ? "Paused · " : ""}${formatSize(dl.written)} of ${formatSize(dl.total)} · ${pct}%`;
  const featured = model.tags.includes("Recommended");

  return (
    <View className={`rounded-[20px] p-4 ${featured ? "bg-white border border-black" : "bg-white border border-ink-100"}`}>
      <View className="flex-row items-start gap-3">
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text className="text-base font-bold text-black shrink" numberOfLines={1}>{model.name}</Text>
            {featured && (
              <View className="px-2 py-0.5 rounded-full bg-black"><Text className="text-[10px] font-bold text-white">Recommended</Text></View>
            )}
          </View>
          <Text className="text-xs text-ink-500 mt-0.5">{formatSize(model.bytes)} · needs ~{model.ramGb} GB RAM</Text>
        </View>
        {!dl && (
          <TouchableOpacity onPress={() => download(model)} hitSlop={HIT} accessibilityRole="button" accessibilityLabel={`Download ${model.name}, ${formatSize(model.bytes)}`} className="h-[36px] px-4 rounded-full bg-black flex-row items-center gap-1.5">
            <Feather name="download" size={14} color={C.white} />
            <Text className="text-xs font-semibold text-white">Get</Text>
          </TouchableOpacity>
        )}
      </View>
      <Text className="text-sm text-ink-700 mt-2 leading-5">{model.blurb}</Text>
      {tags.length > 0 && (
        <View className="flex-row flex-wrap gap-1.5 mt-2.5">
          {tags.map((t) => (
            <View key={t} className="px-2 py-0.5 rounded-full bg-ink-50"><Text className="text-[11px] font-medium text-ink-600">{t}</Text></View>
          ))}
        </View>
      )}

      {dl && (
        <View className="mt-3" accessibilityLiveRegion="polite">
          <View
            className="h-1.5 bg-ink-100 rounded-full overflow-hidden"
            accessible
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: pct }}
          >
            <View className={`h-full rounded-full ${dl.status === "error" ? "bg-danger" : "bg-black"}`} style={{ width: `${pct}%` }} />
          </View>
          <View className="flex-row items-center mt-2 gap-2">
            <Text className={`text-xs flex-1 ${dl.status === "error" ? "text-danger" : "text-ink-500"}`} numberOfLines={2} style={{ fontVariant: ["tabular-nums"] }}>
              {progressText}
            </Text>
            {dl.status === "downloading" ? (
              <PillButton icon="pause" label="Pause" onPress={() => pause(model.file)} />
            ) : (
              <PillButton icon={dl.status === "error" ? "refresh-cw" : "play"} label={dl.status === "error" ? "Retry" : "Resume"} onPress={() => download(model)} />
            )}
            <TouchableOpacity onPress={() => cancel(model.file)} accessibilityRole="button" accessibilityLabel={`Cancel ${model.name} download`} hitSlop={6} className="w-[36px] h-[36px] items-center justify-center">
              <Feather name="x" size={16} color={C.ink400} />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
});

function PillButton({ icon, label, onPress, dark, ghost }: { icon: IconName; label: string; onPress: () => void; dark?: boolean; ghost?: boolean }) {
  const C = useColors();
  const solid = dark && !ghost;
  const fg = dark ? (ghost ? C.white : C.black) : C.black;
  return (
    <TouchableOpacity
      onPress={onPress}
      hitSlop={HIT}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`h-[32px] px-3.5 rounded-full flex-row items-center gap-1.5 ${solid ? "bg-white" : dark ? "border border-white/30" : "border border-ink-200"}`}
    >
      <Feather name={icon} size={13} color={fg} />
      <Text className="text-xs font-semibold" style={{ color: fg }}>{label}</Text>
    </TouchableOpacity>
  );
}
