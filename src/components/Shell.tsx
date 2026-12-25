import { ChartColumn, CircleUser, Download, LogOut, RefreshCw, Users, WifiOff } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { isSample } from "../data/backend";
import type { Account } from "../data/types";
import { useData } from "../data/useData";
import { ago, formatMoment } from "../logic/time";
import { useOnline } from "./hooks";

const TABS = [
  { path: "", label: "Overview", icon: ChartColumn },
  { path: "people", label: "People", icon: Users },
  { path: "downloads", label: "Downloads", icon: Download },
] as const;

function Tabs({ current, place }: { current: string; place: "bar" | "foot" }) {
  return TABS.map(({ path, label, icon: Icon }) => (
    <a key={path} className="tab" href={`#/${path}`} aria-current={current === path ? "page" : undefined}>
      {current === path && <motion.span className="tab__pill" layoutId={`pill-${place}`} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }} />}
      <Icon size={place === "foot" ? 20 : 16} aria-hidden="true" />
      <span>{label}</span>
    </a>
  ));
}

export default function Shell({ current, account, onSignOut, children }: { current: string; account: Account; onSignOut: () => void; children: ReactNode }) {
  const { people, releases, now, updatedAt, refresh } = useData();
  const online = useOnline();
  const busy = people.busy || releases.busy;
  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
      <header className="bar">
        <div className="container bar__in">
          <a className="brand" href="#/" aria-label="HUSS admin, overview">
            <img src="./huss-icon.png" alt="" width={32} height={32} />
            <span>HUSS admin</span>
          </a>
          <nav className="tabs" aria-label="Main"><Tabs current={current} place="bar" /></nav>
          <div className="bar__tools">
            {updatedAt && <span className="bar__time" title={formatMoment(updatedAt)}>Updated {ago(updatedAt, now)}</span>}
            <button type="button" className="btn btn--icon btn--bare" onClick={refresh} disabled={busy} aria-label="Refresh the numbers" title="Refresh the numbers">
              <RefreshCw className={busy ? "spin" : undefined} size={20} aria-hidden="true" />
            </button>
            <button type="button" className="btn btn--icon btn--bare" popoverTarget="account" aria-label="Your account" title="Your account">
              <CircleUser size={20} aria-hidden="true" />
            </button>
            <div id="account" className="menu" popover="auto">
              <p><span className="muted">Signed in as</span><br />{account.label}</p>
              {updatedAt && <p className="menu__time muted">Updated {ago(updatedAt, now)}</p>}
              <button type="button" className="btn" onClick={onSignOut}><LogOut size={16} aria-hidden="true" />Sign out</button>
            </div>
          </div>
        </div>
      </header>
      <main id="main" className="container" tabIndex={-1}>
        {isSample && <p className="notice">These are made-up people, for looking around. Remove ?sample from the address to leave.</p>}
        {!online && <p className="notice" role="status"><WifiOff size={16} aria-hidden="true" />You are offline. The numbers may be old.</p>}
        {online && people.data && people.error && <p className="notice" role="alert">Could not refresh, so these are the numbers from {updatedAt ? ago(updatedAt, now) : "before"}. {people.error}</p>}
        {online && releases.data && releases.error && <p className="notice" role="alert">Could not refresh the downloads, so those counts may be old. {releases.error}</p>}
        {children}
      </main>
      <nav className="tabbar" aria-label="Main"><Tabs current={current} place="foot" /></nav>
    </>
  );
}
