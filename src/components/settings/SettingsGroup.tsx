import { Children, Fragment, isValidElement, memo } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { useColors } from "@/theme/ThemeProvider";

type IconName = React.ComponentProps<typeof Feather>["name"];

/** Small caps title above a settings group (iOS grouped-list style). */
export function SectionHeader({ title, first }: { title: string; first?: boolean }) {
  return (
    <Text
      accessibilityRole="header"
      className={`text-xs font-bold text-ink-500 uppercase tracking-widest px-4 mb-2 ${first ? "mt-2" : "mt-8"}`}
    >
      {title}
    </Text>
  );
}

/**
 * Rounded group of rows with hairline separators inset to the text column,
 * like an iOS inset-grouped table. Falsy children are skipped, so rows can be
 * conditionally rendered without leaving a stray divider.
 */
export function SettingsGroup({ children, footer }: { children: React.ReactNode; footer?: string }) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <>
      <View className={`rounded-[20px] bg-ink-50 overflow-hidden ${footer ? "mb-2" : "mb-4"}`}>
        {rows.map((row, i) => (
          <Fragment key={row.key ?? i}>
            {i > 0 ? <View className="h-px bg-ink-75 ml-16" /> : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? <Text className="text-xs text-ink-500 leading-[18px] px-4 mb-4">{footer}</Text> : null}
    </>
  );
}

interface RowProps {
  icon: IconName;
  label: string;
  sub?: string;
  /** Tints the subtitle red (e.g. "backup is overdue"). */
  warn?: boolean;
  /** Replaces the trailing chevron (a toggle, a badge, a small button). */
  right?: React.ReactNode;
  /** Shows a spinner in the icon tile and blocks taps. */
  busy?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}

/** One 60pt settings row: icon tile, label + subtitle, chevron or custom trailing view. */
export const SettingsRow = memo(function SettingsRow({
  icon, label, sub, warn, right, busy, disabled, onPress, accessibilityLabel,
}: RowProps) {
  const C = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress || busy || disabled}
      activeOpacity={0.6}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={accessibilityLabel ?? (sub ? `${label}, ${sub}` : label)}
      accessibilityState={{ busy: !!busy, disabled: !!disabled }}
      className="flex-row items-center gap-3 min-h-[60px] px-4 py-2"
    >
      <View className="w-9 h-9 bg-white rounded-xl items-center justify-center">
        {busy ? <ActivityIndicator size="small" color={C.black} /> : <Feather name={icon} size={16} color={C.black} />}
      </View>
      <View className="flex-1">
        <Text className="text-[15px] font-semibold text-black">{label}</Text>
        {sub ? <Text className={`text-xs mt-0.5 leading-4 ${warn ? "text-danger" : "text-ink-500"}`}>{sub}</Text> : null}
      </View>
      {right ?? (onPress ? <Feather name="chevron-right" size={16} color={C.ink300} /> : null)}
    </TouchableOpacity>
  );
});
