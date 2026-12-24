import { memo } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { CHROME_FONT_SCALE, hitSlopFor } from "./touch";

interface SegmentedControlProps<T extends string> {
  options: { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
  size?: "small" | "medium";
}

// Static per-size styles: no new style objects per render.
const SIZES = {
  small: { track: { height: 36 }, pill: { height: 28 }, slop: hitSlopFor(36, 1000) },
  medium: { track: { height: 44 }, pill: { height: 36 }, slop: undefined },
} as const;

function SegmentedControlImpl<T extends string>({
  options,
  value,
  onChange,
  size = "medium",
}: SegmentedControlProps<T>) {
  const s = SIZES[size];
  return (
    <View
      className="flex-row bg-ink-50 rounded-2xl p-1"
      style={s.track}
      accessibilityRole="tablist"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <TouchableOpacity
            key={option.value}
            onPress={() => onChange(option.value)}
            activeOpacity={0.6}
            hitSlop={s.slop}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: active }}
            // Lift via the cross-platform boxShadow token (no Android-only
            // `elevation` / iOS-only shadow* props).
            className={`flex-1 items-center justify-center rounded-xl ${
              active ? "bg-white shadow-subtle" : "bg-transparent"
            }`}
            style={s.pill}
          >
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={CHROME_FONT_SCALE}
              className={`text-[13px] font-bold ${active ? "text-black" : "text-ink-500"}`}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export const SegmentedControl = memo(SegmentedControlImpl) as typeof SegmentedControlImpl;
