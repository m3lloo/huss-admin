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

/** Loads on mount and on demand. A refresh keeps the old data on screen until the new arrives. */
function useLoad<T>(load: () => Promise<T>): [Load<T>, () => Promise<boolean>] {
  const [state, setState] = useState<Load<T>>({ data: null, error: null, busy: true });
  const turn = useRef(0);
  const run = useCallback(async () => {
    const mine = ++turn.current;
    setState((s) => ({ ...s, busy: true }));
    try {
      const data = await load();
      if (mine === turn.current) setState({ data, error: null, busy: false });
      return true;
    } catch (e) {
      const error = e instanceof ReadableError ? e.message : "Something went wrong. Try again.";
      if (mine === turn.current) setState((s) => ({ ...s, error, busy: false }));
      return false;
    }
  }, [load]);
  return [state, run];
}

/** Every reload costs one Firestore read per person, so coming back to the tab only reloads after this long. */
const FRESH_FOR = 5 * MINUTE;

export function DataProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const [people, loadPeople] = useLoad(backend.loadPeople);
  const [releases, loadReleases] = useLoad(backend.loadReleases);
  const [now, setNow] = useState(() => new Date());
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const tried = useRef(0);

  const refresh = useCallback(() => {
    tried.current = Date.now();
    void loadReleases();
    void loadPeople().then((ok) => {
      setNow(new Date());
      if (ok) setUpdatedAt(new Date());
    });
  }, [loadPeople, loadReleases]);

  useEffect(() => {
    // Development mode mounts twice; one load is enough.
    if (Date.now() - tried.current > 1000) refresh();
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
