import { Eye, EyeOff } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import google from "../assets/google-g.svg";
import { SAMPLE } from "../character/avatar";
import Character from "../character/Character";
import { useTitle } from "../components/hooks";
import { Button, CopyButton } from "../components/ui";
import { type Account, type Backend, ReadableError } from "../data/types";

/** The screens before you are in: the words on the left, the app's own characters on the right. */
function Frame({ title, children }: { title: string; children: ReactNode }) {
  useTitle(title);
  const tall = innerWidth < 960 ? Math.min(190, innerWidth / 2.2, innerHeight * 0.26) : Math.min(420, innerWidth / 4.4, innerHeight * 0.5);
  return (
    <main className="gate">
      <div className="gate__form"><h1>{title}</h1>{children}</div>
      <div className="scene" aria-hidden="true">
        <Character config={SAMPLE.ines} height={tall * 0.86} yaw={0.3} label="" />
        <Character config={SAMPLE.you} height={tall} yaw={0} label="" />
        <Character config={SAMPLE.theo} height={tall * 0.86} yaw={-0.3} label="" />
      </div>
    </main>
  );
}

const message = (e: unknown) => (e instanceof ReadableError ? e.message : "Something went wrong. Try again.");

export function SignIn({ backend }: { backend: Backend }) {
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState<{ email?: string; password?: string }>({});
  const [show, setShow] = useState(false);

  const run = async (way: "google" | "email", work: () => Promise<void>) => {
    setBusy(way);
    setError("");
    try { await work(); } catch (e) { setError(message(e)); }
    setBusy(null);
  };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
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
    <Frame title="HUSS admin">
      <p>Sign in with the HUSS account that runs the app.</p>
      <Button look="btn--large" busy={busy === "google"} disabled={busy !== null} onClick={() => run("google", backend.signInWithGoogle)}>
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
            <input id="password" name="password" className="input input--end" type={show ? "text" : "password"} autoComplete="current-password" required aria-invalid={!!missing.password} aria-describedby="password-help" onInput={() => setMissing((m) => ({ ...m, password: undefined }))} />
            <button type="button" className="btn btn--icon btn--bare field__end" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow(!show)}>{show ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}</button>
          </div>
          <p id="password-help" className="field__help">{missing.password}</p>
        </div>
        <Button type="submit" look="btn--primary btn--large" busy={busy === "email"} disabled={busy !== null}>Sign in</Button>
        <p className="field__help" role="alert">{error}</p>
      </form>
    </Frame>
  );
}

export function NoAccess({ account, error, onRetry, onSignOut }: { account: Account; error: string | null; onRetry: () => void; onSignOut: () => void }) {
  return (
    <Frame title={error ? "Could not check your access" : "This account is not an admin"}>
      <p>{error ?? `You are signed in as ${account.label}. If you run HUSS, let this account in:`}</p>
      {!error && (
        <ol className="steps">
          <li><span>Copy your account ID.<span className="id">{account.uid}<CopyButton value={account.uid} what="account ID" /></span></span></li>
          <li><span>In the Firebase console, open Firestore and add a collection called <b>admins</b>.</span></li>
          <li><span>Use the ID as the document ID, leave the document empty and save.</span></li>
        </ol>
      )}
      <div className="actions">
        <Button look="btn--primary btn--large" onClick={onRetry}>Check again</Button>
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
