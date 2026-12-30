import { cn } from "@/lib/utils";

/** Chosen ChhurroFile icon: white C + lime paper plane on black. */
export const ICON_SRC = "/7eb2e7d809a7b0a5f2e1ac7366c041a86d53f958534746bab6e6408fc528a4ac.jpg";

export function LogoMark({ className }: { className?: string }) {
  return <img src={ICON_SRC} alt="" aria-hidden="true" className={cn("size-8 shrink-0 rounded-lg object-cover", className)} />;
}

export function Logo({ onDark = false, className }: { onDark?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className={cn("font-display text-[1.2rem] leading-none font-extrabold", onDark ? "text-navy-foreground" : "text-foreground")}>
        Chhurro<span className={onDark ? "text-primary" : "text-orange-ink"}>File</span>
      </span>
    </span>
  );
}
