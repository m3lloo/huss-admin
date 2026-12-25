import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, Search, SearchX, UserPlus, X } from "lucide-react";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import Badge from "../character/Badge";
import { personFillsScreen, useTitle } from "../components/hooks";
import { Button, Failed, Highlight, Skeleton, State } from "../components/ui";
import type { Person } from "../data/types";
import { useData } from "../data/useData";
import { applyView, type Filter, FILTERS, PAGE_SIZES, passes, readView, type Sort, type View, writeView } from "../logic/list";
import { activityOf } from "../logic/stats";
import { ago, formatDay, formatMoment } from "../logic/time";
import { href, navigate, useRoute } from "../router";
import PersonPanel from "./PersonPanel";

const FILTER_NAMES: Record<Filter, string> = {
  all: "Everyone", now: "Open now", day: "Opened last day", week: "Opened last 7 days", quiet: "Away over a week", private: "Not shared", new: "Joined last 7 days",
};
const COLUMNS: { sort: Sort; name: string; end?: boolean }[] = [
  { sort: "name", name: "Person" }, { sort: "joined", name: "Joined" }, { sort: "seen", name: "Last opened" }, { sort: "friends", name: "Friends", end: true },
];

function useSearchShortcut(input: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.matches("input, select, textarea");
      if ((e.key === "/" && !typing) || (e.key === "k" && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        input.current?.select();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [input]);
}

/** On a phone the filters scroll sideways, so the chosen one may be past the edge. `loaded` counts too: the numbers make them wider. */
function useChosenInView(box: RefObject<HTMLDivElement | null>, show: Filter, loaded: boolean, uid?: string) {
  useEffect(() => {
    const row = box.current;
    const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !chosen) return;
    const end = chosen.offsetLeft + chosen.offsetWidth;
    if (chosen.offsetLeft < row.scrollLeft || end > row.scrollLeft + row.clientWidth) row.scrollLeft = chosen.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2;
  }, [box, show, loaded, uid]);
}

function Rows({ rows, view, now, selected }: { rows: Person[]; view: View; now: Date; selected?: string }) {
  const query = writeView(view);
  return rows.map((p) => {
    const open = activityOf(p, now) === "now";
    return (
      <tr key={p.uid} role="row" aria-selected={p.uid === selected || undefined}>
        <td role="cell">
          <div className="who">
            <Badge config={p.avatar} size={40} ring={open} label="" />
            <div className="who__text">
              <a id={`row-${p.uid}`} href={href(["people", p.uid], query)}><Highlight text={p.name} query={view.q} /></a>
              <small>@<Highlight text={p.username} query={view.q} /></small>
            </div>
          </div>
        </td>
        <td role="cell" data-label="Joined" className="num">{p.joinedAt ? formatDay(p.joinedAt) : "Not known"}</td>
        <td role="cell" data-label="Last opened">
          {open ? <span className="open">Open now</span> : p.lastSeen ? <span title={formatMoment(p.lastSeen)}>{ago(p.lastSeen, now)}</span> : <span className="muted">Not shared</span>}
        </td>
        <td role="cell" data-label="Friends" className="num end">{p.friends}</td>
      </tr>
    );
  });
}

function Pager({ view, found, page, pages, onChange }: { view: View; found: number; page: number; pages: number; onChange: (v: Partial<View>) => void }) {
  if (found <= PAGE_SIZES[0]) return null;
  const from = (page - 1) * view.size + 1;
  return (
    <div className="pager">
      <label className="pager__size">Rows
        <span className="select">
          <select value={view.size} onChange={(e) => onChange({ size: Number(e.target.value), page: 1 })}>{PAGE_SIZES.map((s) => <option key={s}>{s}</option>)}</select>
          <ChevronDown size={16} aria-hidden="true" />
        </span>
      </label>
      <div className="pager__move">
        <span className="num">{from} to {Math.min(found, from + view.size - 1)} of {found}</span>
        <Button look="btn--icon" aria-label="Previous page" disabled={page <= 1} onClick={() => onChange({ page: page - 1 })}><ChevronLeft size={20} aria-hidden="true" /></Button>
        <Button look="btn--icon" aria-label="Next page" disabled={page >= pages} onClick={() => onChange({ page: page + 1 })}><ChevronRight size={20} aria-hidden="true" /></Button>
      </div>
    </div>
  );
}

