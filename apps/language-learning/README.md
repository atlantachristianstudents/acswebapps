# Language Learning

Learn seven languages for Bible reading and Christian church life, offline:
Greek and Hebrew (reading the Bible), Korean, Chinese, Spanish, French and German
(speaking/listening with brothers and sisters).

- **Today** — spaced-repetition flashcards (SM-2, recall first then grade),
  daily new-word cap, streak and known-word progress per language.
- **Alphabet** — Greek, Hebrew (with final forms), Hangul, pinyin + tones,
  Spanish/French/German letters, accents and umlauts/ß; tap to hear examples, letter quiz.
- **Reading** — graded church-life phrases/verse fragments, tap a word for
  its gloss, listen and shadow, translation toggle.
- **Parallel** — same ministry/Bible portion side by side in English and
  the target language, sentence-aligned: tap a sentence to highlight both
  sides, tap a word for its gloss, transliteration toggle, listen/shadow
  per sentence or all, hide-English quiz mode, per-sentence progress.
  Paste your own parallel portion (English + translation) and sentences
  align automatically; stored only on this device.
- **🎵 Hymns** — learn every language by singing: original practice hymns
  aligned line-by-line in English + all seven languages, sing-along
  (line highlight + text-to-speech), language toggle, hymn vocabulary with
  pack glosses, search by number/title. Real hymnal hymns: links out to
  hymnal.net (its terms forbid copying lyrics/data into other apps),
  Show Songs (cross-language hymn numbers) and Songbook; optional
  user-initiated Songbase catalog sync cached in IndexedDB on-device
  (same source Songbook/Show Songs use), plus paste-import hymns you have
  rights to use (stored only on this device).
- **Grammar** — lessons per language; French is a full course (articles/
  gender, être/avoir, -er verbs, negation, questions, passé composé,
  futur proche, subjunctive in prayer/blessing, pronouns, liaison in hymns)
  with pronunciation notes (silent finals, nasal vowels, liaison).
- **Listening** — hear a word, choose the meaning (browser text-to-speech;
  voice availability varies by device/language).
- **Plan & settings** — sequenced curriculum (one Bible + one spoken
  language active at a time), active-language picker, new words/day,
  transliteration and speech-rate settings.

Starter packs: alphabet + 100 frequency/church-life words + 12 phrases per
language, with transliteration and gloss. French full pack: 162 words,
28 phrases, 10 grammar lessons. Greek NT / Hebrew OT fragments are
public-domain ancient texts; modern-language phrases are original. No
copyrighted Bible translation text is bundled. Progress is stored only in
this browser (localStorage). Works offline after first load.

## Files
- `index.html`, `style.css`, `app.js` — UI
- `engine.js` — pure SM-2/queue/quiz engine (unit-tested)
- `data.js` — bundled starter packs for all seven languages
- `parallel.js` — parallel-reading portions (original ministry-style +
  public-domain verse fragments; no copyrighted LSM/RcV text)
- `hymns.js` — aligned practice hymns + lawful hymn sources
- `sw.js` — offline cache (`language-learning-v3`)
