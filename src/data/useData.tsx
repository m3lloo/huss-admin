import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MINUTE } from "../logic/time";
import { type Backend, type PeopleData, ReadableError, type Release } from "./types";

export interface Load<T> { data: T | null; error: string | null; busy: boolean }

interface Data {
  people: Load<PeopleData>;
  releases: Load<Release[]>;
  now: Date;
  updatedAt: Date | null;
  refresh: () => void;
}

const DataContext = createContext<Data | null>(null);

export function useData(): Data {
  const data = useContext(DataContext);
  if (!data) throw new Error("useData outside DataProvider");
  return data;
}

/** Loads on demand. The old data stays on screen until the new arrives. */
function useLoad<T>(load: () => Promise<T>, last?: () => T | null): [Load<T>, () => Promise<boolean>] {
  const [state, setState] = useState<Load<T>>(() => ({ data: last?.() ?? null, error: null, busy: true }));
  const run = useCallback(async () => {
    setState((s) => ({ ...s, busy: true }));
    try {
      const data = await load();
      setState({ data, error: null, busy: false });
      return true;
    } catch (e) {
      const error = e instanceof ReadableError ? e.message : "Something went wrong. Try again.";
      setState((s) => ({ ...s, error, busy: false }));
      return false;
    }
  }, [load]);
  return [state, run];
}

/** Every reload costs one Firestore read per person, so coming back to the tab only reloads after this long. */
const FRESH_FOR = 5 * MINUTE;

export function DataProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const [people, loadPeople] = useLoad(backend.loadPeople);
  const [releases, loadReleases] = useLoad(backend.loadReleases, backend.lastReleases);
  const [now, setNow] = useState(() => new Date());
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const tried = useRef(0);
  const loading = useRef(false);

  const refresh = useCallback(() => {
    // One at a time: each costs reads, and a second one that fails would hide the answer of the first.
    if (loading.current) return;
    loading.current = true;
    tried.current = Date.now();
    const peopleThere = loadPeople().then((ok) => {
      setNow(new Date());
      if (ok) setUpdatedAt(new Date());
    });
    void Promise.all([loadReleases(), peopleThere]).then(() => { loading.current = false; });
  }, [loadPeople, loadReleases]);

  useEffect(() => {
    refresh();
    const tick = setInterval(() => setNow(new Date()), 30_000);
    const onShow = () => {
      if (document.visibilityState !== "visible") return;
      setNow(new Date());
      if (Date.now() - tried.current > FRESH_FOR) refresh();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => { clearInterval(tick); document.removeEventListener("visibilitychange", onShow); };
  }, [refresh]);

  const value = useMemo(() => ({ people, releases, now, updatedAt, refresh }), [people, releases, now, updatedAt, refresh]);
  return <DataContext value={value}>{children}</DataContext>;
}
