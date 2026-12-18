# Verse Lookup

The full and short installed-app names are both **Show Words**.

An installable, offline verse presenter for projectors, livestreams, and external displays.

## Install (needs the files served over HTTPS once, so the browser can cache them)

Put this whole folder on any static HTTPS host (GitHub Pages, Netlify, Cloudflare Pages, your own site).
Open the address once while online; the app caches itself. After that it works with no connection.

- iPhone/iPad (Safari): Share > Add to Home Screen
- Android (Chrome): menu > Install app
- Windows/Mac/Linux (Chrome or Edge): install icon in the address bar

## Notes

- After the first visit, the service worker serves cached app pages immediately. Show Words opens with the locally saved Recovery Version (RcV) when available. A new device downloads the text from the shared RcV source. After 15 days the app checks for refreshed text in the background and keeps the saved copy if the refresh fails.
- After the primary text is ready, Show Words loads NIV, KJV, ESV, NLT, NKJV, CSB, NASB, SBLGNT, THGNT, Leningrad Codex, and Aleppo Codex in the background from a pinned revision of [Beblia’s XML repository](https://github.com/Beblia/Holy-Bible-XML-Format). Open **Settings → Translations** or **Manage translations** beside the active editions. Check individual built-in editions to include them in the current session. Uncheck to hide one and check it again to restore it immediately once downloaded. **Show all** and **Hide all** change the whole selection. The app loads selected editions next in the queue, shows progress beside each edition, and offers **Retry failed downloads**. Built-in extras start hidden on each page load. These editions are held in memory for the current session. RcV and imported editions are saved for offline use. Embedded copies use only the text included in the export.
- Additional verse text files can be imported and stored on that device.
- In search and presentation modes, press **1–9** to select versions 1–9 or **0** to select the tenth version. Digits typed in a text field continue to enter text.
- In grouped passages, the focus ring surrounds the verse and its superscript number together.
- Press **X** on a selected search result or while viewing a verse in presentation or side-by-side mode to open its Hebrew or Greek text analysis on BibleHub in a new tab. With pronunciation active in presentation, **X** follows the pronunciation cursor. In a scrolling presentation or slide, it otherwise opens the first visible verse, even when that verse is partly scrolled offscreen. On a fitted slide, it uses the first verse when pronunciation is off.
- In side-by-side comparison (**S**), the selected translation appears first. Click a translation row or press **1–9** (**0** selects the tenth version) to select it. Number shortcuts use the original version numbers, even when the rows move. **F** fits all comparison rows to the screen; press it again to restore the previous size. Fill refits when the verse, selected translation, or window size changes. **Backspace** resets comparison text size. The **BibleHub ↗** button or **H** shortcut opens the currently displayed verse’s BibleHub parallel page in a new tab (internet required).
- Enter exits present mode while keeping browser full screen active. Shift+F toggles full screen.
- In scroll presentation, Shift+B / Shift+N adds the previous / next chapter while keeping the visible verse at the same screen position, including when expanding a regular scrolling verse view. Scrollbar space is reserved to keep line wrapping steady.
- Exiting scroll presentation returns the cursor to the most recent first fully visible verse. Chapter context retains the last matching result when the visible verse is outside the search results; existing multi-verse selections are preserved.
- In scroll presentation, turning on pronunciation starts at the first fully visible word in the text area. Pronunciation mode takes priority for arrow keys and H/J/K/L (including Shift); these keys move the pronunciation cursor, and the view scrolls as needed to keep the current word visible.
- In the cog panel under **Images**, use **Import background picture…** beside the logo controls. The picture fills the presentation behind the text, including on the audience display, and is saved in this browser.
- When you replace `index.html` with a newer version, change `VERSION` in `sw.js` so devices pick it up.

## External display

With a display connected, fitted and scrolling presentations open a control panel on this device with a live audience preview. In Scroll Present, use **Scroll up**, **Scroll down**, the keyboard, or a vertical swipe or mouse wheel over the preview to move the passage on both screens. For grouped slides, **Previous slide** and **Next slide** preview the opening verse of each neighboring slide and jump directly to it. On staged slides, **Previous step** and **Next step** move through reveals.

- Scrolling slides show each Scripture reference or range inline at the start of its passage on both screens.
- The audience display follows the presenting device’s theme and custom colors while waiting or showing verses. In **Auto**, both screens use the presenting device’s light or dark setting.
- Choose a version at the top of the controller or press **1–9** or **0** on the presenting device. The audience display updates in place, and scrolling presentations keep your reading position.
- Chrome/Edge (Android, desktop): Display... > Cast or connected display. Needs https. The display page loads on the TV/Chromecast.
- Any browser: Display... > Open a display window, then drag it to the other screen (iPad Stage Manager, Android desktop mode, computers).
- Press **Command+D** in Show Words to open or close the display window.
- iPhone/iPad Safari cannot send a page to a wired or AirPlay display; it only mirrors the whole screen.

Keep `display.html` in the same folder as `index.html`. Settings: cog panel > Presenting (Auto / This screen / External display).

## Import outline

Cog panel → **Import outline…** reads a PDF or .txt outline and puts the verses each point cites into the search box, one part per point, separated by `|` (the Scripture Reading becomes the first part). Press Enter to present them as slides.

- A point cites verses after its last em dash (`…—Rev. 2:4; 3:8`) or in parentheses (`(Rev. 2:14)`).
- `v.`/`vv.` and a bare `2:7` take their book or chapter from the verse before; the status line says how many did, so check those.
- PDFs are read in the browser (no upload). Scanned PDFs without text cannot be read.


## Usage counts

This app reports fixed app/event labels to GoatCounter for visible page opens, opens in standalone/minimal-ui mode (including iOS home-screen mode), and browser-supported `appinstalled` events. Reloads count as opens; returning to an already open app does not. Installed opens are a subset of all opens. Install detection is incomplete, especially on iOS; downloads and uninstall totals are not measured.

No entered content, searches, Scripture, lyrics, full URLs, referrers, cookies, or persistent visitor IDs are sent by this code. Like any external request, the analytics service receives the IP address and browser headers. Do Not Track and Global Privacy Control disable reporting. Localhost, file hosting, and automated browsers do not report. Offline/failed events retry in the same tab, with a limit of 100 events retained for seven days in sessionStorage; closing the tab can lose pending counts. Reports use delivery time, so delayed events appear on the day they are sent. Blockers and interrupted requests can cause missing or duplicate counts. Analytics failures never block app functionality.

Maintainers can view totals at https://atlantachristianstudents.goatcounter.com. In its Events view, filter by `apps/show-words/open`, `apps/show-words/installed-open`, or `apps/show-words/install`. The self-contained `acswebapps-usage` script in `index.html` must stay in sync with the other apps.

Navigation: find **← ACS Web Apps** inside the **?** help menu to return to the app directory.

The help menu identifies Show Words as part of the ACS Web Apps project, with a link to the app directory.

Browser pinch-to-zoom is disabled. Single-finger scrolling, input editing, and the app’s own controls remain available.

Press **⌘+U** or choose **Check for updates** in the app’s **?** help panel. Save your work first. The app checks for a newer version, downloads and activates it, and restarts when needed. Status messages cover offline use, failures, and an already-current app. Downloaded content in IndexedDB is preserved.

Translation buttons and side-by-side rows support click-and-drag reordering; number shortcuts follow the new order and the active translation stays selected. Reordering applies to the current session; automatic translations use their default order on reload. Temporary translations remain session-only. Use **Import text files…** to add local translations. Removing saved text asks for confirmation. Choose **Add back** in the same panel to restore it until the page is closed or reloaded. After that, an imported translation can be added again from its original file.

Greek and Hebrew editions provide verse text without a critical apparatus. Hebrew source numbering is preserved and can differ from English numbering; source omissions remain unavailable. Use version buttons beyond version 10, or drag an edition earlier to give it a number shortcut. Hebrew verse bodies use automatic text direction.

Link directly to a verse, chapter, or passage with `?ref=John%203%3A16-18` or `#ref=John%203%3A16-18`. Show Words runs the lookup once the Bible text loads. If both forms are present, the fragment takes precedence.
