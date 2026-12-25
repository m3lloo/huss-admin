import { type RefObject, useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";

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

const watchNetwork = (cb: () => void) => {
  addEventListener("online", cb);
  addEventListener("offline", cb);
  return () => { removeEventListener("online", cb); removeEventListener("offline", cb); };
};
export const useOnline = () => useSyncExternalStore(watchNetwork, () => navigator.onLine);

/** On narrow screens a person takes the place of the list. Same width as `.people--open` in app.css. */
export const personFillsScreen = () => matchMedia("(max-width: 72rem)").matches;

export function useTitle(title: string): void {
  useEffect(() => { document.title = `${title}, HUSS admin`; }, [title]);
}
