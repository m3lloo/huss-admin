import { AnimatePresence, motion } from "motion/react";
import { type CSSProperties, type KeyboardEvent, type RefObject, useLayoutEffect, useRef, useState } from "react";
import Badge from "../character/Badge";
import { blockUnit } from "../logic/blocks";
import { type Bucket, formatCount, ticks } from "../logic/stats";
import { usePressOutside, withModifier } from "./hooks";
import { lay, stack, whenSeen } from "./moves";
import { EASE_OUT } from "./ui";

const MOST_BLOCKS = 12;
const FACES = 4;
const GAP = 12;

const people = (n: number) => `${formatCount(n)} new ${n === 1 ? "person" : "people"}`;
const parts = (blocks: number) => Array.from({ length: Math.ceil(blocks) }, (_, i) => Math.min(1, blocks - i));

/** A column chart built from blocks. Read it by pointer, by arrow keys or as a table. */
export default function Columns({ buckets, label }: { buckets: Bucket[]; label: string }) {
  const chart = useRef<HTMLDivElement>(null);
  const plot = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState<number | null>(null);
  const [lower, setLower] = useState(0);
  const steps = ticks(Math.max(4, ...buckets.map((b) => b.count)));
  const top = steps.at(-1)!;
  const unit = blockUnit(top, MOST_BLOCKS);
  const last = buckets.length - 1;
  const active = on === null ? null : buckets[on];
  usePressOutside(chart, on !== null, () => setOn(null));

  // The bubble stands on its column, but never behind the bar at the top.
  useLayoutEffect(() => {
    if (!tip.current || !active) return;
    const { bottom, height } = plot.current!.getBoundingClientRect();
    const head = bottom - (active.count / top) * height - GAP - tip.current.offsetHeight;
    setLower(Math.max(0, parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) - head));
  }, [active, top]);

  useLayoutEffect(() => whenSeen(chart.current!, [...chart.current!.querySelectorAll<HTMLElement>("[data-row]")], stack), [label]);

  const onKeyDown = (e: KeyboardEvent) => {
    const to = { ArrowLeft: (on ?? last + 1) - 1, ArrowRight: (on ?? -1) + 1, Home: 0, End: last }[e.key];
    if (e.key === "Escape") setOn(null);
    if (to === undefined || withModifier(e)) return;
    e.preventDefault();
    setOn(Math.max(0, Math.min(last, to)));
  };

  return (
    <>
      <div ref={chart} className="chart" role="group" tabIndex={0} aria-label={`${label}. Use the arrow keys to read each column.`} onKeyDown={onKeyDown} onFocus={(e) => e.target.matches(":focus-visible") && setOn(last)} onBlur={() => setOn(null)} onPointerLeave={(e) => { if (e.pointerType !== "touch") setOn(null); }} onPointerCancel={() => setOn(null)}>
        <div ref={plot} className="chart__plot" style={{ "--rows": top / unit } as CSSProperties}>
          {steps.map((t) => <div key={t} className="chart__line num" style={{ bottom: `${(t / top) * 100}%` }}><span>{formatCount(t)}</span></div>)}
          <div className="chart__cols">
            {buckets.map((b, i) => (
              <div key={b.start.getTime()} className="chart__col" data-on={on === i || undefined} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}>
                {parts(b.count / unit).map((part, row) => <i key={row} data-col={i} data-row={row} style={{ "--part": part } as CSSProperties} />)}
              </div>
            ))}
          </div>
          <AnimatePresence>
            {active && on !== null && (
              <motion.div key="tip" ref={tip} className="tip" layout="position" style={{ left: `${((on + 0.5) / buckets.length) * 100}%`, bottom: `calc(${(active.count / top) * 100}% + ${GAP - lower}px)`, translate: `${(-on / last) * 100}% 0` }}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12, layout: { duration: 0.18, ease: EASE_OUT } }}>
                <p><b>{people(active.count)}</b>{active.name}</p>
                {active.count > 0 && (
                  <ul>
                    {active.people.slice(0, FACES).map((p) => <li key={p.uid}><Badge config={p.avatar} size={28} label="" /><span>{p.name}</span></li>)}
                    {active.count > FACES && <li>and {formatCount(active.count - FACES)} more</li>}
                  </ul>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="chart__names" data-dense={buckets.length > 12 || undefined} aria-hidden="true">
          {buckets.map((b, i) => <span key={b.start.getTime()} data-major={(last - i) % Math.ceil(buckets.length / 4) === 0 || undefined}>{b.label}</span>)}
        </div>
        <span className="visually-hidden" role="status">{active && `${active.name}: ${people(active.count)}`}</span>
      </div>
      {unit > 1 && <p className="chart__unit">One block is {formatCount(unit)} people.</p>}
      <details className="numbers">
        <summary>Show as a table</summary>
        <table>
          <thead><tr><th scope="col">When</th><th scope="col">New people</th></tr></thead>
          <tbody>{buckets.map((b) => <tr key={b.start.getTime()}><td>{b.name}</td><td className="num">{formatCount(b.count)}</td></tr>)}</tbody>
        </table>
      </details>
    </>
  );
}

/** How a set of bars shares its blocks: how many downloads one block is, and how many blocks fit in a row. */
export function barScale(values: number[], most: number) {
  const top = Math.max(1, ...values);
  const unit = blockUnit(top, most);
  return { unit, cells: Math.ceil(top / unit) };
}

/** A bar laid from blocks. */
export function BlockBar({ value, scale, row, latest }: { value: number; scale: ReturnType<typeof barScale>; row: number; latest: boolean }) {
  return (
    <span className="blockbar" data-latest={latest || undefined} style={{ "--cells": scale.cells } as CSSProperties} aria-hidden="true">
      {parts(value / scale.unit).map((part, col) => <i key={col} data-col={col} data-row={row} style={{ "--part": part } as CSSProperties} />)}
    </span>
  );
}

/** Lays every bar inside `box` once it is on screen. */
export function useLaidBars(box: RefObject<HTMLElement | null>, ready: boolean) {
  useLayoutEffect(() => {
    const el = box.current;
    if (ready && el) return whenSeen(el, [...el.querySelectorAll<HTMLElement>(".blockbar i")], lay);
  }, [box, ready]);
}
