import type { AvatarConfig } from "../character/avatar";

export interface Person {
  uid: string;
  username: string;
  name: string;
  code: string;
  status: string;
  avatar: AvatarConfig;
  friends: number;
  joinedAt: Date | null;
  /** null when they hide their online status, or have not opened a version that reports it. */
  lastSeen: Date | null;
  /** Had HUSS open when this was loaded. Not worked out again later: the clock runs on, but this page hears nothing new. */
  online: boolean;
}

export interface PeopleData {
  people: Person[];
  /** Everyone with an account; larger than `people.length` when the list was cut at the limit. */
  total: number;
}

export interface Release {
  version: string;
  publishedAt: Date | null;
  downloads: number;
  sizeMb: number | null;
  url: string;
}

export interface Account {
  uid: string;
  label: string;
}

export interface Backend {
  watchAccount(onChange: (account: Account | null) => void): () => void;
  signInWithGoogle(): Promise<void>;
  signInWithEmail(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  isAdmin(uid: string): Promise<boolean>;
  loadPeople(): Promise<PeopleData>;
  loadReleases(): Promise<Release[]>;
  /** What `loadReleases` gave last time, to show while it runs or when it fails. */
  lastReleases?(): Release[] | null;
}

/** An error whose message is written for the person reading the screen. */
export class ReadableError extends Error {}
