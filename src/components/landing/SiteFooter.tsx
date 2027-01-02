import { Link } from "@tanstack/react-router";
import { Logo } from "@/components/brand/Logo";

const linkCls =
  "text-sm text-navy-muted transition-colors hover:text-navy-foreground rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden";

export function SiteFooter() {
  return (
    <footer className="bg-navy text-navy-foreground">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div>
            <Logo onDark />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-navy-muted">
              Free direct-first file sharing, with a temporary relay only if needed. No account, no permanent file storage, and a password and
              expiry on every link.
            </p>
          </div>
          <nav aria-label="Product">
            <h2 className="text-xs font-semibold tracking-wider text-navy-muted uppercase">Product</h2>
            <ul className="mt-3 space-y-2">
              <li><Link to="/" hash="send" className={linkCls}>Send files</Link></li>
              <li><Link to="/" hash="how-it-works" className={linkCls}>How it works</Link></li>
              <li><Link to="/" hash="why" className={linkCls}>Why ChhurroFile</Link></li>
              <li><Link to="/" hash="compare" className={linkCls}>Compare</Link></li>
            </ul>
          </nav>
          <nav aria-label="Support">
            <h2 className="text-xs font-semibold tracking-wider text-navy-muted uppercase">Support</h2>
            <ul className="mt-3 space-y-2">
              <li><Link to="/" hash="faq" className={linkCls}>FAQ</Link></li>
              <li></li>
            </ul>
          </nav>
          <nav aria-label="Legal">
            <h2 className="text-xs font-semibold tracking-wider text-navy-muted uppercase">Legal</h2>
            <ul className="mt-3 space-y-2">
              <li><Link to="/privacy" className={linkCls}>Privacy</Link></li>
              <li><Link to="/terms" className={linkCls}>Terms</Link></li>
            </ul>
          </nav>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-navy-3 pt-6 text-xs text-navy-muted">
          <p>© {new Date().getFullYear()} ChhurroFile. All rights reserved.</p>
          <p>No file library on our servers.</p>
        </div>
      </div>
    </footer>
  );
}
