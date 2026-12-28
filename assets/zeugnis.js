/* Zeugnisnote aus schriftlicher und mündlicher Note. Rechnung und Rundung wie in der App
   (src/utils/zeugnisCalculator.ts): gerechnet wird in Notenpunkten, genau in der Mitte zählt die bessere Note. */
(root => {
  'use strict';
  const { number } = typeof module !== 'undefined' ? require('./calculations.js') : root.NotenrechnerMath;
  const STUFEN = ['6', '5-', '5', '5+', '4-', '4', '4+', '3-', '3', '3+', '2-', '2', '2+', '1-', '1', '1+'];
  const NAMEN = ['sehr gut', 'gut', 'befriedigend', 'ausreichend', 'mangelhaft', 'ungenügend'];
  const TOLERANZ = 1e-9;

  // 1 sind 14 Punkte, 2 sind 11 und so weiter bis 5 mit 2 Punkten. Eine 6 hat 0 Punkte. Kommanoten liegen dazwischen.
  const punkteAusNote = note => note <= 5 ? 17 - 3 * note : 12 - 2 * note;
  const noteAusPunkten = punkte => punkte >= 2 ? (17 - punkte) / 3 : (12 - punkte) / 2;
  const ganzeNote = punkte => Number(STUFEN[punkte][0]);
  const runden = punkte => Math.round(Math.max(0, Math.min(15, punkte)) + TOLERANZ);
  // 66,67 % steht für zwei Drittel. Sonst läge 2 : 1 nie genau in der Mitte.
  const DRITTEL = { 66.67: 2 / 3, 33.33: 1 / 3 };
  const anteil = gewicht => DRITTEL[Math.round(gewicht * 100) / 100] ?? gewicht / 100;
  const rechnen = (schriftlich, muendlich, gewichtS, gewichtM) => {
    const genau = anteil(gewichtS) * schriftlich + anteil(gewichtM) * muendlich;
    return { genau, gerundet: runden(genau) };
  };

  /** Eingabe in Notenpunkten oder null. Noten auch als 2,3 oder mit Tendenz als 2-. */
  function lesen(text, inPunkten) {
    const wert = number(text);
    if (inPunkten) return wert !== null && wert >= 0 && wert <= 15 ? wert : null;
    if (wert !== null) return wert >= 1 && wert <= 6 ? punkteAusNote(wert) : null;
    const stufe = STUFEN.indexOf(String(text).replace(/\s/g, '').replace(/[–−]/, '-'));
    return stufe < 0 ? null : stufe;
  }

  const deutsch = (wert, stellen = 2) => wert.toLocaleString('de-DE', { maximumFractionDigits: stellen, useGrouping: false });
  const alsPunkte = text => `${text}\u00a0${text === '1' ? 'Punkt' : 'Punkte'}`;
  /** Zwei Nachkommastellen. Mehr nur, wenn die Zahl sonst anders gerundet aussähe: 9,4999 ist nicht 9,5. */
  function anzeigen(wert, passt) {
    let stellen = 2;
    while (stellen < 8 && !passt(number(deutsch(wert, stellen)))) stellen++;
    return deutsch(wert, stellen);
  }

  const api = { STUFEN, punkteAusNote, noteAusPunkten, ganzeNote, runden, rechnen, lesen, anzeigen };
  if (typeof module !== 'undefined') { module.exports = api; return; }

  const $ = id => document.getElementById(id);
  const noten = [$('schriftlich'), $('muendlich')], gewichte = [$('gewichtS'), $('gewichtM')];
  const blatt = $('zeugnisResult'), felder = [...noten, ...gewichte];
  let inPunkten = false;
  // Nach dem Umschalten zählt der alte Wert weiter, bis jemand das Feld ändert. Sonst könnte die Note kippen.
  const gemerkt = new Map();
  const punkteVon = feld => gemerkt.get(feld) ?? lesen(feld.value, inPunkten);

  const gewicht = feld => { const g = number(feld.value); return g !== null && g >= 0 && g <= 100 ? g : null; };
  const leer = hinweis => {
    blatt.classList.add('leer');
    $('zeugnisGrade').textContent = '—';
    $('zeugnisDesc').textContent = hinweis;
    $('zeugnisPct').textContent = $('zeugnisFormel').textContent = '';
  };

  function berechnen() {
    $('zeugnisLabel').textContent = inPunkten ? 'Zeugnisnote in Notenpunkten' : 'Zeugnisnote';
    const punkte = noten.map(punkteVon), [gS, gM] = gewichte.map(gewicht);
    noten.forEach((f, i) => f.setAttribute('aria-invalid', String(f.value.trim() !== '' && punkte[i] === null)));
    gewichte.forEach((f, i) => f.setAttribute('aria-invalid', String([gS, gM][i] === null)));
    if (gS === null || gM === null) return leer('Bitte ein Gewicht von 0 bis 100 % eingeben.');
    tabelle(gS, gM, punkte);
    if (felder.some(f => f.getAttribute('aria-invalid') === 'true')) return leer(inPunkten ? 'Bitte Notenpunkte von 0 bis 15 eingeben.' : 'Bitte Noten von 1 bis 6 eingeben.');
    // Was nicht zählt, darf leer bleiben
    if (noten.some((f, i) => f.value.trim() === '' && [gS, gM][i] > 0)) return leer('Schriftliche und mündliche Note eingeben');

    const { genau, gerundet } = rechnen(punkte[0] ?? 0, punkte[1] ?? 0, gS, gM), note = ganzeNote(gerundet);
    const zeile = anzeigen(genau, w => runden(w) === gerundet);
    // Bis zur 5 ist der Schnitt der Noten derselbe wie der Schnitt der Punkte. Mit einer 6 gilt das nicht mehr.
    const inNoten = !inPunkten && noten.every((f, i) => f.value.trim() === '' || (number(f.value) ?? 9) <= 5);
    blatt.classList.remove('leer');
    blatt.dataset.punkte = genau;
    $('zeugnisGrade').textContent = inPunkten ? gerundet : note;
    $('zeugnisGrade').style.color = `var(--grade-${Math.min(5, note)})`;
    $('zeugnisDesc').textContent = `${STUFEN[gerundet]} · ${NAMEN[note - 1]}`;
    $('zeugnisPct').textContent = 'Rechnerisch ' + (inNoten ? anzeigen(noteAusPunkten(genau), w => ganzeNote(runden(punkteAusNote(w))) === note) : alsPunkte(zeile));

    const teile = [gS, gM].map((g, i) => ({ g, p: punkte[i], text: noten[i].value.trim() })).filter(t => t.g > 0);
    const umrechnung = inPunkten ? '' : [...new Set(teile.map(t => `Note ${t.text} ${Math.abs(lesen(t.text, false) - t.p) < TOLERANZ ? '=' : '≈'} ${alsPunkte(deutsch(t.p, 4))}`))].join(', ') + '. ';
    const gleich = Math.abs(number(zeile) - genau) < TOLERANZ ? '=' : '≈';
    $('zeugnisFormel').textContent = `${umrechnung}${teile.map(t => `${deutsch(t.p, 4)} × ${deutsch(t.g)}\u00a0%`).join(' + ')} ${gleich} ${zeile}, gerundet ${alsPunkte(String(gerundet))} (${STUFEN[gerundet]}).`;
  }

  function tabelle(gS, gM, punkte) {
    $('kreuzBadge').textContent = [gS, gM].map(g => deutsch(DRITTEL[g] ? DRITTEL[g] * 3 : g)).join(' : ');
    [...$('kreuz').rows].forEach((zeile, s) => [...zeile.querySelectorAll('td')].forEach((zelle, m) => {
      const [a, b] = [s + 1, m + 1].map(punkteAusNote), note = ganzeNote(rechnen(a, b, gS, gM).gerundet);
      zelle.textContent = note;
      zelle.className = `n${note}` + (punkte[0] === a && punkte[1] === b ? ' hier' : '');
    }));
  }

  gewichte.forEach((feld, i) => feld.addEventListener('input', () => {
    const g = gewicht(feld);
    if (g !== null) gewichte[1 - i].value = deutsch(100 - g);
    berechnen();
  }));
  noten.forEach(feld => feld.addEventListener('input', () => { gemerkt.delete(feld); berechnen(); }));
  document.querySelectorAll('[data-gewicht]').forEach(knopf => knopf.addEventListener('click', () => {
    gewichte[0].value = knopf.dataset.gewicht;
    gewichte[0].dispatchEvent(new Event('input', { bubbles: true }));
  }));
  // Beim Umschalten bleibt die Leistung dieselbe: Aus einer 2 werden 11 Punkte und umgekehrt.
  const umschalten = punkteModus => {
    if (punkteModus === inPunkten) return;
    noten.forEach(feld => {
      const p = punkteVon(feld);
      if (p === null) return;
      gemerkt.set(feld, p);
      // Zwischen 14 und 15 Punkten gibt es keine Kommanote, da steht die nächste Stufe
      feld.value = punkteModus ? deutsch(p, 4) : STUFEN[p > 14 ? Math.round(p) : p] ?? deutsch(noteAusPunkten(p));
    });
    inPunkten = punkteModus;
    for (const [id, an] of [['modeNote', !inPunkten], ['modeNP', inPunkten]]) {
      $(id).classList.toggle('active', an);
      $(id).setAttribute('aria-pressed', String(an));
    }
    berechnen();
  };
  $('modeNote').addEventListener('click', () => umschalten(false));
  $('modeNP').addEventListener('click', () => umschalten(true));
  berechnen();
})(typeof window !== 'undefined' ? window : globalThis);
