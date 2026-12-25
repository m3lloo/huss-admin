import { isConfigured } from "../config";
import type { Backend } from "./types";

/** `npm run dev:emulator`: the real code and rules against a Firebase that only exists on this computer. */
export const useEmulator = import.meta.env.DEV && import.meta.env.MODE === "emulator";

/** null when Firebase has not been connected yet. */
export async function openBackend(): Promise<Backend | null> {
  if (import.meta.env.DEV) {
    const mode = new URLSearchParams(location.search).get("sample");
    if (mode !== null) return (await import("./sample")).sampleBackend(mode);
    if (useEmulator) return (await import("./firebase")).firebaseBackend();
  }
  return isConfigured ? (await import("./firebase")).firebaseBackend() : null;
}

export const isSample = import.meta.env.DEV && new URLSearchParams(location.search).has("sample");
