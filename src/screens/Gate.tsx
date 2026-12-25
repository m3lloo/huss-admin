import { Eye, EyeOff } from "lucide-react";
import { animate, motion } from "motion/react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import google from "../assets/google-g.svg";
import { SAMPLE } from "../character/avatar";
import { newLive } from "../character/Character";
import Letters from "../components/Letters";
import { NARROW, PHONE, useMedia, useTitle, useWidth } from "../components/hooks";
import { hop, reducedMotion, shake } from "../components/moves";
import { Button, CopyButton, EASE_OUT } from "../components/ui";
import { type Account, type Backend, ReadableError } from "../data/types";
import { wordWidth } from "../logic/blocks";

type Mood = "calm" | "away" | "no";

/** Who stands on which letter of HUSS, and how they are turned. The first stays on one leg of the H: in the middle she makes it an A. */
const CAST = [{ config: SAMPLE.ines, letter: 0, at: 0.6, yaw: 0.3 }, { config: SAMPLE.you, letter: 2, at: 1.6, yaw: 0.05 }, { config: SAMPLE.theo, letter: 3, at: 1.6, yaw: -0.35 }];

/** 0 when they look at you, 1 when they have their backs turned. */
function useTurnedAway(away: boolean): number {
  const [turn, setTurn] = useState(0);
  const at = useRef(0);
  useEffect(() => {
    const to = away ? 1 : 0;
    const run = animate(at.current, to, { duration: reducedMotion() ? 0 : 0.45, ease: EASE_OUT, onUpdate: (v) => { at.current = v; setTurn(v); } });
    return () => run.stop();
  }, [away]);
  return turn;
}

function Crew({ mood }: { mood: Mood }) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const phone = useMedia(PHONE), narrow = useMedia(NARROW);
  const unit = Math.floor(Math.min(phone ? 20 : narrow ? 30 : Math.min(54, innerHeight * 0.066), (width - 24) / wordWidth("HUSS")));
  const lives = useRef(CAST.map(newLive));
  const turn = useTurnedAway(mood === "away");
  useEffect(() => { if (mood === "no") return shake(lives.current); }, [mood]);
  useEffect(() => {
    let stop = () => {};
    const wait = setTimeout(() => { stop = hop(lives.current); }, 1500);
    return () => { clearTimeout(wait); stop(); };
  }, []);
  return <div ref={box} className="gate__crew">{unit > 0 && <Letters text="HUSS" unit={unit} cast={CAST} lives={lives} turn={turn} />}</div>;
}

/** The screens before you are in: the app's own people on giant letters, and one dark card with the words. */
function Frame({ title, mood = "calm", children }: { title: string; mood?: Mood; children: ReactNode }) {
  useTitle(title);
  return (
    <main className="gate">
      <Crew mood={mood} />
      <motion.div className="gate__card" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE_OUT }}><h1>{title}</h1>{children}</motion.div>
    </main>
  );
}

const message = (e: unknown) => (e instanceof ReadableError ? e.message : "Something went wrong. Try again.");

export function SignIn({ backend }: { backend: Backend }) {
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState<{ email?: string; password?: string }>({});
  const [show, setShow] = useState(false);
  const [secret, setSecret] = useState(false);

  const run = async (way: "google" | "email", work: () => Promise<void>) => {
    setBusy(way);
    setError("");
    try { await work(); } catch (e) { setError(message(e)); }
    setBusy(null);
  };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    const form = e.currentTarget;
    const email = form.email as unknown as HTMLInputElement;
    const password = form.password as unknown as HTMLInputElement;
    const next = {
      email: email.validity.valid ? undefined : "Write it like name@mail.example",
      password: password.value ? undefined : "Type your password",
    };
    setMissing(next);
    if (next.email) return email.focus();
    if (next.password) return password.focus();
    void run("email", () => backend.signInWithEmail(email.value.trim(), password.value));
  };

  return (
    <Frame title="HUSS admin" mood={error ? "no" : secret && !show ? "away" : "calm"}>
      <p>Sign in with the HUSS account that runs the app.</p>
      <Button look="btn--large" busy={busy === "google"} disabled={busy === "email"} onClick={() => run("google", backend.signInWithGoogle)}>
        {busy !== "google" && <img src={google} alt="" width={20} height={20} />}Continue with Google
      </Button>
      <p className="or">or with your email</p>
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" className="input" type="email" inputMode="email" autoComplete="username" required aria-invalid={!!missing.email} aria-describedby="email-help" onInput={() => setMissing((m) => ({ ...m, email: undefined }))} />
          <p id="email-help" className="field__help">{missing.email}</p>
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="field__box">
            <input id="password" name="password" className="input input--end" type={show ? "text" : "password"} autoComplete="current-password" required aria-invalid={!!missing.password} aria-describedby="password-help"
              onFocus={() => { setSecret(true); setError(""); }} onBlur={() => setSecret(false)} onInput={() => setMissing((m) => ({ ...m, password: undefined }))} />
            <button type="button" className="btn btn--icon btn--bare field__end" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow(!show)}>{show ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}</button>
          </div>
          <p id="password-help" className="field__help">{missing.password}</p>
        </div>
        <Button type="submit" look="btn--primary btn--large" busy={busy === "email"} disabled={busy === "google"}>Sign in</Button>
        <p className="field__help" role="alert">{error}</p>
      </form>
    </Frame>
  );
}

export function NoAccess({ account, error, busy, onRetry, onSignOut }: { account: Account; error: string | null; busy: boolean; onRetry: () => void; onSignOut: () => void }) {
  return (
    <Frame title={error ? "Could not check your access" : "This account is not an admin"} mood={busy ? "calm" : "no"}>
      <p>{error ?? `You are signed in as ${account.label}. If you run HUSS, let this account in:`}</p>
      {!error && (
        <ol className="steps">
          <li><span>Copy your account ID.<span className="id">{account.uid}<CopyButton value={account.uid} what="account ID" /></span></span></li>
          <li><span>In the Firebase console, open Firestore and add a collection called <b>admins</b>.</span></li>
          <li><span>Use the ID as the document ID, leave the document empty and save.</span></li>
        </ol>
      )}
      <div className="actions">
        <Button look="btn--primary btn--large" busy={busy} onClick={onRetry}>Check again</Button>
        <Button look="btn--large" onClick={onSignOut}>Sign out</Button>
      </div>
    </Frame>
  );
}

export function Setup() {
  return (
    <Frame title="Connect Firebase first">
      <p>The admin is built, but it does not know your Firebase project yet.</p>
      <ol className="steps">
        <li><span>In the Firebase console, open Project settings and add a <b>web app</b>.</span></li>
        <li><span>Copy its <b>apiKey</b> into <b>src/config.ts</b>.</span></li>
        <li><span>Follow the rest of the steps in <b>README.md</b>.</span></li>
      </ol>
      {import.meta.env.DEV && <div className="actions"><a className="btn btn--primary btn--large" href="?sample">Look around with made-up people</a></div>}
    </Frame>
  );
}
