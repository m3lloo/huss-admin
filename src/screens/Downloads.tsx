import { ExternalLink, PackageOpen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Blocks from "../components/Blocks";
import { BlockBar, barScale, useLaidBars } from "../components/Columns";
import { NARROW, PHONE, useMedia, useTitle } from "../components/hooks";
import { Button, Failed, Skeleton, State } from "../components/ui";
import { RELEASES_URL } from "../config";
import { useData } from "../data/useData";
import { fitWord } from "../logic/blocks";
import { formatCount, totalDownloads } from "../logic/stats";
import { formatDay } from "../logic/time";

const FIRST = 20;
const MOST_BLOCKS = 24;

export default function Downloads() {
  useTitle("Downloads");
  const { releases, refresh } = useData();
  const [all, setAll] = useState(false);
  const phone = useMedia(PHONE), narrow = useMedia(NARROW);
  const table = useRef<HTMLTableElement>(null);
  const list = releases.data ?? [];
  const word = String(totalDownloads(list));
  const scale = barScale(list.map((r) => r.downloads), MOST_BLOCKS);
  useLaidBars(table, list.length > 0);
  // The button is gone after this, so the focus goes on to the first version that was hidden.
  useEffect(() => { if (all) table.current?.querySelectorAll<HTMLElement>("tbody a")[FIRST]?.focus({ preventScroll: true }); }, [all]);
  if (!releases.data && releases.error) return <div className="container page"><Failed page message={releases.error} retry={refresh} busy={releases.busy} /></div>;
  return (
    <div className="container page downloads" data-refreshing={releases.busy && releases.data !== null}>
      <div className="total">
        <div className="total__number">{releases.data ? <Blocks name="downloads" text={word} height={fitWord(word, phone ? 108 : narrow ? 180 : 230, phone ? 260 : 560)} /> : <Skeleton kind="skel--number" />}</div>
        <div className="total__words">
          <h1>{releases.data && <span className="visually-hidden">{formatCount(totalDownloads(list))} </span>}downloads</h1>
          <p>GitHub counts every download of the app, updates included. It does not say who.</p>
          <a className="btn" href={RELEASES_URL} target="_blank" rel="noreferrer">Open releases on GitHub<ExternalLink size={16} aria-hidden="true" /></a>
        </div>
      </div>
      {releases.data && list.length === 0 ? (
        <State icon={PackageOpen} title="No versions yet">Publish a release on GitHub and its downloads show up here.</State>
      ) : (
        <table ref={table} className="table table--releases" role="table" aria-busy={!releases.data}>
          <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Version</th><th scope="col" role="columnheader">Released</th><th scope="col" role="columnheader">Size</th><th scope="col" role="columnheader" colSpan={2}>Downloads</th></tr></thead>
          <tbody role="rowgroup">
            {!releases.data && Array.from({ length: 6 }, (_, i) => <tr key={i} role="row"><td role="cell" colSpan={5}><Skeleton height="2rem" /></td></tr>)}
            {list.slice(0, all ? undefined : FIRST).map((r, i) => (
              <tr key={r.version} role="row" data-latest={i === 0 || undefined}>
                <td role="cell" className="num version"><a href={r.url} target="_blank" rel="noreferrer">{r.version}</a></td>
                <td role="cell" className="num released">{r.publishedAt ? formatDay(r.publishedAt) : "Not known"}{i === 0 && <> <span className="newest">newest</span></>}</td>
                <td role="cell" className="num size">{r.sizeMb === null ? "No file" : `${r.sizeMb}\u00a0MB`}</td>
                <td role="cell" className="num count">{formatCount(r.downloads)}</td>
                <td role="cell" className="grow"><BlockBar value={r.downloads} scale={scale} row={i} latest={i === 0} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {scale.unit > 1 && <p className="chart__unit">One block is {formatCount(scale.unit)} downloads.</p>}
      {!all && list.length > FIRST && <div className="pager"><Button onClick={() => setAll(true)}>Show all {list.length} versions</Button></div>}
    </div>
  );
}
