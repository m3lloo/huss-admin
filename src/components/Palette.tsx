import { ExternalLink, LogOut, RefreshCw, Search, SearchX, Users, UserPlus, Zap, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { type KeyboardEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Badge from "../character/Badge";
import { RELEASES_URL } from "../config";
import type { Person } from "../data/types";
import { useData } from "../data/useData";
import { applyView, passes, readView } from "../logic/list";
import { fold, tokens } from "../logic/search";
import { byRecency, formatCount } from "../logic/stats";
import { filterHref, href, visit } from "../router";
import { seenLabel } from "./Crowd";
import { TABS } from "./Menus";
import { EASE_OUT, Highlight } from "./ui";

interface Entry { id: string; group: string; name: string; hint?: string; face?: Person; icon?: LucideIcon; run: () => void }

const MOST_PEOPLE = 6;
const LATEST = 4;

/** Finds anyone, and does anything the bar can do, from the keyboard. */
export default function Palette({ onClose, onSignOut }: { onClose: () => void; onSignOut: () => void }) {
  const { people, now, refresh } = useData();
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pressedOutside = useRef(false);
  const [q, setQ] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    // Closing it before it leaves the page hands the focus back to where it was.
    return () => el.close();
  }, []);

  const entries = useMemo((): Entry[] => {
    const everyone = people.data?.people ?? [];
    const found = q.trim() ? applyView(everyone, { ...readView(new URLSearchParams()), q }, now).found.slice(0, MOST_PEOPLE) : byRecency(everyone, now).slice(0, LATEST);
    const number = (show: "now" | "new") => (people.data ? formatCount(everyone.filter((p) => passes(p, show, now)).length) : undefined);
    const commands: Entry[] = [
      ...TABS.map((t): Entry => ({ id: `go-${t.path}`, group: "Go to", name: t.label, icon: t.icon, run: () => visit(`#/${t.path}`) })),
      { id: "show-now", group: "Go to", name: "Everyone who has it open now", hint: number("now"), icon: Zap, run: () => visit(filterHref("now")) },
      { id: "show-new", group: "Go to", name: "Everyone who joined in the last 7 days", hint: number("new"), icon: UserPlus, run: () => visit(filterHref("new")) },
      { id: "refresh", group: "Do", name: "Refresh the numbers", icon: RefreshCw, run: refresh },
      { id: "github", group: "Do", name: "Open releases on GitHub", icon: ExternalLink, run: () => window.open(RELEASES_URL, "_blank", "noreferrer") },
      { id: "out", group: "Do", name: "Sign out", icon: LogOut, run: onSignOut },
    ];
    return [
      ...found.map((p): Entry => ({ id: p.uid, group: q.trim() ? "People" : "Opened HUSS last", name: p.name, hint: seenLabel(p, now), face: p, run: () => visit(href(["people", p.uid])) })),
      ...commands.filter((c) => tokens(q).every((t) => fold(c.name).includes(t))),
    ];
  }, [q, people.data, now, refresh, onSignOut]);

  // By its name, not its place: the people may arrive while someone is choosing.
  const active = Math.max(0, entries.findIndex((e) => e.id === chosen));
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [active, q]);

  const run = (e?: Entry) => {
    if (!e) return;
    // Closed first, so whatever opens next can take the focus.
    dialog.current!.close();
    onClose();
    e.run();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    // Enter also ends a letter that is still being put together.
    if (e.nativeEvent.isComposing) return;
    const to = { ArrowDown: active + 1, ArrowUp: active - 1, PageDown: entries.length - 1, PageUp: 0 }[e.key];
    if (e.key === "Enter") { e.preventDefault(); run(entries[active]); }
    if (to === undefined || !entries.length) return;
    e.preventDefault();
    setChosen(entries[(to + entries.length) % entries.length].id);
  };

  const groups = [...new Set(entries.map((e) => e.group))];
  const loaded = people.data?.people.length ?? 0;
  const advice = loaded < (people.data?.total ?? 0) ? `Only the newest ${formatCount(loaded)} accounts are searched.` : "Check the spelling.";
  return (
    <motion.dialog ref={dialog} className="palette" aria-label="Find someone or do something" onCancel={(e) => { e.preventDefault(); onClose(); }} onPointerDown={(e) => { pressedOutside.current = e.target === dialog.current; }} onClick={(e) => { if (pressedOutside.current && e.target === dialog.current) onClose(); }}
      initial={{ opacity: 0, y: -12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.1 } }} transition={{ duration: 0.2, ease: EASE_OUT }}>
      <div className="palette__field">
        <Search size={20} aria-hidden="true" />
        <input type="text" role="combobox" aria-expanded="true" aria-controls="found" aria-activedescendant={entries[active] && `found-${entries[active].id}`} aria-label="Find a person or a command"
          placeholder="Name, username or code" autoComplete="off" spellCheck={false} enterKeyHint="go" autoFocus value={q} onChange={(e) => { setQ(e.target.value); setChosen(null); }} onKeyDown={onKeyDown} />
        <button type="button" className="btn btn--small" onClick={onClose}>Close</button>
      </div>
      <div ref={list} id="found" className="palette__list" role="listbox" aria-label="Results">
        {groups.map((group, g) => (
          <div key={group} role="group" aria-labelledby={`group-${g}`}>
            <p id={`group-${g}`} className="palette__group" role="presentation">{group}</p>
            {entries.map((e, i) => e.group === group && (
              <div key={e.id} id={`found-${e.id}`} className="palette__row" data-person={e.face && ""} role="option" aria-selected={i === active} onPointerMove={() => setChosen(e.id)} onClick={() => run(e)}>
                {i === active && <motion.span className="palette__mark" layoutId="palette-mark" layoutDependency={active} transition={{ duration: 0.12, ease: EASE_OUT }} />}
                {e.face ? <Badge config={e.face.avatar} size={32} label="" /> : e.icon && <span className="palette__icon"><e.icon size={20} aria-hidden="true" /></span>}
                <span className="palette__name"><Highlight text={e.name} query={q} />{e.face && <small>@<Highlight text={e.face.username} query={q} /></small>}</span>
                {e.hint && <span className="palette__hint">{e.hint}</span>}
              </div>
            ))}
          </div>
        ))}
        {entries.length === 0 && <p className="palette__none"><SearchX size={20} aria-hidden="true" />{people.data ? `Nobody and nothing is called that. ${advice}` : people.error ?? "The people are not here yet. Wait a moment."}</p>}
        {q.trim() && entries.length > 0 && !entries[0].face && people.data && <p className="palette__none"><Users size={20} aria-hidden="true" />No person matches, only what you see above.</p>}
      </div>
      <p className="visually-hidden" role="status">{q.trim() && `${entries.length} ${entries.length === 1 ? "result" : "results"}`}</p>
    </motion.dialog>
  );
}
