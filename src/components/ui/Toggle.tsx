import { memo, useEffect, useMemo, useRef } from "react";
import { View, TouchableOpacity, Animated, Easing, Text } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { THEMES } from "@/theme/themes";
import { hitSlopFor } from "./touch";

interface ToggleProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  size?: "small" | "medium" | "large";
  activeColor?: string;
  inactiveColor?: string;
  thumbColor?: string;
  /** Screen-reader label (ToggleWithLabel passes its label). */
  accessibilityLabel?: string;
}

const SIZE_CONFIG = {
  small: { width: 36, height: 20, thumbSize: 16, padding: 2 },
  medium: { width: 48, height: 28, thumbSize: 24, padding: 2 },
  large: { width: 60, height: 34, thumbSize: 30, padding: 2 },
};

const SLOP = {
  small: hitSlopFor(20, 36),
  medium: hitSlopFor(28, 48),
  large: hitSlopFor(34, 60),
};

// RN's cross-platform `boxShadow` (new architecture): one declaration renders
// the same soft lift on iOS and Android, unlike shadow* (iOS) + elevation (Android).
const THUMB_SHADOW = "0px 1px 3px rgba(0, 0, 0, 0.18)";
// Classic white thumb on light themes (matches the platform switch).
const LIGHT_THUMB = THEMES.light.ink.white;

export const Toggle = memo(function Toggle({
  value,
  onValueChange,
  disabled = false,
  size = "medium",
  activeColor: activeProp,
  inactiveColor: inactiveProp,
  thumbColor: thumbProp,
  accessibilityLabel,
}: ToggleProps) {
  const { colors: T, dark } = useTheme();
  const activeColor = activeProp ?? T.accent;
  const inactiveColor = inactiveProp ?? (dark ? T.ink200 : T.ink100);
  // Light themes keep the classic white thumb; dark themes use bright ink.
  const thumbColor = thumbProp ?? (dark ? T.black : LIGHT_THUMB);
  const { width, height, thumbSize, padding } = SIZE_CONFIG[size];
  const on = width - thumbSize - padding;
  const translateX = useRef(new Animated.Value(value ? on : padding)).current;

  // Single source of truth: the thumb follows `value`, whether the change came
  // from a tap (parent updates synchronously) or from elsewhere.
  useEffect(() => {
    Animated.timing(translateX, {
      toValue: value ? on : padding,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [on, padding, translateX, value]);

  const trackStyle = useMemo(
    () => ({
      width,
      height,
      borderRadius: height / 2,
      backgroundColor: translateX.interpolate({
        inputRange: [padding, on],
        outputRange: [inactiveColor, activeColor],
        extrapolate: "clamp",
      }),
    }),
    [width, height, translateX, padding, on, inactiveColor, activeColor],
  );

  const thumbStyle = useMemo(
    () => ({
      position: "absolute" as const,
      top: padding,
      left: 0,
      width: thumbSize,
      height: thumbSize,
      borderRadius: thumbSize / 2,
      backgroundColor: thumbColor,
      boxShadow: THUMB_SHADOW,
      transform: [{ translateX }],
    }),
    [padding, thumbSize, thumbColor, translateX],
  );

  return (
    <TouchableOpacity
      onPress={() => { if (!disabled) onValueChange(!value); }}
      disabled={disabled}
      activeOpacity={0.7}
      hitSlop={SLOP[size]}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      className={`flex-row items-center ${disabled ? "opacity-50" : ""}`}
    >
      <Animated.View style={trackStyle}>
        <Animated.View style={thumbStyle} />
      </Animated.View>
    </TouchableOpacity>
  );
});

export function ToggleWithLabel({
  label,
  value,
  onValueChange,
  disabled = false,
  size = "medium",
  labelStyle,
  activeColor,
  inactiveColor,
}: ToggleProps & { label: string; labelStyle?: string }) {
  const labelClassName = `text-sm font-medium ${disabled ? "text-ink-400" : "text-black"} ${labelStyle || ""}`;
  return (
    <View className="flex-row items-center justify-between">
      <Text className={labelClassName} importantForAccessibility="no" accessibilityElementsHidden>
        {label}
      </Text>
      <Toggle
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        size={size}
        activeColor={activeColor}
        inactiveColor={inactiveColor}
        accessibilityLabel={label}
      />
    </View>
  );
}
