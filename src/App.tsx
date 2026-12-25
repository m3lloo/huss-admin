import { Compass } from "lucide-react";
import { motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import Shell from "./components/Shell";
import { useTitle } from "./components/hooks";
import { Skeleton, State } from "./components/ui";
import { openBackend } from "./data/backend";
import { type Account, type Backend, ReadableError } from "./data/types";
import { DataProvider } from "./data/useData";
import { useRoute } from "./router";
import Downloads from "./screens/Downloads";
import { NoAccess, Setup, SignIn } from "./screens/Gate";
import Overview from "./screens/Overview";
import People from "./screens/People";

/** Kept with the account it is about, so the next person to sign in never starts with the last one's access. */
type Access = { uid: string; step: "checking" | "in" } | { uid: string; step: "refused"; error: string | null };

function NotFound() {
  useTitle("Not found");
  return <State page icon={Compass} title="There is no page here" action={<a className="btn" href="#/">Go to the overview</a>}>The address may be old or mistyped.</State>;
}

function Opening() {
  return (
    <div className="container" aria-busy="true" style={{ paddingBlock: "var(--space-xl)" }}>
      <Skeleton width="12rem" height="2rem" style={{ marginBottom: "var(--space-xl)" }} />
      <Skeleton kind="skel--scene" />
    </div>
  );
}

function Pages({ account, onSignOut }: { account: Account; onSignOut: () => void }) {
  const { path } = useRoute();
  const [screen = "", uid] = path;
  const page = screen === "" ? <Overview /> : screen === "people" ? <People uid={uid} /> : screen === "downloads" ? <Downloads /> : <NotFound />;
  useEffect(() => { scrollTo({ top: 0 }); }, [screen]);
  return (
    <Shell current={screen} account={account} onSignOut={onSignOut}>
      <motion.div key={screen} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}>{page}</motion.div>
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

  const check = useCallback(async () => {
    if (!backend || !account) return;
    const { uid } = account;
    setAccess({ uid, step: "checking" });
    try {
      setAccess((await backend.isAdmin(uid)) ? { uid, step: "in" } : { uid, step: "refused", error: null });
    } catch (e) {
      setAccess({ uid, step: "refused", error: e instanceof ReadableError ? e.message : "Something went wrong. Try again." });
    }
  }, [backend, account]);
  useEffect(() => { void check(); }, [check]);

  if (backend === null) return <Setup />;
  if (!backend || account === undefined) return <Opening />;
  if (account === null) return <SignIn backend={backend} />;
  if (access?.uid !== account.uid || access.step === "checking") return <Opening />;
  const signOut = () => void backend.signOut();
  if (access.step === "refused") return <NoAccess account={account} error={access.error} onRetry={check} onSignOut={signOut} />;
  return <DataProvider backend={backend}><Pages account={account} onSignOut={signOut} /></DataProvider>;
}
