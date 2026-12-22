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
  const t = { style: {}, dataset: {}, children: [], options: [],
    classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
    querySelectorAll: () => [], querySelector: () => makeEl(),
    addEventListener() {}, removeEventListener() {}, setAttribute() {},
    getAttribute: () => null, appendChild() {}, insertBefore() {},
    closest: () => null, focus() {}, remove() {}, click() {},
    getBoundingClientRect: () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }) };
  return new Proxy(t, {
    get(o, k) { if (k in o) return o[k];
      if (k === "value" || k === "textContent" || k === "innerHTML") return o[k] || "";
      return undefined; },
    set(o, k, v) { o[k] = v; return true; } });
}
function loadApp(savedSettings) {
  const els = {};
  const store = { "verse-inserter-tour-v2-done": "1" };
  if (savedSettings) store["verse-inserter-settings"] = JSON.stringify(savedSettings);
  const sandbox = {
    console, setTimeout, clearTimeout, Promise, JSON, Math, Date, RegExp, Array, Object, String, Number,
    localStorage: { getItem: k => (k in store ? store[k] : null),
                    setItem: (k, v) => { store[k] = String(v); } },
    document: { getElementById: id => els[id] || (els[id] = makeEl()),
      querySelectorAll: () => [], querySelector: () => null,
      createElement: () => makeEl(), addEventListener() {}, removeEventListener() {},
      body: makeEl(), head: makeEl(), activeElement: null },
    navigator: {}, location: { reload() {} },
    HTMLDialogElement: function () {},
    fetch: () => Promise.reject(new Error("offline in test")),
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
  return { app: sandbox.window.VerseInserterApp, store };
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

console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
