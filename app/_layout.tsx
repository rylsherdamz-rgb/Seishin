import { useEffect, useState } from "react";
import { Linking, Platform, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from "react-native-reanimated";
import * as ExpoSplashScreen from "expo-splash-screen";
import "../global.css";
import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Logo } from "@/components/Logo";
import { AlarmOverlay } from "@/components/AlarmOverlay";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { useThemeStore } from "@/stores/theme-store";
import { settingsStorage } from "@/stores/mmkv";
import { useSettingsStore } from "@/stores/settings-store";
import { Host } from "@expo/ui";
import { useNotifications } from "@/services/notification-service";
import { useAutoSync } from "@/hooks/useAutoSync";
// Defines the background sync task at module load (required by the OS scheduler).
import "@/services/background-sync";
import { ThemeProvider, ThemeScope, useTheme } from "@/theme/ThemeProvider";
import { launchArgs } from "@/utils/launch-args";
import { THEMES, type ThemeMode } from "@/theme/themes";

const LAUNCH = launchArgs();
if (LAUNCH.theme && (LAUNCH.theme === "system" || LAUNCH.theme in THEMES)) {
  useThemeStore.getState().setMode(LAUNCH.theme as ThemeMode);
}

ExpoSplashScreen.preventAutoHideAsync();

const IOS = Platform.OS === "ios";
// The Compose Host is only needed on Android. On iOS the SwiftUI Host would
// wrap the whole RN tree in a hosting view (SwiftUI safe-area/keyboard layout
// over native navigation); the bottom sheet brings its own Host anyway.
const RootHost = IOS ? View : Host;
// iOS: the native push (parallax + edge swipe-back) instead of a custom slide.
const PUSH = IOS ? "default" : "slide_from_right";

function SplashScreen() {
  const logoScale = useSharedValue(0.6);
  const logoOpacity = useSharedValue(0);

  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
    opacity: logoOpacity.value,
  }));

  useEffect(() => {
    ExpoSplashScreen.hideAsync();
    logoOpacity.value = withTiming(1, { duration: 200 });
    logoScale.value = withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) });
  }, []);

  return (
    <Animated.View className="flex-1 bg-white items-center justify-center">
      <Animated.View style={logoStyle}>
        <Logo size={120} />
      </Animated.View>
    </Animated.View>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>
  );
}

function AppShell() {
  const { colors: T, dark } = useTheme();
  const [phase, setPhase] = useState<"splash" | "loading" | "onboarding" | "app">("splash");
  const router = useRouter();
  useNotifications();
  useAutoSync();
  // Settings (incl. the AI key from the Keystore) are needed app-wide — e.g.
  // Smart capture — not only once the Settings or Agent tab has been opened.
  useEffect(() => { useSettingsStore.getState().loadSettings(); }, []);

  useEffect(() => {
    const seen = LAUNCH.skipOnboarding || settingsStorage.getBoolean("hasSeenOnboarding");
    // Short branded beat, then straight in: the stores read synchronously from
    // MMKV, so the only wait is letting the logo land (300 ms) and register.
    const t = setTimeout(() => {
      setPhase(seen ? "app" : "onboarding");
    }, 700);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase !== "app") return;
    // "Open app on" preference (read once: changing it mid-session must not jump tabs).
    const start = useThemeStore.getState().startTab;
    const home = start === "index" ? "/(tabs)" : (`/(tabs)/${start}` as const);
    // Opened from a widget / link: that route navigates itself — don't
    // override it with the home tab.
    Linking.getInitialURL()
      .then((url) => {
        if (!url || !/^seishin:\/\/\/?open\b/.test(url)) router.replace(home);
        // Simulator QA: open the requested screen on top of the home tab.
        if (LAUNCH.route) setTimeout(() => router.push(LAUNCH.route as never), 50);
      })
      .catch(() => router.replace(home));
  }, [phase]);

  if (phase === "splash") {
    return <SplashScreen />;
  }

  if (phase === "onboarding") {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1 }}>
          <StatusBar style={dark ? "light" : "dark"} />
          <Onboarding
            onDone={() => {
              settingsStorage.set("hasSeenOnboarding", true);
              setPhase("app");
            }}
          />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <RootHost style={{ flex: 1 }}>
        <SafeAreaProvider>
          <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
            <StatusBar style={dark ? "light" : "dark"} />
            <Stack screenOptions={{ headerShown: false, animation: "fade_from_bottom", contentStyle: { backgroundColor: T.white } }}>
              <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
              <Stack.Screen name="todo" options={{ animation: PUSH }} />
              <Stack.Screen name="invites" options={{ animation: PUSH }} />
              <Stack.Screen name="note" options={{ animation: PUSH }} />
              <Stack.Screen name="capture" options={{ animation: "slide_from_bottom" }} />
              <Stack.Screen name="task" options={{ animation: PUSH }} />
              <Stack.Screen name="connectors" options={{ animation: PUSH }} />
              <Stack.Screen name="models" options={{ animation: PUSH }} />
              <Stack.Screen name="open" options={{ animation: "none" }} />
            </Stack>
            {/* The alarm screen is designed dark-on-light-ink; pin it to the base palette. */}
            <ThemeScope theme="light">
              <AlarmOverlay />
            </ThemeScope>
          </SafeAreaView>
        </SafeAreaProvider>
        </RootHost>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
