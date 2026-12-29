# Link Lantern File Sharing

Build “ChhurroFile” — a complete, polished, professional peer-to-peer file-sharing web app UI plus an Admin Dashboard. English only. This must look like a real funded product, eye-catching and trustworthy, with NO AI slop: no purple/blue gradients, no generic glassmorphism, no floating blobs, no stock-photo hero, no vague marketing filler, no emoji icons. Use a refined navy (#07182E / #0B2440) + vivid orange (#FF6B1A) palette on warm off-white, strong typography, precise spacing, subtle borders/shadows, Lucide icons, and a distinctive ChhurroFile wordmark/logo mark. Fully responsive and accessible.



PUBLIC APP (route /):

- Slim top nav: logo, How it works, Why ChhurroFile, FAQ, Admin Dashboard link, and a clear “Send files — free” CTA.

- Hero that immediately shows the real product, not just a headline: left side concise headline “Send big files. No account. No upload wait.” with trust points “100% free · No sign-up · Files never stored on a server”; right/main focus is the working transfer panel.

- Transfer panel with drag-and-drop zone for files AND folders, “Browse files” and “Browse folder” buttons, selected-file list (name, size, type icon, remove), total size, and empty/drag-over states. Use the real File API for selection (no fake upload to a server).

- Sharing settings in the same flow: expiry choices 1 hour / 24 hours / 7 days; maximum downloaders fixed/clearly capped at up to 5; optional password protection with show/hide and strength hint; “Create share link” button.

- After creating a link, show a success state with copyable share link, generated/entered password with copy button, expiry countdown, downloaders used 0/5, and a prominent warning: “Keep this tab open — your files are sent directly from your browser. Closing it stops the transfer.” Include “Create another link”.

- Live transfer state UI: per-file and overall progress bars, percentage, transfer speed (MB/s), ETA, bytes transferred/total, downloader count, pause/cancel controls, and completed/failed states. A tasteful simulated live transfer may demonstrate this after link creation, clearly as product UI state.

- Receiver experience: include a receiver view/section (reachable via the share flow preview) asking for the password, showing file list/sizes and Download button, wrong-password feedback, attempts remaining, and a locked state after 5 wrong passwords (“Link locked after 5 incorrect attempts”).

- Sections below: “How it works” in 3 concrete steps (Drop files → Share link + password → They download, max 5 people); “Why ChhurroFile” with specific benefits (no account, no server upload/storage, all free, password + expiry, up to 5 downloaders, direct browser-to-browser); comparison/trust strip if space allows; FAQ accordion (Do I need an account? Where are files stored? Why keep the tab open? What happens after expiry/5 downloaders/5 wrong passwords? Is it really free?); final CTA; complete footer with product links, privacy/terms placeholders, and copyright.



ADMIN DASHBOARD (route /admin, linked from nav/footer):

- Same navy/orange design system, dense professional analytics layout with sidebar/topbar, date-range selector (Today / 7 days / 30 days), and realistic demo data.

- KPI cards: Total files shared, Total GB transferred, Today's users, Live online now (with pulsing indicator), Page views, Transfer success rate.

- Charts: daily transfers/users graph (7–14 days), success vs failed transfers, top countries list with flags/bars and counts, device breakdown (desktop/mobile/tablet), browser breakdown (Chrome/Safari/Firefox/Edge/Other), and page views over time or by page.

- A recent transfers table (time, files, size, country, device, browser, status success/failed/expired/locked) with status pills and search/filter UI. Keep numbers internally consistent.



Build it as one coherent app with working client-side interactions (tabs/accordion/copy buttons/file selection/settings/link creation/password attempts/admin filters), clean component structure, and no lorem ipsum. Prioritise the finished visual quality of the landing/transfer panel and admin dashboard in this first build.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://link-lantern-file-sharing.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/1f9839cf-50e4-43af-8166-65cac626a690).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
