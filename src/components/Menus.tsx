import { ChartColumn, ChevronDown, Download, ExternalLink, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import Badge from "../character/Badge";
import { RELEASES_URL } from "../config";
import { type Load, useData } from "../data/useData";
import { FILTER_NAMES, FILTERS, passes } from "../logic/list";
import { formatCount, RANGE_NAMES, RANGES, signups, totalDownloads } from "../logic/stats";
import { ago } from "../logic/time";
import { filterHref, href, rangeHref } from "../router";
import { usePressOutside } from "./hooks";
import { EASE_OUT, GLIDE, Skeleton } from "./ui";

export const TABS = [
  { path: "", label: "Overview", icon: ChartColumn },
  { path: "people", label: "People", icon: Users },
  { path: "downloads", label: "Downloads", icon: Download },
] as const;
type Tab = (typeof TABS)[number]["path"];

/** In rem, so a menu can be placed inside the bar before it is drawn. */
const WIDTHS: Record<Tab, number> = { "": 21, people: 35, downloads: 21 };
/** Waits, so brushing past the bar opens nothing and a crooked path to the menu does not close it. */
const OPEN_AFTER = 130, SWITCH_AFTER = 60, CLOSE_AFTER = 220;
/** A click this soon after the mouse opened a menu was meant to open it, not to close it. */
const MEANT_TO_OPEN = 500;

/** Stands where a menu's list would be, as long as there is nothing to list. `tall` is the height of one row in px. */
function Nothing({ load, rows, tall, none }: { load: Load<unknown>; rows: number; tall: number; none: string }) {
  if (load.data === null && !load.error) return <div className="drop__wait" style={{ gridAutoRows: tall }} aria-busy="true">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} height="2.25rem" />)}</div>;
  return <p className="drop__none">{load.data === null ? "Not loaded" : none}</p>;
}

