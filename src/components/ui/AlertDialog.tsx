import { memo } from "react";
import { Modal, Platform, View, Text, TouchableOpacity } from "react-native";
import { SCRIM } from "./touch";

interface AlertDialogProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  message?: string;
  confirmLabel?: string;
  confirmDestructive?: boolean;
  onConfirm?: () => void;
}

const ANDROID = Platform.OS === "android";

/**
 * Centered modal dialog for confirmations and alerts.
 * Use for destructive confirms and simple notices — not for action menus
 * (those belong in a bottom sheet).
 *
 * iOS: a transparent Modal presents `overFullScreen`, so the scrim covers the
 * status bar on its own; `statusBarTranslucent` is Android-only.
 */
export const AlertDialog = memo(function AlertDialog({
  visible,
  onClose,
  title,
  message,
  confirmLabel,
  confirmDestructive,
  onConfirm,
}: AlertDialogProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent={ANDROID}
    >
      <View className="flex-1 items-center justify-center px-10" style={SCRIM}>
        <View
          className="w-full max-w-[320px] bg-white rounded-2xl p-5 shadow-float"
          accessibilityViewIsModal
        >
          {title ? (
            <Text
              className="text-base font-semibold text-black text-center mb-1.5"
              accessibilityRole="header"
            >
              {title}
            </Text>
          ) : null}
          {message ? (
            <Text className="text-sm text-ink-500 text-center leading-5 mb-5">
              {message}
            </Text>
          ) : null}
          {onConfirm ? (
            <View className="flex-row gap-2.5">
              <TouchableOpacity
                onPress={onClose}
                className="flex-1 h-[44px] border border-ink-200 rounded-xl items-center justify-center"
                activeOpacity={0.6}
                accessibilityRole="button"
              >
                <Text className="text-sm font-medium text-black">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => { onClose(); onConfirm(); }}
                className={`flex-1 h-[44px] rounded-xl items-center justify-center ${
                  confirmDestructive ? "bg-danger" : "bg-black"
                }`}
                activeOpacity={0.75}
                accessibilityRole="button"
              >
                <Text className="text-sm font-medium text-white">
                  {confirmLabel || "OK"}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={onClose}
              className="h-[44px] bg-black rounded-xl items-center justify-center"
              activeOpacity={0.75}
              accessibilityRole="button"
            >
              <Text className="text-sm font-medium text-white">OK</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
});
