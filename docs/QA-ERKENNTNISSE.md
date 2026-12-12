# QA-Erkenntnisse · vor jeder Fehlersuche in der QA lesen

Weather Station Premium by Christian Köhler.

Gesicherte Erkenntnisse aus teuren Analysen. Wer einen roten QA-Lauf untersucht (Claude, ChatGPT, Codex), prüft zuerst diese Liste,
bevor er Hypothesen aufstellt oder Testmatrizen startet. Neue Erkenntnisse kommen hier dazu, mit Datum und Beleg.

## 1. Rote WebKit-Läufe: zuerst die Engine-Version prüfen (12.12.2026)

**Befund:** Ab dem 11.12.2026 war `tools/test-v351-layout.py` in WebKit rot (One-Pager-Rückkehr, Karussell-Überlappung).
Die Ursache war **kein Code**, sondern ein unbemerkter Engine-Sprung der CI: Playwright 1.65.3 (WebKit 2388, Chromium 1255)
→ 1.66.0 (WebKit 2405, Chromium 1259). Auch V3.7.5 war mit WebKit 2405 rot. Kosten der Suche: drei Fehlhypothesen
(Tageswort, Zwei-Zeilen-Reservierung, Würfeldatum) und ca. 8 Stunden Codex-Analyse.

**Regel:**
- Die CI ist seit V3.7.13 auf `playwright==1.65.3` festgeschrieben (`.github/workflows/wsp-dev-delivery.yml`).
  Ein Engine-Wechsel geschieht nur bewusst, als eigene Iteration, mit vollständigem Vergleichslauf alt/neu.
- Bei jedem unerwarteten WebKit-/Chromium-Befund **zuerst** im Log nachsehen, welche Engine lief:
  `gh run view <id> --log | grep -o -i "playwright-[0-9.]*\|webkit-[0-9]*\|chromium-[0-9]*" | sort -u`
  und mit dem letzten grünen Lauf vergleichen. Unterscheidet sie sich: alten Stand mit neuer Engine gegenprüfen,
  bevor am Code gesucht wird.

**Was WebKit 2405 anders macht (echte Safari-Wirkung, in V3.7.13 behoben):**
- One-Pager: Nach dem SVG-Austausch (Rückkehr aus einem maximierten Instrument) geht die automatische Grid-Füllhöhe verloren.
  Korrektur: explizite `height:100%` für angepasste Grid-Elemente in `frontend/glass-window.js`.
- Karussell: Eine abgeschlossene FLIP-Animation (`element.animate`) behält rund 50 px Restverschiebung.
  Korrektur: abgeschlossene Animation mit `cancel()` entfernen (`frontend/aie.js`, exaktes Gate-Paar).

## 2. Zeitprüfungen sind in langsamen Testumgebungen nicht aussagekräftig (12.12.2026)

**Befund:** `carousel-spring-settles-*` (Grenze 3000 ms) riss lokal mit 3486 ms (WebKit 2405, Windows nativ, 1920 px)
und unter WSL mit WebKit 2388 mehrfach.

- Das ist die **Karussellfeder** (`carouselSpring()` in `aie.js`), **nicht** die Kompassfeder.
- Beide Federn integrieren echte verstrichene Zeit (Kompass: `frontend/compass.js` 89–108, 120-Hz-Teilschritte;
  Karussell: 240-Hz-Teilschritte), mit einem Deckel von 250 ms je Bild.
- Der Testbrowser lieferte dabei nur ca. 1,5 Bilder/s (rAF-Abstände ≈ 700 ms). Pro Bild werden höchstens 250 ms nachgeführt,
  dadurch geht Zeit verloren. Auf echten Geräten (≥ 30 Bilder/s) greift der Deckel nie.
- Die Messung `SETTLE` umfasst außerdem Knopf-Opazitätsanimation, 300 ms Ruhe und Abfrageverzug, ist also keine reine Federzeit.
- Kompass bei 30/20/10 Bildern/s rechnerisch praktisch gleich schnell; nur die Abschlussbestätigung (`settledFrames>=5`) ist bildratenabhängig.

