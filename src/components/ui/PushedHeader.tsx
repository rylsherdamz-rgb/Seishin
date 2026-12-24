import { memo } from "react";
import { Platform, Text, TouchableOpacity, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { useColors } from "@/theme/ThemeProvider";
import { CHROME_FONT_SCALE } from "./touch";

interface PushedHeaderProps {
  title: string;
  onBack: () => void;
  /** Rendered on the right (e.g. IconButtons). */
  actions?: React.ReactNode;
  /** Back button label for screen readers. */
  backLabel?: string;
  className?: string;
}

const IOS = Platform.OS === "ios";
// Platform-native back glyph: chevron on iOS, arrow on Android.
export const BACK_ICON = IOS ? "chevron-left" : "arrow-left";

/**
 * Header for pushed (non-tab) screens: 44pt back target + title + actions.
 * Not wired into any screen yet; screens can adopt it incrementally.
 */
export const PushedHeader = memo(function PushedHeader({
  title,
  onBack,
  actions,
  backLabel = "Back",
  className = "",
}: PushedHeaderProps) {
  const C = useColors();
  return (
    <View className={`flex-row items-center px-2 h-[52px] ${className}`}>
      <TouchableOpacity
        onPress={onBack}
        activeOpacity={0.6}
        accessibilityRole="button"
        accessibilityLabel={backLabel}
        className="w-[44px] h-[44px] items-center justify-center"
      >
        <Feather name={BACK_ICON} size={IOS ? 26 : 22} color={C.black} />
      </TouchableOpacity>
      <Text
        className="flex-1 text-lg font-semibold text-black ml-1"
        numberOfLines={1}
        maxFontSizeMultiplier={CHROME_FONT_SCALE}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {actions ? <View className="flex-row items-center gap-2 pr-2">{actions}</View> : null}
    </View>
  );
});
