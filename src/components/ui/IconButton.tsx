import { memo } from "react";
import { TouchableOpacity } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { useColors } from "@/theme/ThemeProvider";
import { hitSlopFor } from "./touch";

type IconButtonVariant = "solid" | "surface" | "plain";
type IconButtonSize = "sm" | "md";

interface IconButtonProps {
  icon: React.ComponentProps<typeof Feather>["name"];
  onPress?: () => void;
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  active?: boolean;
  disabled?: boolean;
  className?: string;
  /** Screen-reader label. Defaults to the icon name ("more-horizontal" → "more horizontal"). */
  accessibilityLabel?: string;
}

// Visual boxes (NativeWind rem = 14px): sm 31.5pt, md 38.5pt. hitSlop brings
// both up to a 44pt touch target without changing the layout.
const sizeMap: Record<IconButtonSize, { box: string; icon: number; slop: ReturnType<typeof hitSlopFor> }> = {
  sm: { box: "w-9 h-9", icon: 14, slop: hitSlopFor(31.5, 31.5) },
  md: { box: "w-11 h-11", icon: 18, slop: hitSlopFor(38.5, 38.5) },
};

/**
 * Circular icon action button. `solid` = primary ink action (with lift),
 * `surface` = quiet gray affordance, `plain` = borderless.
 */
export const IconButton = memo(function IconButton({
  icon,
  onPress,
  variant = "surface",
  size = "sm",
  active = false,
  disabled = false,
  className = "",
  accessibilityLabel,
}: IconButtonProps) {
  const T = useColors();
  const s = sizeMap[size];
  const solid = variant === "solid" || active;

  const surfaceStyle =
    variant === "plain"
      ? "bg-transparent"
      : solid
      ? "bg-black shadow-raised"
      : "bg-ink-100";

  const iconColor = solid ? T.white : variant === "plain" ? T.ink500 : T.black;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.6}
      hitSlop={s.slop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? icon.replace(/-/g, " ")}
      accessibilityState={{ disabled, selected: active }}
      className={`${s.box} rounded-full items-center justify-center ${surfaceStyle} ${
        disabled ? "opacity-40" : ""
      } ${className}`}
    >
      <Feather name={icon} size={s.icon} color={iconColor} />
    </TouchableOpacity>
  );
});
