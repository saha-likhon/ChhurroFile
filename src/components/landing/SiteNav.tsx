import { Link } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const LINKS = [
  { hash: "how-it-works", label: "How it works" },
  { hash: "why", label: "Why ChhurroFile" },
  { hash: "faq", label: "FAQ" },
] as const;

export function SiteNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-navy-3/60 bg-navy text-navy-foreground">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        <Link to="/" aria-label="ChhurroFile home" className="shrink-0 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
          <Logo onDark />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <Link key={l.hash} to="/" hash={l.hash} className="rounded-md px-3 py-1.5 text-sm font-medium text-navy-muted transition-colors hover:text-navy-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Button asChild size="sm" variant="outline" className="h-9 border-navy-3 bg-navy-2 px-2 text-xs font-bold text-navy-foreground hover:bg-navy-3 hover:text-navy-foreground sm:px-3 sm:text-sm">
            <Link to="/receive">Receive files — free</Link>
          </Button>
          <Button asChild size="sm" className="h-9 px-2 text-xs font-bold sm:px-3 sm:text-sm">
            <Link to="/" hash="send">Send files — free</Link>
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Open menu" className="border-navy-3 bg-navy-2 text-navy-foreground hover:bg-navy-3 hover:text-navy-foreground lg:hidden">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 border-navy-3 bg-navy text-navy-foreground">
              <SheetTitle className="text-navy-foreground"><Logo onDark /></SheetTitle>
              <nav aria-label="Mobile" className="mt-4 flex flex-col px-4">
                <SheetClose asChild>
                  <Link to="/receive" className="border-b border-navy-3 py-3 text-base font-medium">Receive files — free</Link>
                </SheetClose>
                {LINKS.map((l) => (
                  <SheetClose asChild key={l.hash}>
                    <Link to="/" hash={l.hash} className="border-b border-navy-3 py-3 text-base font-medium">{l.label}</Link>
                  </SheetClose>
                ))}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
