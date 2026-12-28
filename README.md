# The Living Planner — 2027 and Beyond

A long-term personal life-management workspace with a pastel editorial-journal look: daily, weekly, monthly and yearly planning, routines, multi-year goals, projects, learning, reflection, proof of progress, analytics and a surprise drawer. Built with React 18, TypeScript, Vite 5, Tailwind CSS, Lucide, React Router, Zod + React Hook Form, Recharts and an optional Supabase sync layer.

It is **local-first and works fully without an account**. Nothing is uploaded anywhere unless you configure your own Supabase project.

---

## Launch locally

Requires Node.js 18+ (tested on Node 26) and npm.

```bash
npm install
npm run dev          # development server → http://localhost:5173
```

Production build and local preview:

```bash
npm run build        # type-checks, builds dist/, generates the service worker, then 404.html + .nojekyll
npm run preview      # serves the production build → http://localhost:4173
```

`npm run build` also runs `scripts/postbuild.mjs`, which copies `dist/index.html` to `dist/404.html` (so deep links work when hosted on GitHub Pages) and writes `dist/.nojekyll`.

Other scripts:

```bash
npm test             # Vitest suite (82 tests)
npm run test:watch   # watch mode
npm run icons        # regenerate PWA icons in public/icons
```

Open the URL printed by Vite. No environment variables or external accounts are needed for normal use.

---

## What you can do

All 17 sections are real, routed pages with working forms, validation, filters and honest empty states:

| Area | Highlights |
| --- | --- |
| **Home Dashboard** | Date-aware greeting in your timezone, today's theme and message, priorities, upcoming events, routine rhythm, goal progress, weekly focus, real progress overview, quick links and a **Customise** panel to show/hide/reorder widgets. Quick-add modal for task, event, note or routine. |
| **Daily Planner** | Time-blocked day timeline built around your wake/sleep day shape, flexible deadlines, focus tasks, daily intention/gratitude/reflection, routine actions (done, skip, reschedule), navigation by any date. The weekday buffer only suggests — nothing is forced. |
| **Calendar** | Month grid and 60-day agenda, events and time blocks, category filters, routine occurrences, reminders, add/edit/delete. |
| **Routines & Habits** | Daily, weekday, chosen-weekday and "every N days" routines, start dates, categories, colours, history grid, done / skip / reschedule actions, consistency = done ÷ (done + missed). **Skips are never held against you, and there is no punitive streak system.** |
| **Goals & Milestones** | Short-term, yearly and multi-year goals; categories; milestones; linked tasks; manual or milestone-driven progress; statuses active/paused/completed/archived. Goals persist across calendar years and stay visible in every year they span until archived. |
| **Weekly Focus / Monthly Planning / Yearly Planning** | Intentions, priorities/objectives, focus areas, theme words, reviews and reflections, navigation across arbitrary past/future periods. |
| **Projects & Tasks** | Project list with task statistics, project detail with board and list views, updates log, linked tasks and goals. |
| **Learning Hub** | Subjects, resources, study sessions with duration, assignments, progress and skills; search and filters. |
| **Omniversity Atlas** | Broad editable disciplines (starts with University, Diplomacy, French, Mandarin, IT, Public Speaking, Income / Financial, Omniversity, Personal Life), topics/subtopics/skills, parent nesting, statuses (unexplored, exploring, studying, completed), **separate theoretical and practical progress**, notes, and connections between topics. Disciplines can be added, renamed and removed. |
| **Journal** | Dated entries with mood, type and tags; search and filters; private-by-default flag. Private entries never leave the device. |
| **Proof Log** | Accomplishments with descriptions, categories, dates, links to goals/projects/routines and up to 4 supporting files (images, PDF, text and office/csv/markdown documents up to 750 KB each). Browse by month, search and filter. |
| **Progress & Analytics** | Real Recharts charts computed only from your saved data: tasks completed (14 days), study rhythm (14 days), routine consistency (30 days), study time by subject, goal progress by category, proof collected (6 months). Charts show a clear empty state when there is nothing to plot yet. |
| **Reminders** | Automatic reminders derived from open tasks, upcoming events, active goal deadlines and open milestones, plus your own custom reminders. Grouped into past due / today / coming up / completed. Optional browser notifications and a test button, with a 15-minute due window. |
| **Surprise Drawer** | Global slide-over from the top bar plus a full page: curiosity, creative, reflection, learning and tiny-challenge prompts with draw, favourite and reflect actions, draw history, favourite prompts, custom prompts and custom categories, and a daily / weekly / anytime / off rhythm. |
| **Settings & Personalization** | Profile (name, timezone — **Africa/Lagos** by default — week start), default schedule (wake 05:30, sleep 21:30, weekday university buffer 07:30–18:30, all editable), themes, dashboard layout, data backup/import/reset, **App & Offline** (install state, connection, offline cache, update checks, persistent storage, shortcuts) and optional cloud sync. |
| **21 Daily Themes** | Rose Quartz through Midnight Garden, each with palette, message and journal prompt. Automatic mode rotates deterministically by local calendar date and is completely year-agnostic (works for 2027, 2028, leap years, 2030+). Manual mode pins any theme from the gallery. Preview before applying. |
| **Progressive Web App** | Installable with a standalone window, app shortcuts, maskable + Apple touch icons, full offline shell including the lazy-loaded charts chunk, an honest offline banner, an "update ready — refresh when you choose" prompt, and a real install button surfaced in the top bar, sidebar, mobile menu and Settings → App & Offline. |

