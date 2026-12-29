/** Product rules for a share link. */
export const MAX_DOWNLOADERS = 5;
export const MAX_PASSWORD_ATTEMPTS = 5;
export const MIN_PASSWORD_LENGTH = 6;

export const EXPIRY_OPTIONS = [
  { key: "1h", label: "1 hour", ms: 60 * 60 * 1000 },
  { key: "24h", label: "24 hours", ms: 24 * 60 * 60 * 1000 },
  { key: "7d", label: "7 days", ms: 7 * 24 * 60 * 60 * 1000 },
] as const;
export type ExpiryKey = (typeof EXPIRY_OPTIONS)[number]["key"];

export type AttemptState = { failed: number; unlocked: boolean };
export const INITIAL_ATTEMPTS: AttemptState = { failed: 0, unlocked: false };

export function isLocked(state: AttemptState): boolean {
  return state.failed >= MAX_PASSWORD_ATTEMPTS;
}

export function attemptsRemaining(state: AttemptState): number {
  return Math.max(0, MAX_PASSWORD_ATTEMPTS - state.failed);
}

/** A locked link stays locked, even if the right password is entered afterwards. */
export function registerAttempt(state: AttemptState, correct: boolean): AttemptState {
  if (isLocked(state) || state.unlocked) return state;
  return correct ? { ...state, unlocked: true } : { ...state, failed: state.failed + 1 };
}

export function canAcceptDownloader(used: number): boolean {
  return used < MAX_DOWNLOADERS;
}

export type Strength = { score: 0 | 1 | 2 | 3; label: string };

export function passwordStrength(pw: string): Strength {
  if (pw.length === 0) return { score: 0, label: "" };
  if (pw.length < MIN_PASSWORD_LENGTH) return { score: 0, label: "Too short" };
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (pw.length >= 12 && kinds >= 3) return { score: 3, label: "Strong" };
  if (pw.length >= 8 && kinds >= 2) return { score: 2, label: "Fair" };
  return { score: 1, label: "Weak" };
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

function randomString(length: number, alphabet: string): string {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length] ?? "x").join("");
}

/** Browser-only: call from an event handler. */
export function generatePassword(): string {
  const raw = randomString(12, ALPHABET);
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8)}`;
}

export function generateLinkId(): string {
  return randomString(10, "abcdefghijkmnpqrstuvwxyz23456789");
}
