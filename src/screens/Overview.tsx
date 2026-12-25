import { PackageOpen, UserPlus } from "lucide-react";
import { useEffect, useRef } from "react";
import Blocks from "../components/Blocks";
import Columns, { BlockBar, barScale, useLaidBars } from "../components/Columns";
import Crowd from "../components/Crowd";
import { NARROW, PHONE, useMedia, useTitle } from "../components/hooks";
import { Count, Faces, Failed, Segments, Skeleton, State } from "../components/ui";
import { RELEASES_URL } from "../config";
import type { PeopleData, Person, Release } from "../data/types";
import { type Load, useData } from "../data/useData";
import { fitWord } from "../logic/blocks";
import { type Filter, passes } from "../logic/list";
import { activityOf, byRecency, formatCount, RANGE_NAMES, RANGES, signups, totalDownloads } from "../logic/stats";
import { formatDay } from "../logic/time";
import { arrive, filterHref, href, navigate, rangeHref, useRoute } from "../router";

const VERSIONS_SHOWN = 8;
const MOST_BLOCKS = 20;

/** Heights in px: the number, the most room it may take, and the people beside it. */
const SIZES = { phone: { number: 108, widest: 150, tall: 150, lines: 4 }, narrow: { number: 250, widest: 300, tall: 180, lines: 3 }, wide: { number: 330, widest: 480, tall: 208, lines: 2 } };

function useSizes() {
  const phone = useMedia(PHONE), narrow = useMedia(NARROW);
  return SIZES[phone ? "phone" : narrow ? "narrow" : "wide"];
}

function World({ data, now }: { data: PeopleData; now: Date }) {
  const { number, widest, tall } = useSizes();
  const word = String(data.total);
  const open = data.people.some((p) => activityOf(p, now) === "now"), hidden = data.people.some((p) => !p.lastSeen);
  return (
    <section className="world" aria-labelledby="headcount" style={{ ["--tall" as string]: `${tall}px` }}>
      <div className="world__number"><Blocks name="people" text={word} height={fitWord(word, number, widest)} /></div>
      <div className="world__words">
        <h1 id="headcount"><span className="visually-hidden">{formatCount(data.total)} </span>{data.total === 1 ? "person" : "people"} on HUSS</h1>
        {data.people.length > 0 && (
          <p>
            {data.people.length < data.total && `The newest ${formatCount(data.people.length)} of ${formatCount(data.total)} accounts stand here. `}
            Whoever opened HUSS last stands first.{open && " Names on black have it open now."}{hidden && " A turned back means they hide their status."}
          </p>
        )}
      </div>
      {data.people.length > 0 ? <Crowd people={data.people} now={now} tall={tall} /> : (
        <State icon={UserPlus} title="Nobody here yet" action={<a className="btn" href={`${RELEASES_URL}/latest`} target="_blank" rel="noreferrer">Open the download page</a>}>
          People stand here as soon as they make a HUSS account.
        </State>
      )}
    </section>
  );
}

/** As tall as the real thing, so nothing jumps when it arrives. */
export function WorldSkeleton() {
  const { number, widest, tall, lines } = useSizes();
  const height = fitWord("00", number, widest);
  return (
    <section className="world" aria-busy="true" aria-label="People on HUSS" style={{ ["--tall" as string]: `${tall}px` }}>
      <div className="world__number"><Skeleton kind="skel--number" width={`${Math.round(height * 1.4)}px`} height={`${height}px`} /></div>
      <div className="world__words">
        <h1>people on HUSS</h1>
        <p>{Array.from({ length: lines }, (_, i) => <Skeleton key={i} kind="skel--line" width={i === lines - 1 ? "60%" : "100%"} />)}</p>
      </div>
      <div className="line line--waiting">{Array.from({ length: 20 }, (_, i) => <Skeleton key={i} kind="skel--person" />)}</div>
      <div className="map"><Skeleton kind="skel--map" /></div>
    </section>
  );
}

