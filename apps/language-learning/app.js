(function () {
  "use strict";
  var E = window.LangEngine, DATA = window.LANG_DATA;
  var ORDER = ["el", "he", "ko", "zh", "es", "fr", "de"];
  var TTS = { el: "el-GR", he: "he-IL", ko: "ko-KR", zh: "zh-CN", es: "es-ES", fr: "fr-FR", de: "de-DE" };
  var store = {
    get: function (k, d) { try { var v = JSON.parse(localStorage.getItem("lang-learn:" + k)); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("lang-learn:" + k, JSON.stringify(v)); } catch (e) {} }
  };
  var lang = store.get("lang", "el");
  var active = store.get("active", ["el", "es"]);
  var newCap = store.get("newCap", 10);
  var rate = store.get("rate", 0.85);
  var showTranslit = store.get("translit", true);
  var tab = "today";
  try { var qp = new URLSearchParams(location.search);
    if (ORDER.indexOf(qp.get("lang")) >= 0) lang = qp.get("lang");
    if (["today","alphabet","reading","parallel","hymns","grammar","listen","plan"].indexOf(qp.get("tab")) >= 0) tab = qp.get("tab");
  } catch (e) {}
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function todayKey() { return new Date().toISOString().slice(0, 10); }
  function states(code) { return store.get("srs:" + code, {}); }
  function saveStates(code, s) { store.set("srs:" + code, s); }
  function markDay() { var d = store.get("days", {}); d[todayKey()] = true; store.set("days", d); }

  function speak(text, code) {
    if (!("speechSynthesis" in window)) { $("ttsNote").textContent = "Text-to-speech isn't available in this browser."; return; }
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = TTS[code]; u.rate = rate;
    var v = speechSynthesis.getVoices().filter(function (x) { return x.lang && x.lang.toLowerCase().indexOf(TTS[code].slice(0, 2)) === 0; })[0];
    if (v) u.voice = v;
    else $("ttsNote").textContent = "No " + DATA[code].name + " voice on this device — audio may use a default voice or stay silent. Reading/transliteration still work.";
    speechSynthesis.speak(u);
  }
  if ("speechSynthesis" in window) speechSynthesis.getVoices();

  function knownCount(code) {
    var s = states(code); return DATA[code].words.filter(function (_, i) { return E.isKnown(s[i]); }).length;
  }
  function dueInfo(code) { return E.buildQueue(DATA[code].words, states(code), Date.now(), newCap); }

  function renderLangs() {
    $("langs").innerHTML = ORDER.map(function (c) {
      var d = dueInfo(c);
      return '<button data-lang="' + c + '" aria-pressed="' + (c === lang) + '">' + esc(DATA[c].name) +
        (active.indexOf(c) >= 0 ? " ●" : "") + ' <span class="muted">' + (d.dueCount + d.newCount) + "</span></button>";
    }).join("");
    Array.prototype.forEach.call($("langs").children, function (b) {
      b.onclick = function () { lang = b.dataset.lang; store.set("lang", lang); session = null; render(); };
    });
    var days = store.get("days", {});
    $("summary").textContent = "🔥 " + E.streak(days, todayKey()) + "-day streak · Active: " +
      active.map(function (c) { return DATA[c].name; }).join(" + ") +
      " · Known: " + ORDER.map(function (c) { return DATA[c].name + " " + knownCount(c); }).join(" · ");
  }

  // ---- Today / flashcards ----
  var session = null;
  function startSession() {
    var q = dueInfo(lang);
    session = { queue: q.queue.slice(), done: 0, total: q.queue.length, revealed: false };
    render();
  }
  function viewToday(el) {
    var d = DATA[lang], q = dueInfo(lang);
    if (!session) {
      el.innerHTML = '<div class="panel"><h2>Today — ' + esc(d.name) + "</h2>" +
        "<p>" + q.dueCount + " reviews due · " + q.newCount + " new words · " + q.unseen + " unseen in starter pack · " +
        knownCount(lang) + "/" + d.words.length + " known</p>" +
        '<div class="progress"><i style="width:' + Math.round(100 * knownCount(lang) / d.words.length) + '%"></i></div>' +
        "<p class=\"muted\">Recall first, then reveal. Small daily beats weekly marathon — one Bible language + one spoken language active (Settings).</p>" +
        '<button class="primary" id="startBtn"' + (q.queue.length ? "" : " disabled") + ">Start session (" + q.queue.length + ")</button>" +
        (q.queue.length ? "" : '<p class="muted">All caught up. Come back tomorrow, or read/listen in the other tabs.</p>') + "</div>";
      var b = $("startBtn"); if (b) b.onclick = startSession;
      return;
    }
    if (!session.queue.length) {
      el.innerHTML = '<div class="panel card"><div class="big">✓</div><p>Session done — ' + session.done + ' cards.</p>' +
        '<button class="primary" id="againBtn">Back</button></div>';
      $("againBtn").onclick = function () { session = null; render(); };
      return;
    }
    var idx = session.queue[0], w = d.words[idx], isNew = !states(lang)[idx];
    el.innerHTML = '<div class="panel card"><p class="muted">' + (session.done + 1) + " / " + session.total +
      (isNew ? " · new" : " · review") + ' · <span class="chip">' + esc(w.cat || "") + "</span></p>" +
      '<div class="big"' + (lang === "he" ? ' dir="rtl"' : "") + ">" + esc(w.w) + "</div>" +
      (showTranslit ? '<div class="translit">' + esc(w.t) + "</div>" : "") +
      '<div class="row" style="justify-content:center;margin-top:10px"><button id="sayBtn">🔊 Listen</button>' +
      (session.revealed ? "" : '<button class="primary" id="revealBtn">Show meaning</button>') + "</div>" +
      (session.revealed
        ? '<div class="gloss">' + esc(w.g) + '</div><div class="grades">' +
          [[0, "Again"], [3, "Hard"], [4, "Good"], [5, "Easy"]].map(function (g) {
            return '<button data-grade="' + g[0] + '">' + g[1] + "</button>";
          }).join("") + "</div>"
        : '<p class="muted">Say the meaning out loud first — retrieval is what makes it stick.</p>') +
      "</div>";
    $("sayBtn").onclick = function () { speak(w.w, lang); };
    var r = $("revealBtn"); if (r) r.onclick = function () { session.revealed = true; render(); };
    Array.prototype.forEach.call(el.querySelectorAll("[data-grade]"), function (b) {
      b.onclick = function () {
        var s = states(lang), grade = +b.dataset.grade;
        s[idx] = E.review(s[idx] || E.newCard(Date.now()), grade, Date.now());
        saveStates(lang, s); markDay();
        session.queue.shift();
        if (grade === 0) session.queue.push(idx); // relearn this session
        else session.done++;
        session.revealed = false; render();
      };
    });
  }

  // ---- Alphabet ----
  function viewAlphabet(el) {
    var d = DATA[lang];
    el.innerHTML = '<div class="panel"><h2>' + esc(d.name) + " alphabet</h2>" +
      '<p class="muted">Tap a letter to hear its example. Learn to read aloud without transliteration — that unlocks everything else.</p>' +
      '<div class="alpha">' + d.alphabet.map(function (a, i) {
        return '<button data-a="' + i + '"><span class="ch">' + esc(a.char) + "</span>" + esc(a.name) +
          '<br><span class="muted">' + esc(a.sound) + "</span></button>";
      }).join("") + '</div><div id="alphaDetail" style="margin-top:12px"></div>' +
      '<div class="row"><button class="primary" id="alphaQuizBtn">Quiz me</button></div><div id="alphaQuiz"></div></div>';
    Array.prototype.forEach.call(el.querySelectorAll("[data-a]"), function (b) {
      b.onclick = function () {
        var a = d.alphabet[+b.dataset.a];
        $("alphaDetail").innerHTML = '<span class="big">' + esc(a.char) + "</span> " + esc(a.name) + " — " + esc(a.sound) +
          (a.example ? '<br>Example: <b>' + esc(a.example) + "</b> (" + esc(a.exampleGloss || "") + ")" : "");
        if (a.example) speak(a.example, lang);
      };
    });
    $("alphaQuizBtn").onclick = function () {
      var i = Math.floor(Math.random() * d.alphabet.length), a = d.alphabet[i];
      var opts = E.shuffle(d.alphabet.map(function (_, j) { return j; })).filter(function (j) { return j !== i; }).slice(0, 3).concat([i]);
      opts = E.shuffle(opts);
      $("alphaQuiz").innerHTML = '<p>Which letter is <b>' + esc(a.name) + "</b> (" + esc(a.sound) + ')?</p><div class="choices">' +
        opts.map(function (j) { return '<button data-q="' + j + '">' + esc(d.alphabet[j].char) + "</button>"; }).join("") + "</div>";
      Array.prototype.forEach.call($("alphaQuiz").querySelectorAll("[data-q]"), function (b) {
        b.onclick = function () {
          b.className = +b.dataset.q === i ? "right" : "wrong"; markDay();
          if (+b.dataset.q === i) setTimeout(function () { $("alphaQuizBtn").click(); }, 700);
        };
      });
    };
  }

  // ---- Reading / phrases ----
  function viewReading(el) {
    var d = DATA[lang];
    var glossMap = {};
    d.words.forEach(function (w) { glossMap[w.w.toLowerCase()] = w; });
    el.innerHTML = '<div class="panel"><h2>Church-life reading — ' + esc(d.name) + "</h2>" +
      '<p class="muted">Tap a word for its gloss. Listen, then shadow: repeat along with the audio. Translation toggle keeps coverage high.</p>' +
      d.phrases.map(function (p, pi) {
        var tokens = p.text.split(/(\s+)/).map(function (tok) {
          if (!tok.trim()) return tok;
          var clean = tok.replace(/[.,;:!?¿¡"'()«»]/g, "");
          return '<button data-tok="' + esc(clean) + '">' + esc(tok) + "</button>";
        }).join("");
        return '<div class="phrase"><div class="text"' + (lang === "he" ? ' dir="rtl"' : "") + ">" + tokens + "</div>" +
          (showTranslit && p.t ? '<div class="translit">' + esc(p.t) + "</div>" : "") +
          '<div class="row"><button data-say="' + pi + '">🔊 Listen &amp; shadow</button>' +
          '<button data-tr="' + pi + '">Translation</button>' + (p.ref ? '<span class="chip">' + esc(p.ref) + "</span>" : "") + "</div>" +
          '<div class="muted" id="tr' + pi + '" hidden>' + esc(p.g) + "</div></div>";
      }).join("") + '<div id="tokGloss" class="muted" style="margin-top:10px"></div></div>';
    Array.prototype.forEach.call(el.querySelectorAll("[data-tok]"), function (b) {
      b.onclick = function () {
        var w = glossMap[b.dataset.tok.toLowerCase()];
        $("tokGloss").textContent = w ? w.w + " · " + w.t + " — " + w.g : b.dataset.tok + " — not in starter pack yet; use the line translation.";
        speak(b.dataset.tok, lang);
      };
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-say]"), function (b) {
      b.onclick = function () { speak(d.phrases[+b.dataset.say].text, lang); markDay(); };
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-tr]"), function (b) {
      b.onclick = function () { var t = $("tr" + b.dataset.tr); t.hidden = !t.hidden; };
    });
  }

  // ---- Listening quiz ----
  function viewListen(el) {
    var d = DATA[lang];
    el.innerHTML = '<div class="panel"><h2>Listening — ' + esc(d.name) + "</h2>" +
      '<p class="muted">Hear the word, choose the meaning. Uses your browser\'s voice for this language if available.</p>' +
      '<button class="primary" id="listenStart">▶ Hear a word</button><div id="listenQuiz"></div></div>';
    $("listenStart").onclick = function () {
      var i = Math.floor(Math.random() * d.words.length), w = d.words[i];
      speak(w.w, lang);
      var opts = E.choices(d.words, i);
      $("listenQuiz").innerHTML = '<div class="row" style="margin-top:10px"><button id="replay">🔊 Again</button></div><div class="choices">' +
        opts.map(function (j) { return '<button data-q="' + j + '">' + esc(d.words[j].g) + "</button>"; }).join("") + "</div>" +
        '<div id="listenAns" class="muted"></div>';
      $("replay").onclick = function () { speak(w.w, lang); };
      Array.prototype.forEach.call($("listenQuiz").querySelectorAll("[data-q]"), function (b) {
        b.onclick = function () {
          var ok = +b.dataset.q === i;
          b.className = ok ? "right" : "wrong"; markDay();
          $("listenAns").textContent = w.w + " · " + w.t + " — " + w.g;
          if (ok) setTimeout(function () { $("listenStart").click(); }, 900);
        };
      });
    };
  }

  // ---- Parallel reading ----
  var parSel = -1, parRevealed = {}, parPasteOpen = false;
  function parPortions() {
    var custom = store.get("parCustom:" + lang, []);
    return (window.PARALLEL_DATA[lang] || []).concat(custom);
  }
  function parDone() { return store.get("parDone:" + lang, {}); }
  function viewParallel(el) {
    var d = DATA[lang], portions = parPortions();
    var curId = store.get("parId:" + lang, portions[0] && portions[0].id);
    var portion = portions.filter(function (p) { return p.id === curId; })[0] || portions[0];
    var hideEn = store.get("parHideEn", false);
    var done = parDone(), doneHere = done[portion.id] || [];
    var totalAll = portions.reduce(function (n, p) { return n + p.sentences.length; }, 0);
    var doneAll = portions.reduce(function (n, p) { return n + (done[p.id] || []).length; }, 0);
    var glossMap = {};
    d.words.forEach(function (w) { glossMap[w.w.toLowerCase()] = w; });
    function wordBtns(text) {
      if (lang === "zh") return text.split("").map(function (ch) {
        return /[\u4e00-\u9fff]/.test(ch) ? '<button data-ptok="' + esc(ch) + '">' + esc(ch) + "</button>" : esc(ch);
      }).join("");
      return text.split(/(\s+)/).map(function (tok) {
        if (!tok.trim()) return tok;
        var clean = tok.replace(/[.,;:!?¿¡"'()«»。、]/g, "");
        return '<button data-ptok="' + esc(clean) + '">' + esc(tok) + "</button>";
      }).join("");
    }
    el.innerHTML = '<div class="panel"><h2>Parallel reading — ' + esc(d.name) + "</h2>" +
      '<p class="muted">Same portion in English and ' + esc(d.name) + ', sentence by sentence. Tap a sentence to highlight both sides, tap a word for its gloss, listen and shadow each sentence. Hide English to quiz yourself, then tap to reveal.</p>' +
      '<div class="row">' + portions.map(function (p) {
        var pd = (done[p.id] || []).length;
        return '<button data-portion="' + esc(p.id) + '" aria-pressed="' + (p.id === portion.id) + '">' + esc(p.title) +
          (p.ref ? " · " + esc(p.ref) : "") + ' <span class="muted">' + pd + "/" + p.sentences.length + "</span></button>";
      }).join("") + "</div>" +
      '<div class="row" style="margin-top:10px"><button id="parHideBtn" aria-pressed="' + hideEn + '">' + (hideEn ? "👁 Show English" : "🙈 Hide English (quiz)") + "</button>" +
      '<button id="parTranslitBtn" aria-pressed="' + showTranslit + '">Transliteration</button>' +
      '<button id="parPlayAll">▶ Listen &amp; shadow all</button>' +
      '<button id="parPasteBtn">✎ Paste my own portion</button>' +
      (portion.custom ? '<button id="parDelete">Delete this portion</button>' : "") + "</div>" +
      '<p class="muted">Progress: ' + doneHere.length + "/" + portion.sentences.length + " sentences here · " + doneAll + "/" + totalAll + " in " + esc(d.name) + "</p>" +
      '<div class="progress"><i style="width:' + E.parallelProgress(doneHere.length, portion.sentences.length) + '%"></i></div>' +
      '<div id="parPaste" ' + (parPasteOpen ? "" : "hidden") + '><h3>Paste your own parallel portion</h3>' +
      '<p class="muted">Paste the same ministry/Bible portion in English and in ' + esc(d.name) + ' — sentences are aligned in order automatically. Best when both sides have the same number of sentences. Stored only on this device.</p>' +
      '<label class="chk">Title <input id="parTitle" type="text" placeholder="My portion" style="flex:1"></label>' +
      '<label>English<textarea id="parEn" rows="5" placeholder="Paste English here…"></textarea></label>' +
      '<label>' + esc(d.name) + '<textarea id="parTg" rows="5" placeholder="Paste translation here…"></textarea></label>' +
      '<div class="row"><button class="primary" id="parSave">Align &amp; save</button><span class="muted" id="parPasteMsg"></span></div></div>' +
      '<div id="parGloss" class="muted" style="margin:10px 0" role="status"></div>' +
      portion.sentences.map(function (s, i) {
        var isDone = doneHere.indexOf(i) >= 0, revealed = !hideEn || parRevealed[portion.id + ":" + i];
        return '<div class="par-row' + (i === parSel ? " sel" : "") + '" data-row="' + i + '">' +
          '<div class="par-en">' + (revealed ? esc(s.en) : '<button data-reveal="' + i + '">Tap to reveal English</button>') + "</div>" +
          '<div class="par-tg"><div class="text"' + (lang === "he" ? ' dir="rtl"' : "") + ">" + wordBtns(s.text) + "</div>" +
          (showTranslit && s.t ? '<div class="translit">' + esc(s.t) + "</div>" : "") +
          '<div class="row"><button data-psay="' + i + '">🔊 Listen &amp; shadow</button>' +
          '<button data-pdone="' + i + '" aria-pressed="' + isDone + '">' + (isDone ? "✓ Done" : "Mark done") + "</button></div></div></div>";
      }).join("") + "</div>";
    Array.prototype.forEach.call(el.querySelectorAll("[data-portion]"), function (b) {
      b.onclick = function () { store.set("parId:" + lang, b.dataset.portion); parSel = -1; render(); };
    });
    $("parHideBtn").onclick = function () { store.set("parHideEn", !hideEn); parRevealed = {}; render(); };
    $("parTranslitBtn").onclick = function () { showTranslit = !showTranslit; store.set("translit", showTranslit); render(); };
    $("parPlayAll").onclick = function () {
      markDay();
      if (!("speechSynthesis" in window)) { speak(portion.sentences[0].text, lang); return; }
      speechSynthesis.cancel();
      portion.sentences.forEach(function (s) {
        var u = new SpeechSynthesisUtterance(s.text);
        u.lang = TTS[lang]; u.rate = rate;
        var v = speechSynthesis.getVoices().filter(function (x) { return x.lang && x.lang.toLowerCase().indexOf(TTS[lang].slice(0, 2)) === 0; })[0];
        if (v) u.voice = v;
        speechSynthesis.speak(u); // queued: shadow sentence by sentence
      });
    };
    $("parPasteBtn").onclick = function () { parPasteOpen = !parPasteOpen; render(); };
    var del = $("parDelete");
    if (del) del.onclick = function () {
      store.set("parCustom:" + lang, store.get("parCustom:" + lang, []).filter(function (p) { return p.id !== portion.id; }));
      store.set("parId:" + lang, portions[0].id); render();
    };
    var save = $("parSave");
    if (save) save.onclick = function () {
      var rows = E.alignSentences($("parEn").value, $("parTg").value);
      if (!rows.length || !rows.some(function (r) { return r.en && r.text; })) {
        $("parPasteMsg").textContent = "Paste both sides first."; return;
      }
      var custom = store.get("parCustom:" + lang, []);
      var p = { id: "custom-" + Date.now(), title: $("parTitle").value.trim() || "My portion", kind: "custom", custom: true, sentences: rows };
      custom.push(p); store.set("parCustom:" + lang, custom);
      store.set("parId:" + lang, p.id); parPasteOpen = false; parSel = -1; markDay(); render();
    };
    Array.prototype.forEach.call(el.querySelectorAll("[data-row]"), function (row) {
      row.onclick = function (e) {
        if (e.target.closest("button")) return;
        parSel = +row.dataset.row; render();
      };
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-reveal]"), function (b) {
      b.onclick = function () { parRevealed[portion.id + ":" + b.dataset.reveal] = true; parSel = +b.dataset.reveal; render(); };
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-ptok]"), function (b) {
      b.onclick = function () {
        var w = glossMap[b.dataset.ptok.toLowerCase()];
        $("parGloss").textContent = w ? w.w + " · " + w.t + " — " + w.g : b.dataset.ptok + " — not in starter pack yet; compare with the English sentence.";
        speak(b.dataset.ptok, lang);
      };
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-psay]"), function (b) {
      b.onclick = function () { parSel = +b.dataset.psay; speak(portion.sentences[parSel].text, lang); markDay(); render(); };
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-pdone]"), function (b) {
      b.onclick = function () {
        var i = +b.dataset.pdone, all = parDone(), list = all[portion.id] || [];
        all[portion.id] = list.indexOf(i) >= 0 ? list.filter(function (x) { return x !== i; }) : list.concat([i]);
        store.set("parDone:" + lang, all); markDay(); render();
      };
    });
  }

  // ---- Hymns (all languages) ----
  var hymnSel = store.get("hymnSel", "practice-1"), hymnLine = -1, hymnShowEn = store.get("hymnShowEn", true);
  var hymnQuery = "", songbaseHymns = null, hymnMsg = "";
  function importedHymns() { return store.get("hymnImported", []); }
  function allHymns() { return (window.HYMN_DATA || []).concat(importedHymns()).concat(songbaseHymns || []); }
  function idbHymns(mode, value) {
    return new Promise(function (resolve) {
      if (!("indexedDB" in window)) return resolve(null);
      var req = indexedDB.open("lang-learn-hymns", 1);
      req.onupgradeneeded = function () { req.result.createObjectStore("kv"); };
      req.onerror = function () { resolve(null); };
      req.onsuccess = function () {
        var db = req.result, tx = db.transaction("kv", mode === "put" ? "readwrite" : "readonly");
        var r = mode === "put" ? tx.objectStore("kv").put(value, "songbase") : tx.objectStore("kv").get("songbase");
        r.onsuccess = function () { resolve(r.result || null); };
        r.onerror = function () { resolve(null); };
      };
    });
  }
  idbHymns("get").then(function (saved) { if (saved && saved.length) { songbaseHymns = saved; if (tab === "hymns") render(); } });
  function viewHymns(el) {
    var d = DATA[lang], hymns = allHymns();
    var results = E.hymnSearch(hymns, hymnQuery, lang);
    var hymn = hymns.filter(function (h) { return h.id === hymnSel; })[0] || results[0] || hymns[0];
    var lines = (hymn.lines && (hymn.lines[lang] || hymn.lines.en)) || [];
    var enLines = (hymn.lines && hymn.lines.en) || [];
    var vocab = E.hymnVocab(lines, d.words);
    var knownVocab = vocab.filter(function (v) { return v.known; });
    el.innerHTML = '<div class="panel"><h2>🎵 Hymns — learn ' + esc(d.name) + " by singing</h2>" +
      '<p class="muted">Built-in practice hymns are original and aligned line-by-line in all seven languages. ' +
      'For real hymnal hymns: search/open on <a href="' + window.HYMN_SOURCES.hymnalNet + '" target="_blank" rel="noopener">hymnal.net</a> ' +
      '(its terms do not allow copying lyrics into other apps — prefixes like <b>f3</b> = French 3, <b>c1</b> = Chinese 1), ' +
      'present numbers with <a href="' + window.HYMN_SOURCES.showSongs + (hymn.number ? "#song=" + encodeURIComponent(hymn.number) : "") + '">Show Songs</a>, ' +
      'browse the <a href="' + window.HYMN_SOURCES.songbook + '">Songbook</a>, sync the Songbase catalog to this device below, or paste a hymn you have rights to use.</p>' +
      '<div class="row"><input id="hymnQ" type="search" placeholder="Hymn number or title…" value="' + esc(hymnQuery) + '" style="flex:1;min-width:180px">' +
      '<button id="hymnSync">⇩ Sync Songbase catalog</button>' +
      '<button id="hymnEnBtn" aria-pressed="' + hymnShowEn + '">' + (hymnShowEn ? "Hide English" : "Show English") + "</button></div>" +
      (hymnMsg ? '<p class="muted" role="status">' + esc(hymnMsg) + "</p>" : "") +
      '<p class="muted">' + hymns.length + " hymns available (" + (window.HYMN_DATA || []).length + " practice · " +
      importedHymns().length + " imported · " + (songbaseHymns ? songbaseHymns.length + " Songbase synced" : "Songbase not synced yet") + ")</p>" +
      '<div class="row">' + results.slice(0, 24).map(function (h) {
        return '<button data-hymn="' + esc(h.id) + '" aria-pressed="' + (h.id === hymn.id) + '">' +
          (h.number ? esc(h.number) + " · " : "") + esc((h.title && (h.title[lang] || h.title.en)) || h.id) + "</button>";
      }).join("") + "</div>" +
      "<h3>" + (hymn.number ? esc(hymn.number) + " — " : "") + esc((hymn.title && (hymn.title[lang] || hymn.title.en)) || "") + "</h3>" +
      '<div class="row">' + ORDER.concat(["en"]).map(function (c) {
        var has = hymn.lines && hymn.lines[c];
        return '<button data-hlang="' + c + '" aria-pressed="' + (c === lang) + '"' + (has ? "" : " disabled") + ">" +
          esc(c === "en" ? "English" : DATA[c].name) + "</button>";
      }).join("") + "</div>" +
      '<div class="row" style="margin-top:10px"><button class="primary" id="hymnSing">▶ Sing-along (line by line)</button>' +
      '<button id="hymnStop">⏹ Stop</button></div>' +
      lines.map(function (line, i) {
        return '<div class="par-row' + (i === hymnLine ? " sel" : "") + '" data-hline="' + i + '">' +
          (hymnShowEn && lang !== "en" ? '<div class="par-en">' + esc(enLines[i] || "") + "</div>" : "") +
          '<div class="par-tg"><div class="text"' + (lang === "he" ? ' dir="rtl"' : "") + ">" + esc(line) + "</div>" +
          '<div class="row"><button data-hsay="' + i + '">🔊 Hear line</button></div></div></div>';
      }).join("") +
      "<h3>Vocabulary in this hymn (" + knownVocab.length + "/" + vocab.length + " in your " + esc(d.name) + " pack)</h3>" +
      '<div>' + vocab.map(function (v) {
        return '<button class="chip" data-hvocab="' + esc(v.w) + '">' + esc(v.w) +
          (v.known ? " — " + esc(v.known.g) : "") + "</button>";
      }).join("") + '</div><div id="hymnGloss" class="muted" style="margin-top:8px"></div>' +
      "<h3>Paste / import a hymn</h3>" +
      '<p class="muted">Paste hymn lines in ' + esc(d.name) + " (one line per row) with its number/title. Stored only on this device, aligned with English if you paste that too.</p>" +
      '<div class="row"><input id="impNum" placeholder="Number (e.g. 309)" style="width:9rem">' +
      '<input id="impTitle" placeholder="Title" style="flex:1"></div>' +
      "<label>" + esc(d.name) + ' lines<textarea id="impLines" rows="5"></textarea></label>' +
      '<label>English lines (optional)<textarea id="impEn" rows="5"></textarea></label>' +
      '<div class="row"><button class="primary" id="impSave">Save hymn on this device</button></div></div>';
    $("hymnQ").oninput = function () { hymnQuery = this.value; var pos = this.selectionStart; render(); var q = $("hymnQ"); q.focus(); q.setSelectionRange(pos, pos); };
    $("hymnEnBtn").onclick = function () { hymnShowEn = !hymnShowEn; store.set("hymnShowEn", hymnShowEn); render(); };
    $("hymnSync").onclick = function () {
      hymnMsg = "Syncing Songbase catalog to this device…"; render();
      fetch(window.HYMN_SOURCES.songbaseApi).then(function (r) { return r.json(); }).then(function (payload) {
        songbaseHymns = E.normalizeSongbase(payload);
        hymnMsg = songbaseHymns.length ? "Synced " + songbaseHymns.length + " Songbase songs — search by number/title above. Cached on this device for offline use."
          : "Songbase responded but no songs were recognized; use Songbook/Show Songs links or paste-import instead.";
        return idbHymns("put", songbaseHymns);
      }).catch(function () {
        hymnMsg = "Could not reach Songbase (offline or blocked). Practice/imported hymns still work; try again online.";
      }).then(render);
    };
    Array.prototype.forEach.call(el.querySelectorAll("[data-hymn]"), function (b) {
      b.onclick = function () { hymnSel = b.dataset.hymn; store.set("hymnSel", hymnSel); hymnLine = -1; render(); };
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-hlang]"), function (b) {
      b.onclick = function () {
        if (b.dataset.hlang === "en") { hymnShowEn = true; store.set("hymnShowEn", true); render(); return; }
        lang = b.dataset.hlang; store.set("lang", lang); session = null; render();
      };
    });
    function singLine(i) {
      if (i >= lines.length) { hymnLine = -1; render(); return; }
      hymnLine = i; markDay(); render();
      if (!("speechSynthesis" in window)) return;
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(lines[i]);
      u.lang = TTS[lang]; u.rate = Math.min(rate, 0.8);
      var v = speechSynthesis.getVoices().filter(function (x) { return x.lang && x.lang.toLowerCase().indexOf(TTS[lang].slice(0, 2)) === 0; })[0];
      if (v) u.voice = v;
      u.onend = function () { if (hymnLine === i) singLine(i + 1); };
      speechSynthesis.speak(u);
    }
    $("hymnSing").onclick = function () { singLine(0); };
    $("hymnStop").onclick = function () { hymnLine = -1; if ("speechSynthesis" in window) speechSynthesis.cancel(); render(); };
    Array.prototype.forEach.call(el.querySelectorAll("[data-hsay]"), function (b) {
      b.onclick = function () { hymnLine = +b.dataset.hsay; speak(lines[hymnLine], lang); markDay(); render(); };
    });
    Array.prototype.forEach.call(el.querySelectorAll("[data-hvocab]"), function (b) {
      b.onclick = function () {
        var v = vocab.filter(function (x) { return x.w === b.dataset.hvocab; })[0];
        $("hymnGloss").textContent = v && v.known ? v.known.w + " · " + v.known.t + " — " + v.known.g
          : b.dataset.hvocab + " — not in starter pack yet; compare with the English line.";
        speak(b.dataset.hvocab, lang);
      };
    });
    $("impSave").onclick = function () {
      var tg = E.hymnLines($("impLines").value), en = E.hymnLines($("impEn").value);
      if (!tg.length) { hymnMsg = "Paste at least one line first."; render(); return; }
      var h = { id: "imported-" + Date.now(), number: $("impNum").value.trim(),
        title: {}, lines: {}, kind: "imported" };
      h.title[lang] = $("impTitle").value.trim() || ("Hymn " + (h.number || ""));
      h.lines[lang] = tg; if (en.length) h.lines.en = en;
      var list = importedHymns(); list.push(h); store.set("hymnImported", list);
      hymnSel = h.id; store.set("hymnSel", hymnSel); hymnMsg = "Saved on this device."; markDay(); render();
    };
  }

  // ---- Grammar ----
  function viewGrammar(el) {
    var d = DATA[lang], lessons = d.grammar || [];
    el.innerHTML = '<div class="panel"><h2>Grammar — ' + esc(d.name) + "</h2>" +
      (d.alphabetNote ? '<p class="muted">' + esc(d.alphabetNote) + "</p>" : "") +
      (lessons.length ? lessons.map(function (g, i) {
        return '<div class="phrase"><h3>' + (i + 1) + ". " + esc(g.title) + "</h3><p>" + esc(g.body) + "</p>" +
          (g.example ? '<p class="muted">' + esc(g.example) + "</p>" : "") +
          '<div class="row"><button data-gex="' + i + '">🔊 Hear example</button></div></div>';
      }).join("") : '<p class="muted">Grammar lessons for this language are coming; use Reading + Parallel meanwhile.</p>') + "</div>";
    Array.prototype.forEach.call(el.querySelectorAll("[data-gex]"), function (b) {
      b.onclick = function () {
        var ex = lessons[+b.dataset.gex].example || "";
        speak(ex.split("—")[0].trim(), lang); markDay();
      };
    });
  }

  // ---- Plan / settings ----
  function viewPlan(el) {
    el.innerHTML = '<div class="panel"><h2>Plan</h2>' +
      "<p><b>One Bible language + one spoken language active.</b> Phase 1: Greek + Spanish. Phase 2: Hebrew (+Greek reading) + Korean. Phase 3: Chinese. Phase 4: French (fast after Spanish — full pack + grammar + hymns now in app; swap it into the spoken slot anytime), then German (Germanic — cognates with English, cases/word order are the climb). Swap the spoken slot for whoever you're actually around in church life.</p>" +
      "<p class=\"muted\">Daily: alphabet until fluent, 10 new words + reviews (SRS), one reading line listened + shadowed, one listening quiz round. ~15 min per active language.</p>" +
      "<h3>Settings</h3><p>Active languages:</p>" +
      ORDER.map(function (c) {
        return '<label class="chk"><input type="checkbox" data-active="' + c + '"' + (active.indexOf(c) >= 0 ? " checked" : "") + "> " + esc(DATA[c].name) + "</label>";
      }).join("") +
      '<label class="chk">New words/day <input type="number" id="newCap" min="1" max="30" value="' + newCap + '" style="width:5rem"></label>' +
      '<label class="chk"><input type="checkbox" id="translitChk"' + (showTranslit ? " checked" : "") + "> Show transliteration</label>" +
      '<label class="chk">Speech rate <input type="range" id="rate" min="0.5" max="1.1" step="0.05" value="' + rate + '"></label>' +
      '<p class="muted" id="ttsNote"></p></div>';
    Array.prototype.forEach.call(el.querySelectorAll("[data-active]"), function (b) {
      b.onchange = function () {
        active = ORDER.filter(function (c) { return el.querySelector('[data-active="' + c + '"]').checked; });
        store.set("active", active); renderLangs();
      };
    });
    $("newCap").onchange = function () { newCap = Math.max(1, Math.min(30, +this.value || 10)); store.set("newCap", newCap); renderLangs(); };
    $("translitChk").onchange = function () { showTranslit = this.checked; store.set("translit", showTranslit); };
    $("rate").onchange = function () { rate = +this.value; store.set("rate", rate); };
  }

  function render() {
    renderLangs();
    Array.prototype.forEach.call($("tabs").children, function (b) { b.setAttribute("aria-pressed", b.dataset.tab === tab); });
    var el = $("view");
    ({ today: viewToday, alphabet: viewAlphabet, reading: viewReading, parallel: viewParallel, hymns: viewHymns, grammar: viewGrammar, listen: viewListen, plan: viewPlan })[tab](el);
  }
  Array.prototype.forEach.call($("tabs").children, function (b) {
    b.onclick = function () { tab = b.dataset.tab; render(); };
  });
  render();
})();
