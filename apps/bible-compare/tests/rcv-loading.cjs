const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

// Slices of the inline app script, mirroring how the logostype tests pull
// functions out of their module files.
function slice(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert(start !== -1 && end !== -1 && end > start, 'markers not found: ' + startMarker);
  return source.slice(start, end);
}

const RCV_KEY = 'rcv-text-v1';
const BACKUP_KEY = 'bible-compare-rcv-backup';
const FETCH_KEY = 'bible-compare-rcv-last-fetch';
const TRANS_FILES = {
  kjv: 'en_kjv.json', asv: 'en_asv.json', web: 'en_web.json', ylt: 'en_ylt98.json',
  darby: 'en_darby.json', bbe: 'en_bbe.json', dra: 'en_dra.json'
};
function booksJson(code) {
  return JSON.stringify(Array.from({ length: 66 }, (_, i) => ({ chapters: [[code + ' ' + i]] })));
}
// 31103 verses total, matching EXPECTED_VERSES in the app.
// Book names must match the app's SHORT list exactly so every name
// resolves through BOOK_LOOKUP[norm(name)] in parseRcv.
function rcvText(tag, counts) {
  const SHORT = ['Gen.','Exo.','Lev.','Num.','Deut.','Josh.','Judg.','Ruth','1 Sam.','2 Sam.','1 Kings','2 Kings','1 Chron.','2 Chron.','Ezra','Neh.','Esth.','Job','Psa.','Prov.','Eccl.','S.S.','Isa.','Jer.','Lam.','Ezek.','Dan.','Hosea','Joel','Amos','Oba.','Jonah','Micah','Nahum','Hab.','Zeph.','Hag.','Zech.','Mal.','Matt.','Mark','Luke','John','Acts','Rom.','1 Cor.','2 Cor.','Gal.','Eph.','Phil.','Col.','1 Thes.','2 Thes.','1 Tim.','2 Tim.','Titus','Philem.','Heb.','James','1 Pet.','2 Pet.','1 John','2 John','3 John','Jude','Rev.'];
  const lines = [];
  for (let book = 0; book < 66; book++) {
    const total = counts[book] || 0;
    let ch = 1, v = 1;
    for (let i = 0; i < total; i++) {
      lines.push(SHORT[book] + ' ' + ch + ':' + v + ' ' + tag + book + '-' + i);
      v++;
      if (v > 150) { ch++; v = 1; }
    }
  }
  return lines.join('\r\n');
}
const OLD_COUNTS = { 0: 31038, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 11: 1, 12: 1, 13: 1, 14: 1, 15: 1, 16: 1, 17: 1, 18: 1, 19: 1, 20: 1, 21: 1, 22: 1, 23: 1, 24: 1, 25: 1, 26: 1, 27: 1, 28: 1, 29: 1, 30: 1, 31: 1, 32: 1, 33: 1, 34: 1, 35: 1, 36: 1, 37: 1, 38: 1, 39: 1, 40: 1, 41: 1, 42: 1, 43: 1, 44: 1, 45: 1, 46: 1, 47: 1, 48: 1, 49: 1, 50: 1, 51: 1, 52: 1, 53: 1, 54: 1, 55: 1, 56: 1, 57: 1, 58: 1, 59: 1, 60: 1, 61: 1, 62: 1, 63: 1, 64: 1, 65: 1 };
const RCV = rcvText('x', OLD_COUNTS);
const RCV_NEW = rcvText('y', OLD_COUNTS);
// 31103 lines with one duplicate "Gen. 2:1" key: passes the count check,
// must fail the duplicate-key check.
const DUP = rcvText('d', { ...OLD_COUNTS, 0: 31037 }) + '\r\n' + 'Gen. 2:1 d1-dup';
const OLD_DATE = String(Date.now() - 16 * 24 * 60 * 60 * 1000);
const tick = () => new Promise(resolve => setImmediate(resolve));
const flush = async () => { for (let i = 0; i < 4; i++) await tick(); };
const flushTimers = async (timers) => {
  for (let i = 0; i < 40; i++) {
    while (timers.length) timers.shift()();
    await tick();
    if (!timers.length) break;
  }
};

