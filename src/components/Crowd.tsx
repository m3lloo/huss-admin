import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { type AnimationPlaybackControls, animateValue } from "motion/react";
import { type KeyboardEvent, memo, type PointerEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Character, { type Live, newLive } from "../character/Character";
import type { Person } from "../data/types";
import { fromBar, lineUp, placeOf, toBar } from "../logic/crowd";
import { type Activity, activityOf, formatCount } from "../logic/stats";
import { ago } from "../logic/time";
import { href } from "../router";
import { hold, PHONE, textScale, useHeld, useMedia, useWidth, withModifier } from "./hooks";
import { hop, reducedMotion } from "./moves";

/** Drawing characters every frame is the costly part, so only this many move at once. */
const MOVING = 6;
/** Characters kept ready past each edge, so nobody pops up while the line moves. */
const SPARE = 2;
const TURNED_AWAY = Math.PI - 0.5;
const DRAG_STARTS = 6;
/** How long a line that was let go keeps gliding, in ms. */
const GLIDES = 340;

/** Each part leaves out the ones before it, unlike the filters, so it has names of its own. */
const NAMES: Record<Activity, string> = { now: "Open now", day: "Under a day ago", week: "1 to 7 days ago", quiet: "Over a week ago", private: "Not shared" };

const seenShort = (p: Person, now: Date) => (!p.lastSeen ? "Not shared" : activityOf(p, now) === "now" ? "Open now" : ago(p.lastSeen, now));

export function seenLabel(p: Person, now: Date): string {
  if (!p.lastSeen) return "Status not shared";
  return activityOf(p, now) === "now" ? "Open now" : `Opened ${ago(p.lastSeen, now)}`;
}

/** Whatever keeps moving by itself can be stopped. */
export function HoldButton() {
  const held = useHeld();
  const name = held ? "Let people move" : "Hold everyone still";
  if (reducedMotion()) return null;
  return <button type="button" className="btn btn--icon" onClick={() => hold(!held)} aria-label={name} title={name}>{held ? <Play size={20} aria-hidden="true" /> : <Pause size={20} aria-hidden="true" />}</button>;
}

interface StandProps { person: Person; i: number; x: number; step: number; tall: number; activity: Activity; seen: string; moving: boolean; focusable: boolean; join: (i: number, live: Live) => () => void }

/** One person in the line. Drawn again only when something about them changes. */
const Stand = memo(function Stand({ person, i, x, step, tall, activity, seen, moving, focusable, join }: StandProps) {
  const live = useRef(newLive());
  const stop = useRef(() => {});
  useEffect(() => join(i, live.current), [join, i]);
  useEffect(() => () => stop.current(), []);
  const greet = () => { stop.current(); stop.current = hop([live.current]); };
  return (
    <li className="stand" style={{ translate: `${x - step / 2}px`, width: step }}>
      <a href={href(["people", person.uid])} data-i={i} tabIndex={focusable ? 0 : -1} draggable={false} aria-label={`${person.name}. ${seen}`} data-open={activity === "now" || undefined}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") greet(); }} onFocus={(e) => { if (e.target.matches(":focus-visible")) greet(); }}>
        <span className="stand__body" style={{ height: tall }}>
          <Character config={person.avatar} height={tall} animate={moving} live={live} yaw={activity === "private" ? TURNED_AWAY : undefined} label="" />
        </span>
        <b>{person.name}</b>
        <small aria-hidden="true">{seen}</small>
      </a>
    </li>
  );
});

/** Everyone on HUSS in one long line, whoever opened it last at the front. The bar under it is both the map and the share of each part. */
export default function Crowd({ people, now, tall }: { people: Person[]; now: Date; tall: number }) {
  const box = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLElement>(null);
  const width = useWidth(box);
  const phone = useMedia(PHONE);
  const paused = useHeld();
  const [cell, setCell] = useState(0);
  const [at, setAt] = useState(0);
  const [edge, setEdge] = useState<"start" | "middle" | "end">("start");
  const [inView, setInView] = useState("");

  const step = Math.round(tall * (phone ? 0.74 : 0.6) * textScale());
  const line = useMemo(() => lineUp(people, now, step, phone ? 20 : 36), [people, now, step, phone]);
  const [pad, end] = phone ? [8, 8] : [0, 40];
  const still = reducedMotion();

  const lives = useRef(new Map<number, Live>());
  const join = useCallback((i: number, live: Live) => { lives.current.set(i, live); return () => { lives.current.delete(i); }; }, []);

  const sync = useCallback(() => {
    const el = box.current;
    if (!el) return;
    setCell(Math.floor(el.scrollLeft / step));
    const [from, to] = [toBar(line, el.scrollLeft - pad), toBar(line, el.scrollLeft - pad + el.clientWidth)];
    if (thumb.current) thumb.current.style.clipPath = `inset(0 ${(1 - to) * 100}% 0 ${from * 100}% round 2px)`;
    setEdge(el.scrollLeft < 2 ? "start" : el.scrollLeft + el.clientWidth > el.scrollWidth - 2 ? "end" : "middle");
    const [left, right] = [el.scrollLeft - pad + step / 2, el.scrollLeft - pad + el.clientWidth - step / 2];
    setInView(line.stretches.filter((s) => s.x <= right && s.x + s.count * step >= left).map((s) => s.show).join(" "));
  }, [line, step, pad]);
  useLayoutEffect(sync, [sync, width]);

  // A wave runs through the line once, when it first stands there.
  const ready = width > 0 && line.people.length > 0;
  useEffect(() => {
    if (!ready) return;
    let stop = () => {};
    const wait = setTimeout(() => { stop = hop([...lives.current].sort(([a], [b]) => a - b).map(([, live]) => live)); }, 500);
    return () => { clearTimeout(wait); stop(); };
  }, [ready]);

  const first = Math.max(0, cell - SPARE - line.stretches.length), last = cell + Math.ceil(width / step) + SPARE;
  const shown = line.people.slice(first, last + 1).map((person, k) => ({ person, i: first + k, x: placeOf(line, first + k) + pad })).filter(({ x }) => x > (cell - SPARE) * step && x < (last + 1) * step);
  const moving = new Set(paused ? [] : shown.filter(({ person }) => activityOf(person, now) === "now").slice(0, MOVING).map(({ i }) => i));
  const tabStop = shown.some(({ i }) => i === at) ? at : shown.find(({ x }) => x - step / 2 >= cell * step)?.i;

  /** A long way starts close to its end, so there is always someone standing in view. */
  const walk = (to: number, smooth = true) => {
    glide.current?.stop();
    const el = box.current!;
    const left = Math.max(0, Math.min(el.scrollWidth - el.clientWidth, to));
    const way = left - el.scrollLeft, most = width * 1.5;
    if (!smooth || still) el.scrollLeft = left;
    else {
      if (Math.abs(way) > most) el.scrollLeft = left - Math.sign(way) * most;
      el.scrollTo({ left, behavior: "smooth" });
    }
    // Drawn at once: a line that is empty for a moment looks broken.
    flushSync(sync);
  };
  const glide = useRef<AnimationPlaybackControls>(null);
  useEffect(() => () => glide.current?.stop(), []);

  const toFocus = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (toFocus.current === null) return;
    const link = box.current?.querySelector<HTMLElement>(`[data-i="${toFocus.current}"]`);
    if (link) { toFocus.current = null; link.focus({ preventScroll: true }); }
  });
  const onKeyDown = (e: KeyboardEvent) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: line.people.length - 1 }[e.key];
    if (to === undefined || withModifier(e)) return;
    e.preventDefault();
    glide.current?.stop();
    const i = Math.max(0, Math.min(line.people.length - 1, to));
    toFocus.current = i;
    setAt(i);
    const x = placeOf(line, i), el = box.current!;
    if (x - step < el.scrollLeft) walk(x - step, false);
    else if (x + step > el.scrollLeft + el.clientWidth) walk(x + step - el.clientWidth, false);
  };

  /** Drag the line with a mouse; it keeps gliding when let go. Fingers already scroll by themselves. */
  const onPointerDown = (e: PointerEvent) => {
    glide.current?.stop();
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = box.current!;
    const start = e.clientX, from = el.scrollLeft;
    let dragging = false, x = start, time = e.timeStamp, speed = 0;
    const move = (m: globalThis.PointerEvent) => {
      // Let go outside the line, where nothing told us.
      if (!(m.buttons & 1)) return up(m);
      if (!dragging && Math.abs(m.clientX - start) < DRAG_STARTS) return;
      if (!dragging) { dragging = true; el.setPointerCapture(e.pointerId); el.dataset.dragging = "true"; }
      el.scrollLeft = from - (m.clientX - start);
      speed = ((x - m.clientX) / Math.max(1, m.timeStamp - time)) * 1000;
      x = m.clientX; time = m.timeStamp;
    };
    const up = (u: globalThis.PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      delete el.dataset.dragging;
      if (!dragging) return;
      // Letting go over a person must not open them.
      const swallow = (c: MouseEvent) => { c.preventDefault(); c.stopPropagation(); };
      el.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => el.removeEventListener("click", swallow, { capture: true }));
      if (u.timeStamp - time < 60 && !still) glide.current = animateValue({ keyframes: [el.scrollLeft], type: "inertia", velocity: speed, power: GLIDES / 1000, timeConstant: GLIDES, onUpdate: (v: number) => { el.scrollLeft = v; } });
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };

  const scrub = (e: PointerEvent<HTMLElement>) => {
    if (e.buttons !== 1) return;
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId);
    // A press that began somewhere else is only passing by.
    else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const bar = e.currentTarget.getBoundingClientRect();
    walk(fromBar(line, (e.clientX - bar.left) / bar.width) - width / 2, false);
  };

  const page = (way: number) => walk(box.current!.scrollLeft + way * width * 0.8);
  return (
    <>
      <div className="world__tools">
        {line.people.some((p) => activityOf(p, now) === "now") && <HoldButton />}
        {line.width > width && !phone && (
          <>
            <button type="button" className="btn btn--icon" aria-disabled={edge === "start"} aria-label="Back toward the front" title="Back toward the front" onClick={() => page(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>
            <button type="button" className="btn btn--icon" aria-disabled={edge === "end"} aria-label="Further down the line" title="Further down the line" onClick={() => page(1)}><ChevronRight size={20} aria-hidden="true" /></button>
          </>
        )}
      </div>

      <div ref={box} className="line" data-edge={edge} onScroll={sync} onPointerDown={onPointerDown} onKeyDown={onKeyDown} onWheel={() => glide.current?.stop()}>
        <ul aria-label="Everyone, whoever opened HUSS last first. Walk along with the arrow keys." style={{ width: line.width + pad + end }}
          onFocus={(e) => { const i = (e.target as HTMLElement).dataset.i; if (i) setAt(Number(i)); }}>
          {line.stretches.slice(1).map((s) => <li key={s.show} className="line__gap" style={{ translate: `${s.x + pad - line.gap / 2}px` }} aria-hidden="true" />)}
          {shown.map(({ person, i, x }) => (
            <Stand key={person.uid} person={person} i={i} x={x} step={step} tall={tall} activity={activityOf(person, now)} seen={seenShort(person, now)} moving={moving.has(i)} focusable={i === tabStop} join={join} />
          ))}
        </ul>
      </div>

      <div className="map">
        <div className="map__names" role="group" aria-label="Walk to">
          {line.stretches.map((s) => (
            <button key={s.show} type="button" data-part={s.show} data-lit={inView.split(" ").includes(s.show) || undefined} onClick={() => walk(s.first === 0 ? 0 : s.x + pad - line.gap)}>
              <i aria-hidden="true" />{NAMES[s.show]}<b className="num">{formatCount(s.count)}</b>
            </button>
          ))}
        </div>
        <div className="map__bar" aria-hidden="true" onPointerDown={scrub} onPointerMove={scrub}>
          {line.stretches.map((s) => <i key={s.show} data-part={s.show} style={{ flexGrow: s.count }} />)}
          <span ref={thumb} />
        </div>
      </div>
    </>
  );
}
