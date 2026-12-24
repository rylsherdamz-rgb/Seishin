import { Platform, Settings } from "react-native";

/**
 * Screenshot / QA hooks for the iOS Simulator. iOS turns launch arguments
 * (`xcrun simctl launch <udid> com.seishin.app -seishinRoute /models`) into
 * volatile NSUserDefaults, which React Native's `Settings` reads. They are
 * never persisted and can't be set on a user's phone, so this is inert in use.
 *
 *   -seishinRoute /models          open this route after start-up
 *   -seishinSkipOnboarding YES     go straight to the app
 *   -seishinTheme dark             theme to apply (light, dark, paper, …)
 */
export interface LaunchArgs {
  route?: string;
  skipOnboarding: boolean;
  theme?: string;
}

function read(key: string): unknown {
  try { return Settings.get(key); } catch { return undefined; }
}

export function launchArgs(): LaunchArgs {
  if (Platform.OS !== "ios") return { skipOnboarding: false };
  const route = read("seishinRoute");
  const skip = read("seishinSkipOnboarding");
  const theme = read("seishinTheme");
  return {
    route: typeof route === "string" && route.startsWith("/") ? route : undefined,
    skipOnboarding: skip === true || skip === 1 || skip === "YES" || skip === "1",
    theme: typeof theme === "string" ? theme : undefined,
  };
}
