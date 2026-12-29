import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-navy-2 stroke-navy-3" strokeWidth="1" />
      <path
        d="M8 23C9.5 12.5 16 9 23.5 11.5"
        fill="none"
        className="stroke-primary"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M18.5 7.5l5.5 4-4 5.5"
        fill="none"
        className="stroke-primary"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="23" r="2.4" className="fill-navy-foreground" />
    </svg>
  );
}

export function Logo({ onDark = false, className }: { onDark?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span
        className={cn(
          "font-display text-[1.2rem] leading-none font-extrabold",
          onDark ? "text-navy-foreground" : "text-foreground",
        )}
      >
        Chhurro
        <span className={onDark ? "text-primary" : "text-orange-ink"}>File</span>
      </span>
    </span>
  );
}
