import { FirebaseError, initializeApp } from "firebase/app";
import {
  GoogleAuthProvider, browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth,
  onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, signOut,
} from "firebase/auth";
import { collection, connectFirestoreEmulator, doc, type DocumentData, getCount, getDoc, getDocs, getFirestore, limit, orderBy, query, startAfter, where } from "firebase/firestore/lite";
import { firebaseConfig } from "../config";
import { useEmulator } from "./backend";
import { toPerson } from "./person";
import { fetchReleases, savedReleases } from "./releases";
import { type Backend, type PeopleData, ReadableError } from "./types";

/** Each profile is one read from the free daily quota the app also uses. */
const PEOPLE_LIMIT = 1000;

const NO_MATCH = "That email and password do not match an account.";
const NO_ANSWER = "Could not reach Firestore. Check your connection and try again.";

const MESSAGES: Record<string, string> = {
  "auth/invalid-credential": NO_MATCH,
  // Projects without email enumeration protection answer with these two instead.
  "auth/wrong-password": NO_MATCH,
  "auth/user-not-found": NO_MATCH,
  "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "The Firebase apiKey in src/config.ts is not right. Copy it again from Project settings.",
  "auth/invalid-email": "That email address looks incomplete.",
  "auth/user-disabled": "This account is turned off.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes, then sign in again.",
  "auth/network-request-failed": "Could not reach Google. Check your connection and try again.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this page and try again.",
  "auth/unauthorized-domain": `Firebase does not know this address yet. Add ${location.hostname} under Authentication, Settings, Authorized domains.`,
  "auth/operation-not-allowed": "This way of signing in is turned off in Firebase.",
  "permission-denied": "Firestore refused to show this. Publish the newest firestore.rules, then try again.",
  "resource-exhausted": "Today's free Firestore reads are used up. They reset at midnight Pacific time.",
  "unavailable": NO_ANSWER,
  // The SDK's word for a request that never got an answer.
  "unknown": NO_ANSWER,
};

const CANCELLED = new Set(["auth/popup-closed-by-user", "auth/cancelled-popup-request"]);

async function readable<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (e) {
    const code = e instanceof FirebaseError ? e.code : "";
    console.error("HUSS admin:", code || e);
    throw new ReadableError(MESSAGES[code] ?? "Something went wrong. Try again.");
  }
}

export function firebaseBackend(): Backend {
  const app = initializeApp(useEmulator ? { ...firebaseConfig, apiKey: "emulator", projectId: "demo-huss" } : firebaseConfig);
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    // Given here so phones and Safari prepare the Google window early; opened late, they block it.
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  const db = getFirestore(app);
  if (useEmulator) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  /** Everyone who shares their status. Reads on until an answer is not full, because whoever is left out seems to hide it. */
  async function readPresence(): Promise<Map<string, DocumentData>> {
    const seen = new Map<string, DocumentData>();
    // The rules only answer this question: people who hide their status are never sent.
    const sharing = query(collection(db, "presence"), where("hidden", "==", false), limit(PEOPLE_LIMIT));
    let answer = await getDocs(sharing);
    for (;;) {
      for (const d of answer.docs) seen.set(d.id, d.data());
      if (answer.size < PEOPLE_LIMIT) return seen;
      answer = await getDocs(query(sharing, startAfter(answer.docs.at(-1))));
    }
  }

  async function readPeople(): Promise<PeopleData> {
    const users = collection(db, "users");
    const [profiles, seen] = await Promise.all([getDocs(query(users, orderBy("createdAt", "desc"), limit(PEOPLE_LIMIT))), readPresence()]);
    const people = profiles.docs.map((d) => toPerson(d.id, d.data(), seen.get(d.id)));
    const total = people.length < PEOPLE_LIMIT ? people.length : (await getCount(users)).data().count;
    return { people, total };
  }

  return {
    watchAccount: (onChange) =>
      onAuthStateChanged(auth, (user) => onChange(user && { uid: user.uid, label: user.email ?? user.displayName ?? "Signed in" })),
    async signInWithGoogle() {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await readable(
        signInWithPopup(auth, provider).catch((e: unknown) => {
          if (!(e instanceof FirebaseError && CANCELLED.has(e.code))) throw e;
        }),
      );
    },
    async signInWithEmail(email, password) {
      await readable(signInWithEmailAndPassword(auth, email, password));
    },
    signOut: () => signOut(auth),
    isAdmin: async (uid) => (await readable(getDoc(doc(db, "admins", uid)))).exists(),
    loadPeople: () => readable(readPeople()),
    loadReleases: fetchReleases,
    lastReleases: () => savedReleases()?.releases ?? null,
  };
}
