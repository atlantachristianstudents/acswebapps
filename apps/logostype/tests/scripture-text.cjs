const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../scripture-text.js'), 'utf8');
const key = 'logostype-scripture-v1', fetched = 'logostype-scripture-last-fetch';
const oldDate = String(Date.now() - 16 * 24 * 60 * 60 * 1000);
const oldText = 'Gen. 1:1 First verse\r\nGen. 1:2 Second verse';
const newText = 'Gen. 1:1 Updated first\r\nGen. 1:2 Updated second';
const oldLines = ['First verse', 'Second verse'];
const newLines = ['Updated first', 'Updated second'];
const offline = async () => { throw Error('offline'); };
const response = text => ({ok: true, text: async () => text});
const flush = () => new Promise(resolve => setImmediate(resolve));

function browser({text = null, backup = null, online = true, download = offline, failWrite = false, unavailable = false, failRemove = false} = {}) {
  const local = new Map([[fetched, oldDate]]), events = [];
  if (backup !== null) local.set(key, backup);
  let saved = text, requests = 0;
  const db = {
    close() {},
    transaction(store, mode) {
      assert.equal(store, 'scripture');
      const tx = {objectStore: () => ({
        get(k) {
          assert.equal(k, key);
          const req = {result: saved};
          queueMicrotask(() => req.onsuccess());
          return req;
        },
        put(value, k) {
          assert.equal(mode, 'readwrite');
          assert.equal(k, key);
          queueMicrotask(() => {
            if (failWrite) { tx.error = Error('write failed'); tx.onabort(); return; }
            saved = value;
            events.push('commit');
            tx.oncomplete();
          });
        }
      })};
      return tx;
    }
  };
  const indexedDB = {open(name, version) {
    assert.equal(name, 'logostype-database');
    assert.equal(version, 1);
    if (unavailable) throw Error('unavailable');
    const req = {result: db};
    queueMicrotask(() => req.onsuccess());
    return req;
  }};
  const context = vm.createContext({
    scriptureReferences: ['Genesis 1:1', 'Genesis 1:2'], indexedDB, window: {indexedDB}, navigator: {onLine: online},
    console: {warn() {}, log() {}},
    fetch: () => { requests++; return download(); },
    localStorage: {
      getItem: k => local.get(k) || null,
      setItem(k, value) { assert.equal(k, fetched); events.push('timestamp'); local.set(k, value); },
      removeItem(k) { if (failRemove) throw Error('unavailable'); events.push('remove'); local.delete(k); }
    }
  });
  vm.runInContext(source, context);
  return {load: async force => Array.from(await context.loadScripture(force)), local, events,
    get saved() { return saved; }, get requests() { return requests; }};
}

(async () => {
  let app = browser({text: oldText, backup: oldText, online: false});
  assert.deepEqual(await app.load(), oldLines);
  assert.equal(app.requests, 0);
  assert(!app.local.has(key), 'redundant backup removed');

  let rejectRefresh;
  app = browser({text: oldText, download: () => new Promise((_, reject) => { rejectRefresh = reject; })});
  assert.deepEqual(await Promise.race([app.load(), flush()]), oldLines, 'a pending refresh cannot delay opening');
  rejectRefresh(Error('offline'));
  await flush();
  assert.equal(app.saved, oldText);
  assert.equal(app.local.get(fetched), oldDate);

  app = browser({online: false});
  await assert.rejects(app.load(), /offline/);
  assert.equal(app.saved, null);

  app = browser({backup: oldText, online: false});
  assert.deepEqual(await app.load(), oldLines);
  assert.equal(app.saved, oldText);
  assert.deepEqual(app.events, ['commit', 'remove']);
  assert(!app.local.has(key));
  assert.equal(app.local.get(fetched), oldDate, 'migration preserves fetch time');

  app = browser({backup: oldText, online: false, failWrite: true});
  assert.deepEqual(await app.load(), oldLines);
  assert.equal(app.local.get(key), oldText, 'failed migration preserves backup');

  app = browser({text: oldText, download: async () => response('Gen. 1:1 Incomplete')});
  assert.deepEqual(await app.load(), oldLines);
  await flush();
  assert.equal(app.saved, oldText, 'invalid refresh cannot replace valid text');
  await assert.rejects(app.load(true), /verse count mismatch/);
  assert.equal(app.saved, oldText, 'forced refresh reports failure and preserves text');

  app = browser({text: oldText, download: async () => response(newText)});
  const active = await app.load();
  await flush();
  assert.deepEqual(active, oldLines, 'background refresh leaves active text alone');
  assert.equal(app.saved, newText);
  assert(Number(app.local.get(fetched)) > Number(oldDate));
  assert.deepEqual(await app.load(), newLines);

  app = browser({text: 'Incomplete', download: async () => response(newText), failRemove: true});
  assert.deepEqual(await app.load(), newLines);
  assert.equal(app.saved, newText);
  assert(Number(app.local.get(fetched)) > Number(oldDate), 'backup removal failure cannot prevent recording fetch time');

  app = browser({unavailable: true, download: async () => response(newText)});
  assert.deepEqual(await app.load(), newLines, 'online use works without IndexedDB');
  assert(!app.local.has(key));
  console.log('Scripture checks passed: stale text, background refresh, offline failure, migration, invalid text, forced refresh, fetch time, and unavailable storage.');
})().catch(error => { console.error(error); process.exitCode = 1; });
