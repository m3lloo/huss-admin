import { type RefObject, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

export function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const watch = new ResizeObserver(() => setWidth(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return width;
}

export function useMedia(query: string): boolean {
  return useSyncExternalStore((onChange) => {
    const media = matchMedia(query);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, () => matchMedia(query).matches);
}

/** Calls back when a press lands outside `ref`. Not every browser moves the focus on a tap, so blur alone misses some. */
export function usePressOutside(ref: RefObject<HTMLElement | null>, active: boolean, onPress: () => void): void {
  const latest = useRef(onPress);
  useLayoutEffect(() => { latest.current = onPress; });
  useEffect(() => {
    if (!active) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) latest.current(); };
    addEventListener("pointerdown", onDown);
    return () => removeEventListener("pointerdown", onDown);
  }, [ref, active]);
}

/** The same widths as in app.css, in rem, so they follow the browser's text size. */
export const PHONE = "(max-width: 44rem)";
export const NARROW = "(max-width: 64rem)";

/** How much larger than normal the browser's text is set. */
export const textScale = () => Math.max(1, parseFloat(getComputedStyle(document.documentElement).fontSize) / 16);

export const onResize = (tell: () => void) => { addEventListener("resize", tell); return () => removeEventListener("resize", tell); };

const watchNetwork = (cb: () => void) => {
  addEventListener("online", cb);
  addEventListener("offline", cb);
  return () => { removeEventListener("online", cb); removeEventListener("offline", cb); };
};
export const useOnline = () => useSyncExternalStore(watchNetwork, () => navigator.onLine);

let held = false;
const holding = new Set<() => void>();
/** Holds people still on every page, until asked again. */
export function hold(on: boolean): void {
  held = on;
  for (const tell of holding) tell();
}
export const useHeld = () => useSyncExternalStore((tell) => { holding.add(tell); return () => { holding.delete(tell); }; }, () => held);

export function useTitle(title: string): void {
  useEffect(() => { document.title = `${title}, HUSS admin`; }, [title]);
}

/** Alt and an arrow is the browser's Back, so such keys are never ours. */
export const withModifier = (e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean }) => e.altKey || e.ctrlKey || e.metaKey;

export const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && target.matches("input, select, textarea, [role=combobox]");
