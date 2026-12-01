# Laufkalender 2027 – project guide for Claude Code

A static website, hosted on GitHub Pages, that shows Swiss running races for 2027 on a swisstopo map. Visitors can filter the races; the owner can add, edit and delete races right in the browser, and every change is committed to `races.json` in this repo.

Owner: Louis (Zürich). He is a geomatics engineer, so map details matter to him.

## Owner's decisions (do not change without asking)

- **UI language: German, Swiss spelling** ("ss", never "ß": Strasse, grösste). Code, comments and commit history may be English, except commits made by the app itself (see below).
- **Switzerland only.** No international races, no OpenStreetMap, only swisstopo maps.
- **Facts first, plus one optional comment.** Show date, place, canton, distances, ascent, website and whether travel is included, plus an optional free-text "Bemerkungen" per race (`comment`; added at Louis's request on 1 Dec 2026, replacing the earlier "no notes" rule). No other descriptions.
- **Dates are shown as dd/mm/yyyy** (form fields: TT/MM/JJJJ) everywhere in the UI (Louis, 1 Dec 2026). `races.json` keeps ISO dates. The big day number + month on the card and list rows stay as a calendar-leaf design element.
- **No personal planning features** (no "interested / registered / done", no results, no "my runs").
- **No build step.** Plain HTML, CSS and JavaScript; libraries come from a CDN with pinned versions. Nothing to `npm install` in order to run or deploy the site.

## Files

```
index.html        page structure (German text)
styles.css
app.js            all logic; config constants at the top
races.json        the data (the single source of truth)
README.md         German: what this is, how to enable editing (token steps), how to deploy
.nojekyll         so GitHub Pages serves the files as they are
```

The v1 Claude artifact (`reference/artifact-v1.html`, English UI) was removed once v2 was verified live; it is still in git history at commit b23a5e4.

## Data: `races.json`

An array of races, sorted by `date`, one race per line (so git diffs stay readable). Schema:

```json
{
  "id": "zurich-marathon",          // unique slug, lowercase a–z, 0–9 and "-"
  "name": "Zürich Marathon",
  "date": "2027-04-11",             // ISO date; the main race day
  "end": null,                      // ISO date for multi-day events, else null
  "dateConfirmed": true,            // false = date projected or only third-party listed
  "place": "Zürich",
  "canton": "ZH",                   // two-letter canton code
  "lat": 47.3655, "lon": 8.545,     // WGS84 decimal degrees, start or venue
  "terrain": "road",                // "road" | "trail" | "mountain"
  "travelIncluded": null,           // true = travel to the race included (e.g. start number valid as public-transport ticket), false = not, null = unknown
  "url": "https://www.zuerichmarathon.ch",   // https only, or null
  "courses": [
    { "name": "Marathon", "km": 42.195, "ascent": 147 },   // ascent in metres, null if unknown
    { "name": "Halbmarathon", "km": 21.1, "ascent": null }
  ],
  "comment": null                   // optional free text ("Bemerkungen"), max 1000 characters, may contain line breaks; else null
}
```

Rules: treat every value read from the file as untrusted text when rendering (use `textContent`, or escape `& < > " '`). Only link URLs that start with `https://`. On save, write the array pretty-printed with one race per line, sorted by date then name.

## Map

- Leaflet 1.9.4 from unpkg or cdnjs, pinned to the exact version. Add SRI integrity hashes if you can get them from the CDN.
- swisstopo XYZ tiles in Web Mercator (EPSG:3857). Documentation: https://docs.geo.admin.ch/visualize-data/xyz.html
  ```
  https://wmts.geo.admin.ch/1.0.0/{layer}/default/current/3857/{z}/{x}/{y}.jpeg
  ```
  Base layers in a Leaflet layer control:
  - `ch.swisstopo.pixelkarte-farbe`: "Landeskarte" (default)
  - `ch.swisstopo.pixelkarte-grau`: "Landeskarte grau" (pins stand out more)
  - `ch.swisstopo.swissimage`: "Luftbild"
- Attribution: `© swisstopo`, linked to https://www.swisstopo.admin.ch. Before shipping, check swisstopo's current terms of use for this service and note them in the README.
- Before wiring up each layer, request one tile per layer (for example z=9, x=266, y=180) to confirm the layer name, the format and the highest zoom level that exists. Set `maxNativeZoom` from that, and set `maxZoom` 1–2 levels higher.
  - Checked 1 Dec 2026: all three are JPEG from z7; pixelkarte-farbe/-grau go to z19, swissimage to z20 (one more → HTTP 400). Tiles exist at every zoom for about lon 3.89–13.65, lat 44.31–48.70, so the tile layers use `bounds` [[44.35, 3.95], [48.65, 13.6]] (wider than `maxBounds`, to fill the margins at low zoom). Map `maxZoom` is 21.
  - Fitting ("Alle anzeigen", start view) may stop on a half zoom level (e.g. 7.5) so Switzerland fills a laptop-sized map; otherwise the map stays on whole levels so the raster maps stay sharp.
- Restrict panning to Switzerland: `maxBounds` of about [[45.6, 5.7], [48.0, 10.8]], `minZoom` 7. Start view: fit all races.
- Pins are `L.circleMarker`, coloured by terrain:
  - Strasse (road) `#d81e17`
  - Trail `#18764b`
  - Berglauf (mountain) `#9a4c17`

  Unconfirmed date: white fill with a thick ring in the terrain colour. Selected race: bigger pin plus a permanent tooltip with its name.
- Keep the map and the list in sync: clicking a pin selects the race in the list and the race card; clicking a list row selects it and flies the map there (`flyTo`, at least zoom 11; instant when `prefers-reduced-motion` is set).
- Buttons: "Alle anzeigen" (fit the visible races), zoom in and out.

## Interface (all text German)

- **Header:** title "Laufkalender 2027". A summary line such as "29 von 29 angezeigt · nächstes: Kerzerslauf in 109 Tagen". A button "+ Rennen hinzufügen" (shown only when editing is enabled) and a settings button (⚙) that opens the editing settings.
- **Month strip:** 12 columns Jan Feb Mär Apr Mai Jun Jul Aug Sep Okt Nov Dez. Each shows a small bar and the number of races in that month, counted under all other active filters. Clicking toggles that month; several months can be selected; none selected means all.
- **Filters** (chips; on screens under 600 px they fold into a "Filter" toggle that shows how many are active):
  - Gelände: Strasse / Trail / Berglauf
  - Distanz: bis 12 km / 12–25 km / 25–43 km / Ultra 43+
  - Höhenmeter: unter 300 / 300–1000 / 1000–2000 / über 2000
  - "Nur bestätigte Daten"
  - "Anreise inklusive" (only races with `travelIncluded: true`)
  - "Filter zurücksetzen" (only when something is active)
  - Distance and ascent filters work per course: a race matches if at least one of its courses fits. Bins include the lower bound and exclude the upper one. A course with unknown ascent fails an active ascent filter.
- **Search** over name, place and canton. **Sort:** "Nach Datum" (default) / "Längste zuerst" / "Meiste Höhenmeter".
- **List rows:** big day number, short month; name; then "Ort · 42,2 km · 147 Hm (+2)" (the first course that matches the filters, plus how many other courses). A terrain dot, an "Anreise inkl." pill when travel is included, and a "Datum offen" pill when the date is unconfirmed.
- **Race card**, styled like a race bib (Startnummer):
  - A coloured band at the top with the terrain, "Datum bestätigt" or "Datum noch offen", and the canton.
  - The day as a big number, the month, then the full date such as "Samstag, 20/03/2027 · in 109 Tagen" (weekday from `de-CH`; multi-day events show "09/07/2027 – 11/07/2027"). Map tooltips and "Am selben Wochenende" also use dd/mm/yyyy.
  - Name and place, then "Anreise inklusive" / "Anreise nicht inklusive" (nothing when unknown).
  - A table "Strecke | km | Hm | Hm/km | Leistungs-km", where Leistungs-km = km + Hm/100 and "—" stands for unknown values.
  - "Bemerkungen" box with the comment (plain text, line breaks kept) when there is one.
  - "Am selben Wochenende: …" listing other races within ±1 day.
  - Links: "Website ↗", "Auf Karte zeigen", "Bearbeiten" (only when editing is enabled).
  - When nothing is selected, auto-select the next upcoming race.
- **Layout:** on screens 900 px and wider, the map takes the left ~60% (sticky) and the card and list take the right. Below that, everything is one column: title, month strip, filters, map, card, list. No horizontal scrolling down to 360 px wide. Tap targets at least 44 px, text at least 13 px, visible focus styles.
- **Look:** keep the v1 style.
  - Fonts: "Barlow Condensed" (titles, bib numbers) and "Barlow" (text) from Google Fonts.
  - Colours: white paper background, ink `#14171a`, the terrain colours above, soft grey panels.
  - Support dark mode via `prefers-color-scheme`.
  - Footer: "Daten zusammengetragen am 01/12/2026 aus Veranstalter-, Tourismus- und Laufkalender-Angaben. «Datum noch offen» heisst: noch nicht offiziell bestätigt. Vor der Anmeldung immer die Website des Veranstalters prüfen."

## Editing in the browser (GitHub Contents API)

Goal: the owner adds, edits or deletes a race on the website, and the change is committed to `races.json` on `main` straight away. Pages redeploys on its own within about a minute; meanwhile the page shows the new state at once.

**Config** (top of `app.js`): `OWNER`, `REPO`, `BRANCH = "main"`, `PATH = "races.json"`. When the page runs on `*.github.io`, work out the owner and repo from `location`, using the constants as a fallback.

**Token**
- The owner creates a fine-grained personal access token:
  - Repository access: only this repo.
  - Permissions: Contents "Read and write" (Metadata "Read" is added automatically).
  - Expiry: his choice, up to 1 year.
- Settings dialog (⚙), titled "Bearbeiten aktivieren":
  - a field to paste the token, a "Testen" button (`GET /repos/{owner}/{repo}`, then show whether it can push), "Speichern" and "Token entfernen";
  - a short German explanation with a link to https://github.com/settings/personal-access-tokens/new.
- Store the token in `localStorage` only (key `laufkalender.token`). Never commit it, log it, or put it in a URL.
- Without a token, the site is read-only: hide the add and edit controls.

**Reading**
- Without a token: `fetch("races.json", {cache: "no-cache"})`.
- With a token: `GET /repos/{owner}/{repo}/contents/races.json?ref=main`. This returns the newest version (not the Pages-cached one) and its `sha`, which the next write needs.
- Decode base64 as UTF-8, not with `atob` alone, because names contain umlauts: `new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)))`.

**Writing**
- `PUT /repos/{owner}/{repo}/contents/races.json` with `{message, content, sha, branch}`. Encode the content as UTF-8 to base64 (the reverse of the above).
- Headers: `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`.
- Commit messages in German: "Rennen hinzugefügt: <Name>", "Rennen geändert: <Name>", "Rennen gelöscht: <Name>".
- Every change is an operation (add / update / delete by `id`) applied to the latest list. If the PUT fails with 409 or 422 because the `sha` is stale, fetch the file again, apply the same operation to the fresh list, and retry once.
- One write at a time: queue the changes, and disable the save button while a write is running.
- German errors:
  - 401 or 403: "Token ungültig oder abgelaufen"
  - 404: "Repo oder Datei nicht gefunden – Token hat keinen Zugriff?"
  - network failure: "Keine Verbindung – nicht gespeichert"
  - Never lose the form contents when a save fails.

**Form** ("Rennen hinzufügen" / "Rennen bearbeiten")
- Fields:
  - Name
  - Datum and Enddatum (optional): text fields in TT/MM/JJJJ (also accepts 20.3.2027, 20032027, ISO; tidied on leaving the field), each with a calendar button that opens the browser's date picker via a hidden native date input (`showPicker()`)
  - "Datum bestätigt" (checkbox, on by default)
  - Ort, with a datalist of Swiss towns that fills in the coordinates
  - Kanton (a select with all 26 cantons)
  - Breite / Länge with an "Auf Karte wählen" button: the dialog closes, the next map click fills both fields, the dialog reopens, and Esc cancels
  - Gelände, and "Anreise inklusive" (unbekannt / ja / nein → null / true / false)
  - Strecken rows (Name, km, Hm) with "+ Weitere Strecke"
  - Website
  - Bemerkungen (optional textarea)
- Validation:
  - name and a valid date (TT/MM/JJJJ) required;
  - end date not before the date;
  - coordinates inside Switzerland's bounding box;
  - km above 0;
  - URL must start with https://.
- `id`: a slug of the name; add `-2`, `-3` … if it already exists. It never changes after creation.
- Delete: click twice to confirm ("Nochmals klicken zum Löschen"), then a toast with "Rückgängig" for 7 seconds. Undo commits the race back.

## Deployment

1. Push to `main`.
2. Enable Pages once: repo Settings → Pages → "Deploy from a branch" → `main` / `/ (root)`. Or:
   `gh api repos/{owner}/{repo}/pages -X POST -f "source[branch]=main" -f "source[path]=/"`
3. The site is live at `https://{owner}.github.io/{repo}/`. Check the deploy with `gh run list` or the Actions tab.

## Before saying it works

- Serve the folder locally (`python3 -m http.server`) and test in a real browser, at about 1280 px and at 375 px, in light and dark mode. Check the browser console for errors.
- Tiles load for all three layers at zoom 8, 12 and the highest native zoom; the attribution is visible.
- All 29 races show up. Each filter, combinations of filters, search and the three sort orders give sensible results (for example July–August with "über 2000" should list 9 races).
- Editing: test it with a real token against the repo. Add a test race, edit it, delete it, undo the delete. Check the commits on GitHub and that `races.json` stays valid and sorted. Remove the test race at the end.
- Without a token, no edit controls show and nothing calls the API.

## Data maintenance

- The data was gathered on 1 Dec 2026 from organiser sites, MySwitzerland/tourism listings and race calendars (hdsports.org, finishers.com, running.life and others).
- **Dates still unconfirmed** (`dateConfirmed: false`); re-check these early in 2027:
  - Inferno Halbmarathon: listings say 15 or 21 Aug
  - Greifenseelauf: usually the 3rd Saturday of September
  - StraLugano: 25–26 Sep projected
  - Generoso Trail: usually the 3rd Sunday of October
  - Lausanne Marathon: calendars say 24 Oct, but it is normally the last Sunday of October, which is 31 Oct
  - Course de l'Escalade: 1st weekend of December
  - Zürcher Silvesterlauf: 2nd Sunday of December
- When Louis asks you to add or check races:
  - Look up the organiser's official site first.
  - Fill in every field of the schema; leave ascent and `travelIncluded` as `null` rather than guessing. `comment` stays `null` unless Louis gives one.
  - Use start or venue coordinates.
  - Set `dateConfirmed: true` only when the organiser or an official tourism listing gives the 2027 date.
  - Commit with a German message.
- Possible later additions (only if Louis asks): GPX course lines on the map, an iCal (.ics) download per race or for the filtered list, registration-opening dates.
