import { type KeyboardEvent, useState } from "react";
import { type Bucket, ticks } from "../logic/stats";

const people = (n: number) => `${n} new ${n === 1 ? "person" : "people"}`;

/** A column chart you can read by pointer, by arrow keys or as a table. */
export default function Columns({ buckets, label }: { buckets: Bucket[]; label: string }) {
  const [on, setOn] = useState<number | null>(null);
  const steps = ticks(Math.max(...buckets.map((b) => b.count)));
  const top = steps.at(-1)!;
  const last = buckets.length - 1;
  const active = on === null ? null : buckets[on];

  const onKeyDown = (e: KeyboardEvent) => {
    const to = { ArrowLeft: (on ?? last + 1) - 1, ArrowRight: (on ?? -1) + 1, Home: 0, End: last }[e.key];
    if (e.key === "Escape") setOn(null);
    if (to === undefined) return;
    e.preventDefault();
    setOn(Math.max(0, Math.min(last, to)));
  };

  return (
    <>
      <div className="chart" role="group" tabIndex={0} aria-label={`${label}. Use the arrow keys to read each column.`} onKeyDown={onKeyDown} onFocus={(e) => e.target.matches(":focus-visible") && setOn(last)} onBlur={() => setOn(null)} onPointerLeave={(e) => { if (e.pointerType !== "touch") setOn(null); }} onPointerCancel={() => setOn(null)}>
        <div className="chart__plot">
          {steps.map((t) => <div key={t} className="chart__line num" style={{ bottom: `${(t / top) * 100}%` }}><span>{t}</span></div>)}
          <div className="chart__cols">
            {buckets.map((b, i) => (
              <div key={b.start.getTime()} className="chart__col" data-on={on === i || undefined} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}>
                <i style={{ height: `${(b.count / top) * 100}%` }} />
              </div>
            ))}
          </div>
          {active && on !== null && (
            <div className="tip" style={{ left: `${((on + 0.5) / buckets.length) * 100}%`, translate: `${(-on / last) * 100}% 0` }}>
              <b>{people(active.count)}</b>{active.name}
            </div>
          )}
        </div>
        <div className="chart__names" data-dense={buckets.length > 12 || undefined} aria-hidden="true">
          {buckets.map((b, i) => <span key={b.start.getTime()} data-major={(last - i) % Math.ceil(buckets.length / 4) === 0 || undefined}>{b.label}</span>)}
        </div>
        <span className="visually-hidden" role="status">{active && `${active.name}: ${people(active.count)}`}</span>
      </div>
      <details className="numbers">
        <summary>Show as a table</summary>
        <table>
          <thead><tr><th scope="col">When</th><th scope="col">New people</th></tr></thead>
          <tbody>{buckets.map((b) => <tr key={b.start.getTime()}><td>{b.name}</td><td className="num">{b.count}</td></tr>)}</tbody>
        </table>
      </details>
    </>
  );
}
