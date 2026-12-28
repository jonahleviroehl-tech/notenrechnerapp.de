const {test} = require('node:test');
const assert = require('node:assert/strict');
const math = require('../assets/calculations.js');
test('Gewichtete Schulnoten und Notenpunkte entsprechen den veröffentlichten Beispielen', () => {
  assert.equal(math.weightedAverage([{value:'2',weight:'2'}, {value:'3',weight:'1'}], 1, 6).value, 7/3);
  assert.equal(math.weightedAverage([{value:'12',weight:'1'}, {value:'10',weight:'1'}, {value:'14',weight:'2'}], 0, 15).value, 12.5);
  assert.equal(math.weightedAverage([{value:'2',weight:'40'}, {value:'3',weight:'60'}], 1, 6).value, 2.6);
});
test('Kommawerte, leere Zeilen und explizit ausgeschlossene Noten', () => {
  assert.equal(math.weightedAverage([{value:'2,5',weight:'0,5'}, {value:'1,5',weight:'0,5'}, {value:'',weight:'1'}], 1, 6).value, 2);
  assert.equal(math.weightedAverage([{value:'6',weight:'0'}, {value:'2',weight:'1'}], 1, 6).value, 2);
  assert.equal(math.weightedAverage([{value:'0',weight:'1'}], 0, 15).value, 0);
  assert.equal(math.weightedAverage([{value:'2',weight:'0'}], 1, 6).value, null);
});
test('Ungültige Eingaben werden nicht stillschweigend als richtige Noten akzeptiert', () => {
  for (const value of ['2abc','Infinity','NaN','2e3','7','0','-2']) assert.ok(math.weightedAverage([{value,weight:'1'}], 1, 6).error);
  for (const weight of ['-1','NaN','']) assert.ok(math.weightedAverage([{value:'2',weight}], 1, 6).error);
});
test('Fehlerquotient: Nullfehler, halbe Fehler und ungültige Wortzahlen', () => {
  assert.equal(math.errorQuotient('6', '200'), 3);
  assert.equal(math.errorQuotient('0', '100'), 0);
  assert.equal(math.errorQuotient('0,5', '100'), 0.5);
  for (const words of ['0','-1','','100,5','Infinity']) assert.equal(math.errorQuotient('6', words), null);
  assert.equal(math.errorQuotient('-1','100'), null);
});
test('Linearer Schlüssel: Endpunkte, Rechenbeispiel und Eingabegrenzen', () => {
  assert.equal(math.linearGrade('0','100'), 6);
  assert.equal(math.linearGrade('100','100'), 1);
  assert.equal(math.linearGrade('66','100'), 2.7);
  for (const [p,m] of [['-1','100'],['101','100'],['1','0'],['','100']]) assert.equal(math.linearGrade(p,m),null);
});
test('Notengrenze: Genau erreichte Prozentwerte zählen trotz ungenauer Kommazahlen', () => {
  assert.ok(22.4 / 40 * 100 < 56);
  assert.ok(math.reaches(22.4 / 40 * 100, 56));
  assert.ok(!math.reaches(22.39 / 40 * 100, 56));
  assert.ok(!math.reaches(559.99 / 1000 * 100, 56));
});
test('Punktgrenzen: ganze Zahlen ohne Nachkommastelle, sonst eine', () => {
  for (const [percent, maximum, text] of [[57,100,'57'], [55,100,'55'], [29,100,'29'], [0,100,'0'], [92,12.5,'11,5'], [57,12.5,'7,1'], [81,45,'36,5']]) {
    assert.equal(math.formatPoints(percent / 100 * maximum), text);
  }
});

// Ab hier laufen die echten Skripte der Seiten: gleiche Eingabe, gleiches Ergebnisblatt, nur ohne Browser.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const pages = ['notenschluessel-rechner', 'punkte-in-noten', 'ihk-notenschluessel']
  .flatMap(folder => fs.readdirSync(path.join(root, folder), { recursive: true }).map(file => path.join(folder, file)))
  .filter(file => file.endsWith('.html') && fs.readFileSync(path.join(root, file), 'utf8').includes('function calculate'));
