import { ArrowLeft, ChevronLeft, ChevronRight, UserX, X } from "lucide-react";
import { AnimatePresence, motion, useDragControls, useIsPresent } from "motion/react";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { SHIRT_COLORS } from "../character/avatar";
import Character, { newLive } from "../character/Character";
import { HoldButton, seenLabel } from "../components/Crowd";
import { isTyping, onResize, useHeld, withModifier } from "../components/hooks";
import { hop } from "../components/moves";
import { Button, CopyButton, EASE_OUT, Skeleton, State } from "../components/ui";
import { outfit } from "../data/person";
import type { Person } from "../data/types";
import { activityOf, formatCount } from "../logic/stats";
import { ago, formatDay, formatMoment } from "../logic/time";

/** Letting go of the sheet below this, or with this much speed, closes it. */
const CLOSE_AT = 140, CLOSE_SPEED = 600;

/** How tall someone stands: shorter in a low window, so the facts under them stay in view. In steps, so a phone's address bar does not keep changing it. */
function useStature(sheet: boolean): number {
  return useSyncExternalStore(onResize, () => {
    const room = sheet ? innerHeight * 0.92 - 558 : innerHeight - 660;
    return Math.max(112, Math.min(244, Math.floor(room / 12) * 12));
  });
}

function Stage({ person, now, tall }: { person: Person; now: Date; tall: number }) {
  const live = useRef(newLive());
  const held = useHeld();
  useEffect(() => {
    let stop = () => {};
    const wait = setTimeout(() => { stop = hop([live.current]); }, 180);
    return () => { clearTimeout(wait); stop(); };
  }, []);
  return (
    <motion.div className="person__figure" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={{ duration: 0.3, ease: EASE_OUT }}>
      {person.status && <q>{person.status}</q>}
      <Character config={person.avatar} height={tall} animate={activityOf(person, now) === "now" && !held} interactive live={live} label={`${person.name}'s character. ${seenLabel(person, now)}. Drag to turn it.`} />
    </motion.div>
  );
}

function Facts({ person, now }: { person: Person; now: Date }) {
  const open = activityOf(person, now) === "now";
  return (
    <dl className="facts">
      <div><dt>Last opened</dt><dd title={person.lastSeen ? formatMoment(person.lastSeen) : undefined}>{open ? <span className="open">Open now</span> : person.lastSeen ? ago(person.lastSeen, now) : "Not shared"}</dd></div>
      <div><dt>Joined</dt><dd>{person.joinedAt ? formatDay(person.joinedAt) : "Not known"}</dd></div>
      <div><dt>Friends</dt><dd className="num">{formatCount(person.friends)}</dd></div>
      <div><dt>HUSS code</dt><dd className="num">{person.code || "None"}{person.code && <CopyButton value={person.code} what="HUSS code" />}</dd></div>
      <div className="facts__wide"><dt>Wearing</dt><dd><ul>{outfit(person.avatar).map((item) => <li key={item}>{item}</li>)}</ul></dd></div>
      <div className="facts__wide facts__row"><dt>Account ID</dt><dd><CopyButton value={person.uid} what="account ID" /></dd></div>
    </dl>
  );
}

/** `cut`: which accounts are loaded, when that is not all of them. */
interface Props { uid: string; person?: Person; loading: boolean; cut: string | null; now: Date; sheet: boolean; before?: Person; after?: Person; onOpen: (p: Person) => void; onClose: () => void }