Extra touches: global search (`⌘K` / `Ctrl+K`), 404 page, mobile bottom navigation, reduced-motion and focus-visible styling, toasts for actions, and validation messages on forms.

---

## How your data is stored

- Everything is saved locally in this browser under `localStorage` key `the-living-planner-state-v1`, debounced ~150 ms and flushed on tab hide/close.
- A warning banner appears if storage is full or blocked. Export a backup and remove large proof attachments if that happens.
- **Settings → Data** lets you:
  - download a JSON backup (validated envelope with app id and schema version),
  - import a backup after a preview and explicit confirmation,
  - reset everything back to a fresh planner.
- Missing fields from older saves are filled with safe defaults on load, and failed/corrupt saves fall back to a fresh state instead of crashing.
- All dates are handled as `YYYY-MM-DD` keys with timezone-aware "today" and reminder calculations. The calendar advances automatically; no year is hardcoded.

---

## Progressive Web App: offline mode and install

The app is a full PWA in the production build (`npm run build` → `dist/`), powered by `vite-plugin-pwa` and Workbox:

- **Installable.** The manifest declares a standalone window, `id`, scope, categories, `any` and `maskable` 192/512 icons, a 180 px Apple touch icon and four app shortcuts (Daily Planner, Calendar, Journal, Surprise Drawer). Install actions appear in the top bar, sidebar, mobile "More" sheet and **Settings → App & Offline** whenever the browser offers installation.
- **Fully offline.** The service worker precaches the app shell, fonts, icons, CSS, main bundle and the lazy-loaded Analytics chunk (75 entries). Every page, chart, form, theme and local save works with no connection.
- **Honest notices.** A dismissible "Saved for offline use" notice confirms caching, an offline ribbon appears when connectivity drops, and updates download quietly but wait for you to press **Refresh now** — never a silent reload mid-entry (`registerType: 'prompt'`).
- **App & Offline settings tab.** Shows install state (installed / ready / browser), online status, offline-cache readiness, update checks, browser persistent-storage status with usage estimate and a "Keep data on this device" request, plus shortcut links. On iPhone/iPad it shows the Share → Add to Home Screen instructions.
- **Local data safety.** Optional Supabase requests are `NetworkOnly` and are never cached. The "Keep data on this device" button asks the browser to protect local storage from automatic eviction; JSON backups remain the portable safety net.
- **Updates don't lose data.** Planner data lives in `localStorage` per origin and survives app updates. When a new service worker is ready, the refresh banner lets you choose the moment.

Service workers only run in the production build. `npm run dev` does not register one, so the App & Offline tab truthfully reports "Not registered in this session" there. To try the PWA locally:

```bash
npm run build && npm run preview   # open http://localhost:4173 (or the printed URL)
```

