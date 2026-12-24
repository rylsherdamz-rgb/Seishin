import { useState } from "react";
import { Alert, Platform } from "react-native";
import { SettingsGroup, SettingsRow } from "@/components/settings/SettingsGroup";
import { exportBackup, lastBackupAt, pickBackup, restoreBackup } from "@/services/backup-io";
import type { Backup, BackupCounts } from "@/services/backup";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const summary = (c: BackupCounts) => `${count(c.events, "event")}, ${count(c.todos, "task")} and ${count(c.notes, "note")}`;

function since(iso: string | null): string {
  if (!iso) return "Never backed up";
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86400000);
  return days === 0 ? "Last backup today" : `Last backup ${days} day${days > 1 ? "s" : ""} ago`;
}

const TIP = Platform.OS === "ios"
  ? "Tip: save to iCloud Drive or Google Drive so a lost or new phone gets everything back. API keys and sign-ins are never included."
  : "Tip: save to Google Drive so a lost or new phone gets everything back. API keys and sign-ins are never included.";

/** Settings block: save everything to a file (e.g. Google Drive) and restore it. */
export function BackupSection() {
  const [busy, setBusy] = useState<"export" | "import" | null>(null);
  const [last, setLast] = useState(lastBackupAt);
  const stale = !last || Date.now() - Date.parse(last) > 14 * 86400000;

  const doExport = async () => {
    setBusy("export");
    try {
      const res = await exportBackup();
      if (res) {
        setLast(lastBackupAt());
        Alert.alert("Backup saved", `Saved ${summary(res)}. Photos inside notes aren't included — keep them in your gallery or Drive.`);
      }
    } catch {
      Alert.alert("Backup failed", "Couldn't write the file. Pick a different folder and try again.");
    } finally {
      setBusy(null);
    }
  };

  const apply = (b: Backup, mode: "merge" | "replace") => {
    const res = restoreBackup(b, mode);
    Alert.alert("Restored", `${mode === "merge" ? "Added" : "Restored"} ${summary(res)}.`);
  };

  const doImport = async () => {
    setBusy("import");
    let b: Backup | null = null;
    try {
      b = await pickBackup();
    } catch (e) {
      Alert.alert("Can't restore", e instanceof Error ? e.message : "That file couldn't be read.");
    } finally {
      setBusy(null);
    }
    if (!b) return;
    const backup = b;
    const made = backup.createdAt ? new Date(backup.createdAt).toLocaleDateString() : "an unknown date";
    Alert.alert("Restore backup?", `From ${made}: ${summary({ events: backup.events.length, todos: backup.todos.length, notes: backup.notes.length })}.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Merge", onPress: () => apply(backup, "merge") },
      {
        text: "Replace all",
        style: "destructive",
        onPress: () =>
          Alert.alert("Replace everything?", "Your current events, tasks and notes on this phone will be replaced by the backup. This can't be undone.", [
            { text: "Cancel", style: "cancel" },
            { text: "Replace", style: "destructive", onPress: () => apply(backup, "replace") },
          ]),
      },
    ]);
  };

  return (
    <SettingsGroup footer={TIP}>
      <SettingsRow icon="upload-cloud" label="Back up now" sub={since(last)} warn={stale} busy={busy === "export"} disabled={!!busy} onPress={doExport} />
      <SettingsRow icon="download-cloud" label="Restore from a backup" sub="Merge with what's here, or replace it" busy={busy === "import"} disabled={!!busy} onPress={doImport} />
    </SettingsGroup>
  );
}
