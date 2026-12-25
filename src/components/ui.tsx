import { Check, CloudAlert, Copy, LoaderCircle, type LucideIcon } from "lucide-react";
import { type ButtonHTMLAttributes, type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { highlight } from "../logic/search";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { busy?: boolean; look?: string }

export function Button({ busy = false, look = "", children, className = "", ...rest }: ButtonProps) {
  return (
    <button type="button" className={`btn ${look} ${className}`.trim()} aria-busy={busy || undefined} disabled={busy} {...rest}>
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
    setState(await navigator.clipboard.writeText(value).then(() => "done" as const, () => "failed" as const));
    timer.current = window.setTimeout(() => setState("idle"), 2000);
  };
  const Icon = state === "done" ? Check : Copy;
  return (
    <button type="button" className="btn" onClick={copy}>
      <Icon size={16} aria-hidden="true" />
      <span role="status">{state === "done" ? "Copied" : state === "failed" ? "Not copied" : "Copy"}</span>
      <span className="visually-hidden">{what}</span>
    </button>
  );
}

/** `page`: the message is the whole screen, so its title is the main heading. */
export function State({ icon: Icon, title, children, action, page = false }: { icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode; page?: boolean }) {
  const Title = page ? "h1" : "h2";
  return (
    <div className="state">
      <Icon size={24} aria-hidden="true" />
      <Title>{title}</Title>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function Failed({ message, retry, busy, page }: { message: string; retry: () => void; busy: boolean; page?: boolean }) {
  return (
    <div role="alert">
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