Load it once, then install from the address bar/menu or the in-app install button. To verify offline, switch your browser offline (or stop the preview server) and reload or navigate to any route — the planner still opens with your data. `npm run icons` regenerates the full icon set (any, maskable, Apple touch, favicon).

---

## Host on GitHub Pages

**Live site:** <https://alexandritem886-dotcom.github.io/the-living-planner/> — published from the public repository [`alexandritem886-dotcom/the-living-planner`](https://github.com/alexandritem886-dotcom/the-living-planner) with Pages source set to **GitHub Actions**. Every push to `main` re-runs the workflow and republishes.

The repository includes a GitHub Actions workflow ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)) that installs, tests, builds and publishes the app to GitHub Pages on every push to `main` (and on manual **Run workflow**).

One-time setup (already done for the live site above; needed if you fork or move the repo):

1. Create a **public** repository on GitHub (for example `the-living-planner`). GitHub Pages for project sites is available on free public repositories; private repositories need a paid plan.
2. Push this project's `main` branch to that repository.
3. Open the repository's **Settings → Pages** and set **Source** to **GitHub Actions**.
4. Watch the **Actions** tab. When the "Deploy to GitHub Pages" run finishes, the app is live at `https://<owner>.github.io/<repo>/` — for example `https://alexandritem886-dotcom.github.io/the-living-planner/`.

How the workflow chooses the base path:

- Project site (`<repo>` is not `<owner>.github.io`): `VITE_BASE=/<repo>/`.
- User site (`<owner>.github.io`): `VITE_BASE=/`.
- Custom domain or any override: add a repository **Settings → Secrets and variables → Actions → Variables** entry named `VITE_BASE` (for example `/` for a root custom domain).

`VITE_BASE` drives Vite's `base`, the icon and manifest URLs, `start_url`/`scope`/`id`, app shortcuts, the React Router `basename` and the Supabase magic-link redirect path. The service worker registers with the matching scope and precaches the same 75 entries. `npm run build` also writes `dist/404.html` (a copy of the app shell, so direct links such as `/the-living-planner/analytics` boot the router on GitHub Pages) and `dist/.nojekyll`.

Local check of a project-site build:

```bash
# macOS / Linux
VITE_BASE=/the-living-planner/ npm run build
VITE_BASE=/the-living-planner/ npm run preview
# open http://localhost:4173/the-living-planner/

# Windows Git Bash (disable MSYS path conversion so the leading-slash value survives)
MSYS_NO_PATHCONV=1 VITE_BASE=/the-living-planner/ npm run build
MSYS_NO_PATHCONV=1 VITE_BASE=/the-living-planner/ npm run preview
```

If you use Supabase magic-link sign-in, add your Pages URL to Supabase **Authentication → URL Configuration → Redirect URLs**, e.g. `https://<owner>.github.io/<repo>/settings?tab=cloud`.

**Moving your data to the hosted app:** planner data lives in this browser's `localStorage` per origin. What you saved on `http://localhost:5173` does not automatically appear at `https://<owner>.github.io`; use **Settings → Data → Export** and **Import** to move it. Within the same origin, data survives app updates.

---

## Optional cloud sync (Supabase)

**Cloud sync is off by default. No credentials are bundled and nothing is uploaded unless you provide your own Supabase project.** Until then, Settings → Cloud truthfully shows "Cloud sync is not active" and the rest of the app works normally.

To enable it for yourself:

1. Create a Supabase project you own.
2. Open the SQL editor and run [`supabase/schema.sql`](supabase/schema.sql). It creates:
   - `public.planner_snapshots` (one JSON snapshot per user) with row-level security so `auth.uid() = user_id` is required for every select/insert/update/delete, and `anon` access revoked;
   - a **private** `proof-files` storage bucket with folder-scoped policies (`<auth.uid()>/<file>`) for authenticated users.