function PeriodMenu() {
  const { people, now } = useData();
  return (
    <>
      <h2>Sign-ups</h2>
      <ul>
        {RANGES.map((r) => {
          const buckets = signups(people.data?.people ?? [], r, now);
          const most = Math.max(1, ...buckets.map((b) => b.count));
          return (
            <li key={r}>
              <a className="drop__row" href={rangeHref(r)} data-part="signups">
                {RANGE_NAMES[r][0]}
                {people.data && <span className="spark" aria-hidden="true">{buckets.map((b) => <i key={b.start.getTime()} style={{ scale: `1 ${Math.max(0.06, b.count / most)}` }} />)}</span>}
                {people.data && <b className="num">{formatCount(buckets.reduce((n, b) => n + b.count, 0))}</b>}
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function PeopleMenu() {
  const { people, now } = useData();
  const everyone = people.data?.people ?? [];
  return (
    <div className="drop__pair">
      <div>
        <h2>Show</h2>
        <ul>
          {FILTERS.map((f) => (
            <li key={f}><a className="drop__row" href={filterHref(f)}>{FILTER_NAMES[f]}{people.data && <b className="num">{formatCount(everyone.filter((p) => passes(p, f, now)).length)}</b>}</a></li>
          ))}
        </ul>
      </div>
      <div>
        <h2>Newest accounts</h2>
        {everyone.length === 0 && <Nothing load={people} rows={5} tall={52} none="Nobody here yet" />}
        <ul>
          {everyone.slice(0, 5).map((p) => (
            <li key={p.uid}>
              <a className="drop__row drop__row--face" href={href(["people", p.uid])}>
                <Badge config={p.avatar} size={36} label="" />
                <span className="drop__two"><b>{p.name}</b><small>{p.joinedAt ? `Joined ${ago(p.joinedAt, now)}` : "Join date not known"}</small></span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function DownloadsMenu() {
  const { releases, now } = useData();
  return (
    <>
      <h2>Newest versions</h2>
      {!releases.data?.length && <Nothing load={releases} rows={4} tall={44} none="No versions yet" />}
      <ul>
        {(releases.data ?? []).slice(0, 4).map((r) => (
          <li key={r.version}>
            <a className="drop__row" href={r.url} target="_blank" rel="noreferrer">
              <span className="drop__two"><b className="num">{r.version}</b><small>{r.publishedAt ? `Released ${ago(r.publishedAt, now)}` : "Release date not known"}</small></span>
              <b className="num">{formatCount(r.downloads)}<span className="visually-hidden"> downloads</span></b>
            </a>
          </li>
        ))}
        <li><a className="drop__row drop__row--out" href={RELEASES_URL} target="_blank" rel="noreferrer">Open releases on GitHub<ExternalLink size={16} aria-hidden="true" /></a></li>
      </ul>
    </>
  );
}

const MENUS: Record<Tab, () => ReactNode> = { "": PeriodMenu, people: PeopleMenu, downloads: DownloadsMenu };

/** The tabs of the top bar. Each is a link with its own menu, and one menu turns into the next. */
export default function Menus({ current }: { current: string }) {
  const { people, releases } = useData();
  const counts: Record<Tab, number | null | undefined> = { "": undefined, people: people.data?.total ?? (people.error ? undefined : null), downloads: releases.data ? totalDownloads(releases.data) : releases.error ? undefined : null };
  const nav = useRef<HTMLElement>(null);
  const drop = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const byKey = useRef(false);
  const openedAt = useRef(0);
  const [open, setOpen] = useState<Tab | null>(null);
  const [near, setNear] = useState<Tab | null>(null);
  const [place, setPlace] = useState({ left: 0, width: 0, way: 1 });

  const show = (tab: Tab | null) => {
    clearTimeout(timer.current);
    if (tab !== null && nav.current) {
      const bar = nav.current.closest(".island")!.getBoundingClientRect();
      const item = nav.current.querySelector(`[data-tab="${tab}"]`)!.getBoundingClientRect();
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const width = Math.min(WIDTHS[tab] * rem, bar.width);
      const order = TABS.map((t) => t.path as Tab);
      if (open === null) openedAt.current = performance.now();
      setPlace({ width, left: Math.max(0, Math.min(bar.width - width, item.left - bar.left + item.width / 2 - width / 2)), way: open !== null && order.indexOf(tab) < order.indexOf(open) ? -1 : 1 });
    }
    setOpen(tab);
  };
  const soon = (tab: Tab | null) => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => show(tab), tab === null ? CLOSE_AFTER : open === null ? OPEN_AFTER : SWITCH_AFTER);
  };

  useEffect(() => () => clearTimeout(timer.current), []);
  usePressOutside(nav, open !== null, () => show(null));
  useEffect(() => {
    if (open === null) return;
    const close = () => { clearTimeout(timer.current); setOpen(null); };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Only the menu closes, not the person behind it.
      e.preventDefault();
      if (drop.current?.contains(document.activeElement)) nav.current?.querySelector<HTMLElement>(`[data-tab="${open}"] button`)?.focus();
      close();
    };
    addEventListener("keydown", onKey, true);
    addEventListener("resize", close);
    return () => { removeEventListener("keydown", onKey, true); removeEventListener("resize", close); };
  }, [open]);
  // The menu before it is still there while it slides out, so links are only looked for in the one that is open.
  const linksOf = (tab: Tab) => [...(drop.current?.querySelectorAll<HTMLElement>(`[data-menu="${tab}"] a`) ?? [])];
  // Opened from the keyboard: go straight to its first link.
  useEffect(() => { if (open !== null && byKey.current) linksOf(open)[0]?.focus(); }, [open]);

  const more = (tab: Tab) => nav.current?.querySelector<HTMLElement>(`[data-tab="${tab}"] button`);
  const onKeyDown = (e: KeyboardEvent) => {
    if (open === null) return;
    const links = linksOf(open);
    const at = links.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: links.length - 1 }[e.key];
    if (e.key === "Tab" && e.shiftKey && at === 0) { e.preventDefault(); more(open)?.focus(); }
    else if (to !== undefined && at >= 0) { e.preventDefault(); links[(to + links.length) % links.length]?.focus(); }
  };

  const Menu = open === null ? null : MENUS[open];
  return (
    <nav ref={nav} className="tabs" aria-label="Main" onKeyDown={onKeyDown}
      onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={(e) => { if (e.pointerType === "mouse") { setNear(null); soon(null); } }}
      onBlur={(e) => { if (open !== null && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) show(null); }}>
      <ul className="tabs__row">
        {TABS.map(({ path, label }) => (
          <li key={path} data-tab={path} className="tab" onPointerEnter={(e) => { if (e.pointerType === "mouse") { setNear(path); byKey.current = false; soon(path); } }}>
            {(near ?? open) === path && <motion.span className="tab__near" layoutId="tab-near" layoutDependency={near ?? open} transition={GLIDE} />}
            <a href={`#/${path}`} aria-current={current === path ? "page" : undefined} onClick={() => show(null)}>
              {label}{counts[path] !== undefined && <span className="tab__count num">{counts[path] !== null && formatCount(counts[path])}</span>}
            </a>
            <button type="button" aria-expanded={open === path} aria-controls="menu" aria-label={`More from ${label}`}
              onClick={(e) => { byKey.current = e.detail === 0; if (open !== path) show(path); else if (performance.now() - openedAt.current > MEANT_TO_OPEN) show(null); }}>
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            {current === path && <motion.span className="tab__here" layoutId="tab-here" layoutDependency={current} transition={GLIDE} />}
          </li>
        ))}
      </ul>
      <AnimatePresence>
        {Menu && (
          <motion.div ref={drop} id="menu" className="drop" layout style={{ left: place.left, width: place.width, borderRadius: 20 }}
            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
            transition={{ duration: 0.22, ease: EASE_OUT, layout: GLIDE }} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) show(null); }}>
            <AnimatePresence mode="popLayout" initial={false} custom={place.way}>
              <motion.div key={open} data-menu={open} className="drop__in" layout="position" custom={place.way} style={{ width: place.width }}
                variants={{ enter: (way: number) => ({ opacity: 0, x: way * 40 }), here: { opacity: 1, x: 0 }, leave: (way: number) => ({ opacity: 0, x: way * -40 }) }}
                initial="enter" animate="here" exit="leave" transition={{ duration: 0.24, ease: EASE_OUT, layout: { duration: 0 } }}>
                <Menu />
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}

/** The same tabs at the bottom of a phone, in reach of a thumb. */
export function Dock({ current }: { current: string }) {
  return (
    <nav className="dock" aria-label="Main">
      {TABS.map(({ path, label, icon: Icon }) => (
        <a key={path} href={`#/${path}`} aria-current={current === path ? "page" : undefined}>
          {current === path && <motion.span className="dock__here" layoutId="dock-here" layoutDependency={current} transition={GLIDE} />}
          <Icon size={20} aria-hidden="true" />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}