function harness(opts = {}) {
  const local = new Map();
  if (opts.backup !== undefined) local.set(BACKUP_KEY, opts.backup);
  if (opts.timestamp !== undefined) local.set(FETCH_KEY, String(opts.timestamp));
  const doc = new Map();
  if (opts.text !== undefined) doc.set(RCV_KEY, opts.text);
  const db = {
    close() {},
    transaction(store) {
      assert.equal(store, 'data');
      const tx = {
        objectStore() {
          return {
            get(key) {
              const req = {};
              queueMicrotask(() => { req.result = doc.get(key); req.onsuccess(); });
              return req;
            },
            put(value, key) {
              queueMicrotask(() => {
                if (opts.failPut) { tx.error = new Error('write failed'); tx.onerror(); return; }
                if (opts.abortPut) { tx.onabort(); return; }
                doc.set(key, value);
                tx.oncomplete();
              });
              return {};
            },
            getAllKeys() {
              const req = {};
              queueMicrotask(() => { req.result = [...doc.keys()]; req.onsuccess(); });
              return req;
            }
          };
        }
      };
      return tx;
    }
  };
  const indexedDB = {
    open() {
      if (opts.unavailable) throw new Error('indexedDB unavailable');
      const req = { result: db, objectStoreNames: { contains: () => false } };
      queueMicrotask(() => req.onsuccess());
      return req;
    }
  };
  const fetchCalls = [];
  const fetch = url => {
    fetchCalls.push(url);
    if (url.endsWith('/RcV')) {
      const r = opts.fetch && opts.fetch.rcv;
      if (!r) return Promise.reject(new Error('offline'));
      if (r.pending) return r.promise;
      if (r.error) return Promise.reject(r.error);
      return Promise.resolve({ ok: true, text: async () => r.text });
    }
    for (const [code, file] of Object.entries(TRANS_FILES)) {
      if (!url.endsWith(file)) continue;
      const r = opts.fetch && opts.fetch[code];
      if (!r) return Promise.reject(new Error('unexpected fetch ' + file));
      if (r.error) return Promise.reject(r.error);
      return Promise.resolve({ ok: true, text: async () => booksJson(code) });
    }
    return Promise.reject(new Error('unexpected fetch ' + url));
  };
  const statuses = [];
  const timers = [];
  const context = vm.createContext({
    navigator: { onLine: opts.online !== false },
    localStorage: {
      getItem: k => (local.has(k) ? local.get(k) : null),
      setItem(k, v) { local.set(k, String(v)); },
      removeItem(k) { local.delete(k); }
    },
    indexedDB,
    fetch,
    console: { warn() {}, error() {}, log() {} },
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout() {},
    document: {
      addEventListener() {},
      documentElement: { setAttribute() {} },
      querySelector: () => null
    },
    requestAnimationFrame(fn) { fn(); },
    window: { addEventListener() {} },
    setStatus: (message, isError) => statuses.push({ message: message || '', error: !!isError }),
    refreshCurrentView() {},
    renderChips() {},
    setMode() {},
    saveState() {},
    refreshAddRows() {},
    renderPassage() {},
    ensureTranslation() {}
  });
  vm.runInContext(slice('// ---------- Bible book tables', '// ---------- Available translations'), context);
  vm.runInContext(slice('// ---------- Available translations', '// ---------- Themes'), context);
  vm.runInContext(slice('// ---------- Themes', '// ---------- State'), context);
  vm.runInContext(slice('// ---------- State', '// ---------- IndexedDB helpers'), context);
  vm.runInContext(slice('// ---------- IndexedDB helpers', '// ---------- RcV loading'), context);
  vm.runInContext(slice('// ---------- RcV loading', '// ---------- Translation download'), context);
  vm.runInContext(slice('// ---------- Translation download', '// ---------- Reference parsing'), context);
  vm.runInContext(slice('// ---------- One-at-a-time background downloads', '// ---------- Add-translation dialog'), context);
  return {
    context, local, doc, fetchCalls, statuses, timers,
    boot() { vm.runInContext(slice('// ---------- Boot', '}());'), context); },
    storedRcv: () => doc.get(RCV_KEY),
    loadRcv: async (force) => context.loadRcv(force)
  };
}

