# Show Time

The full and short installed-app names are both **Show Time**. The app lives at `apps/show-time/`; the former `apps/timer/` address redirects here. Existing `acswebapps-timer-*` storage keys are preserved so saved settings and history survive the move.

The app directory, browser favicon, installed shortcut, and Apple touch icon use the same display-and-clock logo. PNG install icons match `icons/icon.svg`; maskable and Apple touch icons use a full background so the platform can apply its own shape.

A minimal, full-screen timer, clock, and stopwatch (countdown default: 90 seconds) with light, dark, black-on-white, and white-on-black themes. No dependencies, accounts, or network requests beyond the app's own offline files.

- Select the **?** button in the bottom-right corner or press **/** or **?** to toggle keyboard shortcuts. Close the panel or press Escape to return.
- Press **T** or select the mode button to cycle **Timer → Clock → Stopwatch**. The button shows the current mode followed by the next one in muted text (for example, Timer → Clock); its tooltip spells out the same. Clock shows local time in 24-hour format. The selected mode and stopwatch state are saved in `acswebapps-timer-view`. Switching modes leaves running timers and stopwatches running in the background.
- In stopwatch mode, Enter starts/pauses/resumes; Space starts at zero or resets a paused stopwatch; R resets and restarts a running stopwatch. Reset sessions appear in history. Digits and arrows edit only the countdown. Theme, size, decimals, and fullscreen controls apply in every mode.
- Type digits as minutes and seconds: `130` → **01:30**, `5` → **00:05**. The first digit replaces the previous duration. Backspace corrects input. Seconds above 59 normalize; up to 9999:59 is supported.
- Left/right subtract/add one minute; down/up subtract/add one second. Editing is available while stopped or paused. Editing a paused session records it as changed.
- Press **M** or select the sound button to mute/unmute the completion chime. Sound is on by default, and your choice is remembered. Audio uses Web Audio with no external files.
- Press **A** or select the ambient button (top right) to open ambient sounds. Toggle them on or off, choose **Rain**, **Forest**, **Ocean**, or **White noise**, and adjust the volume with the slider. Ambient sound plays continuously — while the timer, clock, or stopwatch runs — until turned off; **A** or muting with **M** stops it immediately. Sounds are generated live with Web Audio (filtered noise and oscillators), so nothing is downloaded. The enabled state, sound, and volume are remembered; after reloading, audio resumes on your first click or key press (browsers require a user gesture before playing sound).
- Press **D** to cycle 0 → 1 → 2 decimal places (`01:30` through `01:30.00`) for the current mode. Timer, clock, and stopwatch each remember their own precision. Duration entry still uses minutes and whole seconds.
- **Keep screen on** is on by default in Settings and is remembered on this device. **Reset settings** turns it back on.
- The Pause button turns alert red while the timer is running.
- Status captions above the action buttons are visually hidden; screen readers still receive status updates.
- The colon stays steady while running, paused, or stopped.
- Enter starts, pauses, or resumes. Space starts an idle/finished timer, resets a paused timer to its original duration without starting it, and does nothing while running. Press **R** while running to reset to the original duration and immediately restart; the interrupted session is recorded as Reset. R does nothing while stopped or paused. Visible buttons also work on touch devices. Standard Enter/Space activation applies when a button has focus.
- Press **H** or select the theme button to cycle light → dark → black on white → white on black. Your choice is saved on this device.
- Press **−/+** to change the timer text size, **F** to toggle fitting it to the available space (press again to restore the previous size), and **Shift+F** to toggle browser full screen. Text size is saved and stays within the viewport when resized.
- The display fills the viewport with the **← ACS Web Apps** link inside the **?** keyboard shortcuts panel. Full screen optionally hides browser chrome where supported.
- The history icon in the bottom-left opens saved sessions. Full screen and sound use labeled icon buttons at the top; their icons reflect fullscreen and mute state. History stays out of the way until opened. The latest 100 completed, reset, or changed sessions are stored locally, with completion time and original duration. Select a history duration to reuse it while stopped. Clear history removes saved records.
- Active countdowns use a wall-clock deadline, so they catch up after backgrounding or device sleep. Reloading restores the timer. The browser may suspend execution while closed; completion is recorded on the next visit. A short chime plays on completion when sound is enabled and the browser allows audio. There are no background notifications; suspended/closed browsers cannot guarantee a timely chime, and completions more than five seconds late remain silent.
- Duration, timer state, history, theme, sound, decimal display, and text size (including fill mode) are remembered across reloads on the same browser and device. Browser full screen requires a fresh user action after reopening.
- Data uses `acswebapps-timer-v1`, theme uses `acswebapps-timer-theme`, display size uses `acswebapps-timer-size`, decimal display uses `acswebapps-timer-decimals`, sound uses `acswebapps-timer-muted`, and ambient sounds use `acswebapps-timer-ambient` in localStorage. If saving fails, the app continues with session-only history and shows a message in the history panel and when the timer is stopped. Use one tab for a timer; simultaneous tabs do not synchronize.

Open `index.html` directly or serve this folder on any static host. For installation, open over HTTPS or localhost, then use your browser's Install/Add to Home Screen action. After the first online visit, the service worker caches all required files for offline use. Fullscreen and installation availability vary by browser.

Increment `VERSION` in `sw.js` (currently `show-time-v49`) whenever a cached file changes. Only this app's caches are removed during upgrades; local history survives.

The app icon uses the same presentation-screen shape as Show Words and Show Songs, with a clock face and Show Time’s green palette.


## Usage counts

This app reports fixed app/event labels to GoatCounter for visible page opens, opens in standalone/minimal-ui mode (including iOS home-screen mode), and browser-supported `appinstalled` events. Reloads count as opens; returning to an already open app does not. Installed opens are a subset of all opens. Install detection is incomplete, especially on iOS; downloads and uninstall totals are not measured.

No entered content, searches, Scripture, lyrics, full URLs, referrers, cookies, or persistent visitor IDs are sent by this code. Like any external request, the analytics service receives the IP address and browser headers. Do Not Track and Global Privacy Control disable reporting. Localhost, file hosting, and automated browsers do not report. Offline/failed events retry in the same tab, with a limit of 100 events retained for seven days in sessionStorage; closing the tab can lose pending counts. Reports use delivery time, so delayed events appear on the day they are sent. Blockers and interrupted requests can cause missing or duplicate counts. Analytics failures never block app functionality.

Maintainers can view totals at https://atlantachristianstudents.goatcounter.com. In its Events view, filter by `apps/show-time/open`, `apps/show-time/installed-open`, or `apps/show-time/install`. The self-contained `acswebapps-usage` script in `index.html` must stay in sync with the other apps.

Navigation: find **← ACS Web Apps** inside the **?** help menu to return to the app directory.

The help menu identifies Show Time as part of the ACS Web Apps project, with a link to the app directory.

The time numbers do not show selection highlights or a text caret. Countdown entry by keyboard or the mobile numeric keyboard remains available.

Browser pinch-to-zoom is disabled. Single-finger scrolling, input editing, and the app’s own controls remain available.

**Check for updates** is available inside the app’s **?** help or About panel. Save your work first; the app checks for a newer version, downloads and activates it, and restarts when needed. Status messages cover offline use, failures, and an already-current app. Downloaded content in IndexedDB is preserved.
