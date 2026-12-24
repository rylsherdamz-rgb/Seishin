import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, Platform } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { useColors } from "@/theme/ThemeProvider";
import { backgroundSyncAvailable } from "@/services/background-sync";
import { lastSyncReport, syncEverything, type SyncReport } from "@/services/connectors/sync-all";
import { ago } from "./shared";

/** Shows that everything syncs on its own, with a manual "sync everything". */
export function AutoSyncCard({ onSynced }: { onSynced?: () => void }) {
  const C = useColors();
  const [report, setReport] = useState<SyncReport | null>(lastSyncReport);
  const [bg, setBg] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { backgroundSyncAvailable().then(setBg); }, []);

  const run = async () => {
    setBusy(true);
    setReport(await syncEverything("manual"));
    setBusy(false);
    onSynced?.();
  };

  return (
    <View className="rounded-[20px] bg-accent/10 p-4">
      <View className="flex-row items-center gap-3">
        <View className="w-[44px] h-[44px] rounded-2xl bg-accent items-center justify-center">
          <Feather name="refresh-cw" size={19} color={C.onAccent} />
        </View>
        <View className="flex-1">
          <Text className="text-base font-bold text-black">Auto-sync is on</Text>
          <Text className="text-xs text-ink-600 leading-4 mt-0.5">
            {bg === false
              ? "Syncs each time you open the app. Background sync is off on this device."
              : Platform.OS === "ios"
                ? "Live while open, right after edits, and in the background when iOS allows"
                : "Live while open, right after edits, and every ~15 min in the background"}
          </Text>
        </View>
      </View>
      <View className="flex-row items-center justify-between gap-3 mt-3">
        <Text numberOfLines={2} className={`flex-1 text-[13px] ${report?.errors.length ? "text-danger" : "text-ink-700"}`}>
          {report ? `Last sync ${ago(report.at)}${report.errors.length ? ` · issue with ${report.errors.join(", ")}` : ""}` : "Not synced yet"}
        </Text>
        <TouchableOpacity onPress={run} disabled={busy} accessibilityRole="button" accessibilityState={{ busy }} hitSlop={4} className="h-[40px] px-4 rounded-full bg-white flex-row items-center gap-2">
          {busy ? <ActivityIndicator size="small" color={C.black} /> : <Feather name="zap" size={14} color={C.black} />}
          <Text className="text-[13px] font-semibold text-black">Sync all now</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
