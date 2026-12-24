import type { Insets } from "react-native";

/** Apple HIG / Material minimum touch target, in points. */
export const MIN_TOUCH = 44;

const cache = new Map<string, Insets | undefined>();

/**
 * hitSlop that grows a control's touch area to at least 44×44pt without
 * changing its visual size. NativeWind's native rem is 14px, so `h-9` is only
 * 31.5pt and `h-12` 42pt — compact chrome needs the extra slop.
 * Results are cached so the same object is passed on every render.
 */
export function hitSlopFor(height: number, width = MIN_TOUCH): Insets | undefined {
  const key = `${height}x${width}`;
  if (cache.has(key)) return cache.get(key);
  const v = Math.max(0, Math.ceil((MIN_TOUCH - height) / 2));
  const h = Math.max(0, Math.ceil((MIN_TOUCH - width) / 2));
  const slop = v || h ? { top: v, bottom: v, left: h, right: h } : undefined;
  cache.set(key, slop);
  return slop;
}

/** Cap for text in tight chrome (chips, badges, tab labels, segmented pills). */
export const CHROME_FONT_SCALE = 1.3;

/** Scrim behind centered dialogs. Intentionally theme-independent. */
export const SCRIM = { backgroundColor: "rgba(0, 0, 0, 0.45)" } as const;
