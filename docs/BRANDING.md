# Offizielles Emblem · Branding (06.12.2026)

Reiner Branding-Auftrag auf der Entwicklungsreferenz **V3.0.10 DEV**, ohne Versionswechsel, Software-Rebuild, Live-Installation oder FINAL-Release. Vorherige exakte HEADs: DEV `51370bf987aac27a2703478d3caad2adc7d2176c`, FINAL/main `e6cc8a4d4344693dacb29e2e9279b27186a435ce`. Implementierungs- und Abschlusscommits werden nach GitHub-Synchronisierung unten ergänzt.

## Quellen und Varianten

Die tatsächlich bereitgestellten Dateien sind PNG/PNG/WebP (abweichend von den drei WebP-Namen im Auftrag). Alle drei existieren und sind unverändert unter [docs/assets/branding/originals](assets/branding/originals/) archiviert. [Vollständiger Größen-/SHA256-/Verwendungsnachweis](BRANDING-ASSETS.json).

| Original | Tatsächliche Größe | Verwendung |
|---|---|---|
| 01_hauptemblem_2048.png | 1939 × 2048 RGBA | bester verfügbarer verlustfreier Master |
| 01_hauptemblem.png | 768 × 811 RGBA, Alpha bis 254 | unveränderte Originalreferenz |
| 01_hauptemblem_1024.webp | 970 × 1024 RGBA | unverändertes bereitgestelltes Derivat |

Die Anhangsvorschau der WebP zeigte Linien; im tatsächlichen dekodierten Kontaktbild waren diese nicht reproduzierbar. Keine Datei als beschädigt deklariert oder repariert. PNG als verlustfreie Quelle bevorzugt. Native Detailauflösung von 2048px nicht nachgewiesen; Ausgangsoriginal 768 × 811. Ausgabegröße ist kein nativer Detailnachweis.

Identischer öffentlicher Pfad in beiden Repositories: `docs/assets/branding/`. Sieben PNGs `emblem-{2048,1024,512,256,128,64,32}.png`, drei unveränderte Originale und [Kontaktbogen hell/dunkel](assets/branding/contact-light-dark.png). 2048-Ausgabe enthält sämtliche Master-RGBA-Pixel unverändert und ausschließlich 54/55 transparente Zusatzspalten; kleinere Ausgaben proportional mit Lanczos, PNG-Kompression verlustfrei. Keine Motiv-, Material-, Farb-, Schrift- oder Kompassspitzenänderung. Bei 32px ist das Emblem erkennbar, der vollständige Schriftzug erwartbar nicht lesbar; keine unerlaubte Vereinfachung.

## Einbindung und strikte Repositorytrennung

Beide READMEs: zentrierter `<p align="center">`, relative 1024px-PNG-Quelle, 280 CSS-px, alle bisherigen Inhalte vollständig erhalten. FINAL bleibt unverändert eine Coming-soon-Ankündigungsseite. Dort ausschließlich README und die elf öffentlichen Grafiken; kein Runtime-/DRA-/Test-/Auftrags-/Konfigurationstransfer.

Vorhandene native Struktur wiederverwendet: `custom_components/weather_station_premium/brand/icon.png` (256²) und `icon@2x.png` (512²). Nur vollständig transparente Außenränder vor proportionaler Skalierung entfernt, quadratisch mit minimal nötigen transparenten Seitenflächen; keinerlei Emblemteile beschnitten. HA bindet diese Dateien bereits nativ ein, keine neue Funktionslogik/Domain/Identität. Kein eigenständiges Querformat-Wortlogo vorhanden; Logo-Fallback auf Icon, keine redundanten Logos/Dark-Kopien nötig. Dashboard-/Headergrafiken nicht verändert.

**Native Iconänderungen sind unveröffentlichte Quellvorbereitung für die nächste reguläre DEV-Iteration.** Kein Neubau oder Überschreiben bereits gelieferter V3.0.10-Pakete. VERSION, Manifest, Frontend, AIE, Sensorik, Konfiguration und DRA unverändert. V310-ZIP/Demo liegen in diesem lokalen Checkout nicht vor: deren tatsächliche Bytes konnten hier nicht erneut gehasht werden; die bestehenden [Lieferhashes](V3.0.10-DELIVERY.json) bleiben bytegleich. Keine weitergehende Archivprüfung behauptet.

## Geprüfte offizielle Anforderungen und offene Veröffentlichung

Stand 06.12.2026: [Home Assistant Branding](https://contributors.home-assistant.io/core/integrations/brands/) erlaubt seit HA 2026.3 lokale `brand/`-Bilder; PNG, Alpha, quadratische Icons 256/512 und eng beschnittenes Motiv. Lokale Dateien haben Vorrang. Ein separates Logo und Dark-Varianten sind optional. Für eine spätere Core-Integration wäre das Branding ins offizielle Brands-Repository zu überführen; dieser Auftrag registriert nichts.

[HACS-Integrationen](https://www.hacs.xyz/docs/publish/integration/) verlangen Branding, mindestens `brand/icon.png`, sowie passende Repositorystruktur und Manifestfelder. Für die spätere [Aufnahme als Standardrepository](https://www.hacs.xyz/docs/publish/include/) bleiben Betreiberfreigabe, vollständige FINAL-Integration, HACS-Metadaten/geeignete Lizenz, dann vorgeschriebene HACS-/Hassfest-Prüfungen und offizielles Release vor Einreichung erforderlich. Keine Registrierung, externe PRs, CI-Jobs oder Marketplace-Veröffentlichung durchgeführt; FINAL enthält weiterhin keine installierbare Integration.

## Gezielte QA

[Testnachweis](BRANDING-TESTS.json): drei Originalhashes, alle Formate/Alpha, identische öffentliche Bytes beider Repositories, Master-Pixelvergleich, unveränderte README-Inhalte/Softwaredateien, nativer 256/512-PNG-Check. Kontaktbogen tatsächlich hell/dunkel geprüft. Vier lokale Chromium-Prüfungen der beiden READMEs auf hell/dunkel bei 320px/DPR2: echte relative Grafik-URLs, 1024px-Quelle geladen, 280px zentriert, kein Overflow. Keine echte GitHub-UI-/HA-Geräteprüfung behauptet; keine unnötige Software-Regressionssuite.

Reproduzierbare Aufbereitung: [prepare-branding.py](../tools/prepare-branding.py), fokussierte Strukturprüfung: [test-branding.py](../tools/test-branding.py). Originale/Rückfallcommits und historische Lieferdateien bleiben erhalten.

## Synchronisierte Commit-Referenzen

DEV-Branding-Implementierung [`f8bc59fdc8caa090a221a138676cfe6468f19bd4`](https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation_Pub/commit/f8bc59fdc8caa090a221a138676cfe6468f19bd4), FINAL-Branding [`7fa46e220136053da558b9502c586eae566ad309`](https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation/commit/7fa46e220136053da558b9502c586eae566ad309). Beide nach Push erneut gefetcht und mit lokalem HEAD verglichen; öffentliche Git-Bloblisten identisch, beide Arbeitsbäume sauber. FINAL-Diff exakt zwölf Dateien: README + elf öffentliche Grafiken. Schlussdokumentation erfolgt ausschließlich in DEV ohne Runtimeänderung; deren abschließender HEAD wird in der Betreiberantwort und lokalem Sync-Nachweis angegeben.