**Regel:**
- Rote Zeitprüfungen unter WSL oder auf überlasteten Rechnern sind **Umgebungsrauschen**, kein Codebefund. Maßgeblich ist der GitHub-Runner.
- Zeitgrenzen, Federkonstanten und Ruhebedingungen **nicht** ändern, um solche Befunde zu verdecken (geschützte Mechanik).
- Optionale spätere Verbesserung (nicht freigegeben, niedrige Priorität): Das Karussell könnte bei sehr niedriger Bildrate
  verlorene Zeit begrenzt in denselben kleinen Teilschritten nachholen. Entwurf: `docs/codex/webkit-v3.7.13/feder-zeitnachfuehrung.NICHT-FREIGEGEBEN.diff`
  auf Branch `review/v3.7.13-webkit`.

## 3. Klick-Timeouts in WebKit ≠ Endlosschleife (12.12.2026)

**Befund:** Einzelne `Locator.click: Timeout 8000ms` am Augenknopf `.wsp-glass-toggle` (Test-Zeile ~198) bzw. am
Geminiden-Badge `[data-sky-badge]` (~211), zuletzt beim Scrollen oder Klicken, nicht reproduzierbar.

- Eine Mikrotask-Schleife in `syncSolarPhase` (`glass-window.js`, seit V3.7.11) ist **nicht** belegt. Die Gleichheitsprüfung
  begrenzt Schreibvorgänge, und Gegenproben bestehen mit Microtask und mit dem alten rAF.
- Ursache sehr wahrscheinlich Layout- und Ausführungslatenz der überlasteten Testumgebung.

**Regel:** Einen einzelnen Klick-Timeout erst untersuchen, wenn er auf dem GitHub-Runner reproduzierbar auftritt.

## 4. Tagesabhängige Wörter (11.12.2026)

- Die Wetterwörter werden einmal pro Tag gewürfelt (`frontend/weather-words.js`, `dayKey`). Layoutbefunde können deshalb
  nur an bestimmten Tagen auftreten (z. B. „Nebel zieht auf“, zweizeilig). Bei datumsabhängigen Befunden das Wort und
  `data-wsp-fit` des betroffenen Namens protokollieren.
- `tools/test-v351-layout.py` erlaubt seit V3.7.9 für Namen mit `data-wsp-fit="two"` bis zu zwei Zeilen (Betreiberfreigabe 11.12.2026).

## 5. Lokale Läufe in der Claude-Cloud-Umgebung

- Die Browser-Suiten (`test-v350-browser.py`, `test-v351-layout.py`, `test-v370-layout.py`) laufen in Claudes Cloud-Umgebung nicht durch:
  Die 78-MB-Demo lädt zu langsam, und der WebKit-Download ist gesperrt. Ein lokales Rot dort ist kein Befund.
  Maßgeblich: Gate (`tools/test-v350.py` mit `WSP_QA=quick`), Node-Tests und die CI.
- `tools/test-v350.py` vergleicht gegen den **Commit**-Stand (`git diff prev HEAD`), nicht gegen die Arbeitskopie: vor dem lokalen Gate committen.
- Die DRA-Quellprüfung braucht ein GitHub-Token. Lokal ist `dra-remote` daher immer rot.

## 6. Schutz-Gate: vor jedem Push lokal laufen lassen (11.12.2026)

- `views.js`, `station-controls.js`, `menu-elegance.js`, `weather-station-premium.js`, `aie.js` u. a. sind geschützt.
  Änderungen nur als exakte Paare (`tools/v351-exact-pairs.json`, Kartenliste in `tools/test-v350.py`) mit Betreiberfreigabe.
- Reines Betreiber-CSS gehört nach `frontend/glass-window.js` (ohne Gate-Eintrag).
- Ein vergessenes Gate hat CI-Lauf 48853153992 nach knapp 3 Minuten abgebrochen (V3.7.7). Deshalb vor jedem Push:
  `WSP_QA=quick WSP_BEFORE=<vorheriger Commit> python3 -B tools/test-v350.py`.
