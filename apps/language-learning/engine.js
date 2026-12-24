// Language Learning engine: SM-2 spaced repetition + quiz helpers.
// Pure functions, no DOM — unit-tested in Node, used by app.js in browser.
(function (global) {
  "use strict";
  var DAY = 86400000;

  // SM-2: state {ef, reps, interval(days), due(ms)}; grade 0=Again 3=Hard 4=Good 5=Easy
  function newCard(now) { return { ef: 2.5, reps: 0, interval: 0, due: now || 0, lapses: 0 }; }
  function review(card, grade, now) {
    var c = { ef: card.ef, reps: card.reps, interval: card.interval, due: card.due, lapses: card.lapses || 0 };
    if (grade < 3) { c.reps = 0; c.interval = 0; c.lapses++; c.due = now + 10 * 60000; }
    else {
      if (c.reps === 0) c.interval = grade === 5 ? 3 : 1;
      else if (c.reps === 1) c.interval = grade === 3 ? 3 : 6;
      else c.interval = Math.max(1, Math.round(c.interval * c.ef * (grade === 3 ? 0.8 : grade === 5 ? 1.3 : 1)));
      c.reps++;
      c.due = now + c.interval * DAY;
    }
    c.ef = Math.max(1.3, c.ef + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)));
    return c;
  }
  function isDue(card, now) { return !card || card.due <= now; }
  function isKnown(card) { return !!card && card.reps >= 2 && card.interval >= 6; }

  // Build today's queue: due reviews first (oldest due first), then up to
  // newCap unseen words, in pack order (frequency/church priority).
  function buildQueue(words, states, now, newCap) {
    var due = [], fresh = [];
    words.forEach(function (w, i) {
      var s = states[i];
      if (!s) fresh.push(i);
      else if (s.due <= now) due.push(i);
    });
    due.sort(function (a, b) { return states[a].due - states[b].due; });
    return { queue: due.concat(fresh.slice(0, newCap)), dueCount: due.length, newCount: Math.min(newCap, fresh.length), unseen: fresh.length };
  }

  function shuffle(arr, rng) {
    var a = arr.slice(), r = rng || Math.random;
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // Multiple choice: correct index + 3 distractors with distinct glosses.
  function choices(words, correctIdx, rng) {
    var seen = {}, pool = [];
    seen[words[correctIdx].g] = 1;
    shuffle(words.map(function (_, i) { return i; }), rng).forEach(function (i) {
      if (i !== correctIdx && !seen[words[i].g] && pool.length < 3) { seen[words[i].g] = 1; pool.push(i); }
    });
    return shuffle(pool.concat([correctIdx]), rng);
  }
  function streak(days, today) { // days: {yyyy-mm-dd:true}
    var n = 0, d = new Date(today + "T12:00:00");
    function key(x) { return x.toISOString().slice(0, 10); }
    if (!days[key(d)]) d = new Date(d - DAY);
    while (days[key(d)]) { n++; d = new Date(d - DAY); }
    return n;
  }
  // Parallel reading: split pasted text into sentences (Latin + CJK
  // punctuation, newlines as boundaries) and align two versions by order.
  function splitSentences(text) {
    var out = [];
    String(text || "").split(/\n+/).forEach(function (para) {
      var parts = para.match(/[^.!?。！？…]+[.!?。！？…]+["'”’»)]*|[^.!?。！？…]+$/g) || [];
      parts.forEach(function (p) { p = p.trim(); if (p) out.push(p); });
    });
    return out;
  }
  function alignSentences(enText, targetText) {
    var en = splitSentences(enText), tg = splitSentences(targetText), rows = [];
    for (var i = 0; i < Math.max(en.length, tg.length); i++)
      rows.push({ en: en[i] || "", text: tg[i] || "", t: "" });
    return rows;
  }
  function parallelProgress(doneCount, total) {
    if (!total) return 0;
    return Math.max(0, Math.min(100, Math.round(100 * doneCount / total)));
  }

  // Hymns: normalize a user-imported / Songbase-sync hymn into the shared
  // model {id, number, title:{code:text}, lines:{code:[line,...]}}.
  // Defensive about Songbase shapes; never fetches anything itself.
  function hymnLines(raw) {
    if (Array.isArray(raw)) return raw.map(function (x) { return String(x).trim(); }).filter(Boolean);
    return String(raw || "").split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function normalizeHymn(raw, fallbackLang) {
    if (!raw || typeof raw !== "object") return null;
    var lang = String(raw.language || raw.lang || fallbackLang || "en").toLowerCase().slice(0, 2);
    var title = {}, lines = {};
    if (raw.title && typeof raw.title === "object") title = raw.title;
    else if (raw.title || raw.name) title[lang] = String(raw.title || raw.name);
    if (raw.lines && typeof raw.lines === "object" && !Array.isArray(raw.lines)) {
      Object.keys(raw.lines).forEach(function (k) { lines[k] = hymnLines(raw.lines[k]); });
    } else {
      var body = raw.lyrics || raw.text || raw.body || raw.verses || raw.lines;
      if (Array.isArray(body) && body.length && typeof body[0] === "object") {
        body = body.map(function (v) { return v.text || v.lyrics || ""; }).join("\n");
      }
      if (body) lines[lang] = hymnLines(body);
    }
    if (!Object.keys(lines).length && !Object.keys(title).length) return null;
    return { id: String(raw.id || raw.number || raw.hymn_number || title[lang] || "hymn"),
      number: String(raw.number || raw.hymn_number || raw.no || ""),
      title: title, lines: lines, kind: raw.kind || "imported" };
  }
  function normalizeSongbase(payload) {
    var list = Array.isArray(payload) ? payload
      : (payload && (payload.songs || payload.hymns || payload.data || payload.results)) || [];
    if (!Array.isArray(list) && list && typeof list === "object") list = Object.values(list);
    return (list || []).map(function (r) { return normalizeHymn(r); }).filter(Boolean);
  }
  // Vocabulary in a hymn line set: unique tokens, pack gloss when known.
  function hymnVocab(lines, words) {
    var gloss = {};
    (words || []).forEach(function (w) { gloss[String(w.w).toLowerCase()] = w; });
    var seen = {}, out = [];
    (lines || []).forEach(function (line) {
      String(line).split(/[^\p{L}\p{M}'’-]+/u).forEach(function (tok) {
        var key = tok.toLowerCase();
        if (!tok || seen[key]) return; seen[key] = 1;
        out.push({ w: tok, known: gloss[key] || null });
      });
    });
    return out;
  }
  function hymnSearch(hymns, query, lang) {
    var q = String(query || "").trim().toLowerCase();
    if (!q) return hymns.slice(0, 50);
    return hymns.filter(function (h) {
      if (String(h.number).toLowerCase() === q) return true;
      var titles = Object.values(h.title || {}).join(" ").toLowerCase();
      var body = ((h.lines && h.lines[lang]) || []).join(" ").toLowerCase();
      return titles.indexOf(q) >= 0 || body.indexOf(q) >= 0 || String(h.number).toLowerCase().indexOf(q) >= 0;
    }).slice(0, 50);
  }
  var api = { DAY: DAY, newCard: newCard, review: review, isDue: isDue, isKnown: isKnown, buildQueue: buildQueue, shuffle: shuffle, choices: choices, streak: streak, splitSentences: splitSentences, alignSentences: alignSentences, parallelProgress: parallelProgress, hymnLines: hymnLines, normalizeHymn: normalizeHymn, normalizeSongbase: normalizeSongbase, hymnVocab: hymnVocab, hymnSearch: hymnSearch };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.LangEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
