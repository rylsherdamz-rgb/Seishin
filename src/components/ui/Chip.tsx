import { memo } from "react";
import { TouchableOpacity, Text } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { useColors } from "@/theme/ThemeProvider";
import { CHROME_FONT_SCALE, hitSlopFor } from "./touch";

interface ChipProps {
  label: string;
  active?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  icon?: React.ComponentProps<typeof Feather>["name"];
  className?: string;
  /** Screen-reader label; defaults to `label`. */
  accessibilityLabel?: string;
}

// h-9 = 31.5pt visually; widen the hit area vertically to 44pt.
const SLOP = hitSlopFor(31.5, 1000);

/**
 * Pill-style filter / segmented control chip. Active state uses the solid
 * ink surface with a soft lift; inactive stays quiet with a hairline border.
 */
export const Chip = memo(function Chip({
  label,
  active = false,
  onPress,
  disabled = false,
  icon,
  className = "",
  accessibilityLabel,
}: ChipProps) {
  const T = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.6}
      hitSlop={SLOP}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active, disabled }}
      className={`flex-row items-center gap-1.5 px-4 h-9 rounded-full border ${
        active
          ? "bg-accent border-accent"
          : "bg-ink-50 border-ink-50"
      } ${disabled ? "opacity-40" : ""} ${className}`}
    >
      {icon ? (
        <Feather name={icon} size={12} color={active ? T.onAccent : T.ink500} />
      ) : null}
      <Text
        maxFontSizeMultiplier={CHROME_FONT_SCALE}
        className={`text-xs font-bold ${
          active ? "text-accent-on" : "text-ink-600"
        }`}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
});
