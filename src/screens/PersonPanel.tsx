import { ArrowLeft, UserX, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import Character from "../character/Character";
import { seenLabel } from "../components/Crowd";
import { personFillsScreen } from "../components/hooks";
import { Button, CopyButton, Skeleton, State } from "../components/ui";
import { outfit } from "../data/person";
import type { Person } from "../data/types";
import { activityOf } from "../logic/stats";
import { ago, formatDay, formatMoment } from "../logic/time";

function Details({ person, now }: { person: Person; now: Date }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const open = activityOf(person, now) === "now";
  return (
    <>
      <div className="person__head">
        <h2 ref={heading} tabIndex={-1}>{person.name}</h2>
        <p className="muted">@{person.username}</p>
        {person.status && <q>{person.status}</q>}
      </div>
      <dl className="facts">
        <div><dt>Last opened</dt><dd title={person.lastSeen ? formatMoment(person.lastSeen) : undefined}>{open ? <span className="open">Open now</span> : person.lastSeen ? ago(person.lastSeen, now) : "Not shared"}</dd></div>
        <div><dt>Joined</dt><dd>{person.joinedAt ? formatDay(person.joinedAt) : "Not known"}</dd></div>
        <div><dt>Friends</dt><dd className="num">{person.friends}</dd></div>
        <div><dt>Wearing</dt><dd><ul className="facts__list">{outfit(person.avatar).map((item) => <li key={item}>{item}</li>)}</ul></dd></div>
        <div><dt>HUSS code</dt><dd className="num">{person.code || "None"}{person.code && <CopyButton value={person.code} what="HUSS code" />}</dd></div>
        <div><dt>Account ID</dt><dd><CopyButton value={person.uid} what="account ID" /></dd></div>
      </dl>
    </>
  );
}

export default function PersonPanel({ person, loading, now, onClose }: { person?: Person; loading: boolean; now: Date; onClose: () => void }) {
  useEffect(() => { if (personFillsScreen()) scrollTo({ top: 0 }); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target instanceof HTMLInputElement)) onClose(); };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });
  return (
    <motion.aside className="person" aria-label="Person" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}>
      <Button className="person__back" onClick={onClose}><ArrowLeft size={16} aria-hidden="true" />Back to people</Button>
      {loading && <div aria-busy="true"><Skeleton height="260px" kind="skel--scene" /><Skeleton height="2rem" width="50%" style={{ marginTop: "var(--space-lg)" }} /></div>}
      {!loading && !person && <State icon={UserX} title="Not in the list" action={<Button onClick={onClose}>See everyone</Button>}>This account was deleted, or the address is wrong.</State>}
      {person && (
        <>
          <div className="scene">
            <Character config={person.avatar} height={230} animate={activityOf(person, now) === "now"} interactive label={`${person.name}'s character. ${seenLabel(person, now)}. Drag to turn it.`} />
            <Button look="btn--icon" className="person__close" aria-label="Close" onClick={onClose}><X size={20} aria-hidden="true" /></Button>
          </div>
          <Details person={person} now={now} />
        </>
      )}
    </motion.aside>
  );
}
