# ACS Web Apps

<img src="assets/icons/icon-192.png" alt="ACS Web Apps icon" width="96" height="96" />

**Free, ad-free web apps by Atlanta Christian Students.** Everything runs in the browser — no accounts and no ads, with limited usage counts. The site is a static app directory, and every app is a self-contained PWA that keeps working offline after the first visit.

[![Live Site](https://img.shields.io/badge/🌐_Live_Site-Visit-5865F2?style=for-the-badge)](https://acswebapps.com/)
[![Discord](https://img.shields.io/badge/Discord-Join-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.gg/77euBtgZjU)
[![Issues](https://img.shields.io/badge/GitHub-Issues-5865F2?style=for-the-badge&logo=github&logoColor=white)](https://github.com/atlantachristianstudents/acswebapps/issues)

The Tools filter includes Bible Translation Explorer and Bible Connections. Open the Bible Translation Explorer card to choose the adjustable comparison or Wu’s 2017 study. Show Time appears under Presentation.

For contributors: start with the [product vision](VISION.md), [design guide](DESIGN.md), and [contribution workflow](CONTRIBUTING.md). These define the audience, warm off-white, navy, and gold design direction, backlog, review policy, and release checks.

## Table of contents

- [Apps](#apps)
- [Features](#features)
- [Technologies](#technologies)
- [Install and offline use](#install-and-offline-use)
- [Requirements](#requirements)
- [Local development](#local-development)
- [Project structure](#project-structure)
- [Adding a new app](#adding-a-new-app)
- [Service-worker cache versions](#service-worker-cache-versions)
- [Deploying on GitHub Pages](#deploying-on-github-pages)
- [Troubleshooting](#troubleshooting)
- [Support](#support)
- [Contributing](#contributing)
- [License](#license)

## Apps

| App | What it does | Status |
| --- | --- | --- |
| [Define](https://acswebapps.com/apps/define/) | Look up English definitions by source, compare words, and read available pronunciations and etymologies. The starter works offline, and the complete pack enables full offline lookup when available. | live |
| [Rise](https://acswebapps.com/apps/rise/) | Start the day with independent, prioritized verse plans from the Recovery Version. Combine enabled Shuffle, Sequential, and Custom plans, and swipe right for Hebrew, Aramaic, or Greek. Supports offline reading. | live |
| [Bible Connections](https://acswebapps.com/apps/bible-connections/) | Explore Bible cross-references across chapters and verses with an interactive, offline connection map. | live |
| [Bible Compare](https://acswebapps.com/apps/bible-compare/) | Read Scripture and compare the same verses across public-domain translations, with the Recovery Version first, difference highlighting, offline downloads, and a Compare mode that stacks selected verses one under another. | beta |
| [Chronological Bible](https://acswebapps.com/apps/chronological-bible/) | Read the Recovery Version in a chronological sequence adapted from Edward Reese, with Scripture cached for offline reading. | live |
| [Show Time](https://acswebapps.com/apps/show-time/) | Minimal full-screen timer, clock, and stopwatch with keyboard controls and private local history. | live |
| [Bible Translation Explorer](https://acswebapps.com/apps/bible-translation-explorer/) | Compare 11 Bible translations on literalness and readability, adjust the weighting, and export scores or charts — all offline. | beta |
| [Bible Translation Explorer (Wu 2017)](https://acswebapps.com/apps/bible-translation-explorer-original/) | Explore Wu’s published results for nine translations alongside an independent Recovery Version estimate. | beta |
| [Logos Type](https://acswebapps.com/apps/logostype/) | Type Scripture verse by verse, track speed and accuracy, read what you have completed, and race friends. | live |
| [Test](https://acswebapps.com/apps/test/) | Recite memorized text by typing it, whether it's a Bible verse or another passage. Compare your response with the reference to find missing, changed, and extra words. | beta |
| [Verse Review](https://acswebapps.com/apps/verse-review/) | Create Bible verse flashcards to practice memorizing Scripture, then review each card on a spaced schedule. Private and offline-friendly. | beta |
| [QR Code](https://acswebapps.com/apps/qr-code/) | Create static, customizable QR codes for URLs, Wi‑Fi, email, SMS, phone, vCard, location, WhatsApp, reviews, PayID, and calendar events. Shape, color, gradient, logo, PNG/SVG export, and themes — all offline. | beta |
| [Meeting Schedule](https://acswebapps.com/apps/meeting-schedule/) | Save meeting schedules, undo edits, and present a customized full-screen agenda with automatically fitted columns. | beta |
| [Show Songs](https://acswebapps.com/apps/show-songs/) | Display hymn numbers or any text full-screen for projectors and livestreams, including hymn cross-references in Chinese, Korean, Spanish, and Burmese. Link to a hymn number, title, or lyric with `#song=309` or `#song=Father%20Abraham`. | live |
| [Tune](https://acswebapps.com/apps/tune/) | Chromatic instrument tuner, metronome, tone generator, and chord/key detection using your device microphone. Also maintained in the standalone [Tune repository](https://github.com/zioninzion/tune). | live |
| [Show Words](https://acswebapps.com/apps/show-words/) | Look up Bible verses and present them full-screen, with fitted and synchronized scrolling modes for external displays, outline import, a downloadable Recovery Version, and individually selectable English, Greek, and Hebrew editions under Settings → Translations. Link to a passage with `?ref=John%203%3A16-18` or `#ref=John%203%3A16-18`. Press Command+D to toggle the display window or X to open the current verse’s original-language analysis on BibleHub. | live |
| [Songbook](https://acswebapps.com/apps/songs/) | Browse the Songbase catalog, build and share songbooks, and present lyrics full-screen. Songs are cached for offline use after the first sync. | beta |

Statuses: **live** (stable), **beta** (usable, still changing), and **soon** (listed but not yet available).

## Features

- **Manual updates:** each app’s **?** help or About panel includes **Check for updates**. Save work first; available updates are installed and the app restarts. Offline downloads in IndexedDB remain intact.

- Browser pinch-to-zoom is disabled across the app directory and apps, including separate reading and presentation pages. Single-finger scrolling and app controls remain available.

- **No accounts or ads.** App content and settings stay local; limited usage events go to GoatCounter.
- **Installable and offline-first.** The home page and apps are PWAs with service workers. Once cached, core features work without a connection. Songbook needs an initial catalog sync; Logos Type races and Scripture downloads need the internet.
- **Your data stays on your device.** Progress, settings, and saved content live in `localStorage` or IndexedDB. URL imports fetch the source directly — your reference and answers are never uploaded.
- **Fast to browse.** A compact header makes room for the app directory. Search (press `/` or `?`), filter by category, hide beta apps, and switch between light and dark themes. The theme choice is remembered.
- **Directory updates.** Open the bottom-right **?** and select **Check for updates**, or press **⌘U** on Mac. The directory reloads when an update is ready.
- **Responsive app cards.** The directory keeps space around the grid and between cards, with a single column on phones.
- **Pinned favorites.** Use the pin on an app card or icon tile to move it to the top of the directory. Pins are saved in your browser and follow your current search and filters.
- **Compact view.** Press `C` or use the Compact view button beside the Apps heading to switch between cards and an icon grid with a Beta badge on each beta app. The directory remembers your layout.
- **Minimal display.** Press `M` or use the `?` menu to show the ACS Web Apps title and the full compact app grid. The directory remembers this mode. Press `M` again or choose **Exit minimal display** in the `?` menu to return to your previous layout and filters.
- **Keyboard- and screen-reader-friendly.** Cards, filters, dialogs, and presentation controls are operable without a mouse.
- **Portable by design.** Every app folder can be copied out and hosted on its own static site. The home page is driven by a small registry, `assets/apps.js`.
- **No build step.** Edit a file, reload, and it is live. There is no bundler, transpiler, or npm install.

## Technologies

Plain HTML, CSS, and JavaScript, served as-is on GitHub Pages. There is no build system or npm dependency. The only scheduled automation refreshes Show Songs’s Songbase data; apps are still served as-is.

A few apps bundle or use specialized pieces:

- **Define** bundles a starter collection and supports full static lookup and downloadable editions when the Pages deployment includes its data release. See the [Define README](apps/define/README.md).

- **Test** bundles PDF.js (with fonts and character maps) for private, offline PDF text import.
- **Logos Type** bundles PeerJS for friend races and downloads Scripture from a public API, caching it locally.
- **Songbook** syncs the Songbase catalog into IndexedDB.
- The **home page** loads the Inter font from Google Fonts; some apps use Google Fonts for their display type.

## Install and offline use

1. Open the [live site](https://acswebapps.com/) in a modern browser.
2. Install the site or an individual app:
   - **Android / Chrome / Edge:** browser menu → **Install app**.
   - **iPhone / iPad (Safari):** Share → **Add to Home Screen**.
   - **Mac Safari:** File → **Add to Dock**.
3. Load an app once while online. After the service worker caches it, the app opens without a connection.

Open a card from the installed **ACS Web Apps** directory to use it in the same window. The floating **← Home** link returns you to the directory. Apps opened from their own installed icons omit the floating link.

Choose **Offline first** on the homepage to bring apps that can open from this browser’s cache to the top. Some apps require a separate download for offline Scripture, songs, or other content.

Each app has its own manifest and service worker, so apps can be installed independently and keep their own offline cache. The microphone-dependent Tune app requires a secure context (HTTPS or `localhost`).

## Requirements

- Any modern browser to use the site.
- For local development: any static file server. Python 3, Node.js, or another simple server all work.
- HTTPS when deployed for service workers and microphone access. GitHub Pages provides HTTPS; `localhost` also counts as secure.

## Local development

On macOS, run `zsh serve.zsh` from this checkout (or use its full path from any directory). It starts the server on port 8000 and opens your default browser. Press Ctrl+C in the terminal to stop it. Requires Python 3 and curl.

Run a static server from the repository root so relative paths and service workers resolve correctly:

```sh
python3 -m http.server 8000
```

On Windows, if `python3` is not available:

```powershell
py -m http.server 8000
```

Then open <http://localhost:8000>. Reload after editing.

A service worker may keep serving cached files. If a change does not appear, bump the relevant cache version (see below) and hard-reload, or clear the site data. To open Logos Type directly, visit <http://localhost:8000/apps/logostype/>.

## Project structure

```text
index.html                 Home page (app directory)
404.html                   Not-found page
manifest.json              Home page web-app manifest (standalone PWA)
sw.js                      Home page service worker (skips apps/, which have their own)
.nojekyll                  Tells GitHub Pages to serve files as-is (no Jekyll processing)
AGENTS.md                  Conventions for AI coding agents working in this repo
VISION.md                  Audience, product commitments, and priorities
DESIGN.md                  Shared palette, controls, and accessibility guidance
CONTRIBUTING.md            Backlog, reviews, validation, and release policy
scripts/validate.py        Dependency-free repository and cache-version checks
.github/workflows/
  update-songbase.yml       Refresh Show Songs’s Songbase data every six hours
  deploy-pages.yml          Publish the static site with Define’s verified release
  validate.yml              Validate PRs and main without a build step
assets/
  apps.js                  App registry — edit this to add or list apps
  main.js                  Theme toggle, tag filters, search, keyboard shortcuts, cards
  style.css                Site styles (light/dark)
  favicon.svg              Site icon
  icons/                   Home-page PWA icons (192, 512, maskable, apple-touch)
apps/
  _template/               Copy this folder to start a new app
  bible-connections/       Bible cross-reference explorer with an offline connection map
  bible-translation-explorer/  Bible translation scores, weighting, and chart exports
  bible-translation-explorer-original/  Wu’s 2017 translation study and independent Recovery Version estimate
  logostype/               Scripture typing, reading, records, and friend races
  test/                    Memorization practice with word comparison and PDF import
  verse-review/            Offline Bible verse practice with spaced reviews
  verse-designer/          Verse wallpaper designer with PNG export
  chronological-bible/     Chronological Bible: Recovery Version reader
  show-songs/              Full-screen hymn numbers and text
  show-words/              Verse presenter with external-display support
  songs/                   Songbook catalog, songbooks, and lyrics presentation
  show-time/                   Minimal full-screen timer, clock, and stopwatch
  tune/                    Tuner, metronome, tone generator, and chord detection
```

App folders contain `index.html`, `manifest.webmanifest`, `sw.js`, `icons/`, and a `README.md`. They are served directly; no build step is needed. Tune is hosted locally in `apps/tune/` and is also maintained in the standalone [zioninzion/tune repository](https://github.com/zioninzion/tune). Logos Type also keeps small redirects in `apps/logostype/dist/` for its former URLs and installed copies.


## Adding a new app

1. Copy `apps/_template/` to `apps/<app-id>/` (for example, `apps/tuner/`). The folder name is the app's `id`.
2. Build the app inside `apps/<app-id>/index.html`. Keep everything self-contained and use **relative paths only**, so the app works offline and on any static host. See `apps/_template/README.md` for the checklist.
3. Register the app in `assets/apps.js` by adding an entry and setting `status` to `"live"` or `"beta"`:

   ```js
   {
     id: "tuner",
     name: "Tune",
     description: "Chromatic instrument tuner using your device microphone.",
     icon: "🎸",          // fallback emoji shown if no icon image exists
     tags: ["Worship", "Music"],
     status: "live"
   }
   ```

4. Run the [validation and manual checks](CONTRIBUTING.md#verify-before-review), then open a PR with project-lead approval for the new app. After merge and deployment, the registry makes the card appear automatically.

Statuses are `live`, `beta`, and `soon` (`soon` renders a non-clickable "Coming soon" card). Cards use `apps/<id>/icons/icon-192.png` by default; set an optional `iconUrl` to point elsewhere. The optional `url` field overrides the default `apps/<id>/` destination. The registry fields are also documented in the header comment of `assets/apps.js`.

Set the optional `groupWith` field to another available app’s ID to show both apps in a chooser on that app’s card. The shared card uses the parent app’s title, status, and categories, and search matches either entry.

### Service-worker cache versions

The home page has its own `sw.js` (`VERSION` = `acswebapps-home-vN`); bump it when you change `index.html`, `manifest.json`, or anything in the home `SHELL` list (including `assets/`). It deliberately ignores requests under `apps/`.

Every app's `sw.js` has a cache-version string, usually `VERSION` (for example, `"verse-lookup-v20"`). **Bump it whenever you change an app's HTML, manifest, or cached assets**, otherwise installed devices keep serving the old cached version. Update the cached-file list if the app gains new files. Logos Type uses `CACHE` and `ASSETS` in `apps/logostype/sw.js`; Tune uses `CACHE` and `FILES`. Check each worker for its cache key and asset list.

## Deploying on GitHub Pages

1. In **Settings → Pages → Build and deployment**, set the source to **GitHub Actions** and retain the `acswebapps.com` custom domain.
2. Push to `main` or run **Deploy ACS Web Apps to Pages** manually from `main`. The workflow stages the tracked static site and adds the verified Define data release from GitHub Releases. The release archive stays outside Git. See [Define deployment](apps/define/docs/DEPLOYMENT.md).
3. After the deploy job succeeds, open <https://acswebapps.com/> and verify the app that changed.

`.nojekyll` must stay in the repo root so GitHub Pages serves files as-is (Jekyll would otherwise exclude folders such as `apps/_template/`).

Configure the custom domain `acswebapps.com` in Pages settings and keep the root `CNAME` in sync. GitHub Pages serves the site at `/` on that domain, so `404.html` selects its base path at runtime. Keep DNS pointed at GitHub Pages (an `A` record to `185.199.108–111.153.153` or a `CNAME` to `*.github.io`), and keep the **Enforce HTTPS** setting on so installed apps get a secure context for the microphone and service workers.

Show Songs’s `Update Songbase library` workflow runs at 00:17, 06:17, 12:17, and 18:17 UTC (GitHub may delay scheduled runs). It can also be run manually in **Actions → Update Songbase library → Run workflow**. Python’s standard library downloads and validates the full Songbase snapshot, updates `songbase_all.json`, and commits only actual song/book changes. It does not touch `index.html` or the app cache version; the embedded offline copy is refreshed with `--embed` during app releases. The updater explicitly triggers the Pages workflow after bot commits and still requests a branch rebuild on sites using branch deployment. Keep Actions enabled and protected branches configured to allow these bot updates. No separate secret is needed for an unprotected branch. Each app launch checks the published snapshot and persists it in IndexedDB without interrupting a presentation.

## Troubleshooting

- **An app still shows an old version after you deploy changes** — you didn't bump `VERSION` in that app's `sw.js`, or the browser kept the previous service worker. Bump the version, hard-reload, or clear the site data.
- **The template folder is missing from the deployed site** — check that `.nojekyll` exists at the repo root.
- **Microphone doesn't work** — the app must be served over HTTPS or `localhost`. On iOS, Safari re-asks for microphone permission per launch; that is an OS rule the apps cannot change.
- **Icons missing on a card** — the card falls back to the registry `icon` emoji, then the site favicon. Add an icon at `apps/<id>/icons/icon-192.png` or set `iconUrl` in `assets/apps.js`.
- **Songbook won't sync** — syncing needs a connection the first time. Tap ↻ in the top bar to retry; the app falls back between the CORS proxy and `songbase.life`.
- **Test can't read a PDF** — the PDF must contain selectable text (scanned PDFs need OCR first) and be at most 10 MB / 100 pages. Password-protected PDFs must be unlocked.

Still stuck? Ask in the [Discord](https://discord.gg/77euBtgZjU) or open an issue.

## Support

Join the **Discord** for help, quick questions, bug reports, and app ideas: <https://discord.gg/77euBtgZjU>.

You can also open an issue on GitHub: <https://github.com/atlantachristianstudents/acswebapps/issues>. Issues are best for reproducible bugs and feature requests; Discord is best for quick back-and-forth.

## Contributing

Issues, suggestions, and pull requests are welcome. Follow [CONTRIBUTING.md](CONTRIBUTING.md) for the complete workflow. Ordinary changes need one other collaborator's approval; new apps and major direction changes also need project-lead approval.

Run `python3 scripts/validate.py --base origin/main` before review, then record relevant browser checks in the PR. The validator uses Python's standard library and Node's built-in syntax checking; there is no dependency installation or build step. It checks classic inline and external JavaScript, manifests and their local targets, registry destinations, service-worker asset lists, and cache-version increases against the selected base.

The GitHub workflow runs on PRs and pushes to `main`. Branch protection, required checks, the shared backlog, and project-lead review assignments need repository setup; see the [setup checklist](CONTRIBUTING.md#repository-setup-checklist), including the scheduled Songbase updater's direct-push requirement.

Contributions to the home page should keep it dependency-free and accessible (keyboard operable, ARIA labels accurate).

## License

See the repository on GitHub for project licensing details. Define’s app code has its own [MIT License](apps/define/LICENSE), with separate [terms for the lexical sources](apps/define/docs/LICENSING.md).


## App usage analytics

Registered apps contain a self-contained, dependency-free `acswebapps-usage` script in their main `index.html`. Totals are collected by [GoatCounter](https://atlantachristianstudents.goatcounter.com); sign in there to view its Events section. Paths use the actual app folder name: `apps/<folder>/open`, `apps/<folder>/installed-open`, and `apps/<folder>/install`. Filter those paths to compare apps or event types. Do not add installed opens to opens: the former is a subset. Only visible document loads count as opens (including reloads); simply resuming an existing window does not count again. Browser-supported installs are partial observations, not a total installed user base. PWA caching is not counted as a download.

Only fixed app and event labels are explicitly sent via GoatCounter's tracking pixel endpoint; no third-party scripts, cookies, referrers, URL parameters, searches, user content, or persistent visitor identifiers are added. The service receives IP addresses and browser headers as part of the request. Do Not Track and Global Privacy Control suppress all reporting. Localhost, file hosting, and automated browsers are excluded. A per-tab sessionStorage queue retries offline/failed events on reconnection, when the tab becomes visible, and every minute after a visible failure. It holds at most 100 events for seven days and can be lost when a tab closes. Delivery time determines the date in the dashboard; blockers, interrupted requests, and browser install-event support make totals approximate.

When adding an app, copy the `acswebapps-usage` script into its main page, set its fixed folder identifier, document its usage counts, and bump its service-worker cache version. Keep copies synchronized. To change or disable collection, edit the endpoint or remove the script in every app and bump each affected cache version. The app directory itself, presentation-only windows, legacy redirect pages, and the starter template do not emit app events.

App navigation: the optional project link lives inside **About** when available, or the **?** help menu otherwise. It reads “[App Name] is part of the ACS Web Apps project,” with **ACS Web Apps project** linking to the app directory. The help menu is a floating **?** button in the bottom-right corner that opens a small panel above itself; apps that already show the project link elsewhere keep both.

The public name is **ACS Web Apps**. The site is served at the custom domain `https://acswebapps.com/` (the domain in `CNAME`), where the repo root is `/`; the GitHub Pages project site `https://atlantachristianstudents.github.io/acswebapps/` serves the same content one level deeper. `404.html` picks its base path at runtime so the back link works on both. Existing storage keys, cache prefixes, and analytics identifiers remain unchanged for compatibility.

Installed app naming: each manifest uses the app directory name for both `name` and `short_name`, so full and compact shortcut labels match. The home directory installs as **ACS Web Apps**.
