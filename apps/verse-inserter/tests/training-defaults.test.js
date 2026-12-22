// Training-outline defaults: fresh defaults, saved-settings migration,
// rendering geometry, and exports. Loads app.js in a vm with DOM stubs.
// Run: node apps/verse-inserter/tests/training-defaults.test.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const VI = require("../verse-inserter.js");
const appSrc = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
let pass = 0, fail = 0;
function check(name, cond, extra) {
  console.log((cond ? "PASS" : "FAIL"), name, cond ? "" : (extra || ""));
  cond ? pass++ : fail++;
}
function makeEl() {
  const t = { style: {}, dataset: {}, children: [], options: [], events: {},
    classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
    querySelectorAll: () => [], querySelector: () => makeEl(),
    addEventListener(type, fn) { this.events[type] = fn; }, removeEventListener() {}, setAttribute() {},
    showModal() { this.open = true; }, close() { this.open = false; },
    getAttribute: () => null, appendChild() {}, insertBefore() {},
    closest: () => null, focus() {}, remove() {}, click() {},
    getBoundingClientRect: () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }) };
  return new Proxy(t, {
    get(o, k) { if (k in o) return o[k];
      if (k === "value" || k === "textContent" || k === "innerHTML") return o[k] || "";
      return undefined; },
    set(o, k, v) { o[k] = v; return true; } });
}
function loadApp(savedSettings, options = {}) {
  const els = {};
  const store = { "verse-inserter-tour-v2-done": "1", ...options.store };
  if (savedSettings) store["verse-inserter-settings"] = JSON.stringify(savedSettings);
  const sandbox = {
    console, setTimeout, clearTimeout, Promise, JSON, Math, Date, RegExp, Array, Object, String, Number,
    localStorage: { getItem: k => (k in store ? store[k] : null),
                    setItem: (k, v) => {
                      if (options.failSave && k === "verse-inserter-document") throw new Error("quota");
                      store[k] = String(v);
                    },
                    removeItem: k => { delete store[k]; } },
    document: { getElementById: id => els[id] || (els[id] = makeEl()),
      querySelectorAll: () => [], querySelector: () => null,
      createElement: () => makeEl(), addEventListener() {}, removeEventListener() {},
      body: makeEl(), head: makeEl(), activeElement: null },
    navigator: {}, location: { reload() {} },
    HTMLDialogElement: function () {},
    indexedDB: options.indexedDB,
    fetch: options.fetch || (() => Promise.reject(new Error("offline in test"))),
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  sandbox.window.VerseInserter = VI;
  sandbox.window.matchMedia = () => ({ matches: false });
  sandbox.window.addEventListener = () => {};
  sandbox.window.removeEventListener = () => {};
  sandbox.window.innerWidth = 1200; sandbox.window.innerHeight = 900;
  sandbox.HTMLDialogElement.prototype = {};
  vm.createContext(sandbox);
  vm.runInContext(appSrc, sandbox, { filename: "app.js" });
  return { app: sandbox.window.VerseInserterApp, store, els, sandbox };
}

// Fresh defaults
const fresh = loadApp(null), D = fresh.app.DEFAULTS, st = fresh.app.getSettings();
check("fresh preset/format training", D.preset === "training" && D.format === "training" && st.format === "training");
check("fresh RcV below, long all", D.version === "rcv" && D.placement === "below" && D.longBehavior === "all");
check("fresh verse style", D.verseStyle.block === "training" && D.verseStyle.refPosition === "same-line" &&
  D.verseStyle.refBold === true && D.verseStyle.italic === false && D.verseStyle.labelStyle === "abbr" &&
  D.verseStyle.verseNumbers === true && D.verseStyle.numberStyle === "sup" &&
  D.verseStyle.quotes === false && D.verseStyle.translationLabel === false);
check("training preset on board", fresh.app.PRESETS[0].id === "training" &&
  fresh.app.PRESETS[0].name === "Training outline");
const css = fresh.app.trainingCSS();
check("css blue/11pt/century/justified", css.includes("#0000FF") && css.includes("font-size:11pt") &&
  css.includes('"Century Schoolbook"') && css.includes('"New Century Schoolbook"') &&
  css.includes('"TeX Gyre Schola"') && css.includes("text-align:justify") && css.includes("color:#000"));
check("css hanging indents", css.includes("padding-left:42pt") && css.includes("padding-left:64pt") &&
  css.includes("padding-left:82pt") && css.includes("padding-left:101pt") &&
  css.includes("width:36pt;text-align:right") && css.includes("left:45pt") &&
  css.includes("left:64.8pt") && css.includes("left:83.8pt"));
check("css leading/spacing/sup", css.includes("line-height:13.9pt") && css.includes("line-height:14.45pt") &&
  css.includes("margin:0 0 8.25pt 0") && css.includes(".point.lvl0+.point{margin-top:4pt}") &&
  css.includes("font-size:6.48pt;font-weight:bold;color:#0000FF"));
check("page css letter+numbers", fresh.app.trainingPageCSS().includes("size:letter") &&
  fresh.app.trainingPageCSS().includes("margin:72pt 69pt 60pt 72pt") &&
  fresh.app.trainingPageCSS().includes("counter(page)") &&
  fresh.app.trainingPageCSS().includes("@page:first"));

// Saved settings: customized kept, untouched old defaults upgraded
const custom = loadApp({ preset: "shaded", longBehavior: "ask", placement: "below", version: "kjv",
  verseStyle: { block: "shaded" } });
check("customized saved kept standard", custom.app.getSettings().format === "standard" &&
  custom.app.getSettings().preset === "shaded" && custom.app.getSettings().version === "kjv");
const untouched = loadApp({ preset: "quote-bar", longBehavior: "ask", placement: "below", version: "rcv",
  apiBase: "http://example.test:9", verseStyle: { block: "quote-bar" } });
check("untouched old defaults upgraded, api kept",
  untouched.app.getSettings().format === "training" &&
  untouched.app.getSettings().longBehavior === "all" &&
  untouched.app.getSettings().apiBase === "http://example.test:9");

// Rendering: header, Scripture verses flush, point verses at text indent
const outline = ["Message One", "A Title Here", "",
  "Scripture Reading: Eph. 1:3-6", "",
  "I. Roman point—Eph. 1:3-4:", "",
  "   A. Sub point—John 3:16.", "",
  "      1. Deep point—Rom. 8:28-29."].join("\n");
const det = VI.detect(outline, { contextTracking: true });
const texts = {};
det.refs.forEach(r => { texts[r.id] = { translation: "RcV", verses:
  Array.from({ length: (r.verseEnd || r.verseStart) - r.verseStart + 1 },
    (_, i) => ({ verse: r.verseStart + i, text: "Verse text " + (r.verseStart + i) + "." })) }; });
fresh.app._test.setDocument(outline, texts);
const out = fresh.app.renderDocument("result");
check("header roles", out.html.includes('class="hdr-msg">Message One') &&
  out.html.includes('class="hdr-title">A Title Here') &&
  out.html.includes('class="hdr-scr">Scripture Reading:'));
check("roman bold lvl0 lab", out.html.includes('class="point lvl0"><span class="lab">I.</span>'));
check("A lvl1 / 1 lvl2 labs", out.html.includes('class="point lvl1"><span class="lab">A.</span>') &&
  out.html.includes('class="point lvl2"><span class="lab">1.</span>'));
check("scripture verse flush + em dash + first unnumbered",
  out.html.includes('verse-block training vscr-first" style="margin-left:0pt"><span class="vref">Eph. 1:3-6</span>—Verse text 3. <sup>4</sup>Verse text 4.'));
check("roman verse indent 42pt", out.html.includes('style="margin-left:42pt"><span class="vref">Eph. 1:3-4</span>—'));
check("A verse indent 64pt", out.html.includes('style="margin-left:64pt"><span class="vref">John 3:16</span>—Verse text 16.'));
check("1 verse indent 82pt", out.html.includes('style="margin-left:82pt"><span class="vref">Rom. 8:28-29</span>—Verse text 28. <sup>29</sup>'));
check("txt scripture flush, point indents, em dash",
  out.text.includes("\nEph. 1:3-6—Verse text 3. 4 Verse text 4.") &&
  out.text.includes("\n   Eph. 1:3-4—") && out.text.includes("\n      John 3:16—") &&
  out.text.includes("\n         Rom. 8:28-29—"));
const html = fresh.app.exportHTML(), word = fresh.app.exportWord(), clean = fresh.app.cleanViewHTML();
check("export html training", html.includes("@page{size:letter") && html.includes("#0000FF") &&
  html.includes("width:471pt") && !html.includes("Georgia,serif;max-width:760px"));
check("export word training", word.includes("size:8.5in 11in") && word.includes("mso-footer:f1") &&
  word.includes("PAGE") && word.includes("#0000FF"));
check("clean view training, not collapsible", clean.includes("Training outline format") &&
  !clean.includes("<details"));

// Reset path from a customized state
custom.app._test.resetToDefaults();
check("reset restores training defaults", custom.app.getSettings().format === "training" &&
  custom.app.getSettings().preset === "training" && custom.app.getSettings().version === "rcv");

async function regressions() {
  const rcv = {}, chapters = [[], [], [], [], []];
  [[3, 36], [4, 4], [5, 3]].forEach(([chapter, count]) => {
    for (let verse = 1; verse <= count; verse++) {
      rcv[`42:${chapter}:${verse}`] = `RcV ${chapter}:${verse}.`;
      chapters[chapter - 1].push(`KJV ${chapter}:${verse}.`);
    }
  });
  const kjv = Array.from({ length: 66 }, () => ({ chapters: [["Other verse."]] }));
  kjv[42] = { chapters };

  const manual = loadApp(null), app = manual.app, test = app._test;
  test.setBibleData(rcv, { kjv });
  function edit(text) {
    manual.els.docText.value = text;
    manual.els.docText.events.input.call(manual.els.docText);
  }
  function correct(ref, start, end = start, endChapter = ref.chapter) {
    test.openRefDialog(ref, "correct");
    const field = id => manual.sandbox.document.getElementById(id);
    field("rdBook").value = ref.book;
    field("rdChapter").value = ref.chapter;
    field("rdV1").value = start;
    field("rdC2").value = endChapter;
    field("rdV2").value = end;
    field("rdSave").onclick();
  }
  edit("John 3:16");
  await test.fetchVerses();
  check("original verse fetched", app.renderDocument("result").text.includes("RcV 3:16."));
  correct(test.getDetected().refs[0], 19);
  const corrected = test.getDetected().refs[0];
  check("manual replaces detected reference", test.getDetected().refs.length === 1 &&
    corrected.verseStart === 19 && corrected.verseEnd === 19);
  check("old verse text hidden while correction loads",
    !app.renderDocument("result").text.includes("RcV 3:16."));
  await test.fetchVerses();
  const outputs = [app.renderDocument("preview").html, app.renderDocument("result").html,
    app.renderDocument("result").text, app.exportHTML(), app.exportWord(), app.cleanViewHTML()];
  check("all outputs contain corrected label and text",
    outputs.every(output => output.includes("John 3:19") && output.includes("RcV 3:19.") &&
      !output.includes("RcV 3:16.")));
  check("verse list uses corrected label", manual.els.verseList.innerHTML.includes("<strong>John 3:19</strong>"));
  app.getSettings().verseStyle.labelStyle = "aswritten";
  check("as-written label reflects correction", app.renderDocument("result").text.includes("John 3:19"));
  edit("John 3:17; John 3:16");
  await test.fetchVerses();
  let refs = test.getDetected().refs;
  check("correction follows reference after edit, even with another ref at old offsets",
    refs.length === 2 && refs[0].verseStart === 17 && refs[1].verseStart === 19 &&
    refs[1].id === corrected.id && refs[1].start === 11 &&
    app.renderDocument("result").text.includes("RcV 3:17.") &&
    app.renderDocument("result").text.includes("RcV 3:19."));
  const saved = JSON.parse(manual.store["verse-inserter-document"]);
  check("relocated offsets and decisions saved", saved.manual[0].start === 11 &&
    saved.decisions[corrected.id].confirmed);
  edit("John 3:17; John 3:160");
  check("correction cannot attach to a different reference with the same prefix",
    test.getDetected().refs.every(r => r.id !== corrected.id));
  edit("John 3:17");
  check("deleted original reference is not inserted", test.getDetected().refs.length === 1 &&
    !app.renderDocument("result").text.includes("RcV 3:19."));

  // Manual selection uses the ordinary sheet event and correction dialog.
  edit("A missed citation");
  manual.sandbox.getSelection = () => ({ toString: () => "missed citation", rangeCount: 0 });
  manual.els.sheet.events.mouseup();
  check("selecting missed text adds a manual reference", test.getDetected().refs.length === 1 &&
    test.getDetected().refs[0].start === 2);
  correct(test.getDetected().refs[0], 19);
  check("selected reference can still be corrected", test.getDetected().refs.length === 1 &&
    test.getDetected().refs[0].verseStart === 19);

  edit("John 3:36-5:2");
  correct(test.getDetected().refs[0], 35, 2, 5);
  await test.fetchVerses();
  check("correcting a range across chapters keeps its end chapter",
    test.getDetected().refs[0].endChapter === 5 && test.getDetected().refs[0].verseEnd === 2 &&
    test.verseCount(test.getDetected().refs[0]) === 8);

  const legacyRef = VI.detect("John 3:16", {}).refs[0];
  const legacyDoc = { text: "John 3:17; John 3:16", pins: [], partSegments: {},
    manual: [{ ...legacyRef, verseStart: 19, verseEnd: 19, asWritten: "John 3:19", flags: [] }],
    decisions: { [legacyRef.id]: { confirmed: true, off: true } } };
  const legacy = loadApp(null, { store: { "verse-inserter-document": JSON.stringify(legacyDoc) } });
  refs = legacy.app._test.getDetected().refs;
  check("saved legacy correction keeps its decision without affecting a new ref at old offsets",
    refs.length === 2 && refs[1].verseStart === 19 &&
    legacy.app.renderDocument("result").text.includes("[John 3:17") &&
    !legacy.app.renderDocument("result").text.includes("[John 3:19"));

  const range = loadApp(null), rangeApp = range.app, rangeTest = rangeApp._test;
  rangeTest.setBibleData(rcv, { kjv });
  rangeApp.getSettings().longBehavior = "ask";
  rangeApp.getSettings().longRange = 5;
  const rangeText = "John 3:36-5:2";
  rangeTest.setDocument(rangeText);
  const expected = ["3:36", "4:1", "4:2", "4:3", "4:4", "5:1", "5:2"];
  for (const [version, name] of [["rcv", "RcV"], ["kjv", "KJV"]]) {
    rangeApp.getSettings().version = version;
    await rangeTest.fetchVerses();
    const ref = rangeTest.getDetected().refs[0];
    const found = rangeTest.lookupLocal(ref);
    check(name + " walks all three chapters",
      JSON.stringify(found.verses.map(v => v.chapter + ":" + v.verse)) === JSON.stringify(expected));
    check(name + " long-passage count includes middle chapter",
      rangeTest.verseCount(ref) === expected.length &&
      rangeTest.reviewItems().some(item => item.type === "long" && item.reason.includes("7 verses")));
    for (const style of ["full", "abbr", "aswritten"]) {
      rangeApp.getSettings().verseStyle.labelStyle = style;
      const output = rangeApp.renderDocument("result");
      check(name + " " + style + " range label and numbering",
        output.html.includes('class="vref">John 3:36-5:2</span>') &&
        output.html.includes("<sup>4:1</sup>" + name + " 4:1.") &&
        output.html.includes("<sup>5:1</sup>" + name + " 5:1.") &&
        output.text.includes("4:1 " + name + " 4:1.") &&
        output.text.includes("5:1 " + name + " 5:1.") &&
        expected.every(n => output.text.includes(name + " " + n + ".")));
    }
    check(name + " range exports retain middle chapter and chapter labels",
      [rangeApp.exportHTML(), rangeApp.exportWord(), rangeApp.cleanViewHTML()].every(
        output => output.includes("John 3:36-5:2</span>") && output.includes("<sup>4:1</sup>") &&
          output.includes(name + " 4:4.")));
    const reversed = VI.detect("John 5:2-3:36", {}).refs[0];
    check(name + " backwards range returns no verses", rangeTest.lookupLocal(reversed).verses.length === 0);
  }
  check("range with same start and end verse number keeps the end chapter",
    VI.refLabel(42, 3, 1, 1, "abbr", null, null, null, 5) === "John 3:1-5:1");

  let payload;
  const api = loadApp({ format: "training", source: "api" }, {
    fetch: (url, req) => {
      payload = JSON.parse(req.body);
      return Promise.resolve({ ok: true, json: async () => ({ results: [{
        id: payload.references[0].id, verses: expected.map(n => ({ verse: +n.split(":")[1], text: n }))
      }] }) });
    }
  });
  api.app._test.setDocument(rangeText);
  await api.app._test.fetchVerses();
  check("API request includes complete range", payload.references[0].reference === rangeText &&
    payload.references[0].endChapter === 5);
  check("API verse numbers identify chapter changes",
    api.app.renderDocument("result").html.includes("<sup>4:1</sup>4:1"));

  const saveOptions = { failSave: true };
  const saving = loadApp(null, saveOptions);
  saving.els.docText.value = "Unsaved document";
  saving.els.docText.events.input.call(saving.els.docText);
  check("failed save remains visible after rendering",
    saving.els.banner.innerHTML.includes("Could not save your document"));
  saveOptions.failSave = false;
  saving.els.docText.events.input.call(saving.els.docText);
  check("successful save clears failure and stores document",
    !saving.els.banner.innerHTML.includes("Could not save") &&
    JSON.parse(saving.store["verse-inserter-document"]).text === "Unsaved document");
}
regressions().then(() => {
  console.log(`${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
}).catch(error => { console.error(error); process.exit(1); });
