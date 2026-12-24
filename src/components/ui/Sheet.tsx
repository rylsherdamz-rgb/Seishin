import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, type ReactNode } from "react";
import { Platform, type StyleProp, type ViewStyle } from "react-native";
import BottomSheet, { BottomSheetView, type BottomSheetMethods } from "@expo/ui/community/bottom-sheet";
import { useColors } from "@/theme/ThemeProvider";

export interface SheetHandle {
  /** Animate the sheet away, then run `then` (navigate, open another sheet…). */
  close: (then?: () => void) => void;
}

interface SheetProps {
  open: boolean;
  /** Called once the sheet has fully dismissed — safe to unmount it then. */
  onClose: () => void;
  snapPoints?: (string | number)[];
  dismissible?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}

// Safety net only: normally the native sheet reports its dismissal first.
// iOS reports from SwiftUI's onDismiss, after the dismiss transition; presenting
// a follow-up sheet/modal before that is rejected by UIKit, so wait longer there.
const CLOSE_FALLBACK_MS = Platform.OS === "ios" ? 900 : 700;

/**
 * The one bottom sheet every screen uses. The native sheet lives in its own
 * Android window: unmounting it, or navigating, while it is still showing
 * leaves an empty sheet floating over the app. So this always animates the
 * sheet closed first and only then tells the parent (`onClose`) or runs the
 * follow-up action passed to `close(then)`.
 *
 * iOS: the sheet is a SwiftUI `.sheet` (UIKit page sheet). `close()` flips it
 * un-presented and the close callbacks fire from `onDismiss` once the
 * transition is over, so the same "close first, then act" rule holds — and is
 * required there, since UIKit refuses to present over a dismissing sheet.
 * Swipe-down dismissal reports through the same path. Keyboard handling is
 * left to the native sheet (SwiftUI applies the keyboard safe area to sheet
 * content); verify on device for sheets with inputs before adding any
 * KeyboardAvoidingView, which would double-shift if the sheet already moves.
 */
export const Sheet = forwardRef<SheetHandle, SheetProps>(function Sheet(
  { open, onClose, snapPoints, dismissible = true, contentStyle, children },
  ref,
) {
  const C = useColors();
  const native = useRef<BottomSheetMethods>(null);
  const shown = useRef(false);
  const after = useRef<(() => void) | null>(null);
  const fallback = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const finish = useCallback(() => {
    if (fallback.current) clearTimeout(fallback.current);
    fallback.current = null;
    const next = after.current;
    after.current = null;
    if (shown.current) {
      shown.current = false;
      onCloseRef.current();
    }
    next?.();
  }, []);

  const close = useCallback((then?: () => void) => {
    if (then) after.current = then;
    if (!shown.current) return finish();
    native.current?.close();
    // If the native sheet never reports back, don't strand the follow-up.
    if (!fallback.current) fallback.current = setTimeout(finish, CLOSE_FALLBACK_MS);
  }, [finish]);

  useImperativeHandle(ref, () => ({ close }), [close]);

  useEffect(() => {
    if (open && !shown.current) {
      shown.current = true;
      native.current?.present();
    } else if (!open && shown.current) {
      close();
    }
  }, [open, close]);

  useEffect(() => () => { if (fallback.current) clearTimeout(fallback.current); }, []);

  // Stable props: a new backgroundStyle object rebuilds the native sheet's
  // modifier list (iOS) on every parent render.
  const backgroundStyle = useMemo(() => ({ backgroundColor: C.white }), [C.white]);
  const onChange = useCallback((i: number) => { if (i === -1) finish(); }, [finish]);

  return (
    <BottomSheet
      ref={native}
      index={-1}
      snapPoints={snapPoints}
      enablePanDownToClose={dismissible}
      backgroundStyle={backgroundStyle}
      onChange={onChange}
    >
      <BottomSheetView style={contentStyle}>{children}</BottomSheetView>
    </BottomSheet>
  );
});
