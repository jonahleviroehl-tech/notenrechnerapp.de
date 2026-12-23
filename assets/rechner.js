/* Rechner-Seiten: zeichnet Rotstift, Notenskala und Zeilenmarke zum Ergebnis.
   Gerechnet wird in der Seite selbst; dieses Skript liest nur Felder und Ergebnis ab. */
(() => {
  'use strict';
  const $ = (...ids) => ids.map(id => document.getElementById(id)).find(Boolean);
  const result = $('calcResult'), grade = $('resultGrade');
  const achieved = $('achievedPts', 'achieved'), maximum = $('maxPoints', 'maxPts'), key = $('gradeType', 'preset');

  // Handschrift wie in stapel.js
  const DIGIT = {
    0: 'M14 6C6 4 3 14 5 22C7 29 16 28 18 18C20 8 15 4 10 6', 1: 'M5 12L12 4L11 28', 2: 'M4 10C6 3 17 3 16 11C15 18 6 22 4 27L18 26',
    3: 'M5 6C10 2 17 5 14 11C13 14 9 14 9 14C16 14 18 20 14 25C11 28 6 28 4 25', 4: 'M12 4L4 18L18 17M13 11L12 29',
    5: 'M16 4L7 5L6 14C12 11 18 15 16 22C14 28 7 29 4 25', 6: 'M14 4C7 8 4 16 5 22C7 29 16 28 16 21C16 15 8 14 5 20',
    7: 'M4 5L17 5C13 12 10 20 9 29M6 16L15 15', 8: 'M13 5C6 3 4 10 9 14C15 18 17 24 11 27C5 29 3 22 8 17C12 13 17 8 13 5',
    9: 'M15 11C13 17 5 16 5 10C6 3 15 3 15 10C16 18 13 25 9 29', '/': 'M15 2L4 31', ',': 'M5 26L3 32'
  };

  if (result && achieved && maximum) {
    const skala = result.querySelector('.skala'), teile = skala ? [...skala.children] : [];
    const tabelle = document.querySelector('.tabelle'), marke = document.createElement('div');
    let lastGrade = grade.textContent, lastA = '', lastM = '';
    marke.className = 'zeilenmarke';
    if (tabelle) tabelle.append(marke);

    const pen = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    pen.setAttribute('class', 'rotstift');
    pen.setAttribute('aria-hidden', 'true');
    result.append(pen);

    // Schreibt nur neu, was sich geändert hat: Wer eine Ziffer ergänzt, sieht eine Ziffer entstehen.
    const write = (a, m) => {
      if (a === lastA && m === lastM) return;
      const text = a ? a + '/' + m : '', first = !lastA;
      let x = 0, order = 0, html = '';
      [...text].forEach((c, i) => {
        const fresh = first || (i < a.length ? c !== lastA[i] : i > a.length && m !== lastM);
        html += `<path pathLength="1" transform="translate(${x} ${(i % 2) * 1.4})" d="${DIGIT[c]}"${fresh ? ` class="zug" style="animation-delay:${order++ * 75}ms"` : ''}/>`;
        x += c === ',' ? 8 : 18;
      });
      if (text) html += `<path pathLength="1" d="M2 37C${x * .3} 33 ${x * .65} 35 ${x - 2} 32"${first ? ` class="zug" style="animation-delay:${order * 75}ms"` : ''}/>`;
      pen.setAttribute('viewBox', `0 0 ${x || 1} 40`);
      pen.innerHTML = html;
      lastA = a; lastM = m;
    };

    const limits = () => {
      if (typeof PRESETS !== 'undefined' && key) return [1, 4, 7, 10, 13].map(g => PRESETS[key.value].find(t => t.grade === g).minPct);
      return null;
    };

    const place = () => {
      const row = tabelle && tabelle.querySelector('.active-row');
      marke.classList.toggle('an', !!row);
      if (!row) return;
      const style = getComputedStyle(row);
      marke.style.height = row.offsetHeight + 'px';
      marke.style.transform = `translateY(${row.getBoundingClientRect().top - tabelle.getBoundingClientRect().top}px)`;
      marke.style.setProperty('--fb', style.getPropertyValue('--fb'));
    };

    const draw = () => {
      const text = grade.textContent, empty = text === '—';
      result.classList.toggle('leer', empty);
      if (text !== lastGrade && !empty) {
        grade.classList.remove('neu');
        void grade.offsetWidth;
        grade.classList.add('neu');
      }
      lastGrade = text;
      const de = input => input.value.trim().replace('.', ',').replace(/^\+/, '');
      const a = de(achieved), m = de(maximum), writable = /^[\d,]{1,6}$/;
      write(!empty && writable.test(a) && writable.test(m) ? a : '', m);
      const grenzen = skala && limits();
      if (grenzen) {
        const share = empty ? 0 : NotenrechnerMath.number(achieved.value) / NotenrechnerMath.number(maximum.value) * 100;
        const active = empty ? -1 : grenzen.filter(g => share >= g).length;
        [0, ...grenzen].forEach((g, i) => {
          teile[i].style.flexGrow = (grenzen[i] ?? 100) - g;
          teile[i].classList.toggle('an', i === active);
        });
        if (!empty) teile[6].style.left = share + '%';
      }
      place();
    };

    // Am Dokument, damit die Rechnung der Seite zuerst läuft
    document.addEventListener('input', draw);
    document.addEventListener('change', draw);
    // Nächste Arbeit: antippen und gleich weitertippen
    achieved.addEventListener('focus', () => achieved.select());
    if (tabelle && 'ResizeObserver' in window) new ResizeObserver(place).observe(tabelle);
    draw();
  }

  // Zusatzrechner: Hinweise in Textgröße, Ergebnisse groß
  document.querySelectorAll('.simple-tool output').forEach(output => {
    const size = () => output.classList.toggle('hinweis', output.textContent.length > 24);
    new MutationObserver(size).observe(output, { childList: true, characterData: true, subtree: true });
    size();
  });
})();
