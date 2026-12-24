import { memo } from "react";
import { TouchableOpacity, Text, View, ActivityIndicator } from "react-native";
import { hitSlopFor } from "./touch";
import { useColors } from "@/theme/ThemeProvider";
import type { Palette } from "@/theme/themes";

type Variant = "primary" | "secondary" | "ghost" | "destructive";
type Size = "sm" | "md" | "lg";

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  className?: string;
  /** Screen-reader label; defaults to `title`. Set it for icon-only buttons. */
  accessibilityLabel?: string;
}

const variantStyles: Record<Variant, string> = {
  primary: "bg-accent shadow-raised",
  secondary: "bg-ink-50 border border-ink-50",
  ghost: "bg-transparent",
  destructive: "bg-black shadow-raised",
};

const textStyles: Record<Variant, string> = {
  primary: "text-accent-on",
  secondary: "text-black",
  ghost: "text-ink-500",
  destructive: "text-white",
};

const sizeStyles: Record<Size, string> = {
  sm: "h-9 px-4 rounded-lg",
  md: "h-12 px-6 rounded-2xl",
  lg: "h-14 px-7 rounded-2xl",
};

// Visual heights (NativeWind rem = 14px): sm 31.5pt, md 42pt, lg 49pt.
// hitSlop tops the small ones up to a 44pt touch target.
const sizeSlop: Record<Size, ReturnType<typeof hitSlopFor>> = {
  sm: hitSlopFor(31.5, 1000),
  md: hitSlopFor(42, 1000),
  lg: undefined,
};

const textSizeStyles: Record<Size, string> = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-base",
};

const spinnerColor: Record<Variant, keyof Palette> = {
  primary: "onAccent",
  secondary: "black",
  ghost: "ink500",
  destructive: "white",
};

export const Button = memo(function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  disabled,
  loading,
  fullWidth = true,
  icon,
  className = "",
  accessibilityLabel,
}: ButtonProps) {
  const T = useColors();
  const isDisabled = disabled || loading;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.7}
      hitSlop={sizeSlop[size]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (title || undefined)}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      className={`items-center justify-center flex-row ${sizeStyles[size]} ${
        variantStyles[variant]
      } ${fullWidth ? "w-full" : "self-start"} ${isDisabled ? "opacity-40" : ""} ${className}`}
    >
      {loading ? (
        <ActivityIndicator size="small" color={T[spinnerColor[variant]]} />
      ) : (
        <View className="flex-row items-center gap-2">
          {icon}
          {title ? (
            <Text
              maxFontSizeMultiplier={1.4}
              className={`font-semibold ${textSizeStyles[size]} ${textStyles[variant]}`}
            >
              {title}
            </Text>
          ) : null}
        </View>
      )}
    </TouchableOpacity>
  );
});
