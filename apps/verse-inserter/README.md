# Verse Inserter

Paste or upload a document (outline, message, study notes), and Verse Inserter
finds the verse references in it, lets you review every uncertain one, and
inserts the verse text where you choose. Self-contained: everything lives in
this folder. It works offline.

## Features

- **Input**: paste text, or upload `.txt`, `.docx`, `.rtf`, or `.pdf`
  (including copy-protected PDFs that open without a password). Formatting,
  headings, and outline numbering (I. / A. / 1. / a. / (1) / (a)) are kept.
  Drag-and-drop works; the upload panel hides itself after an upload.
- **Detection**: all 66 books and their abbreviations (S.S., 1Cor, I Cor.,
  First Cor., half-verses like 1:4b), with running book/chapter context —
  "in Ephesians… chapter 3 verse 5… verse 8" resolves to Ephesians 3:8, a
  parenthetical (John 3:16) does not override the context, and a bare (5:13)
  sets the chapter for a following (v. 14). Bracketed page numbers like [409]
  are never treated as references. Ranges across chapters include all verses
  between the start and end, with the chapter shown when verse numbering restarts.
- **Fix detections**: tap a highlight to turn it off or correct it, select
  missed text to add it. Corrections follow the original reference when text
  before it changes. Pin "take this as the current book and chapter" at
  any point (following inferences recompute), and work the unified **Review**
  queue (context-reset, book, chapter, verse, and long-passage items, each
  with a plain-language reason). Long passages are shown in full by
  default (as the training prints them) and stay flagged in Verses/Review
  as an advisory; Settings can switch back to ask / none / truncate.
- **Versions**: Recovery Version first, plus public-domain KJV, ASV, WEB,
  YLT, Darby, BBE, and Douay-Rheims. Pick a version at the top; it works
  offline after first use. A custom verse API can be used instead
  (Settings → Verse text source).
- **Placement**: inline, above/below the paragraph, collected at the top or
  bottom, or collected on a new page before/after.
- **Training outline defaults**: a fresh install (and the **Training
  outline** preset / **Reset to defaults** in Customize or Settings) matches
  the December training print format exactly: RcV, verses below each point,
  Letter page, 11pt Century Schoolbook, black justified outline with bold
  Roman points and measured hanging indents (Roman text 114pt, A 136pt,
  1 154pt, a 173pt from the page edge), centered Message/title/Scripture
  Reading header, and blue (#0000FF) verse blocks indented to the point
  text (Scripture Reading verses at the body edge) with a bold abbreviated
  reference joined by an em dash and superscript bold verse numbers (first
  verse unnumbered). Preview, Final result, rich copy, and the `.txt` /
  `.html` / Word / PDF (print, Letter, page numbers, first page
  unnumbered) exports all use it. Saved custom settings are not wiped on
  upgrade — only devices still on the exact old defaults move over.
- **Customize verses**: a visual design board of preset looks (Training
  outline, Simple text, Quote bar, Shaded card, Compressed, …), each
  showing verses from different
  passages stacked one after another, plus granular controls (reference
  position/label style — full, abbreviation, or as written in the text —
  verse numbers, density, quotes, translation label).
- **Outline display**: document format (Training outline / Standard),
  indentation (training hanging / original / flat / extended) and optional
  outline path labels (IA3 or I.A.3), from the Outline button in the header.
- **Partial verses** (S. S. 1:4b): the suffix names a portion of the verse,
  not a fixed fraction. By default the verse splits into two parts at
  punctuation (a = first part, b = the other). In Review: Accept the
  default, use the Whole verse, or highlight the exact portion in the
  verse text. Repeated citations share one decision for all occurrences.
  Unconfirmed portions insert the proposal and stay flagged in Review.
- **Review bulk decisions** (collapsed by default): show all / show none /
  truncate all long passages over N verses, and confirm all uncertain.
- Customize verses can **remove brackets** from verse text (supplied
  words stay, only the [ ] characters go).
- **Final result**: the finished document with no highlighting or controls.
  **Open final** shows it standalone in a new tab with collapsible
  verses. **Save as** copies (rich copy for Word/Docs) or downloads `.txt`,
  `.html`, Word (`.doc`), or PDF via print.
- Settings and per-document decisions are remembered on the device.

## Files

- `index.html` — markup plus the self-contained ACS Web Apps blocks
  (usage, no-pinch, directory-home, updater)
- `style.css` — app styles (light/dark)
- `verse-inserter.js` — book table, reference detector with running
  context, outline structure, samples; loadable in Node for tests
- `extraction.js` — DOCX/RTF/PDF extraction, incl. empty-password RC4
- `app.js` — UI logic: state, rendering, review queue, customize panel,
  version loading, copy/export
- `sw.js` / `manifest.webmanifest` / `icons/icon.svg` — PWA shell

## Known limits (static version)

- **Image OCR** uses the browser's built-in text detection where available
  (Chrome on Android/desktop); other browsers get guidance instead of a
  transcription. Scanned or print-to-PDF files with no text layer cannot be
  read directly — export/screenshot the pages as images for OCR, or upload
  the original file (print-to-PDF loses the text layer).
- PDF extraction is hand-written: most text-based PDFs work, including
  empty-password copy-protected ones; complex layouts may need cleanup in
  the text box, which is always editable.
- Exact fonts, colors, and page layout are not preserved; structure,
  emphasis, headings, and outline numbering are.

## Data sources and licensing

- **Recovery Version (RcV)** — primary version. It works offline. For
  non-commercial reading by ACS Web Apps.
- **Other versions** — public-domain English texts (KJV, ASV, WEB, YLT,
  Darby, BBE, Douay-Rheims), the same set Bible Compare offers. Modern
  copyrighted translations are not offered.

## Offline behavior

- The app shell is cached by `sw.js` (`verse-inserter-v2`); bump `VERSION`
  (and the updater `data-version` in `index.html`) when files change.
- Bible versions work offline after first use and survive app updates.
