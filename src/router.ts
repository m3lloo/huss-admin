import { useSyncExternalStore } from "react";
import { reducedMotion } from "./components/moves";
import type { Filter } from "./logic/list";
import { type Range, RANGES } from "./logic/stats";

/** The address after "#", because GitHub Pages can only serve one real page. */
export interface Route { path: string[]; query: URLSearchParams }

export function parse(hash: string): Route {
  const [path, query = ""] = hash.replace(/^#\/?/, "").split("?");
  return { path: path.split("/").filter(Boolean).map(safeDecode), query: new URLSearchParams(query) };
}

function safeDecode(s: string): string {
  try { return decodeURIComponent(s); } catch { return s; }
}

export function href(path: string[], query?: URLSearchParams): string {
  const q = query?.toString();
  return `#/${path.map(encodeURIComponent).join("/")}${q ? `?${q}` : ""}`;
}

export const filterHref = (show: Filter) => href(["people"], show === "all" ? undefined : new URLSearchParams({ show }));
export const rangeHref = (range: Range) => href([], range === RANGES[0] ? undefined : new URLSearchParams({ range }));

let waiting = "";

/** Called by a part of a page once it is there. Scrolls to it if that is where a link was going. */
export function arrive(id: string): void {
  const el = document.getElementById(id);
  if (waiting !== id || !el) return;
  waiting = "";
  requestAnimationFrame(() => el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" }));
}

const CHANGED = "huss:route";

const isHere = (to: string) => to === (location.hash || "#/");
const isPerson = (to: string) => { const { path } = parse(to); return path[0] === "people" && path.length > 1; };

/** Going to the address you are at, or from one person to the next, adds nothing to Back: it leads to the list, never to someone who was closed. */
export function navigate(to: string, { replace = false } = {}): void {
  if (replace || isHere(to) || (isPerson(location.hash) && isPerson(to))) history.replaceState(history.state, "", to);
  else history.pushState(null, "", to);
  dispatchEvent(new Event(CHANGED));
}

const screenNow = () => parse(location.hash).path[0] ?? "";
let screen: string | null = null;

/** Goes where a link goes: to a `part` of a page, or to its top. A person opens beside the list, which stays where it is. */
export function visit(to: string, part = ""): void {
  waiting = part;
  if (part) arrive(part);
  else if (!isPerson(to) && (parse(to).path[0] ?? "") === screenNow()) scrollTo({ top: 0, behavior: isHere(to) && !reducedMotion() ? "smooth" : "auto" });
  navigate(to);
}

/** Every plain click on a link inside the site is a `visit`. One that opens a new tab stays with the browser and changes nothing here. */
export function followLinks(): () => void {
  const onClick = (e: MouseEvent) => {
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#/"]') : null;
    if (!link || e.defaultPrevented || e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    visit(link.getAttribute("href")!, link.dataset.part);
  };
  addEventListener("click", onClick);
  return () => removeEventListener("click", onClick);
}

/** Another screen starts at its top. Before it is drawn, so whatever is pinned to the window does not seem to move. */
function startAtTop() {
  const next = screenNow();
  if (next !== screen) scrollTo({ top: 0 });
  screen = next;
}

function subscribe(onChange: () => void) {
  screen ??= screenNow();
  const onMove = () => { startAtTop(); onChange(); };
  addEventListener("hashchange", onMove);
  addEventListener("popstate", onMove);
  addEventListener(CHANGED, onMove);
  return () => {
    removeEventListener("hashchange", onMove);
    removeEventListener("popstate", onMove);
    removeEventListener(CHANGED, onMove);
  };
}

export function useRoute(): Route {
  return parse(useSyncExternalStore(subscribe, () => location.hash));
}
