// Placement "below the paragraph" with outline points: pasted/uploaded
// outlines whose points are separated by single newlines (no blank lines)
// must interleave verse blocks below each point, not collect them after
// the whole document. Prose paragraphs keep below-paragraph semantics.
// Run: node apps/verse-inserter/tests/placement-outline.test.js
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
function loadApp() {
  const els = {};
  const store = { "verse-inserter-tour-v2-done": "1" };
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
  return sandbox.window.VerseInserterApp;
}
const app = loadApp();
function render(text) {
  const det = VI.detect(text, { contextTracking: true });
  const texts = {};
  det.refs.forEach(r => { texts[r.id] = { translation: "RcV", verses:
    Array.from({ length: (r.verseEnd || r.verseStart) - r.verseStart + 1 },
      (_, i) => ({ verse: r.verseStart + i, text: "Verse text " + (r.verseStart + i) + "." })) }; });
  app._test.setDocument(text, texts);
  return app.renderDocument("result");
}
function order(html, needles) {
  const idx = needles.map(n => html.indexOf(n));
  return idx.every(i => i >= 0) && idx.every((v, i) => i === 0 || v > idx[i - 1]);
}

// 1. Pasted outline, single newlines, no blank lines anywhere
const pasted = ["Message One", "Test Title",
  "Scripture Reading: Eph. 1:3-6",
  "I. First point—Eph. 1:3-4:",
  "A. Sub point—John 3:16.",
  "B. Next sub—Gen. 1:1.",
  "II. Second point—Rom. 8:28."].join("\n");
let out = render(pasted);
check("pasted outline interleaves html", order(out.html, [
  "Scripture Reading:", "Eph. 1:3-6</span>—", "First point", "Eph. 1:3-4</span>—",
  "Sub point", "John 3:16</span>—", "Next sub", "Gen. 1:1</span>—",
  "Second point", "Rom. 8:28</span>—"]), out.html.slice(0, 400));
check("pasted outline interleaves text", order(out.text, [
  "Scripture Reading:", "Eph. 1:3-6—", "First point", "Eph. 1:3-4—",
  "Sub point", "John 3:16—", "Next sub", "Gen. 1:1—",
  "Second point", "Rom. 8:28—"]), out.text.slice(0, 400));

// 2. Wrapped point: continuation line stays with its point
const wrapped = ["I. A long point that wraps",
  "onto a second line—John 3:16.",
  "A. Next point—Gen. 1:1."].join("\n");
out = render(wrapped);
check("wrapped point verse after continuation, before next point",
  order(out.html, ["second line", "John 3:16</span>—", "Next point", "Gen. 1:1</span>—"]));

// 3. Prose: blank-line paragraphs keep below-paragraph placement
const prose = ["First paragraph cites John 3:16 here.",
  "",
  "Second paragraph cites Gen. 1:1 here."].join("\n");
out = render(prose);
check("prose paragraphs interleave as before", order(out.html, [
  "First paragraph", "John 3:16", "Second paragraph", "Gen. 1:1"]));

// 4. Prose single-newline lines stay one paragraph (verses below both)
const proseLines = ["A prose line citing John 3:16",
  "continues on the next line citing Gen. 1:1."].join("\n");
out = render(proseLines);
check("prose single-newline lines stay one paragraph", order(out.html, [
  "continues on the next line", "John 3:16</span>—", "Gen. 1:1</span>—"]));

// 5. Real Message One outline-only, blank lines stripped (paste simulation)
const msg1Path = path.join(__dirname, "..", "..", "..", "..",
  "message-notebook", "dec-training-2026", "outline-input",
  "message-01-outline-only.txt");
if (fs.existsSync(msg1Path)) {
  const msg1 = fs.readFileSync(msg1Path, "utf8").replace(/\n\s*\n/g, "\n");
  out = render(msg1);
  const blocks = (out.html.match(/verse-block training/g) || []).length;
  check("message one no-blank-lines: 126 verse blocks", blocks === 126, "got " + blocks);
  check("message one scripture verses before point I",
    order(out.html, ["Scripture Reading:", "Eph. 1:3-6</span>—",
      "As believers, we have an eternal history"]));
  check("message one point A verses before point B",
    order(out.html, ["romance between God", "Eph. 3:9</span>—",
      "From the days of eternity"]));
} else {
  console.log("SKIP message one (input not present)");
}

console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
