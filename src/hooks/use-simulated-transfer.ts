import { useCallback, useEffect, useState } from "react";

export type TransferStatus = "idle" | "running" | "paused" | "completed" | "cancelled";

const TICK_MS = 250;
const TARGET_SECONDS = 16;

/** Drives the transfer UI with a simulated recipient. No data leaves the browser. */
export function useSimulatedTransfer(totalBytes: number) {
  const total = Math.max(1, totalBytes);
  const [status, setStatus] = useState<TransferStatus>("idle");
  const [sent, setSent] = useState(0);
  const [speed, setSpeed] = useState(0);

  useEffect(() => {
    if (status !== "running") return;
    const timer = setInterval(() => {
      const rate = (total / TARGET_SECONDS) * (0.7 + Math.random() * 0.6);
      setSpeed(rate);
      setSent((s) => Math.min(total, s + (rate * TICK_MS) / 1000));
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [status, total]);

  useEffect(() => {
    if (status === "running" && sent >= total) setStatus("completed");
  }, [status, sent, total]);

  const start = useCallback(() => {
    setSent(0);
    setSpeed(0);
    setStatus("running");
  }, []);
  const pause = useCallback(() => setStatus((s) => (s === "running" ? "paused" : s)), []);
  const resume = useCallback(() => setStatus((s) => (s === "paused" ? "running" : s)), []);
  const cancel = useCallback(
    () => setStatus((s) => (s === "running" || s === "paused" ? "cancelled" : s)),
    [],
  );

  return { status, sent, speed, total, start, pause, resume, cancel };
}
