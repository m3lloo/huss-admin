import { PackageOpen } from "lucide-react";
import { useState } from "react";
import { useTitle } from "../components/hooks";
import { Button, Failed, Skeleton, State } from "../components/ui";
import { GITHUB_REPO } from "../config";
import { useData } from "../data/useData";
import { totalDownloads } from "../logic/stats";
import { formatDay } from "../logic/time";

const FIRST = 20;

export default function Downloads() {
  useTitle("Downloads");
  const { releases, refresh } = useData();
  const [all, setAll] = useState(false);
  const list = releases.data ?? [];
  const most = Math.max(1, ...list.map((r) => r.downloads));
  if (!releases.data && releases.error) return <Failed page message={releases.error} retry={refresh} busy={releases.busy} />;
  return (
    <div className="downloads" data-refreshing={releases.busy && releases.data !== null}>
      <div className="screen__head">
        <div>
          <h1 className="figure">{releases.data ? <b>{totalDownloads(list).toLocaleString("en")}</b> : <Skeleton width="6rem" height="4.5rem" />} downloads</h1>
          <p>GitHub counts every download of the app, updates included. It does not say who.</p>
        </div>
        <a className="btn" href={`https://github.com/${GITHUB_REPO}/releases`} target="_blank" rel="noreferrer">Open releases on GitHub</a>
      </div>
      {releases.data && list.length === 0 ? (
        <State icon={PackageOpen} title="No versions yet">Publish a release on GitHub and its downloads show up here.</State>
      ) : (
        <div className="sideways">
          <table className="table" aria-busy={!releases.data}>
            <thead><tr><th scope="col"><span>Version</span></th><th scope="col"><span>Released</span></th><th scope="col" className="wide"><span>Size</span></th><th scope="col" className="grow" colSpan={2}><span>Downloads</span></th></tr></thead>
            <tbody>
              {!releases.data && Array.from({ length: 6 }, (_, i) => <tr key={i}><td colSpan={5}><Skeleton height="1.5rem" /></td></tr>)}
              {list.slice(0, all ? undefined : FIRST).map((r, i) => (
                <tr key={r.version}>
                  <td className="num"><a href={r.url} target="_blank" rel="noreferrer">{r.version}</a>{i === 0 && <span className="muted newest">newest</span>}</td>
                  <td className="num">{r.publishedAt ? formatDay(r.publishedAt) : "Not known"}</td>
                  <td className="num wide">{r.sizeMb === null ? "No file" : `${r.sizeMb}\u00a0MB`}</td>
                  <td className="grow"><span className="meter" style={{ display: "block" }} aria-hidden="true"><i data-latest={i === 0 || undefined} style={{ width: `${(r.downloads / most) * 100}%` }} /></span></td>
                  <td className="num end">{r.downloads}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!all && list.length > FIRST && <div className="pager"><Button onClick={() => setAll(true)}>Show all {list.length} versions</Button></div>}
    </div>
  );
}
