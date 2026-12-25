import { LogOut, RefreshCw, Search, UserRound, WifiOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import Badge from "../character/Badge";
import { isSample } from "../data/backend";
import type { Account } from "../data/types";
import { useData } from "../data/useData";
import { ago, formatMoment } from "../logic/time";
import { href } from "../router";
import { isTyping, useOnline } from "./hooks";
import Menus, { Dock } from "./Menus";
import { shout } from "./moves";
import Palette from "./Palette";
import { EASE_OUT } from "./ui";

const MODIFIER = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";

/** The HUSS icon. It calls out when fresh numbers have arrived. */
function Brand({ updatedAt }: { updatedAt: Date | null }) {
  const rings = useRef<HTMLSpanElement>(null);
  const seen = useRef(updatedAt);
  useEffect(() => {
    const first = seen.current === null;
    seen.current = updatedAt;
    if (!first && updatedAt) return shout([...rings.current!.children]);
  }, [updatedAt]);
  return (
    <a className="brand" href="#/" aria-label="HUSS admin, overview">
      <span className="brand__icon"><span ref={rings} aria-hidden="true"><i /><i /></span><img src="./huss-icon.png" alt="" width={36} height={36} /></span>
      <span className="brand__name">HUSS admin</span>
    </a>
  );
}

function AccountMenu({ account, onSignOut }: { account: Account; onSignOut: () => void }) {
  const { people, now, updatedAt } = useData();
  const menu = useRef<HTMLDivElement>(null);
  const me = people.data?.people.find((p) => p.uid === account.uid);
  return (
    <>
      <button type="button" className="me" popoverTarget="account" aria-label="Your account" title="Your account">
        {me ? <Badge config={me.avatar} size={40} label="" /> : <span className="me__letter" aria-hidden="true">{account.label.trim()[0]?.toUpperCase()}</span>}
      </button>
      <div ref={menu} id="account" className="menu" popover="auto">
        <p><span className="muted">Signed in as</span><br />{account.label}</p>
        {updatedAt && <p className="menu__time muted">Updated {ago(updatedAt, now)}</p>}
        {me && <a className="btn" href={href(["people", me.uid])} onClick={() => menu.current?.hidePopover()}><UserRound size={16} aria-hidden="true" />See your character</a>}
        <button type="button" className="btn" onClick={onSignOut}><LogOut size={16} aria-hidden="true" />Sign out</button>
      </div>
    </>
  );
}

function Notices() {
  const { people, releases, now, updatedAt } = useData();
  const online = useOnline();
  const notices: { id: string; role?: string; text: ReactNode }[] = [];
  if (isSample) notices.push({ id: "sample", text: "These are made-up people, for looking around. Remove ?sample from the address to leave." });
  if (!online) notices.push({ id: "offline", role: "status", text: <><WifiOff size={16} aria-hidden="true" />You are offline. The numbers may be old.</> });
  if (online && people.data && people.error) notices.push({ id: "people", role: "alert", text: `Could not refresh, so these are the numbers from ${updatedAt ? ago(updatedAt, now) : "before"}. ${people.error}` });
  if (online && releases.data && releases.error) notices.push({ id: "releases", role: "alert", text: `Could not refresh the downloads, so those counts may be old. ${releases.error}` });
  return (
    <AnimatePresence initial={false}>
      {notices.map(({ id, role, text }) => (
        <motion.p key={id} className="notice" role={role} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.22, ease: EASE_OUT }}>{text}</motion.p>
      ))}
    </AnimatePresence>
  );
}

export default function Shell({ current, account, onSignOut, children }: { current: string; account: Account; onSignOut: () => void; children: ReactNode }) {
  const { people, releases, now, updatedAt, refresh } = useData();
  const [finding, setFinding] = useState(false);
  const busy = people.busy || releases.busy;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const find = e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
      // "/" goes to the search on the page, so this is only for when there is none in reach.
      const slash = e.key === "/" && !isTyping(e.target) && !document.querySelector("dialog[open], .people__controls:not([inert])");
      if (!find && !slash) return;
      e.preventDefault();
      setFinding((on) => !on);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
      <header className="top">
        <div className="island">
          <Brand updatedAt={updatedAt} />
          <Menus current={current} />
          <div className="island__tools">
            <button type="button" className="find" aria-label="Find someone" aria-keyshortcuts="Control+K Meta+K" title="Find someone" onClick={() => setFinding(true)}>
              <Search size={20} aria-hidden="true" /><span>Find someone</span><kbd aria-hidden="true">{MODIFIER}&nbsp;K</kbd>
            </button>
            <button type="button" className="sync" onClick={refresh} aria-disabled={busy || undefined} aria-busy={busy || undefined} aria-label="Refresh the numbers" title={updatedAt ? `Refresh the numbers. Last updated ${formatMoment(updatedAt)}` : "Refresh the numbers"}>
              <RefreshCw className={busy ? "spin" : undefined} size={20} aria-hidden="true" />
              {updatedAt && <span aria-hidden="true">{ago(updatedAt, now)}</span>}
            </button>
            <AccountMenu account={account} onSignOut={onSignOut} />
          </div>
        </div>
      </header>
      <div className="notices container"><Notices /></div>
      <main id="main" tabIndex={-1}>{children}</main>
      <Dock current={current} />
      <AnimatePresence>{finding && <Palette onClose={() => setFinding(false)} onSignOut={onSignOut} />}</AnimatePresence>
    </>
  );
}
