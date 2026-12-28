/* Notenspiegel: Wie oft kam jede Note vor? Daraus Durchschnitt, Verteilung und der Anteil unter „ausreichend“.
   Alles wird in ganzen Zahlen gerundet, damit genau in der Mitte immer die bessere Note zählt. */
(root => {
  'use strict';
  const { number } = typeof module !== 'undefined' ? require('./calculations.js') : root.NotenrechnerMath;
  const NAMEN = ['sehr gut', 'gut', 'befriedigend', 'ausreichend', 'mangelhaft', 'ungenügend'];
  const ARTEN = {
    noten: { werte: [1, 2, 3, 4, 5, 6], stufen: 'stufen6', schwach: w => w > 4, grenze: 'schlechter als 4' },
    punkte: { werte: Array.from({ length: 16 }, (_, i) => 15 - i), stufen: 'stufen16', schwach: w => w < 5, grenze: 'unter 5 Punkten' }
  };

  /** Anzahl aus einem Feld: leer zählt als 0, alles außer ganzen Zahlen von 0 bis 999 ist ungültig (null). */
  function lesen(text) {
    if (String(text).trim() === '') return 0;
    const wert = number(text);
    return wert !== null && Number.isInteger(wert) && wert >= 0 && wert <= 999 ? wert : null;
  }
  const farbe = (wert, art) => art === 'noten' ? Math.min(5, wert) : wert >= 13 ? 1 : wert >= 10 ? 2 : wert >= 7 ? 3 : wert >= 4 ? 4 : 5;

  /** anzahl steht in der Reihenfolge von ARTEN[art].werte. Ohne eine einzige Arbeit gibt es kein Ergebnis. */
  function rechnen(anzahl, art) {
    const { werte, schwach } = ARTEN[art];
    const arbeiten = anzahl.reduce((a, b) => a + b, 0);
    if (!arbeiten) return null;
    const summe = anzahl.reduce((a, n, i) => a + n * werte[i], 0);
    const hundertstel = Math.floor((200 * summe + arbeiten) / (2 * arbeiten));
    // Bei Noten ist die kleinere Zahl die bessere, bei Notenpunkten die größere
    const naechste = art === 'noten' ? Math.ceil((2 * summe - arbeiten) / (2 * arbeiten)) : Math.floor((2 * summe + arbeiten) / (2 * arbeiten));
    return { arbeiten, summe, schnitt: hundertstel / 100, farbe: farbe(naechste, art), schwach: anzahl.reduce((a, n, i) => a + (schwach(werte[i]) ? n : 0), 0) };
  }

  const deutsch = (wert, mindestens = 0) => wert.toLocaleString('de-DE', { minimumFractionDigits: mindestens, maximumFractionDigits: 2, useGrouping: false });
  /** Anteil in Prozent mit höchstens einer Nachkommastelle, ebenfalls in ganzen Zahlen gerundet */
  const anteil = (teil, ganzes) => `${deutsch(Math.floor((2000 * teil + ganzes) / (2 * ganzes)) / 10)}\u00a0%`;
  const arbeitenText = n => `${n} ${n === 1 ? 'Arbeit' : 'Arbeiten'}`;
  const schwachText = (e, art) => e.schwach === 0 ? `Keine ${ARTEN[art].grenze}` : `${e.schwach} ${ARTEN[art].grenze} (${anteil(e.schwach, e.arbeiten)})`;

  function zeilen(anzahl, art) {
    const gesamt = anzahl.reduce((a, b) => a + b, 0), meiste = Math.max(...anzahl, 1);
    return ARTEN[art].werte.map((wert, i) => {
      const name = art === 'noten' ? `<span class="grade-label">${NAMEN[wert - 1]}</span>` : '', n = anzahl[i];
      return `<tr${n ? '' : ' class="null"'}><th scope="row"><span class="grade-cell"><span class="grade-name">${wert}</span>${name}</span></th><td class="balken"><i style="width:${deutsch(n / meiste * 100).replace(',', '.')}%"></i></td><td class="grade-points">${n}</td><td class="grade-percent">${gesamt ? anteil(n, gesamt) : '–'}</td></tr>`;
    }).join('');
  }

  /** Die Verteilung als ein Streifen auf dem Ergebnisblatt */
  const streifen = (anzahl, art) => anzahl.map((n, i) => `<i style="--f:var(--grade-${farbe(ARTEN[art].werte[i], art)});flex-grow:${n}"></i>`).join('');

  const api = { ARTEN, lesen, rechnen, zeilen, streifen, deutsch, arbeitenText, schwachText };
  if (typeof module !== 'undefined') { module.exports = api; return; }

  const $ = id => document.getElementById(id);
  const gruppen = { noten: $('feldNoten'), punkte: $('feldPunkte') };
  const felder = Object.fromEntries(Object.entries(gruppen).map(([art, g]) => [art, [...g.querySelectorAll('input')]]));
  const blatt = $('spiegelResult'), zahl = $('spiegelGrade');
  // Beim Laden steht ein Beispiel da. Es verschwindet mit der ersten eigenen Eingabe, damit sich nichts vermischt.
  const beispiel = { noten: true, punkte: true };
  let art = 'noten';

  function berechnen() {
    const anzahl = felder[art].map(f => lesen(f.value));
    felder[art].forEach((f, i) => f.setAttribute('aria-invalid', String(anzahl[i] === null)));
    const falsch = anzahl.includes(null), e = falsch ? null : rechnen(anzahl, art);
    $('spiegelLabel').textContent = (art === 'noten' ? 'Klassendurchschnitt' : 'Durchschnitt in Notenpunkten') + (beispiel[art] ? ' (Beispiel)' : '');
    $('spiegelBadge').textContent = e ? arbeitenText(e.arbeiten) : '';
    $('spiegelBody').className = ARTEN[art].stufen;
    $('spiegelBody').innerHTML = zeilen(anzahl.map(n => n ?? 0), art);
    $('spiegelSpalte').textContent = art === 'noten' ? 'Note' : 'Punkte';
    $('spiegelStreifen').innerHTML = streifen(e ? anzahl : anzahl.map(() => 0), art);
    blatt.classList.toggle('leer', !e);
    const vorher = zahl.textContent;
    zahl.textContent = e ? deutsch(e.schnitt, 1) : '—';
    $('spiegelDesc').textContent = e ? arbeitenText(e.arbeiten) : falsch ? 'Bitte ganze Zahlen von 0 bis 999 eingeben.' : 'Tippen Sie an, wie oft jede Note vorkam.';
    $('spiegelPct').textContent = e ? schwachText(e, art) : '';
    if (!e) return;
    zahl.style.color = `var(--grade-${e.farbe})`;
    if (zahl.textContent !== vorher) { zahl.classList.remove('neu'); void zahl.offsetWidth; zahl.classList.add('neu'); }
  }
  const eigeneEingabe = feld => {
    if (beispiel[art]) felder[art].forEach(f => { if (f !== feld) f.value = ''; });
    beispiel[art] = false;
  };

  for (const [name, gruppe] of Object.entries(gruppen)) {
    felder[name].forEach(feld => {
      feld.addEventListener('focus', () => feld.select());
      feld.addEventListener('input', () => { eigeneEingabe(feld); berechnen(); });
    });
    [...gruppe.querySelectorAll('button')].forEach((knopf, i) => knopf.addEventListener('click', () => {
      eigeneEingabe(null);
      felder[name][i].value = Math.min(999, (lesen(felder[name][i].value) ?? 0) + 1);
      berechnen();
    }));
  }
  $('spiegelLeeren').addEventListener('click', () => { beispiel[art] = false; felder[art].forEach(f => { f.value = ''; }); berechnen(); });
  $('spiegelDrucken').addEventListener('click', () => root.print());
  const umschalten = neu => {
    art = neu;
    for (const [id, name] of [['modeNote', 'noten'], ['modeNP', 'punkte']]) {
      $(id).classList.toggle('active', name === art);
      $(id).setAttribute('aria-pressed', String(name === art));
      gruppen[name].hidden = name !== art;
    }
    berechnen();
  };
  $('modeNote').addEventListener('click', () => umschalten('noten'));
  $('modeNP').addEventListener('click', () => umschalten('punkte'));
  berechnen();
})(typeof window !== 'undefined' ? window : globalThis);
