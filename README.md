# Laufkalender 2027

Laufveranstaltungen in der Schweiz 2027 auf der Landeskarte von swisstopo: Strasse, Trail und Berglauf, mit Filtern nach Monat, Gelände, Distanz und Höhenmetern.

**Live:** https://louishuetter.github.io/laufkalender/

## Was ist das?

- Eine statische Website (HTML, CSS, JavaScript) ohne Build-Schritt, gehostet mit GitHub Pages. Leaflet 1.9.4 kommt vom CDN (mit festen Versionen und SRI-Prüfsummen).
- Alle Rennen stehen in [`races.json`](races.json). Diese Datei ist die einzige Datenquelle.
- Wer ein GitHub-Token hinterlegt, kann Rennen direkt auf der Website hinzufügen, ändern und löschen. Jede Änderung wird sofort als Commit in `races.json` auf `main` gespeichert; die öffentliche Seite ist etwa eine Minute später aktuell.
- Ohne Token ist die Seite nur lesbar und ruft die GitHub-API nicht auf.

## Bearbeiten aktivieren (Token)

1. Auf GitHub ein neues **Fine-grained token** erstellen: https://github.com/settings/personal-access-tokens/new
2. **Token name:** z. B. «Laufkalender». **Expiration:** frei wählbar, höchstens 1 Jahr.
3. **Resource owner:** `louishuetter`.
4. **Repository access:** «Only select repositories» und nur `louishuetter/laufkalender` wählen.
5. **Permissions:** bei den Repository-Berechtigungen **Contents** auf **«Read and write»** setzen. «Metadata: Read-only» kommt automatisch dazu. Sonst nichts.
6. «Generate token» und das Token (beginnt mit `github_pat_`) kopieren.
7. Auf der Website auf **⚙** klicken, das Token einfügen, **«Testen»** (zeigt, ob es schreiben darf), dann **«Speichern»**.

Gut zu wissen:

- Das Token wird nur im `localStorage` dieses Browsers gespeichert (Schlüssel `laufkalender.token`) und nur an `api.github.com` geschickt. Auf jedem Gerät und in jedem Browser muss es separat hinterlegt werden.
- Wer Zugriff auf diesen Browser hat, kann mit dem Token den Inhalt dieses einen Repos ändern. Deshalb nur auf eigenen Geräten verwenden.
- Abgelaufen oder verloren? Auf GitHub löschen bzw. neu erstellen und auf der Website über ⚙ ersetzen. **«Token entfernen»** macht die Seite in diesem Browser wieder nur lesbar.

## Deployment

- GitHub Pages ist eingerichtet: Settings → Pages → «Deploy from a branch» → `main` / `/ (root)`.
- Jeder Push auf `main` (auch jede Änderung über die Website) löst einen neuen Pages-Build aus. Status: Tab «Actions» im Repo.
- `.nojekyll` sorgt dafür, dass Pages die Dateien unverändert ausliefert.
- Lokal testen: im Repo-Ordner `python -m http.server` starten und http://localhost:8000 öffnen.

## Daten

`races.json` ist ein Array, ein Rennen pro Zeile, sortiert nach Datum und dann Name (so bleiben Git-Diffs lesbar). Felder pro Rennen:

| Feld | Bedeutung |
|---|---|
| `id` | eindeutiger Kurzname (a–z, 0–9, «-»), ändert sich nie |
| `name`, `place`, `canton` | Name, Ort, Kantonskürzel |
| `date`, `end` | Renntag (ISO-Datum), Enddatum bei mehrtägigen Anlässen oder `null` |
| `dateConfirmed` | `false` = Datum noch nicht offiziell bestätigt |
| `lat`, `lon` | Start oder Veranstaltungsort, WGS84 |
| `terrain` | `road` (Strasse), `trail`, `mountain` (Berglauf) |
| `travelIncluded` | Anreise inklusive: `true`, `false` oder `null` (unbekannt) |
| `url` | Website des Veranstalters (nur `https://`) oder `null` |
| `courses` | Strecken mit `name`, `km`, `ascent` (Höhenmeter, `null` wenn unbekannt) |
| `comment` | Bemerkungen (freier Text, höchstens 1000 Zeichen) oder `null` |

Daten stehen in der Datei als ISO-Datum (`2027-03-20`); die Website zeigt sie als TT/MM/JJJJ (`20/03/2027`).

Die Daten wurden am 1. Dezember 2026 aus Veranstalter-, Tourismus- und Laufkalender-Angaben zusammengetragen. Noch offene Daten sind in [`CLAUDE.md`](CLAUDE.md) aufgelistet und sollten Anfang 2027 nachgeprüft werden.

## Karten und Nutzungsbedingungen von swisstopo

- Kartenkacheln vom XYZ-Dienst von swisstopo (`wmts.geo.admin.ch`, Web Mercator / EPSG:3857, [Dokumentation](https://docs.geo.admin.ch/visualize-data/xyz.html)):
  - `ch.swisstopo.pixelkarte-farbe`: «Landeskarte» (Standard)
  - `ch.swisstopo.pixelkarte-grau`: «Landeskarte grau»
  - `ch.swisstopo.swissimage`: «Luftbild»
- Am 1. Dezember 2026 geprüft: alle drei Ebenen liefern JPEG ab Zoomstufe 7; die Landeskarte bis Zoomstufe 19, SWISSIMAGE bis 20 (darüber wird hochskaliert, bis 21). Kacheln gibt es für etwa 3,9–13,65° O und 44,3–48,7° N.
- Es gelten die [Allgemeinen Nutzungsbedingungen der BGDI](https://www.geo.admin.ch/de/allgemeine-nutzungsbedingungen-bgdi) (swisstopo, Stand 1. Januar 2025; die deutsche Fassung ist verbindlich). Für diese Website heisst das, Stand 1. Dezember 2026:
  - Die Nutzung ist kostenlos und braucht keine Registrierung.
  - Die Quelle muss angegeben werden: «© swisstopo» steht unten rechts auf der Karte und verlinkt auf swisstopo.
  - Fair Use: für den WMTS-Dienst höchstens 1'200 Anfragen pro Minute und 631 Mio. pro Jahr. Webapplikationen mit im Schnitt bis 20'000 Nutzern pro Tag gelten als Fair Use. Bei mehr Nutzung vorher info@geo.admin.ch kontaktieren.
  - Der Dienst läuft nach «best effort», ohne Garantie für die Verfügbarkeit. Nicht rückwärtskompatible Änderungen werden einen Monat im Voraus angekündigt.