function openPage(file) {
  const html = fs.readFileSync(path.join(root, file), 'utf8'), ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1])), nodes = {};
  const node = id => ids.has(id) ? nodes[id] ??= { value: '', textContent: '', innerHTML: '', style: {}, classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, setAttribute() {} } : null;
  const context = vm.createContext({ document: { getElementById: node }, NotenrechnerMath: math });
  const maximum = node('maxPts') || node('maxPoints'), points = node('achieved') || node('achievedPts'), preset = node('preset') || node('gradeType');
  if (preset) preset.value = '50';
  vm.runInContext([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('function calculate')), context);
  const limits = vm.runInContext(`typeof PRESETS !== 'undefined' ? PRESETS : typeof ZP10 !== 'undefined' ? { '': ZP10 } : { '': IHK_DETAIL }`, context);
  return { limits, nodes, grade(max, value, key) {
    if (preset) preset.value = key;
    maximum.value = max; points.value = value;
    context.calculate();
    return nodes.resultGrade.textContent;
  } };
}
const german = hundredths => String(hundredths / 100).replace('.', ',');
test('Alle Rechner-Seiten: Jede Note gilt genau ab ihrer Grenze', () => {
  assert.equal(pages.length, 35);
  for (const file of pages) {
    const page = openPage(file);
    for (const [key, limits] of Object.entries(page.limits)) for (const max of [1000, 1250, 3000, 4000, 4500, 6000, 7250, 10000, 12000]) {
      const names = limits.map(l => page.grade('100', String(l.minPct), key));
      assert.equal(new Set(names).size, limits.length, file);
      // Alles in Hundertstelpunkten, damit der Sollwert ganzzahlig und damit exakt ist
      for (const { minPct } of limits) for (const points of [Math.ceil(minPct * max / 100), Math.ceil(minPct * max / 100) - 1]) {
        if (points < 0) continue;
        const expected = names[limits.findIndex(l => points * 100 >= l.minPct * max)];
        assert.equal(page.grade(german(max), german(points), key), expected, `${file} ${key}: ${german(points)} von ${german(max)}`);
      }
    }
  }
  assert.equal(openPage('punkte-in-noten/index.html').grade('40', '22,4', '50'), '4');
});
test('IHK-Hauptseite: Kommazahlen und Tabelle wie auf den Länderseiten', () => {
  const main = openPage('ihk-notenschluessel/index.html'), state = openPage('ihk-notenschluessel/bayern/index.html');
  const percent = page => page.nodes.resultPct.textContent.replace(' erreicht', '');
  for (const [max, points, grade, shown] of [['100','45,5','4,7','45,5 %'], ['12,5','9','3,1','72,0 %'], ['12.5','9','3,1','72,0 %'], ['13','6','4,7','46,2 %'], ['203','136','3,5','67,0 %']]) {
    for (const page of [main, state]) {
      assert.equal(page.grade(max, points), grade, `${points} von ${max}`);
      assert.equal(percent(page), shown, `${points} von ${max}`);
    }
  }
  main.grade('12,5', '9');
  assert.equal(main.nodes.tableBadge.textContent, '12,5 Punkte');
  main.grade('100', '');
  const table = [...main.nodes.ihkTableBody.innerHTML.matchAll(/grade-pts">([^<]*)</g)].map(m => m[1]);
  assert.deepEqual(table, [...main.limits['']].map(l => String(l.minPct)));
});

// Zeugnisnote: Sollwerte in ganzen Zahlen gerechnet, damit Gleichstände wirklich Gleichstände sind.
const zeugnis = require('../assets/zeugnis.js');
const zeugnisSeite = fs.readFileSync(path.join(root, 'zeugnisnote-berechnen/index.html'), 'utf8');
test('Zeugnisnote: Jede Kombination stimmt mit der exakten Rechnung überein, die Mitte zählt nach oben', () => {
  // Gewicht schriftlich in Prozent und als Bruch: 66,67 % sind zwei Drittel
  const gewichte = [...Array.from({ length: 21 }, (_, i) => i * 500), 100, 3300, 6700, 9900, 6250, 3750].map(g => [g / 100, (10000 - g) / 100, g, 10000]);
  gewichte.push([66.67, 33.33, 2, 3], [33.33, 66.67, 1, 3]);
  let mitte = 0;
  const pruefen = (eingaben, inPunkten) => {
    const punkte = eingaben.map(([text]) => zeugnis.lesen(text, inPunkten));
    for (const [gS, gM, z, n] of gewichte) for (const [i, [a, zehntelA]] of eingaben.entries()) for (const [j, [b, zehntelB]] of eingaben.entries()) {
      const oben = zehntelA * z + zehntelB * (n - z), unten = 10 * n;
      if ((2 * oben) % unten === 0 && (2 * oben / unten) % 2 === 1) mitte++;
      const { gerundet } = zeugnis.rechnen(punkte[i], punkte[j], gS, gM);
      const soll = Math.floor((2 * oben + unten) / (2 * unten));
      if (gerundet !== soll) assert.fail(`${a} und ${b} bei ${gS} %: ${gerundet} statt ${soll}`);
    }
  };
  pruefen(Array.from({ length: 31 }, (_, i) => [german(i * 50), i * 5]), true);
  // Noten 1,0 bis 6,0: bis zur 5 drei Punkte je Note, von 5 bis 6 zwei
  pruefen(Array.from({ length: 51 }, (_, i) => [german((i + 10) * 10), i + 10 <= 50 ? 170 - 3 * (i + 10) : 120 - 2 * (i + 10)]), false);
  assert.ok(mitte > 1000, `nur ${mitte} Mal genau die Mitte`);
});
test('Zeugnisnote: Eingaben mit Komma, Punkt und Tendenz, alles andere wird abgelehnt', () => {
  zeugnis.STUFEN.forEach((stufe, punkte) => assert.equal(zeugnis.lesen(stufe, false), punkte, stufe));
  for (const text of ['2-', '2 -', '2\u2212', '2–']) assert.equal(zeugnis.lesen(text, false), 10, text);
  assert.equal(zeugnis.lesen('2.5', false), 9.5);
  assert.equal(zeugnis.lesen(' 11,5 ', true), 11.5);
  for (const text of ['', '0', '0,9', '6,1', '7', '6+', '6-', '2,3-', 'gut', '1e1']) assert.equal(zeugnis.lesen(text, false), null, text);
  for (const text of ['', '-1', '15,1', '16', '2-', '1e1']) assert.equal(zeugnis.lesen(text, true), null, text);
});
test('Zeugnisnote: Die Anzeige täuscht keine andere Rundung vor', () => {
  const passt = gerundet => wert => zeugnis.runden(wert) === gerundet;
  assert.equal(zeugnis.anzeigen(9.4999, passt(9)), '9,4999');
  assert.equal(zeugnis.anzeigen(9.499999999999998, passt(10)), '9,5');
  assert.equal(zeugnis.anzeigen(10.0001, passt(10)), '10');
});

/** Die echte Seite mit ihrem Skript, nur ohne Browser. */
function openZeugnis() {
  const klar = text => text.replace(/<[^>]+>/g, '').replaceAll('&nbsp;', '\u00a0');
  const element = (attribute = '', inhalt = '') => {
    const attr = Object.fromEntries([...attribute.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]])), hoerer = {}, klassen = new Set((attr.class ?? '').split(' '));
    return {
      value: attr.value ?? '', textContent: klar(inhalt), className: attr.class ?? '', style: {}, dataset: { gewicht: attr['data-gewicht'] },
      classList: { add: k => klassen.add(k), remove: k => klassen.delete(k), contains: k => klassen.has(k), toggle: (k, an) => klassen[an ? 'add' : 'delete'](k) },
      setAttribute: (name, wert) => { attr[name] = wert; }, getAttribute: name => attr[name] ?? null,
      addEventListener: (typ, f) => { hoerer[typ] = f; }, dispatchEvent: e => hoerer[e.type](e),
    };
  };
  const nodes = Object.fromEntries([...zeugnisSeite.matchAll(/<(\w+)([^>]*\bid="([^"]+)"[^>]*)>(?:([^<]*)<\/\1>)?/g)].map(m => [m[3], element(m[2], m[4])]));
  nodes.kreuz.rows = zeugnisSeite.match(/<tbody id="kreuz">([\s\S]*?)<\/tbody>/)[1].match(/<tr>.*<\/tr>/g).map(z => {
    const zellen = [...z.matchAll(/<td([^>]*)>(.*?)<\/td>/g)].map(m => element(m[1], m[2]));
    return { querySelectorAll: () => zellen, zellen };
  });
  const knoepfe = [...zeugnisSeite.matchAll(/<button([^>]*data-gewicht[^>]*)>(.*?)<\/button>/g)].map(m => element(m[1], m[2]));
  const bild = () => [...['zeugnisLabel', 'zeugnisGrade', 'zeugnisDesc', 'zeugnisPct', 'zeugnisFormel', 'kreuzBadge'].map(id => String(nodes[id].textContent)),
    nodes.kreuz.rows.map(z => z.zellen.map(c => c.className + c.textContent).join(' ')).join('\n')];
  const vorher = bild(), window = { NotenrechnerMath: math };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/zeugnis.js'), 'utf8'), { window, Event, document: { getElementById: id => nodes[id] ?? null, querySelectorAll: () => knoepfe } });
  const setzen = (id, wert) => { nodes[id].value = wert; nodes[id].dispatchEvent(new Event('input')); };
  return { nodes, vorher, bild, setzen,
    klick: name => (nodes[name] ?? knoepfe.find(b => b.textContent === name)).dispatchEvent(new Event('click')),
    eingeben: (s, m, gS) => { setzen('gewichtS', gS); setzen('schriftlich', s); setzen('muendlich', m); },
    note: () => nodes.zeugnisGrade.textContent, rechnerisch: () => nodes.zeugnisPct.textContent.replaceAll('\u00a0', ' ') };
}
test('Zeugnisnote: Beim Laden steht schon im HTML, was das Skript ausrechnet', () => {
  const seite = openZeugnis();
  assert.deepEqual(seite.bild(), seite.vorher);
  assert.equal(seite.note(), 2);
});
test('Zeugnisnote: Jedes Rechenbeispiel im Text ergibt auf der Seite dasselbe', () => {
  const text = zeugnisSeite.replace(/<[^>]+>/g, '').replaceAll('&nbsp;', ' ');
  const finden = muster => muster.exec(text)?.slice(1) ?? assert.fail(`Beispiel fehlt: ${muster}`);
  const seite = openZeugnis();
  let [g, , s, m, exakt, note] = finden(/Beispiel mit (\d+) % schriftlich und (\d+) % mündlich: Schriftlich (\d) und mündlich (\d) ergeben [^=]*= ([\d,]+\d)\. Gerundet ist das eine (\d)\./);
  seite.eingeben(s, m, g);
  assert.deepEqual([seite.rechnerisch(), String(seite.note())], ['Rechnerisch ' + exakt, note]);
  [s, m, g, exakt, note] = finden(/Schriftlich (\d) und mündlich (\d) ergeben bei (\d+) : \d+ rechnerisch ([\d,]+) und damit eine (\d)/);
  seite.eingeben(s, m, g);
  assert.deepEqual([seite.rechnerisch(), String(seite.note())], ['Rechnerisch ' + exakt, note]);
  let stufe;
  [g, s, , m, exakt, note, stufe] = finden(/(\d+) % schriftlich (\d) und (\d+) % mündlich (\d) ergeben ([\d,]+) Punkte, gerundet (\d+) Punkte und damit eine (\d[+-]?)/);
  seite.eingeben(s, m, g);
  assert.equal(seite.rechnerisch(), `Rechnerisch ${exakt} Punkte`);
  assert.ok(seite.nodes.zeugnisFormel.textContent.endsWith(`gerundet ${note}\u00a0Punkte (${stufe}).`));
  [s, m, g, exakt, note, stufe] = finden(/(\d+) Punkte schriftlich und (\d+) Punkte mündlich ergeben bei (\d+) : \d+ rechnerisch ([\d,]+) und damit (\d+) Notenpunkte, also eine (\d[+-]?)/);
  seite.klick('modeNP');
  seite.eingeben(s, m, g);
  assert.deepEqual([seite.rechnerisch(), String(seite.note()), seite.nodes.zeugnisDesc.textContent.split(' ')[0]], [`Rechnerisch ${exakt} Punkte`, note, stufe]);
});
test('Zeugnisnote: Gewichte hängen zusammen, und das schriftliche zählt für die schriftliche Note', () => {
  const seite = openZeugnis();
  seite.eingeben('1', '4', '80');
  assert.deepEqual([seite.nodes.gewichtM.value, seite.rechnerisch(), seite.note()], ['20', 'Rechnerisch 1,6', 2]);
  seite.setzen('gewichtM', '80');
  assert.deepEqual([seite.nodes.gewichtS.value, seite.rechnerisch(), seite.note()], ['20', 'Rechnerisch 3,4', 3]);
  for (const [knopf, s, m] of [['50 : 50', '50', '50'], ['60 : 40', '60', '40'], ['40 : 60', '40', '60'], ['2 : 1', '66,67', '33,33']]) {
    seite.klick(knopf);
    assert.deepEqual([seite.nodes.gewichtS.value, seite.nodes.gewichtM.value, seite.nodes.kreuzBadge.textContent], [s, m, knopf]);
  }
  // Zwei Drittel von 3 und ein Drittel von 1,5 sind genau 2,5, also die bessere Note
  seite.setzen('schriftlich', '3'); seite.setzen('muendlich', '1,5');
  assert.deepEqual([seite.rechnerisch(), seite.note()], ['Rechnerisch 2,5', 2]);
  seite.eingeben('', '3', '0');
  assert.equal(seite.note(), 3);
  for (const [s, m, g] of [['', '3', '50'], ['7', '3', '50'], ['2', '3', '101'], ['2', '3', '']]) {
    seite.eingeben(s, m, g);
    assert.ok(seite.nodes.zeugnisResult.classList.contains('leer') && seite.note() === '—', `${s} und ${m} bei ${g} %`);
  }
});
test('Zeugnisnote: Umschalten zwischen Noten und Notenpunkten ändert das Ergebnis nie', () => {
  for (const [s, m, g] of [['14,5', '13', '50'], ['6,9', '13,4', '60'], ['11,5', '8', '50'], ['0,5', '1', '40'], ['14,2', '14,8', '50'], ['0', '15', '66,67']]) {
    const seite = openZeugnis();
    seite.klick('modeNP');
    seite.eingeben(s, m, g);
    const punkte = seite.note(), stufe = seite.nodes.zeugnisDesc.textContent;
    seite.klick('modeNote');
    assert.deepEqual([seite.nodes.zeugnisDesc.textContent, String(seite.note())], [stufe, stufe[0]], `${s} und ${m}`);
    for (const id of ['schriftlich', 'muendlich']) assert.notEqual(zeugnis.lesen(seite.nodes[id].value, false), null, seite.nodes[id].value);
    seite.klick('modeNP');
    assert.deepEqual([seite.nodes.schriftlich.value, seite.nodes.muendlich.value, seite.note()], [s, m, punkte]);
  }
  const seite = openZeugnis();
  seite.eingeben('11', '2', '50');
  seite.klick('modeNP');
  assert.equal(seite.nodes.schriftlich.value, '11');
  seite.setzen('schriftlich', '');
  assert.equal(seite.nodes.zeugnisLabel.textContent, 'Zeugnisnote in Notenpunkten');
  seite.klick('modeNote');
  assert.equal(seite.nodes.zeugnisLabel.textContent, 'Zeugnisnote');
});
test('Zeugnisnote: ein Punkt, mehrere Punkte', () => {
  const seite = openZeugnis();
  seite.eingeben('5-', '5-', '50');
  assert.equal(seite.nodes.zeugnisFormel.textContent.replaceAll('\u00a0', ' '), 'Note 5- = 1 Punkt. 1 × 50 % + 1 × 50 % = 1, gerundet 1 Punkt (5-).');
  assert.equal(seite.rechnerisch(), 'Rechnerisch 1 Punkt');
});
