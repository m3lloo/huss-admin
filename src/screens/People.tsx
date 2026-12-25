import { ChevronLeft, ChevronRight, LayoutGrid, List, Search, SearchX, UserPlus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { isTyping, NARROW, useMedia, useTitle } from "../components/hooks";
import { reducedMotion } from "../components/moves";
import { Button, Direction, EASE_OUT, Failed, GLIDE, Segments, Select, Skeleton, State } from "../components/ui";
import type { Person } from "../data/types";
import { useData } from "../data/useData";
import { applyView, type Filter, FILTER_NAMES, FILTERS, type Look, LOOKS, PAGE_SIZES, passes, readView, type Sort, type View, writeView } from "../logic/list";
import { formatCount } from "../logic/stats";
import { href, navigate, useRoute } from "../router";
import PersonPanel from "./PersonPanel";
import { Cards, Table } from "./Roster";

const SORT_NAMES: { value: Sort; name: string }[] = [
  { value: "joined", name: "Newest account" }, { value: "seen", name: "Last opened" }, { value: "friends", name: "Most friends" }, { value: "name", name: "Name" },
];
const SORT_WAYS: Record<Sort, readonly [asc: string, desc: string]> = {
  joined: ["Oldest first", "Newest first"], seen: ["Longest ago first", "Latest first"], friends: ["Fewest first", "Most first"], name: ["A to Z", "Z to A"],
};
const LOOK_NAMES: { value: Look; name: string; icon: typeof List }[] = [{ value: "cards", name: "Cards", icon: LayoutGrid }, { value: "table", name: "Table", icon: List }];
const TYPING_PAUSE = 200;

const LOOK_KEY = "huss-admin:look";
/** Cards or table, as this browser showed it last. A browser without storage starts with cards. */
const lastLook = (): Look => { try { return LOOKS.find((l) => l === localStorage.getItem(LOOK_KEY)) ?? "cards"; } catch { return "cards"; } };
const keepLook = (look: Look) => { try { localStorage.setItem(LOOK_KEY, look); } catch { /* It is still in the address. */ } };

/** Keeps what is being typed on screen at once, and hands it on after a short pause. */
function useTyped(value: string, onSettled: (v: string) => void) {
  const [text, setText] = useState(value);
  const [last, setLast] = useState(value);
  const timer = useRef(0);
  const settled = useRef(onSettled);
  useLayoutEffect(() => { settled.current = onSettled; });
  // The address changed: Back, a link or "Clear all" wins over what was still being typed.
  if (value !== last) { setLast(value); setText(value); }
  useEffect(() => () => clearTimeout(timer.current), [value]);
  const type = (v: string, wait = TYPING_PAUSE) => {
    clearTimeout(timer.current);
    setText(v);
    if (wait) timer.current = window.setTimeout(() => settled.current(v), wait); else onSettled(v);
  };
  return [text, type, () => clearTimeout(timer.current)] as const;
}

function SearchBox({ value, onChange, onEnter }: { value: string; onChange: (q: string) => void; onEnter: (q: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [text, type, forget] = useTyped(value, onChange);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || isTyping(e.target) || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      input.current?.select();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="search" role="search">
      <Search size={20} aria-hidden="true" />
      <input ref={input} className="input" type="search" name="q" autoComplete="off" spellCheck={false} enterKeyHint="search" aria-label="Search by name, username or HUSS code" placeholder="Name, username or code" value={text}
        onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape" && text) { e.preventDefault(); type("", 0); } if (e.key === "Enter" && !e.nativeEvent.isComposing) { forget(); onEnter(text); } }} />
      {text ? <button type="button" className="btn btn--icon btn--bare search__end" aria-label="Clear the search" onClick={() => { type("", 0); input.current?.focus(); }}><X size={20} aria-hidden="true" /></button> : <kbd aria-hidden="true">/</kbd>}
    </div>
  );
}

function Filters({ everyone, loaded, show, now, onChange }: { everyone: Person[]; loaded: boolean; show: Filter; now: Date; onChange: (f: Filter) => void }) {
  const row = useRef<HTMLDivElement>(null);
  // On a phone the filters scroll sideways, so the chosen one may be past the edge.
  useEffect(() => {
    const box = row.current, chosen = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!box || !chosen || box.scrollWidth <= box.clientWidth) return;
    box.scrollLeft = chosen.offsetLeft - (box.clientWidth - chosen.offsetWidth) / 2;
  }, [show, loaded]);
  return (
    <div ref={row} className="filters" role="group" aria-label="Show">
      {FILTERS.map((f) => {
        const count = everyone.filter((p) => passes(p, f, now)).length;
        return (
          <button key={f} type="button" aria-pressed={show === f} onClick={() => onChange(f)}>
            {show === f && <motion.span className="filters__mark" layoutId="filter" layoutDependency={show} transition={GLIDE} />}
            <span>{FILTER_NAMES[f]}</span>
            {loaded && <b className="num">{formatCount(count)}</b>}
          </button>
        );
      })}
    </div>
  );
}

function Pager({ view, found, page, pages, onChange }: { view: View; found: number; page: number; pages: number; onChange: (v: Partial<View>) => void }) {
  if (found <= PAGE_SIZES[0]) return null;
  const from = (page - 1) * view.size + 1;
  return (
    <div className="pager">
      <div className="pager__size"><span>On one page</span><Select label="On one page" name="size" value={String(view.size)} options={PAGE_SIZES.map((s) => ({ value: String(s), name: String(s) }))} onChange={(s) => onChange({ size: Number(s), page: 1 })} /></div>
      <div className="pager__move">
        <span className="num">{formatCount(from)} to {formatCount(Math.min(found, from + view.size - 1))} of {formatCount(found)}</span>
        <Button look="btn--icon" aria-label="Previous page" aria-disabled={page <= 1 || undefined} onClick={() => { if (page > 1) onChange({ page: page - 1 }); }}><ChevronLeft size={20} aria-hidden="true" /></Button>
        <Button look="btn--icon" aria-label="Next page" aria-disabled={page >= pages || undefined} onClick={() => { if (page < pages) onChange({ page: page + 1 }); }}><ChevronRight size={20} aria-hidden="true" /></Button>
      </div>
    </div>
  );
}

export default function People({ uid }: { uid?: string }) {
  const { people, now, refresh } = useData();
  const route = useRoute();
  const [look, setLook] = useState(lastLook);
  const view = readView(route.query, look);
  const sheet = useMedia(NARROW);
  const top = useRef<HTMLElement>(null);
  const everyone = useMemo(() => people.data?.people ?? [], [people.data]);
  const person = everyone.find((p) => p.uid === uid);
  useTitle(person?.name ?? "People");

  const change = (v: Partial<View>) => {
    // Another list starts at its beginning. Before it changes, so nothing slides past while the page gets shorter.
    if (top.current && top.current.getBoundingClientRect().top < 0) top.current.scrollIntoView();
    navigate(href(route.path, writeView({ ...view, page: 1, ...v })), { replace: true });
  };
  // The button that asks for this goes away with it, so the list takes the focus.
  const widen = (v: Partial<View>) => { change(v); top.current?.focus({ preventScroll: true }); };
  const openFirst = (q: string) => {
    const next = { ...view, q, page: 1 };
    const [match] = applyView(everyone, next, now).rows;
    navigate(href(match ? ["people", match.uid] : route.path, writeView(next)), { replace: !match });
  };
  // A person remembers the list they were opened from, so closing them can go back there and Back does not open them again.
  const list = href(["people"], writeView(view));
  const last = useRef<{ uid?: string; list: string } | null>(null);
  useEffect(() => {
    const before = last.current;
    last.current = { uid, list };
    if (!before || before.uid === uid) return;
    if (uid !== undefined) {
      if (before.uid === undefined) history.replaceState({ list: before.list }, "");
      else document.getElementById(`row-${uid}`)?.closest("li, tr")?.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
      return;
    }
    // The row may still sit behind the closing sheet, so the focus follows a moment later.
    const wait = setTimeout(() => {
      const row = document.getElementById(`row-${before.uid}`);
      (row ?? top.current)?.focus({ preventScroll: true });
      const box = row?.getBoundingClientRect();
      if (box && (box.top < 96 || box.bottom > innerHeight - 96)) row?.scrollIntoView({ block: "center" });
    }, 60);
    return () => clearTimeout(wait);
  }, [uid, list]);
  const close = () => {
    if ((history.state as { list?: string } | null)?.list === list) history.back();
    else navigate(list, { replace: true });
  };
  const sortBy = (sort: Sort) => change({ sort, asc: view.sort === sort ? !view.asc : sort === "name" });

  if (!people.data && people.error) return <div className="container page"><Failed page message={people.error} retry={refresh} busy={people.busy} /></div>;
  const { rows, found, page, pages } = applyView(everyone, view, now);
  const total = people.data?.total ?? 0;
  const cut = everyone.length < total ? `the newest ${formatCount(everyone.length)}` : null;
  const sorted = view.sort ?? (view.q.trim() ? null : "joined");
  const ascending = view.sort ? view.asc : false;
  const narrowed = view.show !== "all" || view.q.trim() !== "";
  const summary = narrowed
    ? `${formatCount(found.length)} of ${cut ?? formatCount(everyone.length)} ${everyone.length === 1 ? "person" : "people"}`
    : cut ? `The newest ${formatCount(everyone.length)} of ${formatCount(total)} accounts` : "Everyone who made a HUSS account";
  const place = person ? found.indexOf(person) : -1;
  // On to the page the next person is on, so the list keeps showing who is open.
  const goOn = (p: Person) => navigate(href(["people", p.uid], writeView({ ...view, page: Math.floor(found.indexOf(p) / view.size) + 1 })), { replace: true });

  return (
    <div className="container page people" data-chosen={uid !== undefined || undefined}>
      <div className="people__side">
        {!sheet && uid !== undefined && <h1 className="visually-hidden">People</h1>}
        <AnimatePresence mode="popLayout" initial={false}>
          {(sheet || uid === undefined) && (
            <motion.div key="controls" className="people__controls" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.3, ease: EASE_OUT }}>
              <div className="page__head">
                <h1>People</h1>
                <p>{people.data ? summary : <Skeleton width="14rem" />}</p>
              </div>
              <SearchBox value={view.q} onChange={(q) => change({ q })} onEnter={openFirst} />
              <Filters everyone={everyone} loaded={people.data !== null} show={view.show} now={now} onChange={(show) => change({ show })} />
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {uid !== undefined && <PersonPanel key="person" uid={uid} person={person} loading={!people.data} cut={cut} now={now} sheet={sheet} before={found[place - 1]} after={place >= 0 ? found[place + 1] : undefined} onOpen={goOn} onClose={close} />}
        </AnimatePresence>
      </div>

      <section ref={top} className="roster" tabIndex={-1} aria-label="The list" data-refreshing={people.busy && people.data !== null}>
        <div className="roster__tools">
          <div className="roster__sort">
            <span>Sort by</span>
            <Select<Sort | ""> label="Sort by" name="sort" value={sorted ?? ""} options={view.q.trim() ? [{ value: "", name: "Best match" }, ...SORT_NAMES] : SORT_NAMES} onChange={(s) => change(s ? { sort: s, asc: s === "name" } : { sort: null })} />
            {sorted && <Direction asc={ascending} ways={SORT_WAYS[sorted]} onChange={(asc) => change({ sort: sorted, asc })} />}
          </div>
          <Segments label="Show as" value={view.look} options={LOOK_NAMES} onChange={(look) => { keepLook(look); setLook(look); change({ look, page: view.page }); }} />
        </div>

        <AnimatePresence initial={false}>
          {narrowed && (
            <motion.div className="applied" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={{ duration: 0.2, ease: EASE_OUT }}>
              {view.q.trim() && <button type="button" className="chip" aria-label={`Remove the search for ${view.q}`} onClick={() => widen({ q: "" })}><span>“{view.q.trim()}”</span><X size={16} aria-hidden="true" /></button>}
              {view.show !== "all" && <button type="button" className="chip" aria-label={`Remove the filter ${FILTER_NAMES[view.show]}`} onClick={() => widen({ show: "all" })}><span>{FILTER_NAMES[view.show]}</span><X size={16} aria-hidden="true" /></button>}
              <button type="button" className="chip chip--clear" onClick={() => widen({ q: "", show: "all" })}>Clear all</button>
            </motion.div>
          )}
        </AnimatePresence>

        <p className="visually-hidden" role="status">{people.data && `${formatCount(found.length)} ${found.length === 1 ? "person" : "people"} found`}</p>
        {people.data && found.length === 0 ? (
          everyone.length === 0
            ? <State icon={UserPlus} title="Nobody here yet">People show up here as soon as they make a HUSS account.</State>
            : <State icon={SearchX} title="No one matches" action={<Button onClick={() => widen({ q: "", show: "all" })}>Clear search and filters</Button>}>{cut && `Only ${cut} accounts are listed here. `}Check the spelling, or look at everyone again.</State>
        ) : view.look === "table"
          ? <Table rows={people.data && rows} view={view} now={now} chosen={uid} sorted={sorted} ascending={ascending} onSort={sortBy} />
          : <Cards rows={people.data && rows} view={view} now={now} chosen={uid} />}
        {people.data && <Pager view={view} found={found.length} page={page} pages={pages} onChange={change} />}
      </section>
    </div>
  );
}