(async () => {
  // 1. IndexedDB cache hit: no network, timestamp untouched.
  let app = harness({ text: RCV, timestamp: Date.now() });
  const ts = app.local.get(FETCH_KEY);
  assert.equal(await app.loadRcv(), false, 'cache hit does not re-download');
  assert.equal(app.fetchCalls.length, 0);
  assert.equal(app.storedRcv(), RCV);
  assert.equal(app.local.get(FETCH_KEY), ts, 'cache hit does not touch the fetch time');

  // 2. Expired cache: opens immediately on the old text, refreshes in background.
  app = harness({ text: RCV, timestamp: Number(OLD_DATE) });
  let p = app.loadRcv();
  await flush();
  let result = await p;
  assert.equal(result, false, 'open does not wait for the background refresh');
  assert.equal(app.fetchCalls.length, 1, 'background refresh started');
  assert.equal(app.storedRcv(), RCV, 'active text kept while refresh is pending');
  await flush();
  app = harness({ text: RCV, timestamp: Number(OLD_DATE), fetch: { rcv: { text: RCV_NEW } } });
  result = await app.loadRcv();
  assert.equal(result, false);
  await flush();
  assert.equal(app.storedRcv(), RCV_NEW, 'background refresh persisted the new text');
  assert(Number(app.local.get(FETCH_KEY)) > Number(OLD_DATE));

  // 3. Legacy localStorage backup migrates into IndexedDB.
  app = harness({ backup: RCV, online: false });
  result = await app.loadRcv();
  assert.equal(result, false);
  assert.equal(app.storedRcv(), RCV, 'backup written to IndexedDB');
  assert.equal(app.local.has(BACKUP_KEY), false, 'redundant backup removed');
  assert.equal(app.local.has(FETCH_KEY), false, 'migration does not record a fetch time');
  assert.equal(app.fetchCalls.length, 0);

  // 4. Invalid cached data is rejected and replaced by a download.
  app = harness({ text: 'garbage', fetch: { rcv: { text: RCV_NEW } } });
  assert.equal(await app.loadRcv(), true);
  assert.equal(app.storedRcv(), RCV_NEW);
  assert(app.local.get(FETCH_KEY), 'successful save records the fetch time');

  // 5. Duplicate verse key fails parsing even with the right line count.
  app = harness({ text: DUP, fetch: { rcv: { text: RCV } } });
  assert.equal(app.context.parseRcv(DUP), null, 'duplicate key rejected');
  assert(app.context.parseRcv(RCV), 'valid text accepted');
  assert.equal(await app.loadRcv(), true, 'cache miss falls back to download');
  assert.equal(app.storedRcv(), RCV);

  // 6. Failed background refresh preserves the valid cached text.
  app = harness({ text: RCV, timestamp: Number(OLD_DATE), fetch: { rcv: { error: new Error('boom') } } });
  result = await app.loadRcv();
  assert.equal(result, false);
  await flush();
  assert.equal(app.storedRcv(), RCV, 'failed refresh cannot replace valid text');
  assert.equal(app.local.get(FETCH_KEY), OLD_DATE, 'failed refresh does not refresh the fetch time');

  // 7. Fetch timestamp is written only after IndexedDB persistence succeeds.
  app = harness({ fetch: { rcv: { text: RCV } }, failPut: true });
  result = await app.loadRcv();
  assert.equal(result, false, 'save failure is reported');
  assert(app.context.rcvText, 'text still usable for this session in memory');
  assert.equal(app.storedRcv(), undefined);
  assert.equal(app.local.has(FETCH_KEY), false, 'no timestamp when persistence failed');
  app = harness({ fetch: { rcv: { text: RCV } } });
  assert.equal(await app.loadRcv(), true);
  assert(app.local.get(FETCH_KEY), 'timestamp recorded after a successful save');

  // 8. Aborted write transaction rejects instead of hanging.
  app = harness({ fetch: { rcv: { text: RCV } }, abortPut: true });
  p = app.loadRcv();
  result = null;
  p.then(v => { result = v; });
  await flush();
  assert.equal(result, false, 'aborted put resolves the chain without hanging');
  assert.equal(app.local.has(FETCH_KEY), false, 'aborted save does not record a fetch time');

  // 9. With IndexedDB unavailable the session still works from memory.
  app = harness({ fetch: { rcv: { text: RCV } }, unavailable: true });
  result = await app.loadRcv();
  assert.equal(result, false, 'download succeeded but could not persist');
  assert(app.context.rcvText, 'in-memory text usable this session');
  assert.equal(app.storedRcv(), undefined);
  app = harness({ text: RCV, online: false });
  result = await app.loadRcv();
  assert.equal(result, false, 'offline open of a valid cache');
  assert.equal(app.fetchCalls.length, 0, 'no background refresh while offline');
  app = harness({ online: false });
  await assert.rejects(app.loadRcv(), /offline/, 'offline boot without cache rejects');
  assert.equal(app.context.rcvText, null);

  // 10. RcV failure does not block translation auto-downloads (boot wiring).
  app = harness({ online: true, fetch: { rcv: { error: new Error('cdn down') }, kjv: 1 } });
  app.boot();
  await flushTimers(app.timers);
  assert(app.statuses.some(s => s.error && s.message.startsWith('Could not load the Recovery Version text:')),
    'RcV failure still surfaces its error status');
  assert(app.context.transData.kjv, 'translation download started despite RcV failure');
  assert(app.statuses.some(s => s.message === 'Downloading KJV so it works offline…'));
  assert.equal(app.fetchCalls.filter(u => u.endsWith('en_kjv.json')).length, 1, 'no duplicate downloads');
  app = harness({ text: RCV, online: false, fetch: { kjv: 1 } });
  app.boot();
  await flushTimers(app.timers);
  assert.equal(app.fetchCalls.length, 0, 'no auto-downloads while offline');
  app = harness({ online: false, fetch: { kjv: 1 } });
  app.boot();
  await flushTimers(app.timers);
  assert(app.statuses.some(s => s.error && s.message.startsWith('You are offline and the Recovery Version')),
    'offline boot without cache shows the offline hint');
  assert.equal(app.fetchCalls.filter(u => u.endsWith('.json')).length, 0, 'no translation auto-downloads while offline');

  console.log('Bible Compare RcV checks passed: cache hit, expired background refresh, backup migration, invalid and duplicate cache, failed refresh, timestamp persistence, aborted writes, unavailable storage, offline boot, and decoupled translation downloads.');
})().catch(error => { console.error(error); process.exitCode = 1; });
