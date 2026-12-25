import { Compass } from "lucide-react";
import { motion } from "motion/react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { SAMPLE } from "./character/avatar";
import { newLive } from "./character/Character";
import Letters from "./components/Letters";
import Shell from "./components/Shell";
import { PHONE, useMedia, useTitle } from "./components/hooks";
import { Skeleton, State } from "./components/ui";
import { openBackend } from "./data/backend";
import { type Account, type Backend, ReadableError } from "./data/types";
import { DataProvider } from "./data/useData";
import { followLinks, useRoute } from "./router";
import Downloads from "./screens/Downloads";
import { NoAccess, Setup, SignIn } from "./screens/Gate";
import Overview, { WorldSkeleton } from "./screens/Overview";
import People from "./screens/People";

/** Kept with the account it is about, so the next person to sign in never starts with the last one's access. */
type Access = { uid: string; step: "checking" | "in" } | { uid: string; step: "refused"; error: string | null; again: boolean };

function NotFound() {
  useTitle("Not found");
  const phone = useMedia(PHONE);
  const lives = useRef([newLive()]);
  const figure = <Letters text="404" unit={phone ? 22 : 40} cast={[{ config: SAMPLE.ines, letter: 1, at: 1.6, yaw: 0.35 }]} lives={lives} />;
  return <div className="container page"><State page figure={figure} icon={Compass} title="There is no page here" action={<a className="btn" href="#/">Go to the overview</a>}>The address may be old or mistyped.</State></div>;
}

function Opening() {
  const { path } = useRoute();
  return (
    <>
      <header className="top"><div className="island"><span className="brand"><span className="brand__icon"><img src="./huss-icon.png" alt="" width={36} height={36} /></span><span className="brand__name">HUSS admin</span></span></div></header>
      <main>{path.length === 0 ? <WorldSkeleton /> : <div className="container page" aria-busy="true"><Skeleton width="12rem" height="2.75rem" /><Skeleton height="60dvh" kind="skel--block" style={{ marginTop: "var(--space-lg)" }} /></div>}</main>
    </>
  );
}

/** One screen. It fades in where it stands, so sheets inside it stay pinned to the window. The first one just takes the placeholder's place. */
function Page({ first, children }: { first: boolean; children: ReactNode }) {
  return <motion.div initial={first ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.22 }}>{children}</motion.div>;
}

function Pages({ account, onSignOut }: { account: Account; onSignOut: () => void }) {
  const { path } = useRoute();
  const [screen = "", uid] = path;
  const [opened] = useState(screen);
  const [moved, setMoved] = useState(false);
  if (!moved && screen !== opened) setMoved(true);
  const page = screen === "" ? <Overview /> : screen === "people" ? <People uid={uid} /> : screen === "downloads" ? <Downloads /> : <NotFound />;
  return (
    <Shell current={screen} account={account} onSignOut={onSignOut}>
      <Page key={screen} first={!moved}>{page}</Page>
    </Shell>
  );
}

export default function App() {
  const [backend, setBackend] = useState<Backend | null | undefined>(undefined);
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [access, setAccess] = useState<Access | null>(null);

  useEffect(() => {
    // Thrown while rendering, so the error screen with its reload button shows instead of loading forever.
    openBackend().then(setBackend, (e: unknown) => setBackend(() => { throw e; }));
  }, []);
  useEffect(() => backend?.watchAccount(setAccount), [backend]);
  useEffect(followLinks, []);

  const check = useCallback(async () => {
    // Signing in again is asked again, or the pages would open, close and load everyone twice.
    if (!backend || !account) return setAccess(null);
    const { uid } = account;
    setAccess((a) => (a?.uid === uid && a.step === "refused" ? { ...a, again: true } : { uid, step: "checking" }));
    const answer = await backend.isAdmin(uid).then(
      (admin): Access => (admin ? { uid, step: "in" } : { uid, step: "refused", error: null, again: false }),
      (e: unknown): Access => ({ uid, step: "refused", error: e instanceof ReadableError ? e.message : "Something went wrong. Try again.", again: false }),
    );
    // Someone else may have signed in while this was asked.
    setAccess((a) => (a?.uid === uid ? answer : a));
  }, [backend, account]);
  useEffect(() => { void check(); }, [check]);

  if (backend === null) return <Setup />;
  if (!backend || account === undefined) return <Opening />;
  if (account === null) return <SignIn backend={backend} />;
  if (access?.uid !== account.uid || access.step === "checking") return <Opening />;
  const signOut = () => void backend.signOut();
  if (access.step === "refused") return <NoAccess account={account} error={access.error} busy={access.again} onRetry={check} onSignOut={signOut} />;
  return <DataProvider backend={backend}><Pages account={account} onSignOut={signOut} /></DataProvider>;
}
