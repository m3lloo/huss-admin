import { ArrowDown, ArrowUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { memo, useRef } from "react";
import { SHIRT_COLORS } from "../character/avatar";
import Badge from "../character/Badge";
import Character, { newLive } from "../character/Character";
import { seenLabel } from "../components/Crowd";
import { hop } from "../components/moves";
import { EASE_OUT, Highlight, Skeleton } from "../components/ui";
import type { Person } from "../data/types";
import { type Sort, type View, writeView } from "../logic/list";
import { activityOf, formatCount } from "../logic/stats";
import { ago, formatDay, formatMoment } from "../logic/time";
import { href } from "../router";

const COLUMNS: { sort: Sort; name: string; end?: boolean }[] = [
  { sort: "name", name: "Person" }, { sort: "joined", name: "Joined" }, { sort: "seen", name: "Last opened" }, { sort: "friends", name: "Friends", end: true },
];

const friends = (n: number) => `${formatCount(n)} ${n === 1 ? "friend" : "friends"}`;
const joined = (p: Person, now: Date) => (p.joinedAt ? `Joined ${ago(p.joinedAt, now)}` : "Join date not known");

interface CardProps { person: Person; to: string; q: string; open: boolean; seen: string; fact: string; chosen: boolean }

/** One person as a character card. */
const Card = memo(function Card({ person, to, q, open, seen, fact, chosen }: CardProps) {
  const live = useRef(newLive());
  const stop = useRef(() => {});
  return (
    <motion.li className="card" layout="position" data-open={open || undefined} data-chosen={chosen || undefined} style={{ ["--shirt" as string]: SHIRT_COLORS[person.avatar.shirt] }}
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.32, ease: EASE_OUT }}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") { stop.current(); stop.current = hop([live.current]); } }}>
      <span className="card__stage" aria-hidden="true"><Character config={person.avatar} height={168} live={live} label="" /></span>
      <a id={`row-${person.uid}`} href={to} aria-current={chosen || undefined}><Highlight text={person.name} query={q} /></a>
      <small>@<Highlight text={person.username} query={q} /></small>
      <p className={open ? "open" : undefined}>{seen}</p>
      <p>{fact}</p>
    </motion.li>
  );
});

interface Props { rows: Person[] | null; view: View; now: Date; chosen?: string; sorted: Sort | null; ascending: boolean; onSort: (s: Sort) => void }

export function Cards({ rows, view, now, chosen }: Pick<Props, "rows" | "view" | "now" | "chosen">) {
  const query = writeView(view);
  if (!rows) return <ul className="cards" aria-busy="true">{Array.from({ length: 8 }, (_, i) => <li key={i} className="card"><Skeleton kind="skel--block" height="10.5rem" /><Skeleton width="60%" height="1.25rem" /><Skeleton width="80%" /></li>)}</ul>;
  return (
    <ul className="cards">
      <AnimatePresence mode="popLayout" initial={false}>
        {rows.map((p) => <Card key={p.uid} person={p} to={href(["people", p.uid], query)} q={view.q} open={activityOf(p, now) === "now"} seen={seenLabel(p, now)} fact={view.sort === "friends" ? friends(p.friends) : joined(p, now)} chosen={p.uid === chosen} />)}
      </AnimatePresence>
    </ul>
  );
}

export function Table({ rows, view, now, chosen, sorted, ascending, onSort }: Props) {
  const query = writeView(view);
  return (
    <table className="table table--people" role="table" aria-busy={!rows}>
      <thead role="rowgroup">
        <tr role="row">
          {COLUMNS.map((c) => (
            <th key={c.sort} scope="col" role="columnheader" className={c.end ? "end" : undefined} aria-sort={sorted === c.sort ? (ascending ? "ascending" : "descending") : undefined}>
              <button type="button" onClick={() => onSort(c.sort)}>{c.name}{sorted === c.sort && (ascending ? <ArrowUp size={16} aria-hidden="true" /> : <ArrowDown size={16} aria-hidden="true" />)}</button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows ? rows.map((p) => {
          const open = activityOf(p, now) === "now";
          return (
            <tr key={p.uid} role="row" aria-selected={p.uid === chosen || undefined}>
              <td role="cell">
                <div className="who">
                  <Badge config={p.avatar} size={48} ring={open} label="" />
                  <div className="who__text">
                    <a id={`row-${p.uid}`} href={href(["people", p.uid], query)} aria-current={p.uid === chosen || undefined}><Highlight text={p.name} query={view.q} /></a>
                    <small>@<Highlight text={p.username} query={view.q} /></small>
                  </div>
                </div>
              </td>
              <td role="cell" data-label="Joined" className="num">{p.joinedAt ? formatDay(p.joinedAt) : "Not known"}</td>
              <td role="cell" data-label="Last opened">
                {open ? <span className="open">Open now</span> : p.lastSeen ? <span title={formatMoment(p.lastSeen)}>{ago(p.lastSeen, now)}</span> : <span className="muted">Not shared</span>}
              </td>
              <td role="cell" data-label="Friends" className="num end">{formatCount(p.friends)}</td>
            </tr>
          );
        }) : Array.from({ length: 8 }, (_, i) => (
          <tr key={i} role="row">
            <td role="cell"><div className="who"><Skeleton kind="skel--badge" width="48px" height="48px" /><Skeleton width="9rem" height="2.25rem" /></div></td>
            <td role="cell"><Skeleton width="6rem" /></td><td role="cell"><Skeleton width="6rem" /></td><td role="cell"><Skeleton width="1.5rem" style={{ marginLeft: "auto" }} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
