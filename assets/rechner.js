/* Rechner-Seiten: zeichnet Rotstift, Notenskala und Zeilenmarke zum Ergebnis.
   Gerechnet wird in der Seite selbst; dieses Skript liest nur Felder und Ergebnis ab. */
(() => {
  'use strict';
  const $ = (...ids) => ids.map(id => document.getElementById(id)).find(Boolean);
  const text = node => node ? node.textContent.trim() : '';
  const zahl = t => parseFloat(String(t).replace(',', '.'));

  // Handschrift wie in stapel.js
  const DIGIT = {
    0: 'M14 6C6 4 3 14 5 22C7 29 16 28 18 18C20 8 15 4 10 6', 1: 'M5 12L12 4L11 28', 2: 'M4 10C6 3 17 3 16 11C15 18 6 22 4 27L18 26',
    3: 'M5 6C10 2 17 5 14 11C13 14 9 14 9 14C16 14 18 20 14 25C11 28 6 28 4 25', 4: 'M12 4L4 18L18 17M13 11L12 29',
    5: 'M16 4L7 5L6 14C12 11 18 15 16 22C14 28 7 29 4 25', 6: 'M14 4C7 8 4 16 5 22C7 29 16 28 16 21C16 15 8 14 5 20',
    7: 'M4 5L17 5C13 12 10 20 9 29M6 16L15 15', 8: 'M13 5C6 3 4 10 9 14C15 18 17 24 11 27C5 29 3 22 8 17C12 13 17 8 13 5',
    9: 'M15 11C13 17 5 16 5 10C6 3 15 3 15 10C16 18 13 25 9 29', '/': 'M15 2L4 31', ',': 'M5 26L3 32'
  };
  const feld = input => input.value.trim().replace('.', ',').replace(/^\+/, '');
  const bruch = (a, b) => [a, b].every(f => /^\d{1,4}(,\d{1,2})?$/.test(feld(f))) ? feld(a) + '/' + feld(b) : '';
  const NOTEN = ['ungenügend', 'mangelhaft', 'ausreichend', 'befriedigend', 'gut', 'sehr gut'];
  const PUNKTE = [.5, 3.5, 6.5, 9.5, 12.5].map(p => p / .15);

  // Was steht auf dieser Seite? Jeder Eintrag liest den Stand ab, ohne zu rechnen:
  // stift = was der Rotstift schreibt, anteil = Ort auf der Skala in %, grenzen = Beginn der Noten 5 bis 1 in %.
  const punkte = $('achievedPts', 'achieved'), maximum = $('maxPoints', 'maxPts');
  const seiten = [
    ['calcResult', 'resultGrade', () => {
      const stufen = typeof PRESETS !== 'undefined' ? [1, 4, 7, 10, 13].map(g => PRESETS[$('gradeType', 'preset').value].find(t => t.grade === g))
        : (typeof ZP10 !== 'undefined' ? ZP10 : IHK_GRADES).slice(0, 5).reverse();
      const anteil = zahl(text($('resultPct'))), genau = Math.min(100, zahl(punkte.value) / zahl(maximum.value) * 100);
      // Weicht die Eingabe vom Ergebnis ab, etwa bei einem Maximum unter 1, schweigt der Rotstift
      return { stift: Math.abs(genau - anteil) < .06 ? bruch(punkte, maximum) : '', anteil, grenzen: stufen.map(s => s.minPct),
        note: NOTEN.indexOf(text($('resultDesc')).split('· ').pop()) };
    }],
    ['convertResult', 'convertGrade', () => {
      const wert = text($('convertGrade')) === '—' ? NaN : zahl($('convertInput').value), stift = feld($('convertInput'));
      document.querySelectorAll('#mainTable tr').forEach((row, i) => row.classList.toggle('active-row', 15 - i === Math.round(wert)));
      return { stift: /^\d{1,2}(,\d{1,2})?$/.test(stift) ? stift : '', anteil: wert / .15, grenzen: PUNKTE, note: NOTEN.indexOf(text($('convertDesc'))) };
    }],
    ['avgResult', 'avgGrade', () => {
      const wert = zahl(text($('avgGrade'))), np = $('modeNP').classList.contains('active');
      const anteil = np ? wert / .15 : (6 - wert) * 20, grenzen = np ? PUNKTE : [10, 30, 50, 70, 90];
      const note = grenzen.filter(g => anteil >= g).length;
      $('avgGrade').style.color = `var(--grade-${Math.min(5, 6 - note)})`;
      return { stift: '', anteil, grenzen, note };
    }],
    ['zeugnisResult', 'zeugnisGrade', () => ({ stift: '', anteil: $('zeugnisResult').dataset.punkte / .15, grenzen: PUNKTE,
      note: NOTEN.indexOf(text($('zeugnisDesc')).split('· ').pop()) })]
  ];
  const [blattId, noteId, lesen] = seiten.find(([id]) => $(id)) || [];
  const blatt = $(blattId), note = $(noteId);

  const stift = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  stift.setAttribute('class', 'rotstift');
  stift.setAttribute('aria-hidden', 'true');
  let zuletzt = '';
  // Schreibt nur neu, was sich geändert hat: Wer eine Ziffer ergänzt, sieht eine Ziffer entstehen.
  const schreiben = t => {
    if (t === zuletzt) return;
    let vorn = 0, hinten = 0, x = 0, zug = 0, html = '';
    while (vorn < t.length && t[vorn] === zuletzt[vorn]) vorn++;
    while (hinten < Math.min(t.length, zuletzt.length) - vorn && t[t.length - 1 - hinten] === zuletzt[zuletzt.length - 1 - hinten]) hinten++;
    const strich = (d, neu, extra = '') => `<path pathLength="1" d="${d}"${extra}${neu ? ` class="zug" style="animation-delay:${zug++ * 75}ms"` : ''}/>`;
    [...t].forEach((c, i) => {
      html += strich(DIGIT[c], i >= vorn && i < t.length - hinten, ` transform="translate(${x} ${(i % 2) * 1.4})"`);
      x += c === ',' ? 8 : 18;
    });
    if (t) html += strich(`M2 37C${x * .3} 33 ${x * .65} 35 ${x - 2} 32`, !zuletzt);
    stift.setAttribute('viewBox', `0 0 ${x || 1} 40`);
    stift.innerHTML = html;
    zuletzt = t;
  };

  if (blatt) {
    const skala = blatt.querySelector('.skala'), teile = [...skala.children];
    const tabelle = document.querySelector('.tabelle'), marke = document.createElement('div');
    let letzteNote = text(note), letzteZeile = '';
    marke.className = 'zeilenmarke';
    if (tabelle) tabelle.append(marke);
    const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
    // Ein Tabellenfenster muss auch ohne Maus zu rollen sein
    const messen = () => {
      const fenster = tabelle.classList.contains('tabelle--lang') && getComputedStyle(tabelle).overflowY === 'auto';
      const angaben = { tabindex: 0, role: 'region', 'aria-label': text(tabelle.querySelector('.ihk-table-title')) };
      for (const [name, wert] of Object.entries(angaben)) fenster ? tabelle.setAttribute(name, wert) : tabelle.removeAttribute(name);
      markieren();
    };
    blatt.append(stift);

    const markieren = () => {
      const row = tabelle && tabelle.querySelector('.active-row');
      marke.classList.toggle('an', !!row);
      if (!row) { letzteZeile = ''; return; }
      marke.style.height = row.offsetHeight + 'px';
      const oben = row.getBoundingClientRect().top - tabelle.getBoundingClientRect().top + tabelle.scrollTop;
      marke.style.transform = `translateY(${oben}px)`;
      marke.style.setProperty('--fb', getComputedStyle(row).getPropertyValue('--fb'));
      // Lange Tabelle im eigenen Fenster: zur neu erreichten Zeile gleiten, sonst das Rollen von Hand achten
      const zeile = row.sectionRowIndex + '/' + tabelle.clientHeight;
      if (zeile === letzteZeile) return;
      letzteZeile = zeile;
      if (tabelle.scrollHeight > tabelle.clientHeight + 9) tabelle.scrollTo({ top: oben - tabelle.clientHeight / 2, behavior: ruhig.matches ? 'auto' : 'smooth' });
    };
    const zeichnen = () => {
      const jetzt = text(note), leer = jetzt === '—', stand = lesen();
      blatt.classList.toggle('leer', leer);
      if (jetzt !== letzteNote && !leer) {
        note.classList.remove('neu');
        void note.offsetWidth;
        note.classList.add('neu');
      }
      letzteNote = jetzt;
      schreiben(leer ? '' : stand.stift);
      [0, ...stand.grenzen].forEach((g, i) => {
        teile[i].style.flexGrow = (stand.grenzen[i] ?? 100) - g;
        teile[i].classList.toggle('an', !leer && i === stand.note);
      });
      if (!leer) teile[6].style.left = Math.min(100, Math.max(0, stand.anteil)) + '%';
      markieren();
    };
    // Am Dokument, damit die Rechnung der Seite zuerst läuft
    for (const art of ['input', 'change', 'click']) document.addEventListener(art, zeichnen);
    if (tabelle) {
      messen();
      if ('ResizeObserver' in window) new ResizeObserver(messen).observe(tabelle);
    }
    // Nächste Arbeit: antippen und gleich weitertippen
    if (punkte) punkte.addEventListener('focus', () => punkte.select());
    zeichnen();
  }

  // Zurück im Browser: Felder behalten ihre Werte, also muss die Seite dazu neu rechnen
  const geaendert = f => f.matches('select') ? f.selectedIndex !== Math.max(0, [...f.options].findIndex(o => o.defaultSelected)) : f.value !== f.defaultValue;
  addEventListener('pageshow', () => document.querySelectorAll('.tool-hero :is(.calc-field, .simple-tool, .converter) :is(input, select)').forEach(f => {
    if (geaendert(f)) f.dispatchEvent(new Event(f.matches('select') ? 'change' : 'input', { bubbles: true }));
  }));

  // Fehlerquotient: Der Rotstift notiert Fehler und Wortzahl
  const fehler = $('errorCount');
  if (fehler) {
    const notieren = () => schreiben(/^Bitte/.test(text($('errorResult'))) ? '' : bruch(fehler, $('wordCount')));
    fehler.closest('.simple-tool').append(stift);
    document.addEventListener('input', notieren);
    notieren();
  }

  // Zusatzrechner: Hinweise in Textgröße, Ergebnisse groß
  document.querySelectorAll('.simple-tool output').forEach(output => {
    const groesse = () => output.classList.toggle('hinweis', /^Bitte/.test(text(output)));
    new MutationObserver(groesse).observe(output, { childList: true });
    groesse();
  });
})();
