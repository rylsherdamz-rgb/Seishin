import { useEffect, useState } from "react";
import { Modal, Platform, View, Text, TouchableOpacity } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTheme } from "@/theme/ThemeProvider";
import { SCRIM } from "./touch";

interface PickerModalProps {
  visible: boolean;
  title: string;
  mode: "date" | "time";
  value: Date;
  onConfirm: (date: Date) => void;
  onClose: () => void;
  /** Earliest selectable date/time (e.g. block past dates). */
  minimumDate?: Date;
  maximumDate?: Date;
}

const ANDROID = Platform.OS === "android";

/**
 * Centered modal for picking a date or time (iOS inline picker).
 * Android uses the native dialog picker directly instead of this modal.
 *
 * iOS: dates use the inline calendar (needs ~320pt of width, so the card is
 * wider with tighter outer margins); times use the wheel — `inline` time is
 * only a compact field on iOS.
 */
export function PickerModal({ visible, title, mode, value, onConfirm, onClose, minimumDate, maximumDate }: PickerModalProps) {
  const [draft, setDraft] = useState(value);
  const { colors, dark } = useTheme();

  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent={ANDROID}
    >
      <View className="flex-1 items-center justify-center px-4" style={SCRIM}>
        <View
          className="w-full max-w-[360px] bg-white rounded-2xl px-3 py-5 shadow-float"
          accessibilityViewIsModal
        >
          <Text
            className="text-base font-semibold text-black text-center mb-4"
            accessibilityRole="header"
          >
            {title}
          </Text>
          <DateTimePicker
            value={draft}
            mode={mode}
            display={mode === "time" ? "spinner" : "inline"}
            themeVariant={dark ? "dark" : "light"}
            accentColor={colors.accent}
            textColor={colors.black}
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={(_, d) => { if (d) setDraft(d); }}
          />
          <View className="flex-row gap-2.5 mt-4 px-2">
            <TouchableOpacity
              onPress={onClose}
              className="flex-1 h-[44px] border border-ink-200 rounded-xl items-center justify-center"
              activeOpacity={0.6}
              accessibilityRole="button"
            >
              <Text className="text-sm font-medium text-black">Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => { onConfirm(draft); onClose(); }}
              className="flex-1 h-[44px] bg-accent rounded-xl items-center justify-center"
              activeOpacity={0.75}
              accessibilityRole="button"
            >
              <Text className="text-sm font-medium text-accent-on">Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