function Figures({ people, releases, now }: { people: Person[] | null; releases: Load<Release[]>; now: Date }) {
  const who = (show: Filter) => people && byRecency(people.filter((p) => passes(p, show, now)), now);
  const rows: { label: string; to: string; who?: Person[] | null; value: number | null }[] = [
    { label: "Have HUSS open now", to: filterHref("now"), who: who("now"), value: who("now")?.length ?? null },
    { label: "Opened it in the last day", to: filterHref("day"), who: who("day"), value: who("day")?.length ?? null },
    { label: "Joined in the last 7 days", to: filterHref("new"), who: who("new"), value: who("new")?.length ?? null },
    { label: "Downloads, updates included", to: href(["downloads"]), value: releases.data && totalDownloads(releases.data) },
  ];
  return (
    <ul className="figures">
      {rows.map(({ label, to, who, value }) => (
        <li key={label}>
          <a href={to}>
            <b className="num">{value !== null ? <Count name={label} value={value} /> : releases.error && who === undefined ? <span className="figures__none">Not loaded</span> : <Skeleton width="4rem" height="1em" />}</b>
            <span>{label}</span>
            {who === null && <Skeleton width="8rem" height="36px" />}
            {who && who.length > 0 && <Faces people={who} />}
            {who === undefined && releases.data?.[0] && <span className="figures__note">{releases.data[0].version} is the newest</span>}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Signups({ people, now }: { people: Load<PeopleData>; now: Date }) {
  const { query } = useRoute();
  const range = RANGES.find((r) => r === query.get("range")) ?? RANGES[0];
  const buckets = signups(people.data?.people ?? [], range, now);
  const sum = buckets.reduce((n, b) => n + b.count, 0);
  // The newest accounts come first, so the last one says how far back the chart knows anything.
  const oldest = people.data && people.data.people.length < people.data.total ? people.data.people.at(-1)?.joinedAt : null;
  const cut = oldest && oldest > buckets[0].start ? oldest : null;
  useEffect(() => arrive("signups"), []);
  return (
    <section id="signups" className="section" aria-labelledby="signups-title">
      <div className="section__head">
        <div>
          <h2 id="signups-title">Sign-ups</h2>
          <p>{people.data ? `${cut ? "At least " : ""}${formatCount(sum)} new ${sum === 1 ? "person" : "people"} in ${RANGE_NAMES[range][1]}` : <Skeleton kind="skel--line" width="14rem" />}</p>
        </div>
        <Segments label="Period" value={range} options={RANGES.map((r) => ({ value: r, name: RANGE_NAMES[r][0] }))} onChange={(r) => navigate(rangeHref(r), { replace: true })} />
      </div>
      {people.data ? <Columns buckets={buckets} label={`Sign-ups in ${RANGE_NAMES[range][1]}`} /> : <Skeleton height="16.75rem" kind="skel--block" />}
      {cut && <p className="chart__unit">Only the newest {formatCount(people.data!.people.length)} accounts are loaded, so whoever joined before {formatDay(cut)} is missing here.</p>}
    </section>
  );
}

function Versions({ releases, refresh }: { releases: Load<Release[]>; refresh: () => void }) {
  const list = useRef<HTMLOListElement>(null);
  const all = releases.data ?? [];
  const shown = all.slice(0, VERSIONS_SHOWN);
  const scale = barScale(shown.map((r) => r.downloads), MOST_BLOCKS);
  useLaidBars(list, shown.length > 0);
  return (
    <section className="section section--split" aria-labelledby="versions">
      <div className="section__head">
        <div>
          <h2 id="versions">Downloads by version</h2>
          {shown[0] && <p>{all.length > shown.length ? `The newest ${shown.length} of ${all.length} versions` : `${shown[0].version} is the newest`}</p>}
        </div>
        <a className="btn" href={href(["downloads"])}>See all versions</a>
      </div>
      {!releases.data && (releases.error
        ? <Failed message={releases.error} retry={refresh} busy={releases.busy} />
        : <div className="bars" aria-busy="true">{Array.from({ length: VERSIONS_SHOWN }, (_, i) => <Skeleton key={i} height="28px" />)}</div>)}
      {releases.data && (shown.length === 0
        ? <State icon={PackageOpen} title="No versions yet">Publish a release on GitHub and its downloads show up here.</State>
        : (
          <ol ref={list} className="bars">
            {shown.map((r, i) => (
              <li key={r.version}>
                <span className="num">{r.version}</span>
                <span className="num">{formatCount(r.downloads)}<span className="visually-hidden"> downloads</span></span>
                <BlockBar value={r.downloads} scale={scale} row={i} latest={i === 0} />
              </li>
            ))}
          </ol>
        ))}
      {scale.unit > 1 && <p className="chart__unit">One block is {formatCount(scale.unit)} downloads.</p>}
    </section>
  );
}

export default function Overview() {
  useTitle("Overview");
  const { people, releases, now, refresh } = useData();
  if (!people.data && people.error) return <div className="container page"><Failed page message={people.error} retry={refresh} busy={people.busy} /></div>;
  return (
    <>
      {people.data ? <World data={people.data} now={now} /> : <WorldSkeleton />}
      <div className="container">
        <Figures people={people.data && people.data.people} releases={releases} now={now} />
        {people.data && people.data.people.length < people.data.total && <p className="chart__unit">People are counted among the newest {formatCount(people.data.people.length)} of {formatCount(people.data.total)} accounts.</p>}
        <Signups people={people} now={now} />
        <Versions releases={releases} refresh={refresh} />
      </div>
    </>
  );
}
