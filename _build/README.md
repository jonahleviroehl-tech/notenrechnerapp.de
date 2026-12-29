# Statische Website prüfen und pflegen

Die HTML-Dateien sind die veröffentlichte Quelle. Änderungen betreffen ausschließlich dieses Website-Repository; die native App liegt im übergeordneten Projekt.

Lokale Vorschau:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Prüfungen:

```sh
node --test _build/calculations.test.cjs _build/store-ziel.test.cjs
python3 _build/verify_site.py
```

Für die Python-Prüfung wird `beautifulsoup4` benötigt. Die virtuelle Umgebung des benachbarten SEO-Workspaces enthält diese Abhängigkeit bereits.

`site_common.py` hält die gemeinsamen Plattformpreise, Store-Kampagnen, Navigationslinks und die anfänglichen Rechner-Tabellen konsistent. Die älteren `gen_*.py`-Skripte wenden diese Regeln beim Schreiben an. Ihre Inhalte stammen aus älteren Vorlagen: Generatoren nicht pauschal über die redaktionell ergänzten Seiten laufen lassen. Neue Seiten einzeln erzeugen und den Diff prüfen.

Die gemeinsamen Store-Links enthalten nur drei feste Seitengruppen, keine Nutzerkennung oder Formulareingabe. Apple-Provider-Token und Kampagnen-URLs wurden am 20.10.2026 in App Store Connect erzeugt. Android verwendet einen kodierten UTM-Referrer. Kampagnenwerte sind erst nach ausreichend Store-Daten sichtbar; Installationsklicks in Google Play sind von abgeschlossenen Akquisitionen zu unterscheiden.

„App laden“ und der App-Hinweis unter den Rechnern zeigen im HTML auf `/#app-download`. `assets/store-ziel.js` tauscht das Ziel beim Antippen: iPhone und iPad in den App Store, Android zu Google Play. Das Ziel samt Kampagne liest es aus den Store-Abzeichen derselben Seite, jede Unterseite braucht also beide. Am Computer und ohne Skript bleibt der Link, wie er ist.

Preisstand Deutschland ab Version 3.2 (iPhone, iPad) und 3.2.1 (Android): kostenlos mit einer Klasse, Pro für beliebig viele Klassen als In-App-Kauf. Wer die Android-App vor Pro genutzt hat, behält alles. Die Website nennt keine Preise für Pro. Vor Preisänderungen sichtbare Aussagen, strukturierte Daten und `llms.txt` zusammen aktualisieren.

## Startseite: Vorführung „Vom Stapel zur Zeugnisnote“

`assets/stapel.js` zeichnet beim Scrollen die Szene aus Klausurenstapel, Telefon und PDF. Keine Bibliothek, keine fremden Server. Der Text der Abschnitte steht immer im HTML.

- `<html class="buehne-an">` wird im Kopf der Startseite nur gesetzt, wenn JavaScript läuft und Bewegung erwünscht ist. Ohne die Klasse zeigt die Seite Text und Standbilder (`assets/stapel-1.webp` bis `stapel-5.webp`).
- Beispielklasse, Punkte und Noten entsprechen den App-Aufnahmen `app-klasse.webp` und `app-zeugnis.webp`. Ändern sich App-Ansicht oder Zahlen, beides zusammen erneuern und danach die Standbilder neu erzeugen: `PUPPETEER=<Pfad> node _build/standbilder.cjs http://127.0.0.1:8765/ /tmp`.
- Nach Änderungen an `stapel.js` oder `site-enhancements.css` die Versionsangabe `?v=` in der Startseite und in `site_common.py` erhöhen.

## Rechner-Seiten: Ergebnis auf dem Blatt

Alle 43 Seiten mit Eingabefeldern tragen `<html class="rechner">`. Ihr Aussehen steht gesammelt in `assets/site-enhancements.css` (Abschnitt „Rechner-Seiten“). Nur was eine einzige Seite braucht, steht in deren `<style>`, damit die übrigen es nicht mitladen.