/** One person: beside the list on a wide screen, a sheet you can pull down on a smaller one. */
export default function PersonPanel({ uid, person, loading, cut, now, sheet, before, after, onOpen, onClose }: Props) {
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const grip = useDragControls();
  const staying = useIsPresent();
  const tall = useStature(sheet);
  const open = !!person && activityOf(person, now) === "now";

  // The name takes the focus when this opens. After "Next" it stays on the button, and the status line says who this is.
  useEffect(() => {
    if (!panel.current?.contains(document.activeElement)) heading.current?.focus({ preventScroll: true });
    panel.current?.scrollTo({ top: 0 });
  }, [uid, loading]);
  useEffect(() => {
    if (!staying) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isTyping(e.target) || document.querySelector("dialog[open], :popover-open")) return;
      const to = { ArrowLeft: before, ArrowRight: after }[e.key];
      if (e.key === "Escape") onClose();
      else if (to && !withModifier(e)) { e.preventDefault(); onOpen(to); }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });
  // Behind a sheet nothing can be reached or scrolled.
  useEffect(() => {
    if (!sheet || !staying) return;
    const behind = document.querySelectorAll<HTMLElement>(".skip, .top, .dock, .people__controls, .roster");
    behind.forEach((el) => { el.inert = true; });
    document.documentElement.classList.add("is-covered");
    return () => { behind.forEach((el) => { el.inert = false; }); document.documentElement.classList.remove("is-covered"); };
  }, [sheet, staying]);

  const hidden = sheet ? { y: "100%" } : { opacity: 0, x: -20 };
  return (
    <>
      {sheet && <motion.div className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />}
      <motion.aside ref={panel} className={`person${sheet ? " person--sheet" : ""}`} role={sheet ? "dialog" : undefined} aria-modal={sheet || undefined} aria-label={person?.name ?? "Person"}
        initial={hidden} animate={{ opacity: 1, x: 0, y: 0 }} exit={{ ...hidden, transition: { duration: 0.2, ease: [0.7, 0, 0.84, 0] } }} transition={{ duration: 0.36, ease: EASE_OUT }}
        drag={sheet ? "y" : false} dragControls={grip} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 1 }}
        onDragEnd={(_, { offset, velocity }) => { if (offset.y > CLOSE_AT || velocity.y > CLOSE_SPEED) onClose(); }}>
        {sheet && <div className="person__grip" onPointerDown={(e) => grip.start(e)} aria-hidden="true" />}
        <div className="person__bar">
          <Button className="person__back" onClick={onClose}>{sheet ? <X size={16} aria-hidden="true" /> : <ArrowLeft size={16} aria-hidden="true" />}{sheet ? "Close" : "Back to people"}</Button>
          <Button look="btn--icon" aria-disabled={!before} aria-label={before ? `Previous: ${before.name}` : "Previous person"} title="Previous person" onClick={() => before && onOpen(before)}><ChevronLeft size={20} aria-hidden="true" /></Button>
          <Button look="btn--icon" aria-disabled={!after} aria-label={after ? `Next: ${after.name}` : "Next person"} title="Next person" onClick={() => after && onOpen(after)}><ChevronRight size={20} aria-hidden="true" /></Button>
        </div>
        {loading && <div className="person__in" aria-busy="true"><Skeleton height={`calc(${tall}px + 5rem)`} kind="skel--block" /><Skeleton height="2.5rem" width="50%" /><Skeleton height="12rem" kind="skel--block" /></div>}
        {!loading && !person && <State icon={UserX} title="Not in the list" action={<Button onClick={onClose}>See everyone</Button>}>{cut ? `Only ${cut} accounts are listed here. This one is older, was deleted, or the address is wrong.` : "This account was deleted, or the address is wrong."}</State>}
        {person && (
          <div className="person__in">
            <div className="person__stage" style={{ ["--shirt" as string]: SHIRT_COLORS[person.avatar.shirt], ["--tall" as string]: `${tall}px` }} data-open={open || undefined}>
              <AnimatePresence mode="wait" initial={false}><Stage key={uid} person={person} now={now} tall={tall} /></AnimatePresence>
              {open && <HoldButton />}
            </div>
            <div className="person__name">
              <h2 ref={heading} tabIndex={-1}>{person.name}</h2>
              <p className="muted">@{person.username}</p>
              <span className="visually-hidden" role="status">{person.name}</span>
            </div>
            <Facts person={person} now={now} />
          </div>
        )}
        <div className="person__more" aria-hidden="true" />
      </motion.aside>
    </>
  );
}
