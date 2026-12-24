import { useEffect, useState } from "react";
import { Alert, AppState, Linking, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { SettingsGroup, SettingsRow } from "./SettingsGroup";
import { ensureEventChannels, ensureNotificationPermission, NativeAlarm, REMINDER_CHANNEL, type AlarmAccess } from "@/services/notify-core";

/**
 * "Why didn't my reminder ring?" — a test notification plus shortcuts to the
 * system switches that silence reminders (permission, battery saver).
 */
export function RemindersCheck() {
  const [sent, setSent] = useState(false);
  const access = useAlarmAccess();

  const test = async () => {
    if (!(await ensureNotificationPermission())) {
      Alert.alert("Notifications are off", "Turn on notifications for Seishin, or reminders can't show.", [
        { text: "Cancel", style: "cancel" },
        { text: "Open settings", onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    await ensureEventChannels();
    await Notifications.scheduleNotificationAsync({
      content: { title: "Reminders are working", body: "This is how your event and deadline reminders will look.", data: { type: "test" } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
        channelId: Platform.OS === "android" ? REMINDER_CHANNEL : undefined,
      },
    });
    setSent(true);
  };

  const battery = () => {
    Linking.sendIntent("android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS").catch(() => Linking.openSettings());
  };

  const android = Platform.OS === "android";
  return (
    <SettingsGroup>
      {access && !access.exact ? (
        <SettingsRow icon="alert-circle" label="Allow alarms & reminders" sub="Off: alarms can ring minutes late. Turn on “Alarms & reminders” for Seishin" warn onPress={() => NativeAlarm?.openAlarmAccess?.("exact")} />
      ) : null}
      {access && !access.fullScreen ? (
        <SettingsRow icon="alert-circle" label="Allow full-screen alarms" sub="Off: alarms only show as a notification on the lock screen" warn onPress={() => NativeAlarm?.openAlarmAccess?.("fullScreen")} />
      ) : null}
      <SettingsRow icon="bell" label="Send a test reminder" sub={sent ? "Arrives in 5 seconds — lock your screen to see it" : "Check that reminders show on this device"} onPress={test} />
      <SettingsRow
        icon="settings"
        label="Notification settings"
        sub={android ? "Allow notifications, sound and pop-up" : "Allow notifications, sounds and banners"}
        onPress={() => Linking.openSettings()}
      />
      {android ? (
        <SettingsRow icon="battery" label="Battery optimization" sub="Set Seishin to “Unrestricted” so reminders and sync run on time" onPress={battery} />
      ) : null}
    </SettingsGroup>
  );
}

/** Alarm switches from the native module, re-read when the user comes back from system settings. */
function useAlarmAccess(): AlarmAccess | null {
  const [access, setAccess] = useState<AlarmAccess | null>(null);
  useEffect(() => {
    if (Platform.OS !== "android" || !NativeAlarm?.alarmAccess) return;
    const read = () => { NativeAlarm?.alarmAccess?.().then(setAccess).catch(() => setAccess(null)); };
    read();
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") read(); });
    return () => sub.remove();
  }, []);
  return access;
}
