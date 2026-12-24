async function fetchScriptureText() {
  const response = await fetch("https://cdn.rapidfile.cc/FHh3yuZT6Fzl/RcV");

  if (!response.ok) {
    throw new Error("Could not download scripture text");
  }

  return response.text();
}

function parseScriptureText(text) {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Scripture text is empty or invalid");
  }

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^(?:[1-3]\s*)?[A-Za-z][A-Za-z .-]*?\s*\d+:\d+\s+/, ""))
    .filter((line) => line.replace(/\p{P}/gu, "").trim());

  if (scriptureReferences.length !== lines.length) {
    throw new Error(`Scripture verse count mismatch: expected ${scriptureReferences.length}, received ${lines.length}`);
  }

  return lines;
}

function openScriptureDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("logostype-database", 1);

    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("scripture")) {
        request.result.createObjectStore("scripture");
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function loadScripture(forceRefresh = false) {
  const CACHE_KEY = "logostype-scripture-v1";
  const FETCH_DATE_KEY = "logostype-scripture-last-fetch";
  const FIFTEEN_DAYS = 15 * 24 * 60 * 60 * 1000;

  let lastFetch = 0;
  try {
    lastFetch = Number(localStorage.getItem(FETCH_DATE_KEY)) || 0;
  } catch (error) {
    console.warn("Could not read fetch timestamp:", error);
  }
  const cacheExpired = !lastFetch || Date.now() - lastFetch > FIFTEEN_DAYS;

  function removeBackup() {
    try { localStorage.removeItem(CACHE_KEY); } catch (_) {}
  }

  async function save(text) {
    try {
      const db = await openScriptureDb();
      try {
        await new Promise((resolve, reject) => {
          const transaction = db.transaction("scripture", "readwrite");
          transaction.objectStore("scripture").put(text, CACHE_KEY);
          transaction.oncomplete = resolve;
          transaction.onerror = transaction.onabort = () => reject(transaction.error);
        });
      } finally {
        db.close();
      }
      removeBackup();
      return true;
    } catch (error) {
      console.warn("IndexedDB save failed:", error);
      return false;
    }
  }

  async function download() {
    const text = await fetchScriptureText();
    const lines = parseScriptureText(text);
    if (await save(text)) {
      try { localStorage.setItem(FETCH_DATE_KEY, String(Date.now())); } catch (_) {}
    }
    return lines;
  }

  let lines = null;
  try {
    const db = await openScriptureDb();
    try {
      const text = await new Promise((resolve, reject) => {
        const transaction = db.transaction("scripture", "readonly");
        const request = transaction.objectStore("scripture").get(CACHE_KEY);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
        transaction.onabort = () => reject(transaction.error);
      });
      if (text) lines = parseScriptureText(text);
    } finally {
      db.close();
    }
  } catch (error) {
    console.warn("Could not read saved Scripture:", error);
  }

  if (lines) {
    removeBackup();
  } else {
    let text = null;
    try {
      text = localStorage.getItem(CACHE_KEY);
      if (text) lines = parseScriptureText(text);
    } catch (error) {
      console.warn("Could not read Scripture backup:", error);
    }
    if (lines) await save(text);
  }

  if (forceRefresh || !lines) return download();
  if (cacheExpired && navigator.onLine !== false) download().catch(() => {});
  return lines;
}