3. In Supabase Authentication → URL Configuration, allow your app origin (for local development: `http://localhost:5173/settings?tab=cloud`; after deploying, also add `https://<owner>.github.io/<repo>/settings?tab=cloud` or your custom domain) as a redirect URL, and enable Email magic-link sign-in.
4. Provide the project URL and **anon/public** key in either way:
   - copy `.env.example` to `.env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then restart/rebuild, or
   - paste them in Settings → Cloud → setup form (stored in this browser's `localStorage`; "Remove connection" clears them).

Security behaviour:

- The client rejects keys starting with `sb_secret` or containing `service_role`. Never put secret/service-role keys in a browser app.
- RLS policies restrict each user to their own snapshot and their own storage folder. The SQL script does not disable or weaken RLS anywhere.
- Plan data is saved locally first. Sync is a snapshot with debounced auto-sync and explicit conflict handling: if both this device and the cloud changed since the last sync, the app asks whether to keep this device's version or use the cloud version — it never silently overwrites.
- **Private journal entries are stripped from the cloud payload** and are merged back only on the device that owns them. Device-level preferences (browser notification setting and dismissed auto reminders) stay local.
- Proof attachments are uploaded to the private bucket when you are signed in; if upload is unavailable, the entry still saves locally with the attachment embedded as a data URL.

---

## Verification and test coverage

- `npm test` — **82 tests across 9 files**, all passing:
  - `dates.test.ts` — leap years, month/year clamping, year rollovers, week/month grids, timezone conversion across local midnight (Africa/Lagos vs UTC vs America/Los_Angeles), DST conversion, formatting.
  - `routines.test.ts` — cadences, occurrence precedence, reschedules, history, non-punitive consistency (skips excluded, future days not punished, no NaN).
  - `planning.test.ts` — virtual defaults, upserts, priority toggling, milestone/task/project progress, multi-year goal visibility.
  - `backup-state.test.ts` — defaults, settings normalization, hydration, storage fallback, backup round-trip and validation errors, private-journal stripping, cloud merge safeguards.
  - `reminders.test.ts` — derivation from tasks/events/goals/milestones/reminders, dismissal, sorting, status windows, timezone due-time checks.
  - `themes-surprise.test.ts` — 21 unique themes, deterministic rotation across years and leap days, manual/auto resolution, prompt pool filtering and custom content.
  - `analytics.test.ts` — weekly aggregation with timezone boundary, completion/study series, routine consistency, subject/goal/proof charts.
  - `app.test.tsx` — renders every route (including all Settings tabs and project detail) with seeded data without crashing or hitting 404, confirms the honest inactive-cloud state, adds a task through Quick Add, checks dashboard display, localStorage persistence and sidebar navigation.
  - `pwa.test.tsx` — install prompt handling and installed state, offline/online banner transitions, offline-ready and update-ready notices with refresh application, App & Offline settings tab in a no-service-worker context, and update checks through the service-worker bridge.
- `npx tsc --noEmit` and `npm run build` pass.
- Production build was verified in real Chromium against `npm run preview`: the manifest (id, categories, 4 icons, 4 shortcuts, `any` + `maskable` icons), all icons, an active service worker with 75 precached entries, the App & Offline tab, install controls (install → "Installing…" → installed), offline/online banner handling and zero console errors. With the preview server **stopped**, navigating to `/analytics` still loaded the app and the lazy Analytics chunk entirely from the service worker cache and rendered its charts/empty states — a true offline reload.
- The GitHub Pages subpath build was verified with `VITE_BASE=/the-living-planner/`: `index.html` links, manifest `id`/`scope`/`start_url`/icons/shortcuts, service-worker registration and cache key all used `/the-living-planner/`, and `dist/404.html` + `dist/.nojekyll` were emitted. In real Chromium against a static server mimicking GitHub Pages (unknown paths return `404.html` with status 404): first load parsed as an installable PWA, the service worker became active at scope `/the-living-planner/` with 75 cached entries, a fresh direct deep link to `/the-living-planner/calendar` rendered the Calendar page through the 404 shell, and with the server stopped `/the-living-planner/analytics` plus the lazy Analytics chunk loaded from cache with zero console errors.
- Live deployment verified after the GitHub Actions run: <https://alexandritem886-dotcom.github.io/the-living-planner/> returned HTTP 200 over HTTPS, the manifest and all icons resolved under `/the-living-planner/`, the service worker became active with scope `https://alexandritem886-dotcom.github.io/the-living-planner/` and 75 cached entries, a reload was controlled by the service worker, a direct load of `/the-living-planner/analytics` rendered Progress & Analytics, and there were zero console errors or failed requests. A raw request to `/the-living-planner/calendar` returned the 404.html app shell with base-prefixed assets.

