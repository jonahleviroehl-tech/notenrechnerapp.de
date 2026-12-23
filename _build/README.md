# Statische Website prüfen und pflegen

Die HTML-Dateien sind die veröffentlichte Quelle. Änderungen betreffen ausschließlich dieses Website-Repository; die native App liegt im übergeordneten Projekt.

Lokale Vorschau:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Prüfungen:

```sh
node --test _build/calculations.test.cjs
python3 _build/verify_site.py
```

Für die Python-Prüfung wird `beautifulsoup4` benötigt. Die virtuelle Umgebung des benachbarten SEO-Workspaces enthält diese Abhängigkeit bereits.

`site_common.py` hält die gemeinsamen Plattformpreise, Store-Kampagnen, Navigationslinks und die anfänglichen Rechner-Tabellen konsistent. Die älteren `gen_*.py`-Skripte wenden diese Regeln beim Schreiben an. Ihre Inhalte stammen aus älteren Vorlagen: Generatoren nicht pauschal über die redaktionell ergänzten Seiten laufen lassen. Neue Seiten einzeln erzeugen und den Diff prüfen.

Die gemeinsamen Store-Links enthalten nur drei feste Seitengruppen, keine Nutzerkennung oder Formulareingabe. Apple-Provider-Token und Kampagnen-URLs wurden am 20.10.2026 in App Store Connect erzeugt. Android verwendet einen kodierten UTM-Referrer. Kampagnenwerte sind erst nach ausreichend Store-Daten sichtbar; Installationsklicks in Google Play sind von abgeschlossenen Akquisitionen zu unterscheiden.

Preisstand Deutschland ab Version 3.2: iOS/iPadOS kostenlos mit einer Klasse, Pro für beliebig viele Klassen als In-App-Kauf, Android kostenlos. Die Website nennt keine Preise für Pro. Vor Preisänderungen sichtbare Aussagen, strukturierte Daten und `llms.txt` zusammen aktualisieren.

## Startseite: Vorführung „Vom Stapel zur Zeugnisnote“

`assets/stapel.js` zeichnet beim Scrollen die Szene aus Klausurenstapel, Telefon und PDF. Keine Bibliothek, keine fremden Server. Der Text der Abschnitte steht immer im HTML.

- `<html class="buehne-an">` wird im Kopf der Startseite nur gesetzt, wenn JavaScript läuft und Bewegung erwünscht ist. Ohne die Klasse zeigt die Seite Text und Standbilder (`assets/stapel-1.webp` bis `stapel-5.webp`).
- Beispielklasse, Punkte und Noten entsprechen den App-Aufnahmen `app-klasse.webp` und `app-zeugnis.webp`. Ändern sich App-Ansicht oder Zahlen, beides zusammen erneuern und danach die Standbilder neu erzeugen: `PUPPETEER=<Pfad> node _build/standbilder.cjs http://127.0.0.1:8765/ /tmp`.
- Nach Änderungen an `stapel.js` oder `site-enhancements.css` die Versionsangabe `?v=` in der Startseite und in `site_common.py` erhöhen.

Kopf, Download-Bereich und Fuß aller Seiten stehen in `assets/site-enhancements.css`, das passende Markup setzt `apply_frame` in `site_common.py`.

## Vor jeder größeren Änderung: Suche absichern

```sh
mkdir -p /tmp/alt && git archive origin/main | tar -x -C /tmp/alt
python3 _build/seo_vergleich.py /tmp/alt
```

Meldet je Seite, was für die Suche verloren ginge: Titel, Beschreibung, strukturierte Daten, Überschriften, Wörter, interne Links, Bilder und Sprungziele.