export default function People({ uid }: { uid?: string }) {
  const { people, now, refresh } = useData();
  const route = useRoute();
  const view = readView(route.query);
  const search = useRef<HTMLInputElement>(null);
  const chips = useRef<HTMLDivElement>(null);
  const everyone = useMemo(() => people.data?.people ?? [], [people.data]);
  const person = everyone.find((p) => p.uid === uid);
  useTitle(person?.name ?? "People");
  useSearchShortcut(search);
  useChosenInView(chips, view.show, people.data !== null, uid);

  const change = (v: Partial<View>, path = route.path) => navigate(href(path, writeView({ ...view, page: 1, ...v })), { replace: true });
  const close = () => {
    navigate(href(["people"], writeView(view)));
    requestAnimationFrame(() => {
      const row = document.getElementById(`row-${uid}`);
      row?.focus({ preventScroll: true });
      if (personFillsScreen()) row?.scrollIntoView({ block: "center" });
    });
  };
  const sortBy = (sort: Sort) => change({ sort, asc: view.sort === sort ? !view.asc : sort === "name" });

  if (!people.data && people.error) return <Failed page message={people.error} retry={refresh} busy={people.busy} />;
  const { rows, found, page, pages } = applyView(everyone, view, now);
  const total = people.data?.total ?? 0;
  const sorted = view.sort ?? (view.q.trim() ? null : "joined");
  const ascending = view.sort ? view.asc : false;
  const summary = view.show !== "all" || view.q.trim()
    ? `${view.show === "all" ? "" : `${FILTER_NAMES[view.show]}: `}${found} of ${everyone.length} ${everyone.length === 1 ? "person" : "people"}`
    : everyone.length < total ? `The newest ${everyone.length} of ${total} accounts` : "Everyone who made a HUSS account";

  return (
    <div className={`people${uid ? " people--open" : ""}`}>
      <div className="people__list">
        <div className="screen__head">
          <div>
            <h1>People</h1>
            <p>{people.data ? summary : <Skeleton width="14rem" />}</p>
          </div>
        </div>
        <div className="tools">
          <div className="search" role="search">
            <Search size={20} aria-hidden="true" />
            <input ref={search} className="input" type="search" name="q" autoComplete="off" spellCheck={false} aria-label="Search by name, username or HUSS code" placeholder="Name, username or HUSS code" value={view.q}
              onChange={(e) => change({ q: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") change({ q: "" }); if (e.key === "Enter" && rows[0]) navigate(href(["people", rows[0].uid], writeView(view))); }} />
            {view.q ? <button type="button" className="btn btn--icon btn--bare search__end" aria-label="Clear the search" onClick={() => { change({ q: "" }); search.current?.focus(); }}><X size={20} aria-hidden="true" /></button> : <kbd aria-hidden="true">/</kbd>}
          </div>
          <div ref={chips} className="chips" role="group" aria-label="Show">
            {FILTERS.map((f) => (
              <button key={f} type="button" className="chip" aria-pressed={view.show === f} onClick={() => change({ show: f })}>
                {FILTER_NAMES[f]}{people.data && <span className="num">{everyone.filter((p) => passes(p, f, now)).length}</span>}
              </button>
            ))}
          </div>
          <label className="sortpick">Sort by
            <span className="select">
              <select value={sorted ?? ""} onChange={(e) => change({ sort: e.target.value as Sort, asc: e.target.value === "name" })}>
                {sorted === null && <option value="">Best match</option>}
                <option value="joined">Newest account</option><option value="seen">Last opened</option><option value="friends">Most friends</option><option value="name">Name</option>
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          </label>
        </div>

        <p className="visually-hidden" role="status">{people.data && `${found} ${found === 1 ? "person" : "people"} found`}</p>
        {people.data && found === 0 ? (
          everyone.length === 0
            ? <State icon={UserPlus} title="Nobody here yet">People show up here as soon as they make a HUSS account.</State>
            : <State icon={SearchX} title="No one matches" action={<Button onClick={() => navigate(href(["people"]))}>Clear search and filters</Button>}>Check the spelling, or look at everyone again.</State>
        ) : (
          <table className="table table--links table--people" role="table" aria-busy={!people.data} data-refreshing={people.busy && people.data !== null}>
            <thead role="rowgroup">
              <tr role="row">
                {COLUMNS.map((c) => (
                  <th key={c.sort} scope="col" role="columnheader" className={c.end ? "end" : undefined} aria-sort={sorted === c.sort ? (ascending ? "ascending" : "descending") : undefined}>
                    <button type="button" onClick={() => sortBy(c.sort)}>{c.name}{sorted === c.sort && (ascending ? <ArrowUp size={16} aria-hidden="true" /> : <ArrowDown size={16} aria-hidden="true" />)}</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {people.data ? <Rows rows={rows} view={view} now={now} selected={uid} /> : Array.from({ length: 8 }, (_, i) => (
                <tr key={i} role="row">
                  <td role="cell"><div className="who"><Skeleton kind="skel--badge" width="40px" height="40px" /><Skeleton width="9rem" height="2.25rem" /></div></td>
                  <td role="cell"><Skeleton width="6rem" /></td><td role="cell"><Skeleton width="6rem" /></td><td role="cell"><Skeleton width="1.5rem" style={{ marginLeft: "auto" }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {people.data && <Pager view={view} found={found} page={page} pages={pages} onChange={(v) => { change(v); scrollTo({ top: 0 }); }} />}
      </div>
      {uid && <PersonPanel key={uid} person={person} loading={!people.data} now={now} onClose={close} />}
    </div>
  );
}
