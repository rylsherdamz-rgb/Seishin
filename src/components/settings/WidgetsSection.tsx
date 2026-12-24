import { View, Text, Alert, Platform } from "react-native";
import type Feather from "@expo/vector-icons/Feather";
import { SectionHeader, SettingsGroup, SettingsRow } from "./SettingsGroup";

type IconName = React.ComponentProps<typeof Feather>["name"];

const WIDGETS: { name: string; icon: IconName; label: string; sub: string }[] = [
  { name: "Agenda", icon: "sun", label: "Today", sub: "Today's and tomorrow's events and deadlines" },
  { name: "Month", icon: "calendar", label: "Month", sub: "Month calendar with event dots" },
  { name: "Tasks", icon: "check-circle", label: "Tasks", sub: "Tick tasks off right from the home screen" },
  { name: "NextUp", icon: "clock", label: "Next up", sub: "Small countdown to your next thing" },
  { name: "Quick", icon: "plus-circle", label: "Quick add", sub: "New event, task, scan or note in one tap" },
];

async function pin(name: string, label: string) {
  try {
    const { requestPinWidget } = require("react-native-android-widget") as typeof import("react-native-android-widget");
    const ok = await requestPinWidget({ widgetName: name });
    if (!ok) throw new Error("unsupported");
  } catch {
    Alert.alert(
      "Add it from your home screen",
      `Long-press an empty spot on your home screen > Widgets > Seishin > "${label}".`,
    );
  }
}

const AddBadge = (
  <View className="h-[32px] px-3 rounded-full bg-white items-center justify-center">
    <Text className="text-xs font-semibold text-black">Add</Text>
  </View>
);

/** Settings block: put Seishin widgets on the home screen (Android only — iOS has no widget extension yet). */
export function WidgetsSection() {
  if (Platform.OS !== "android") return null;
  return (
    <>
      <SectionHeader title="Home screen widgets" />
      <SettingsGroup footer="Widgets follow your theme and update as your calendar and tasks change.">
        {WIDGETS.map((w) => (
          <SettingsRow
            key={w.name}
            icon={w.icon}
            label={w.label}
            sub={w.sub}
            right={AddBadge}
            onPress={() => pin(w.name, w.label)}
            accessibilityLabel={`Add ${w.label} widget`}
          />
        ))}
      </SettingsGroup>
    </>
  );
}
