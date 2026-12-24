import { useMemo, type ComponentProps } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useColors } from "@/theme/ThemeProvider";

const icons: Record<string, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  index: { active: "calendar", inactive: "calendar-outline" },
  notes: { active: "document-text", inactive: "document-text-outline" },
  agent: { active: "flash", inactive: "flash-outline" },
  settings: { active: "settings", inactive: "settings-outline" },
};

const IOS = Platform.OS === "ios";

const LABEL_STYLE = { fontSize: 11, fontWeight: "700", marginTop: 2 } as const;
const ITEM_STYLE = { paddingVertical: 2 } as const;
// The SafeAreaView below already applies the home-indicator inset; tell the
// tab bar not to add it again (it would otherwise use the device inset for
// its own layout math and landscape side padding).
const NO_INSETS = { bottom: 0 } as const;

type ScreenOptions = NonNullable<ComponentProps<typeof Tabs>["screenOptions"]>;

export default function TabLayout() {
  const T = useColors();
  // Built once per theme, not per render: the navigator re-runs screenOptions
  // for every route whenever this object changes.
  const screenOptions = useMemo<ScreenOptions>(() => {
    const tabBarStyle = {
      backgroundColor: T.white,
      borderTopColor: T.ink75,
      // iPhones get the home-indicator inset from SafeAreaView, so the bar
      // itself stays compact there (UIKit's own bar is 49pt + inset).
      height: IOS ? 54 : 68,
      paddingTop: IOS ? 6 : 8,
      paddingBottom: IOS ? 2 : 10,
      borderTopWidth: IOS ? StyleSheet.hairlineWidth : 1,
      elevation: 0,
    };
    return ({ route }) => ({
      headerShown: false,
      // Hidden tabs stop re-rendering (react-native-screens freeze), so a
      // store change on one tab doesn't re-render every other tab too.
      freezeOnBlur: true,
      tabBarActiveTintColor: T.black,
      tabBarInactiveTintColor: T.ink500,
      safeAreaInsets: NO_INSETS,
      tabBarIcon: ({ color, size, focused }) => {
        const pair = icons[route.name];
        if (!pair) return null;
        return (
          <View className="items-center">
            <Ionicons name={focused ? pair.active : pair.inactive} size={size - 1} color={color} />
          </View>
        );
      },
      tabBarStyle,
      tabBarLabelStyle: LABEL_STYLE,
      tabBarItemStyle: ITEM_STYLE,
    });
  }, [T]);

  return (
    <View className="flex-1" style={{ backgroundColor: T.white }}>
      <SafeAreaView edges={["bottom"]} style={{ flex: 1 }}>
        <Tabs screenOptions={screenOptions}>
          <Tabs.Screen name="index" options={{ title: "Calendar", tabBarAccessibilityLabel: "Calendar" }} />
          <Tabs.Screen name="notes" options={{ title: "Notes", tabBarAccessibilityLabel: "Notes" }} />
          <Tabs.Screen name="agent" options={{ title: "Agent", tabBarAccessibilityLabel: "AI agent" }} />
          <Tabs.Screen name="settings" options={{ title: "Settings", tabBarAccessibilityLabel: "Settings" }} />
        </Tabs>
      </SafeAreaView>
    </View>
  );
}
