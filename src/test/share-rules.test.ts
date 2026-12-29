import { describe, expect, it } from "vitest";
import {
  INITIAL_ATTEMPTS,
  attemptsRemaining,
  canAcceptDownloader,
  isLocked,
  passwordStrength,
  registerAttempt,
} from "@/lib/share-rules";
import { formatBytes } from "@/lib/format";

describe("share link rules", () => {
  it("locks the link after 5 incorrect passwords and keeps it locked", () => {
    let s = INITIAL_ATTEMPTS;
    for (let i = 0; i < 4; i++) s = registerAttempt(s, false);
    expect(isLocked(s)).toBe(false);
    expect(attemptsRemaining(s)).toBe(1);
    s = registerAttempt(s, false);
    expect(isLocked(s)).toBe(true);
    s = registerAttempt(s, true);
    expect(s.unlocked).toBe(false);
  });

  it("unlocks on a correct password before the limit", () => {
    const s = registerAttempt(registerAttempt(INITIAL_ATTEMPTS, false), true);
    expect(s).toEqual({ failed: 1, unlocked: true });
  });

  it("allows at most 5 downloaders per link", () => {
    expect(canAcceptDownloader(4)).toBe(true);
    expect(canAcceptDownloader(5)).toBe(false);
  });

  it("rates password strength", () => {
    expect(passwordStrength("abc").label).toBe("Too short");
    expect(passwordStrength("abcdefg").label).toBe("Weak");
    expect(passwordStrength("abcd1234").label).toBe("Fair");
    expect(passwordStrength("Abcd-1234-xyZ").label).toBe("Strong");
  });

  it("formats byte sizes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1536)).toBe("1.50 KB");
    expect(formatBytes(5 * 1024 ** 3)).toBe("5.00 GB");
  });
});
