import { Link } from "@tanstack/react-router";
import { LayoutDashboard, Menu } from "lucide-react";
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
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" aria-label="ChhurroFile home" className="rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
          <Logo onDark />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.hash}
              to="/"
              hash={l.hash}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-navy-muted transition-colors hover:text-navy-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
            >
              {l.label}
            </Link>
          ))}
          <Link
            to="/admin"
            className="ml-1 inline-flex items-center gap-1.5 rounded-md border border-navy-3 px-3 py-1.5 text-sm font-medium text-navy-foreground transition-colors hover:bg-navy-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            <LayoutDashboard className="size-4" aria-hidden="true" /> Admin Dashboard
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild size="sm" className="h-9 font-bold">
            <Link to="/" hash="send">Send files — free</Link>
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label="Open menu"
                className="border-navy-3 bg-navy-2 text-navy-foreground hover:bg-navy-3 hover:text-navy-foreground md:hidden"
              >
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 border-navy-3 bg-navy text-navy-foreground">
              <SheetTitle className="text-navy-foreground">
                <Logo onDark />
              </SheetTitle>
              <nav aria-label="Mobile" className="mt-4 flex flex-col px-4">
                {LINKS.map((l) => (
                  <SheetClose asChild key={l.hash}>
                    <Link to="/" hash={l.hash} className="border-b border-navy-3 py-3 text-base font-medium">
                      {l.label}
                    </Link>
                  </SheetClose>
                ))}
                <SheetClose asChild>
                  <Link to="/admin" className="py-3 text-base font-medium">
                    Admin Dashboard
                  </Link>
                </SheetClose>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
