import { memo } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { useColors } from "@/theme/ThemeProvider";
import { COPY } from "@/constants/copy";
import { keyToDate } from "@/utils/recurrence";
import { formatDuration, greeting } from "./calendar-utils";

export type CalendarView = "day" | "list" | "upcoming";

const VIEWS: { key: CalendarView; label: string; icon: React.ComponentProps<typeof Feather>["name"] }[] = [
  { key: "day", label: COPY.calendar.views.day, icon: "clock" },
  { key: "list", label: COPY.calendar.views.list, icon: "list" },
  { key: "upcoming", label: COPY.calendar.views.upcoming, icon: "fast-forward" },
];

interface HeaderProps {
  month: string;
  expanded: boolean;
  showToday: boolean;
  onToggleExpanded: () => void;
  onToday: () => void;
  onShiftMonth: (delta: 1 | -1) => void;
}

export const CalendarHeader = memo(function CalendarHeader({ month, expanded, showToday, onToggleExpanded, onToday, onShiftMonth }: HeaderProps) {
  const C = useColors();
  const d = keyToDate(month);
  return (
    <View className="px-4 pt-2 pb-3">
      <Text className="text-xs font-semibold text-ink-400">{greeting()}</Text>
      <View className="flex-row items-center justify-between mt-0.5">
        <TouchableOpacity onPress={onToggleExpanded} activeOpacity={0.7} hitSlop={{ top: 6, bottom: 6 }} className="flex-row items-center gap-1.5 flex-shrink" accessibilityRole="button"
          accessibilityLabel={`${d.toLocaleDateString(undefined, { month: "long", year: "numeric" })}. ${COPY.calendar.toggleMonth}`}
          accessibilityState={{ expanded }}>
          <Text className="text-[26px] leading-[32px] font-bold tracking-tightest text-black" numberOfLines={1}>
            {d.toLocaleDateString(undefined, { month: "long" })}
          </Text>
          <Text className="text-[26px] leading-[32px] font-light tracking-tightest text-ink-300">{d.getFullYear()}</Text>
          <View className={`w-6 h-6 rounded-full items-center justify-center ml-0.5 ${expanded ? "bg-black" : "bg-ink-75"}`}>
            <Feather name={expanded ? "chevron-up" : "chevron-down"} size={14} color={expanded ? C.white : C.ink500} />
          </View>
        </TouchableOpacity>
        <View className="flex-row items-center gap-1.5">
          {showToday && (
            <TouchableOpacity onPress={onToday} activeOpacity={0.7} hitSlop={6} accessibilityRole="button" accessibilityLabel={COPY.calendar.today} className="px-3 h-8 rounded-full border border-accent items-center justify-center">
              <Text className="text-xs font-bold text-accent">{COPY.calendar.today}</Text>
            </TouchableOpacity>
          )}
          {expanded && (
            <>
              <RoundButton icon="chevron-left" label={COPY.calendar.previousMonth} onPress={() => onShiftMonth(-1)} />
              <RoundButton icon="chevron-right" label={COPY.calendar.nextMonth} onPress={() => onShiftMonth(1)} />
            </>
          )}
        </View>
      </View>
    </View>
  );
});

function RoundButton({ icon, label, onPress }: { icon: "chevron-left" | "chevron-right"; label: string; onPress: () => void }) {
  const C = useColors();
  return (
    <TouchableOpacity onPress={onPress} hitSlop={6} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={label} className="w-8 h-8 rounded-full bg-ink-50 items-center justify-center">
      <Feather name={icon} size={16} color={C.black} />
    </TouchableOpacity>
  );
}

export const ViewSwitcher = memo(function ViewSwitcher({ value, onChange }: { value: CalendarView; onChange: (v: CalendarView) => void }) {
  const C = useColors();
  return (
    <View className="flex-row bg-ink-50 rounded-2xl p-1 mx-4" accessibilityRole="tablist">
      {VIEWS.map((v) => {
        const active = v.key === value;
        return (
          <TouchableOpacity
            key={v.key}
            onPress={() => onChange(v.key)}
            activeOpacity={0.8}
            accessibilityRole="tab"
            accessibilityLabel={v.label}
            accessibilityState={{ selected: active }}
            hitSlop={{ top: 4, bottom: 4 }}
            className={`flex-1 flex-row items-center justify-center gap-1.5 h-9 rounded-xl ${active ? "bg-white shadow-subtle" : ""}`}
          >
            <Feather name={v.icon} size={13} color={active ? C.accent : C.ink300} />
            <Text className={`text-xs font-bold ${active ? "text-black" : "text-ink-400"}`}>{v.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
});

export function DaySummary({ label, events, tasks, done, booked }: {
  label: string;
  events: number;
  tasks: number;
  done: number;
  booked: number;
}) {
  const parts = [
    events ? COPY.calendar.eventCount(events) : null,
    tasks ? COPY.calendar.taskProgress(done, tasks) : null,
    booked ? COPY.calendar.booked(formatDuration(booked)) : null,
  ].filter(Boolean);
  return (
    <View className="flex-row items-baseline justify-between px-4 pt-4 pb-2">
      <Text className="text-[15px] font-bold text-black" accessibilityRole="header">{label}</Text>
      <Text className="flex-shrink ml-3 text-right text-xs text-ink-400" numberOfLines={1}>{parts.length ? parts.join(" · ") : COPY.calendar.freeDay}</Text>
    </View>
  );
}
