# Live Verses

Live transcription that detects spoken Bible verse references and displays
them on a rolling screen — newest verse large, previous ones stacked below.

## How it works

- Press **Start listening** (Chrome or Edge; microphone permission required).
  Rolling captions show interim and final transcript segments with timestamps.
- Spoken references are detected as you speak: "John chapter three verse
  sixteen", "Romans eight twenty eight", "Psalm twenty three verse one",
  ranges ("verses four through seven"), and context continuations
  ("later in verse eight"). Written forms like "John 3:16" also work.
  A pause between the numbers marks the chapter/verse boundary
  ("John 3 … 16", "Luke 17, 35"), and references split across speech
  segments still resolve ("John chapter three" … "sixteen") using the
  same running book/chapter context as Verse Inserter.
- Detected verses queue onto the display screen with verse text in the
  chosen version (Recovery Version by default, plus KJV/ASV/WEB/YLT/Darby/
  BBE/Douay-Rheims). Pin or dismiss any card; **Present** goes fullscreen
  for a projector.
- No microphone or unsupported browser? Paste/type lines, or run the
  built-in **Demo** simulated transcript.
- Export the transcript plus detected verses as a .txt file.
- Settings (version, speech language, minimum recognition confidence,
  detection sensitivity, auto-advance seconds, previous verses shown)
  persist between sessions.

## Privacy

Speech recognition uses the browser's Web Speech API. In Chrome/Edge that
service may send audio to the browser vendor for recognition. This app
itself sends no audio or transcript anywhere; transcripts stay in the tab
until you export them. Verse text is fetched once and cached on-device
for offline use. Speech recognition itself generally needs network access
to the browser's speech service.

## Files

- `index.html` — markup plus self-contained acswebapps blocks
- `style.css` — layout, rolling captions, verse screen, presentation mode
- `detector.js` — book table + reference detector adapted from Verse
  Inserter, plus spoken-reference normalization
- `app.js` — speech recognition, transcript, verse queue/display, export
- `sw.js` / `manifest.webmanifest` / `icons/icon.svg` — offline PWA shell

Works offline after first load (except speech recognition). Status: beta.