- Gerechnet wird weiterhin im Skript der jeweiligen Seite. Ob eine Notengrenze erreicht ist, entscheidet dort immer `NotenrechnerMath.reaches` aus `assets/calculations.js`: Ein direktes `>=` stuft Kommapunkte genau auf der Grenze manchmal zu niedrig ein. Der Test führt die Skripte aller Seiten aus und prüft jede Grenze.
- `assets/rechner.js` liest nur Felder und Ergebnis ab und zeichnet Rotstift, Notenskala und Zeilenmarke. Fehlt das Skript, bleiben Ergebnis und Tabelle vollständig: Die Klasse `leer` am Ergebnisblatt schaltet die Rechnung der Seite selbst.
- `zeugnisnote-berechnen/` rechnet in `assets/zeugnis.js` nach den Regeln der App (`src/utils/zeugnisCalculator.ts`): in Notenpunkten, und genau in der Mitte zählt die bessere Note. Ändert sich die Regel in der App, beides zusammen anpassen. Einziger Unterschied: 66,67 % zählt hier als genau zwei Drittel, die App rechnet mit 66,67 %.
- `notenspiegel-berechnen/` zählt in `assets/notenspiegel.js`, wie oft jede Note vorkam. Beim Laden steht ein Beispiel im HTML, das mit der ersten eigenen Eingabe verschwindet; der Test vergleicht es mit dem Skript und mit dem Rechenweg im Text. Die Seite zeichnet ihren Streifen selbst und lädt `rechner.js` nicht. Die Prüfregeln der drei Länder stehen mit Fundstelle auf der Seite, bei neuen Fassungen dort anpassen.
- `notenschluessel-rechner/{sachsen-anhalt,brandenburg,mecklenburg-vorpommern}/` rechnen mit den Schlüsseln, die das Land vorschreibt. Die Werte stehen in `PRESETS` und noch einmal in Tabelle und Text der Seite. Bei einer neuen Fassung beides ändern und Fassung, Fundstelle und Prüfdatum unter „Quellen“ anpassen. In Mecklenburg-Vorpommern gelten für Klassenarbeiten die Mindestpunkte aus Anlage 1 der Verordnung, auf halbe Punkte aufgerundet. `_build/mv-punktetabelle.json` enthält alle 96 amtlichen Zeilen, der Test vergleicht jede davon mit dem Rechner.
- Am Handy zeigt die Seite Überschrift, Ergebnis und Felder vor dem Einleitungstext. Das regelt nur die Gestaltung; die Reihenfolge im HTML ist unverändert.
- Nach Änderungen an `site-enhancements.css`, `rechner.js` oder `calculations.js` deren `?v=` in allen Seiten und in `site_common.py` erhöhen. Betrifft eine Änderung nur eine einzige Seite, genügt es dort.
- Die `gen_*.py`-Skripte erzeugen noch das alte Gerüst. Neue Rechner-Seiten besser aus einer vorhandenen ableiten.

Kopf, Download-Bereich und Fuß aller Seiten stehen in `assets/site-enhancements.css`, das passende Markup setzt `apply_frame` in `site_common.py`.

## Vor jeder größeren Änderung: Suche absichern

```sh
mkdir -p /tmp/alt && git archive origin/main | tar -x -C /tmp/alt
python3 _build/seo_vergleich.py /tmp/alt
```

Meldet je Seite, was für die Suche verloren ginge: Titel, Beschreibung, strukturierte Daten, Überschriften, Wörter, interne Links, Bilder und Sprungziele.

Soll sich der Text gar nicht ändern, etwa bei reiner Gestaltung:

```sh
python3 _build/textvergleich.py /tmp/alt
```

Verlangt Wortgleichheit in derselben Reihenfolge und meldet jede Abweichung bei Text, Überschriften, Links, Feldern, Metadaten und Skripttexten.
