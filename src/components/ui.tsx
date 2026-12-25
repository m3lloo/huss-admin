import { ArrowDown, ArrowUp, Check, ChevronDown, CloudAlert, Copy, LoaderCircle, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ButtonHTMLAttributes, type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Badge from "../character/Badge";
import type { Person } from "../data/types";
import { highlight } from "../logic/search";
import { formatCount } from "../logic/stats";
import { usePressOutside } from "./hooks";
import { count } from "./moves";

/** Settles without overshoot: for anything that shows a state. */
export const GLIDE = { type: "spring", visualDuration: 0.28, bounce: 0 } as const;
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { busy?: boolean; look?: string }

/** While it is busy it ignores presses but is not `disabled`, which would throw away the keyboard focus. */
export function Button({ busy = false, look = "", children, className = "", onClick, ...rest }: ButtonProps) {
  return (
    <button type="button" className={`btn ${look} ${className}`.trim()} aria-busy={busy || undefined} aria-disabled={busy || undefined} onClick={(e) => { if (busy) e.preventDefault(); else onClick?.(e); }} {...rest}>
      {busy && <LoaderCircle className="spin" size={16} aria-hidden="true" />}
      {children}
    </button>
  );
}

/** Says "Copied" on the button itself, where the person is looking. */
export function CopyButton({ value, what }: { value: string; what: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    clearTimeout(timer.current);
    try { await navigator.clipboard.writeText(value); setState("done"); } catch { setState("failed"); }
    timer.current = window.setTimeout(() => setState("idle"), 2000);
  };
  const Icon = state === "done" ? Check : Copy;
  return (
    <button type="button" className="btn btn--small" onClick={copy}>
      <Icon size={16} aria-hidden="true" />
      <span role="status">{state === "done" ? "Copied" : state === "failed" ? "Not copied" : "Copy"}</span>
      <span className="visually-hidden">{what}</span>
    </button>
  );
}

/** `page`: the message is the whole screen, so its title is the main heading. `figure` stands in for the icon. */
export function State({ icon: Icon, title, children, action, page = false, figure }: { icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode; page?: boolean; figure?: ReactNode }) {
  const Title = page ? "h1" : "h2";
  return (
    <div className="state">
      {figure ?? <Icon size={24} aria-hidden="true" />}
      <Title>{title}</Title>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function Failed({ message, retry, busy, page }: { message: string; retry: () => void; busy: boolean; page?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  // When it worked the button goes away, and the page takes the focus instead of nothing.
  useLayoutEffect(() => {
    const el = box.current;
    return () => { if (el?.contains(document.activeElement)) document.getElementById("main")?.focus({ preventScroll: true }); };
  }, []);
  return (
    <div ref={box} role="alert">
      <State page={page} icon={CloudAlert} title="This did not load" action={<Button busy={busy} onClick={retry}>Try again</Button>}>{message}</State>
    </div>
  );
}

export function Skeleton({ width = "100%", height = "1em", kind = "", style }: { width?: string; height?: string; kind?: string; style?: CSSProperties }) {
  return <span className={`skel ${kind}`.trim()} style={{ width, height, ...style }} aria-hidden="true" />;
}

export function Highlight({ text, query }: { text: string; query: string }) {
  return <>{highlight(text, query).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text))}</>;
}

const counted = new Map<string, number>();

/** A number that counts up to its value, and next time only from there. Screen readers only get the value. */
export function Count({ name, value }: { name: string; value: number }) {
  const digits = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = digits.current!;
    return count(counted.get(name) ?? 0, value, (n) => { el.textContent = formatCount(n); counted.set(name, n); });
  }, [name, value]);
  return <><span ref={digits} aria-hidden="true" /><span className="visually-hidden">{formatCount(value)}</span></>;
}

export function Faces({ people, size = 36, most = 5 }: { people: Person[]; size?: number; most?: number }) {
  return (
    <span className="faces" aria-hidden="true">
      {people.slice(0, most).map((p) => <Badge key={p.uid} config={p.avatar} size={size} label="" />)}
    </span>
  );
}

/** A few choices side by side; the marker glides to the chosen one. */
export function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; name: string; icon?: LucideIcon }[]; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(({ value: v, name, icon: Icon }) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
          {v === value && <motion.span className="seg__mark" layoutId={id} layoutDependency={value} transition={GLIDE} />}
          {Icon && <Icon size={16} aria-hidden="true" />}
          <span>{name}</span>
        </button>
      ))}
    </div>
  );
}

/** A dropdown in the page's own look. Focus stays on the button; arrows, letters, Enter and Escape work as in a native one. */
export function Select<T extends string>({ label, name, value, options, onChange }: { label: string; name: string; value: T; options: readonly { value: T; name: string }[]; onChange: (v: T) => void }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<false | "up" | "down">(false);
  const [at, setAt] = useState(0);
  const chosen = Math.max(0, options.findIndex((o) => o.value === value));

  usePressOutside(box, !!open, () => setOpen(false));

  const show = () => {
    const { top, bottom } = button.current!.getBoundingClientRect();
    // What the bars at the top and bottom of the window cover does not count as room.
    const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(document.documentElement);
    const above = top - (parseFloat(scrollPaddingTop) || 0), below = innerHeight - (parseFloat(scrollPaddingBottom) || 0) - bottom;
    setAt(chosen);
    setOpen(below < options.length * 44 + 16 && above > below ? "up" : "down");
  };
  const pick = (i: number) => { setOpen(false); if (i !== chosen) onChange(options[i].value); };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && open) { e.stopPropagation(); return setOpen(false); }
    if (e.ctrlKey || e.metaKey) return;
    const letter = e.key.length === 1 && e.key !== " " ? options.findIndex((o) => o.name.toLowerCase().startsWith(e.key.toLowerCase())) : -1;
    const to = letter >= 0 ? letter : { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: options.length - 1 }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      if (!open) show();
      return setAt(open || letter >= 0 ? Math.max(0, Math.min(options.length - 1, to)) : chosen);
    }
    if (open && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pick(at); }
  };

  return (
    <div ref={box} className="select" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button ref={button} type="button" name={name} className="btn btn--select" role="combobox" aria-haspopup="listbox" aria-expanded={!!open} aria-controls={id} aria-label={`${label}: ${options[chosen].name}`}
        aria-activedescendant={open ? `${id}-${at}` : undefined} onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKeyDown}>
        <span>{options[chosen].name}</span><ChevronDown size={16} aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul id={id} className="select__list" data-up={open === "up" || undefined} role="listbox" aria-label={label}
            initial={{ opacity: 0, y: open === "up" ? 6 : -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.18, ease: EASE_OUT }}>
            {options.map((o, i) => (
              <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={i === chosen} data-at={i === at || undefined} onPointerMove={() => setAt(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(i)}>
                {o.name}{i === chosen && <Check size={16} aria-hidden="true" />}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Turns a sorted list around. `ways` says what each way is called. */
export function Direction({ asc, ways, onChange }: { asc: boolean; ways: readonly [asc: string, desc: string]; onChange: (asc: boolean) => void }) {
  const name = `${ways[asc ? 0 : 1]}. Turn around`;
  return <Button look="btn--icon" aria-label={name} title={name} onClick={() => onChange(!asc)}>{asc ? <ArrowUp size={20} aria-hidden="true" /> : <ArrowDown size={20} aria-hidden="true" />}</Button>;
}