Build note: the main bundle is ~1,014 kB minified (~265 kB gzipped) with Analytics split into its own lazy chunk; Vite prints an advisory chunk-size warning, which is expected for this single-page app and does not affect functionality or offline caching.

---

## Honest feature status

### Completed and working locally

- Every page, form, modal, filter, link and button described above; no placeholder routes or fake charts.
- Local persistence, debounced save, corrupt-save recovery, storage-full warning, JSON export/import, full reset.
- Installable, offline-first PWA: rich manifest with maskable icons and app shortcuts, precached shell + lazy charts chunk, install controls, offline/update/offline-ready notices, App & Offline settings tab with persistent-storage request, verified offline navigation with the server stopped.
- 21-theme engine, daily rotation, manual override, gallery preview.
- Routines with non-punitive tracking; goals that persist across years; Atlas with separate practical/theoretical progress; private journal; proof log with local attachments.
- Reminders in-app and browser notifications while the app is open.
- GitHub Pages deployment pipeline: base-path-aware build, `404.html`/`.nojekyll` postbuild, and `.github/workflows/deploy.yml` (install → test → build → deploy).
- Live hosting at <https://alexandritem886-dotcom.github.io/the-living-planner/> — deployed by the workflow and verified in a real browser (active service worker, 75-entry offline cache, deep links, zero console errors).
- Full unit/integration test suite and production build verification.

### Requires your own external configuration (not active by default)

- **GitHub Pages for a fork or another account.** Hosting is live for this repository. If you fork or copy the project, push `main` to a public repo and set **Settings → Pages → Source** to **GitHub Actions** (see Host on GitHub Pages).

- **Supabase cloud sync, magic-link sign-in and proof-file uploads.** All client logic, the UI flow, conflict handling and the RLS schema (`supabase/schema.sql`) are implemented, and the inactive state is clearly shown. They have **not** been exercised against a live Supabase project here because no credentials were provided; you must run the SQL and supply your own project URL + anon key. Do not assume sync is active until Settings → Cloud shows a connected status.
- **Browser notifications** require the browser permission prompt (Settings/Reminders → Enable). They fire only while the app is open in a tab or installed window; there is no background push server.

### Not implemented / known limits

- **Separate recurrence for ordinary tasks and events.** Recurring habits and commitments are handled by Routines (which recur and appear on Daily/Weekly/Calendar); one-off tasks and events are single-date items. Tasks/events do not have their own repeat-rule editor.
- No cross-device real-time collaboration or sharing; sync is a per-user snapshot.
- Proof attachments are limited to 750 KB per file and 4 per entry so local-first storage stays practical.
- No dark mode; the 21 pastel themes define the visual palette.

---

## Project structure (quick map)

```
src/
  App.tsx                 routes (Analytics lazy-loaded)
  main.tsx                providers, fonts, service-worker registration
  navigation.ts           sidebar / mobile nav groups
  types.ts                PlannerState data model
  context/                Planner, Sync, Toast, UI, PWA contexts
  lib/                    dates, routines, planning, analytics, reminders, backup, state, supabase, pwa bridge
  data/                   21 themes, surprise prompts, starter disciplines and category metadata
  components/             layout shell, shared UI, quick add, surprise experience, PWA notices, forms
  pages/                  all 17 sections + project detail + 404
  test/                   Vitest setup and 9 test files
scripts/generate-icons.mjs generates any, maskable, Apple touch and favicon icons
scripts/postbuild.mjs     writes dist/404.html (SPA fallback) and dist/.nojekyll for GitHub Pages
.github/workflows/deploy.yml  tests, builds with the right base path and deploys to GitHub Pages
supabase/schema.sql       optional RLS-protected snapshot table + private proof bucket
```
