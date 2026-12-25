import { PackageOpen } from "lucide-react";
import Columns from "../components/Columns";
import Crowd from "../components/Crowd";
import { useTitle } from "../components/hooks";
import { Failed, Skeleton, State } from "../components/ui";
import type { PeopleData, Release } from "../data/types";
import { type Load, useData } from "../data/useData";
import { RANGES, type Range, signups, totalDownloads, totals } from "../logic/stats";
import { href, navigate, useRoute } from "../router";

const RANGE_NAMES: Record<Range, [short: string, long: string]> = {
  "14d": ["14 days", "the last 14 days"], "8w": ["8 weeks", "the last 8 weeks"], "12m": ["12 months", "the last 12 months"],
};
const VERSIONS_SHOWN = 8;

const filtered = (show: string) => href(["people"], new URLSearchParams({ show }));

function Lead({ data, releases, now }: { data: PeopleData; releases: Release[] | null; now: Date }) {
  const t = totals(data.people, now);
  const rows: [string, string, number | null][] = [
    ["Have HUSS open now", filtered("now"), t.openNow],
    ["Opened it in the last day", filtered("day"), t.lastDay],
    ["Joined in the last 7 days", filtered("new"), t.joinedThisWeek],
    ["Downloads, updates included", href(["downloads"]), releases && totalDownloads(releases)],
  ];
  return (
    <section className="lead" aria-label="People">
      <div className="lead__text">
        <h1 className="figure"><b>{data.total.toLocaleString("en")}</b> {data.total === 1 ? "person" : "people"} on HUSS</h1>
        <ul className="ledger">
          {rows.map(([label, to, value]) => (
            <li key={label}><a href={to}>{label}<b className="num">{value === null ? <span className="muted">Not loaded</span> : value.toLocaleString("en")}</b></a></li>
          ))}
        </ul>
      </div>
      <Crowd people={data.people} total={data.total} now={now} />
    </section>
  );
}

function LeadSkeleton() {
  return (
    <section className="lead" aria-busy="true" aria-label="People">
      <div className="lead__text">
        <Skeleton width="60%" height="6rem" />
        <div>{[0, 1, 2, 3].map((i) => <Skeleton key={i} height="2.25rem" style={{ marginTop: "var(--space-sm)" }} />)}</div>
      </div>
      <Skeleton kind="skel--scene" height="100%" />
    </section>
  );
}

function Signups({ people, now }: { people: Load<PeopleData>; now: Date }) {
  const { query } = useRoute();
  const range = RANGES.find((r) => r === query.get("range")) ?? "14d";
  const buckets = signups(people.data?.people ?? [], range, now);
  const sum = buckets.reduce((n, b) => n + b.count, 0);
  return (
    <section className="panel" aria-labelledby="signups">
      <div className="panel__head">
        <div>
          <h2 id="signups">Sign-ups</h2>
          {people.data && <p>{sum} new {sum === 1 ? "person" : "people"} in {RANGE_NAMES[range][1]}</p>}
        </div>
        <div className="seg" role="group" aria-label="Period">
          {RANGES.map((r) => <button key={r} type="button" aria-pressed={r === range} onClick={() => navigate(href([], r === "14d" ? undefined : new URLSearchParams({ range: r })), { replace: true })}>{RANGE_NAMES[r][0]}</button>)}
        </div>
      </div>
      {people.data ? <Columns buckets={buckets} label={`Sign-ups in ${RANGE_NAMES[range][1]}`} /> : <Skeleton height="248px" />}
    </section>
  );
}

function Versions({ releases, refresh }: { releases: Load<Release[]>; refresh: () => void }) {
  const all = releases.data ?? [];
  const shown = all.slice(0, VERSIONS_SHOWN);
  const most = Math.max(1, ...all.map((r) => r.downloads));
  return (
    <section className="panel" aria-labelledby="versions">
      <div className="panel__head">
        <div>
          <h2 id="versions">Downloads by version</h2>
          {shown[0] && <p>{all.length > shown.length ? `The newest ${shown.length} of ${all.length} versions` : `${shown[0].version} is the newest`}</p>}
        </div>
        <a className="btn" href={href(["downloads"])}>See all versions</a>
      </div>
      {!releases.data && (releases.error
        ? <Failed message={releases.error} retry={refresh} busy={releases.busy} />
        : <div aria-busy="true">{Array.from({ length: VERSIONS_SHOWN }, (_, i) => <Skeleton key={i} height="1.25rem" style={{ marginBottom: "var(--space-sm)" }} />)}</div>)}
      {releases.data && (shown.length === 0
        ? <State icon={PackageOpen} title="No versions yet">Publish a release on GitHub and its downloads show up here.</State>
        : (
          <ol className="bars">
            {shown.map((r, i) => (
              <li key={r.version}>
                <span className="num">{r.version}</span>
                <span className="meter" aria-hidden="true"><i data-latest={i === 0 || undefined} style={{ width: `${(r.downloads / most) * 100}%` }} /></span>
                <span className="num">{r.downloads}<span className="visually-hidden"> downloads</span></span>
              </li>
            ))}
          </ol>
        ))}
    </section>
  );
}

export default function Overview() {
  useTitle("Overview");
  const { people, releases, now, refresh } = useData();
  if (!people.data && people.error) return <Failed page message={people.error} retry={refresh} busy={people.busy} />;
  return (
    <div data-refreshing={people.busy && people.data !== null}>
      {people.data ? <Lead data={people.data} releases={releases.data} now={now} /> : <LeadSkeleton />}
      <div className="pair">
        <Signups people={people} now={now} />
        <Versions releases={releases} refresh={refresh} />
      </div>
    </div>
  );
}
