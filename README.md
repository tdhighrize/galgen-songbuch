# Galgenberg Musikanten – Songbuch

Akkord-Songbuch für die Gitarre (reine Begleitung), gedacht für das iPad.
Reine Web-App ohne Build-Schritt: HTML, CSS, JavaScript. Läuft offline, sobald sie einmal geöffnet wurde.

## Funktionen

- Songliste in Spotify-Reihenfolge, umsortieren über „Bearbeiten“ (am Griff ziehen)
- Liedseite auf einer iPad-Seite: Kapo, Takt, Ablauf und Akkorde im Takt-Raster
- Von Song zu Song: Leiste unten, seitlich wischen, Pfeil-/Bildtasten oder Bluetooth-Pedal
- Akkord antippen: Griffvarianten als Sheet
- Editor in der App: Angaben, Teile, Akkorde per Antippen, Ablauf; neue Songs anlegen
- Probennotizen pro Song
- Griffe: Grundton + Typ (Dur, Moll, 7, m7, maj7, 6, m6, 9, add9, sus4, sus2, dim, aug) mit 2–4 Varianten über den Hals
- Einstellungen: Schriftgröße, Bildschirm anlassen, Abgleich, Sicherung als Datei
- Hell/Dunkel: Mond-Knopf oben oder automatisch nach dem iPad; als App auf den Home-Bildschirm legbar (PWA), läuft offline
- Bedienung nach Apples Human Interface Guidelines (apple-design-skill): gleitende Umschalter, Glas-Buttons, flüssiges Umsortieren
- Farben altmodisch aus dem Logo: Pergament, Tintenbraun, Tannengrün, Holzbraun

## Abgleich zwischen Geräten (GitHub)

Notizen, Änderungen und Reihenfolge liegen in einer Datei `songbuch-daten.json` in einem **privaten** Repo.
Jedes Gerät liest sie, führt sie mit dem eigenen Stand zusammen (neuere Änderung gewinnt, Löschungen bleiben gelöscht) und schreibt zurück – nach jeder Änderung, beim Öffnen und wenn wieder Internet da ist.

1. Privates Repo anlegen, z. B. `galgen-daten`
2. GitHub → Settings → Developer settings → Fine-grained tokens → neues Token, nur dieses Repo, „Contents: Read and write“
3. In der App: Einstellungen → Abgleich über GitHub → Repo und Token eintragen

Das Token liegt nur im Speicher des jeweiligen Geräts. Ein öffentliches Repo lehnt die App ab.

## Lokal ansehen

```bash
python3 -m http.server 8765
```

Dann http://localhost:8765 öffnen. (`index.html` per Doppelklick geht auch, nur ohne Offline-Modus.)

## Neuen Song anlegen

In `data/songs.js` ein weiteres Objekt in `window.SONGS` einfügen (Vorlage: „Marsch der Steirer“).

- `bars`: ein Eintrag pro Takt, `"%"` = wie vorher, `"A E7"` = geteilter Takt
- `form`: Reihenfolge der Teile mit `repeat`
- `status: "entwurf"` zeigt den Hinweis „nach Gehör prüfen“
- `capo` (meist 1) und `time` (Taktart) angeben
- Griffe werden automatisch erzeugt (`js/chords.js`), deutsche Schreibweise: H7 = engl. B7

Nach Änderungen in `sw.js` die `VERSION` hochzählen, damit das iPad die neue Fassung lädt.

## Veröffentlichen mit GitHub Pages

1. Repo auf GitHub anlegen und pushen
2. Settings → Pages → Branch `main`, Ordner `/ (root)`
3. Auf dem iPad die Seite in Safari öffnen → Teilen → „Zum Home-Bildschirm“

Hinweis: Pages ist bei privaten Repos nur mit bezahltem GitHub-Plan möglich; das Repo muss sonst öffentlich sein.
