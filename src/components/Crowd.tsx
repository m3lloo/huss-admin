import { Pause, Play, UserPlus } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import Character from "../character/Character";
import type { Person } from "../data/types";
import { arrange } from "../logic/crowd";
import { activityOf, byRecency } from "../logic/stats";
import { ago } from "../logic/time";
import { href } from "../router";
import { useWidth } from "./hooks";
import { State } from "./ui";

/** Drawing characters every frame is the costly part, so only this many move at once. */
const MOVING = 6;

/** Outside the component, so people are still held when you come back to this page. */
let held = false;

export function seenLabel(p: Person, now: Date): string {
  if (!p.lastSeen) return "Online status not shared";
  return activityOf(p, now) === "now" ? "Open now" : `Opened ${ago(p.lastSeen, now)}`;
}

/** As many people as fit, each as their own character. Front row: opened HUSS most recently. */
export default function Crowd({ people, total, now }: { people: Person[]; total: number; now: Date }) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const [paused, setPaused] = useState(held);
  const order = useMemo(() => byRecency(people, now), [people, now]);
  const { spots, height } = arrange(order.length, width);
  const moving = order.slice(0, spots.length).filter((p) => activityOf(p, now) === "now").slice(0, MOVING);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <figure className="crowd">
      <div className="scene" ref={box} style={{ minHeight: Math.max(height, 300) }}>
        {people.length === 0 && (
          <State icon={UserPlus} title="Nobody here yet" action={<a className="btn" href="https://github.com/m3lloo/huss/releases/latest" target="_blank" rel="noreferrer">Open the download page</a>}>
            People stand here as soon as they make a HUSS account.
          </State>
        )}
        {moving.length > 0 && !still && (
          <button type="button" className="btn btn--icon crowd__pause" onClick={() => { held = !paused; setPaused(held); }} aria-label={paused ? "Let people move" : "Hold everyone still"} title={paused ? "Let people move" : "Hold everyone still"}>
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
          </button>
        )}
        <ul className="crowd__stage" style={{ height }}>
          {width > 0 && spots.map((s, i) => {
            const p = order[i];
            const open = activityOf(p, now) === "now";
            return (
              <li key={p.uid}>
                {/* Back rows are reachable from the People list, so Tab only stops at the front row. */}
                <a className="stand" href={href(["people", p.uid])} tabIndex={s.row === 0 ? undefined : -1} aria-label={`${p.name}. ${seenLabel(p, now)}`} style={{ left: s.x, bottom: s.bottom, zIndex: 3 - s.row }}>
                  <Character config={p.avatar} height={s.height} animate={!paused && moving.includes(p)} yaw={((width / 2 - s.x) / width) * 0.9 || -0.2} label="" />
                  <span className="stand__tag" aria-hidden="true">{p.name}<span>{seenLabel(p, now)}</span></span>
                  {(s.row === 0 || open) && <span className="stand__name" data-open={open || undefined} data-back={s.row > 0 || undefined} style={{ maxWidth: s.room - 8 }} aria-hidden="true">{p.name}</span>}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
      {people.length > 0 && (
        <figcaption>
          {spots.length < total && `${spots.length} of ${total} people. `}The closer to the front, the more recently they opened HUSS.{moving.length > 0 && " Names on bright green have it open now."}
        </figcaption>
      )}
    </figure>
  );
}
