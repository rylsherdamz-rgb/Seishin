import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";

/** Where on-device model files live: Documents/Models (visible in the iOS Files app). */
export const modelsDir = () => `${FileSystem.documentDirectory || ""}Models/`;

/**
 * Picker options for a .gguf. iOS must copy into the app sandbox to keep read
 * access after the picker closes (that copy is then moved, not copied again);
 * Android reads the content:// URI directly, so skip the extra cache copy.
 */
export const MODEL_PICKER_OPTIONS = { type: "*/*", copyToCacheDirectory: Platform.OS === "ios" } as const;

/**
 * Put a picked model file into Documents/Models and return its path.
 * Models are 0.4–1.5 GB, so a file already inside the app sandbox (iOS picker
 * copy, or one dropped into Seishin's folder in the Files app) is moved rather
 * than duplicated; anything else (Android content:// URIs) is copied.
 */
export async function importModelFile(uri: string, name: string): Promise<string> {
  const dir = modelsDir();
  const dest = `${dir}${name}`;
  if (uri === dest) return dest;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  // Re-importing a file with the same name replaces it.
  await FileSystem.deleteAsync(dest, { idempotent: true });
  if (Platform.OS === "ios") {
    try {
      await FileSystem.moveAsync({ from: uri, to: dest });
      return dest;
    } catch {
      // Outside the sandbox (e.g. iCloud Drive without a copy): fall back to copying.
    }
  }
  await FileSystem.copyAsync({ from: uri, to: dest });
  return dest;
}
