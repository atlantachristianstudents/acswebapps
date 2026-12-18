# Leaderboard

Offline-only ranked leaderboard for presentation. Import standings, show the
podium and top N, search a name. Nothing is sent anywhere; data stays on the
device (localStorage) and the app works offline after first load.

## Features

- Import standings by file (JSON/CSV), paste, or deep link
- Competition ranking: ties share a rank (1, 2, 2, 4)
- Podium for the top three, top 5/10/25/50/all, name search
- Presentation mode: fullscreen, larger type, Esc exits
- Sample data built in; mobile and desktop
- Three design themes (header switcher, remembered on device):
  Clean minimal (default), Festive game-show, Dark presentation

## Import format

JSON (what an atlcs export produces):

```json
{
  "title": "Reading leaderboard",
  "standings": [
    { "name": "Esther", "score": 42, "detail": "42 chapters" },
    { "name": "Ben", "score": 19, "detail": "19 chapters" }
  ],
  "signature": "optional, ignored by this app"
}
```

CSV: header row `name,score,detail` (detail optional). A bare JSON array of
standings also works. Higher score ranks first.

The optional `signature` field is reserved so atlcs can sign exports later;
this app currently ignores it and does not verify authenticity — treat the
file/link source as the trust boundary.

## Files

- `index.html` — markup plus self-contained acswebapps blocks
- `style.css`, `app.js` — UI and ranking logic
- `deeplink.js` — `#data=` / `?src=` auto-load
- `sw.js` — offline cache (bump VERSION + updater data-version together)

## Deep-link auto-load (atlcs → this app)

From atlcs, an admin with access clicks a button that opens this app with the
data in the URL hash. Hash fragments are **never sent to a server**, and the
app clears the fragment with `history.replaceState` right after loading, so
the data does not stay in browser history or get re-shared by copying the URL.

Format: `#data=<base64url(deflate(JSON))>`

atlcs-side link builder (browser JS, no libraries):

```js
async function acsAppLink(app, payload) {
  const json = new TextEncoder().encode(JSON.stringify(payload));
  const deflated = new Response(
    new Blob([json]).stream().pipeThrough(new CompressionStream("deflate"))
  );
  const bytes = new Uint8Array(await deflated.arrayBuffer());
  let bin = "";
  bytes.forEach(b => bin += String.fromCharCode(b));
  const b64url = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `https://acswebapps.com/apps/${app}/#data=${b64url}`;
}
// const url = await acsAppLink("leaderboard", { title: "Reading leaderboard", standings: [{ name: "Esther", score: 42, detail: "42 chapters" }] });
// window.open(url, "_blank");
```

Keep hash payloads modest (a few hundred names is fine). For large payloads,
atlcs can serve a signed, short-lived export URL instead and link with
`?src=<url-encoded signed URL>`; the app fetches JSON from it on load.
The export endpoint must check the admin's access before issuing the URL,
and the URL should expire quickly — anyone holding it can read the data.
