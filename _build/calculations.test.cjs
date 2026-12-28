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
  if (preset) preset.value = html.match(/<option value="([^"]+)" selected/)?.[1] ?? '50';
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
const MV = path.join('notenschluessel-rechner', 'mecklenburg-vorpommern', 'index.html');
test('Alle Rechner-Seiten: Jede Note gilt genau ab ihrer Grenze', () => {
  assert.equal(pages.length, 38);
  for (const file of pages) {
    const page = openPage(file);
    for (const [key, limits] of Object.entries(page.limits)) for (const max of [1000, 1250, 3000, 4000, 4500, 6000, 7250, 10000, 12000]) {
      const names = limits.map(l => page.grade('100', String(l.minPct), key));
      // Mecklenburg-Vorpommern rundet die Grenzen für Klassenarbeiten auf halbe Punkte auf
      const step = file === MV && key === 'klassenarbeit' ? 50 : 1;
      assert.equal(new Set(names).size, limits.length, file);
      // Alles in Hundertstelpunkten, damit der Sollwert ganzzahlig und damit exakt ist
      const lowest = ({ minPct }) => Math.ceil(minPct * max / (100 * step)) * step;
      for (const limit of limits) for (const points of [lowest(limit), lowest(limit) - 1]) {
        if (points < 0) continue;
        const expected = names[limits.findIndex(l => points >= lowest(l))];
        assert.equal(page.grade(german(max), german(points), key), expected, `${file} ${key}: ${german(points)} von ${german(max)}`);
      }
    }
  }
  assert.equal(openPage('punkte-in-noten/index.html').grade('40', '22,4', '50'), '4');
});
const LANDESSCHLUESSEL = ['sachsen-anhalt', 'brandenburg', 'mecklenburg-vorpommern'].map(land => path.join('notenschluessel-rechner', land, 'index.html'));
test('Landesschlüssel: Tabelle im HTML, Eingaben und Umschalten', () => {
  for (const file of LANDESSCHLUESSEL) {
    const html = fs.readFileSync(path.join(root, file), 'utf8'), page = openPage(file);
    const [erster, ...weitere] = Object.keys(page.limits);
    page.grade(html.match(/id="maxPts"[^>]*value="([^"]+)"/)[1], '', erster);
    assert.equal(html.match(/<tbody id="tableBody" class="stufen6">\n([\s\S]*?)\n<\/tbody>/)[1], page.nodes.tableBody.innerHTML, file);
    assert.equal(html.match(/id="tableTitle">([^<]*)</)[1], page.nodes.tableTitle.textContent, file);
    for (const text of ['', 'abc', '-1', '40,5', '1e1']) assert.equal(page.grade('40', text, erster), '—', `${file}: ${text}`);
    for (const maximum of ['', '0', '-5', 'abc']) {
      assert.equal(page.grade(maximum, '10', erster), '—', `${file}: ${maximum}`);
      assert.equal(page.nodes.tableBody.innerHTML, '');
    }
    assert.equal(page.grade('40', '40', erster), 1);
    assert.equal(page.grade('40', '0', erster), 6);
    assert.equal(page.nodes.resultLabel.textContent, 'Note');
    for (const key of weitere) {
      const best = page.grade('40', '40', key), sechs = page.limits[key].length === 6;
      assert.deepEqual([best, page.nodes.tableBody.className, page.nodes.resultLabel.textContent], sechs ? [1, 'stufen6', 'Note'] : [15, 'stufen16', 'Notenpunkte'], `${file} ${key}`);
    }
  }
});
test('Landesschlüssel: Die Prozentanzeige täuscht keine bessere Note vor', () => {
  const [st, bb, mv] = LANDESSCHLUESSEL.map(openPage), faelle = [[st, 'klassenarbeit', '64', '59,5', 2, '92,97'], [st, 'berufsschule', '42', '34', 3, '80,95'], [bb, 'klasse', '62', '59,5', 2, '95,97'], [mv, 'klassenarbeit', '62', '59,5', 2, '95,97'], [st, 'klassenarbeit', '40', '37,2', 1, '93,0'], [bb, 'klasse', '30', '13', 5, '43,3']];
  for (const [page, key, maximum, punkte, note, prozent] of faelle) assert.deepEqual([page.grade(maximum, punkte, key), page.nodes.resultPct.textContent], [note, prozent + ' % erreicht']);
});
test('Mecklenburg-Vorpommern: Mindestpunkte wie in Anlage 1 der Verordnung, Zeile für Zeile', () => {
  const amtlich = require('./mv-punktetabelle.json'), page = openPage(MV), html = fs.readFileSync(path.join(root, MV), 'utf8');
  assert.equal(Object.keys(amtlich).length, 96);
  for (const [maximum, zeile] of Object.entries(amtlich)) {
    page.grade(maximum, '', 'klassenarbeit');
    const punkte = [...page.nodes.tableBody.innerHTML.matchAll(/grade-points">([^ ]+) Punkte/g)].map(m => m[1]);
    assert.deepEqual(punkte, [...zeile, 0].map(p => String(p).replace('.', ',')), `${maximum} Punkte`);
    assert.equal(page.nodes.tabellenHinweis.textContent, '');
    zeile.forEach((p, i) => {
      assert.equal(page.grade(maximum, String(p), 'klassenarbeit'), i + 1);
      assert.equal(page.grade(maximum, String(p - .5), 'klassenarbeit'), i + 2 + zeile.slice(i + 1).filter(q => q > p - .5).length);
    });
  }
  for (const maximum of ['4', '101', '22,5']) {
    page.grade(maximum, '', 'klassenarbeit');
    assert.match(page.nodes.tabellenHinweis.textContent, /5 bis 100/);
  }
  for (const voll of ['0,3', '4,3', '12,25']) assert.equal(page.grade(voll, voll, 'klassenarbeit'), 1, voll);
  // Auszug im Text
  const auszug = [...html.matchAll(/<tr><th scope="row">(\d+)<\/th>((?:<td>[\d,]+<\/td>){5})<\/tr>/g)];
  assert.equal(auszug.length, 19);
  for (const [, maximum, zellen] of auszug) assert.deepEqual([...zellen.matchAll(/<td>([^<]+)/g)].map(m => Number(m[1].replace(',', '.'))), amtlich[maximum], maximum);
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

// Notenspiegel: gegen eine unabhängige Rechnung mit ganzen Zahlen geprüft
const spiegel = require('../assets/notenspiegel.js');
const spiegelSeite = fs.readFileSync(path.join(root, 'notenspiegel-berechnen/index.html'), 'utf8');
const glatt = text => String(text).replaceAll('\u00a0', ' ').replaceAll('&nbsp;', ' ');
test('Notenspiegel: Durchschnitt und Anteil stimmen mit der exakten Rechnung überein', () => {
  let zufall = 7, mitte = 0;
  const wuerfel = n => (zufall = (zufall * 48271) % 2147483647) % n;
  for (const art of ['noten', 'punkte']) for (let lauf = 0; lauf < 20000; lauf++) {
    const { werte } = spiegel.ARTEN[art], anzahl = werte.map(() => wuerfel(3) ? wuerfel(9) : 0), liste = werte.flatMap((w, i) => Array(anzahl[i]).fill(w));
    const e = spiegel.rechnen(anzahl, art);
    if (!liste.length) { assert.equal(e, null); continue; }
    const summe = liste.reduce((a, b) => a + b, 0), n = liste.length;
    assert.deepEqual([e.arbeiten, e.summe], [n, summe]);
    // Kaufmännisch auf zwei Stellen: der angezeigte Wert liegt höchstens ein halbes Hundertstel daneben, in der Mitte nach oben
    const h = Math.round(e.schnitt * 100), abstand = 2 * (100 * summe - h * n);
    assert.ok(abstand < n && abstand >= -n, `${summe} : ${n} = ${e.schnitt}`);
    if (abstand === -n) mitte++;
    assert.equal(e.schwach, liste.filter(w => art === 'noten' ? w === 5 || w === 6 : w <= 4).length);
  }
  assert.ok(mitte > 100, `nur ${mitte} Mal genau die Mitte`);
  // Genau zwischen zwei Noten richtet sich die Farbe nach der besseren
  assert.equal(spiegel.rechnen([0, 1, 1, 0, 0, 0], 'noten').farbe, 2);
  assert.equal(spiegel.rechnen(spiegel.ARTEN.punkte.werte.map(w => +(w === 9 || w === 10)), 'punkte').farbe, 2);
});
test('Notenspiegel: Nur ganze Zahlen von 0 bis 999 gelten als Anzahl', () => {
  for (const [text, wert] of [['', 0], [' ', 0], ['0', 0], ['7', 7], [' 12 ', 12], ['999', 999], ['3,0', 3]]) assert.equal(spiegel.lesen(text), wert, text);
  for (const text of ['-1', '2,5', '1000', '1e2', 'drei', '3 4', 'NaN', 'Infinity']) assert.equal(spiegel.lesen(text), null, text);
});
/** Die echte Seite mit ihrem Skript, nur ohne Browser. */
function openSpiegel() {
  const attribute = text => Object.fromEntries([...text.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(m => [m[1], m[2] ?? '']));
  const element = (attr, inhalt = '') => {
    const hoerer = {}, klassen = new Set((attr.class ?? '').split(' ').filter(Boolean));
    return { value: attr.value ?? '', textContent: inhalt.replaceAll('&nbsp;', '\u00a0'), innerHTML: inhalt, style: {}, hidden: 'hidden' in attr, attr,
      get className() { return [...klassen].join(' '); }, set className(k) { klassen.clear(); klassen.add(k); },
      classList: { add: k => klassen.add(k), remove: k => klassen.delete(k), contains: k => klassen.has(k), toggle: (k, an) => klassen[an ? 'add' : 'delete'](k) },
      setAttribute: (name, wert) => { attr[name] = wert; }, select() {}, addEventListener: (typ, f) => { hoerer[typ] = f; }, ausloesen: typ => hoerer[typ]() };
  };
  const nodes = {};
  for (const m of spiegelSeite.matchAll(/<(\w+)([^>]*\bid="([^"]+)"[^>]*)>/g)) {
    const rest = spiegelSeite.slice(m.index + m[0].length);
    nodes[m[3]] = element(attribute(m[2]), m[3] === 'spiegelBody' || m[3] === 'spiegelStreifen' ? rest.slice(0, rest.indexOf(m[3] === 'spiegelBody' ? '</tbody>' : '</div>')).replace(/>\s+</g, '><').trim() : rest.slice(0, Math.max(0, rest.indexOf('<'))));
  }
  for (const id of ['feldNoten', 'feldPunkte']) {
    const block = spiegelSeite.split(`id="${id}"`)[1].split('\n            </div>')[0];
    const knoepfe = [...block.matchAll(/<button([^>]*)>(\d+)</g)].map(m => element(attribute(m[1]), m[2])), felder = [...block.matchAll(/<input[^>]*\bid="(\w+)"/g)].map(m => nodes[m[1]]);
    nodes[id].querySelectorAll = was => was === 'input' ? felder : knoepfe;
  }
  const teile = ['spiegelLabel', 'spiegelGrade', 'spiegelDesc', 'spiegelPct', 'spiegelBadge', 'spiegelSpalte'];
  const bild = () => [...teile.map(id => nodes[id].textContent), nodes.spiegelBody.className, nodes.spiegelBody.innerHTML, nodes.spiegelStreifen.innerHTML];
  const vorher = bild();
  let gedruckt = 0;
  vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/notenspiegel.js'), 'utf8'), { window: { NotenrechnerMath: math, print: () => gedruckt++ }, document: { getElementById: id => nodes[id] ?? null } });
  return { nodes, vorher, bild, gedruckt: () => gedruckt, klick: id => nodes[id].ausloesen('click'),
    tippen: (gruppe, wert) => nodes[gruppe].querySelectorAll('button').find(b => b.textContent === String(wert)).ausloesen('click'),
    setzen: (id, wert) => { nodes[id].value = wert; nodes[id].ausloesen('input'); },
    stand: () => ['spiegelGrade', 'spiegelDesc', 'spiegelPct'].map(id => glatt(nodes[id].textContent)) };
}
test('Notenspiegel: Beim Laden steht schon im HTML, was das Skript ausrechnet, auch im Rechenweg', () => {
  const seite = openSpiegel();
  assert.deepEqual(seite.bild(), seite.vorher);
  const [, formel, n, summe, n2, schnitt] = /sind das \((.*?)\) ?: (\d+) = (\d+) : (\d+) = ([\d,]+)/.exec(glatt(spiegelSeite.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' '));
  const glieder = formel.split('+').map(t => t.split('×').map(Number));
  assert.deepEqual(glieder.map(g => g[1]), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(glieder.map(g => String(g[0])), [1, 2, 3, 4, 5, 6].map(w => seite.nodes[`n${w}`].value));
  assert.deepEqual([Number(n), Number(summe), n2, schnitt], [glieder.reduce((a, g) => a + g[0], 0), glieder.reduce((a, g) => a + g[0] * g[1], 0), n, seite.stand()[0]]);
  // Jede Kachel zählt in ihr eigenes Feld
  for (const [gruppe, buchstabe] of [['feldNoten', 'n'], ['feldPunkte', 'p']]) {
    const ids = [...spiegelSeite.split(`id="${gruppe}"`)[1].split('\n            </div>')[0].matchAll(/dazu">(\d+)<\/button><input type="text" id="(\w+)"/g)];
    assert.deepEqual(ids.map(m => m[2]), ids.map(m => buchstabe + m[1]));
    assert.deepEqual(ids.map(m => Number(m[1])), spiegel.ARTEN[gruppe === 'feldNoten' ? 'noten' : 'punkte'].werte);
  }
});
test('Notenspiegel: Das Beispiel verschwindet mit der ersten eigenen Eingabe', () => {
  let seite = openSpiegel();
  seite.tippen('feldNoten', 2);
  assert.deepEqual(seite.stand(), ['2,0', '1 Arbeit', 'Keine schlechter als 4']);
  assert.equal(seite.nodes.spiegelLabel.textContent, 'Klassendurchschnitt');
  seite.tippen('feldNoten', 2); seite.tippen('feldNoten', 5);
  assert.deepEqual(seite.stand(), ['3,0', '3 Arbeiten', '1 schlechter als 4 (33,3 %)']);
  seite = openSpiegel();
  seite.setzen('n4', '8');
  assert.deepEqual(seite.stand(), ['4,0', '8 Arbeiten', 'Keine schlechter als 4']);
  assert.deepEqual([1, 2, 3, 5, 6].map(w => seite.nodes[`n${w}`].value), ['', '', '', '', '']);
  // Die andere Notenart behält ihr eigenes Beispiel und ihre eigenen Zahlen
  seite.klick('modeNP');
  assert.equal(seite.nodes.spiegelLabel.textContent, 'Durchschnitt in Notenpunkten (Beispiel)');
  assert.deepEqual([seite.nodes.feldNoten.hidden, seite.nodes.feldPunkte.hidden, seite.nodes.spiegelBody.className], [true, false, 'stufen16']);
  seite.tippen('feldPunkte', 4); seite.tippen('feldPunkte', 5);
  assert.deepEqual(seite.stand(), ['4,5', '2 Arbeiten', '1 unter 5 Punkten (50 %)']);
  seite.klick('modeNote');
  assert.deepEqual(seite.stand(), ['4,0', '8 Arbeiten', 'Keine schlechter als 4']);
});
test('Notenspiegel: Leer, falsch und Grenzfälle', () => {
  const seite = openSpiegel(), leer = () => seite.nodes.spiegelResult.classList.contains('leer');
  seite.klick('spiegelLeeren');
  assert.ok(leer() && seite.stand()[0] === '—' && !/NaN|Infinity|undefined/.test(seite.bild().join()));
  seite.setzen('n3', '2,5');
  assert.ok(leer());
  assert.equal(seite.stand()[1], 'Bitte ganze Zahlen von 0 bis 999 eingeben.');
  assert.equal(seite.nodes.n3.attr['aria-invalid'], 'true');
  // Ein Tippen auf eine Note mit falschem Feld beginnt wieder bei 1
  seite.tippen('feldNoten', 3);
  assert.deepEqual(seite.stand(), ['3,0', '1 Arbeit', 'Keine schlechter als 4']);
  seite.setzen('n3', '999'); seite.tippen('feldNoten', 3);
  assert.equal(seite.nodes.n3.value, 999);
  seite.klick('spiegelLeeren'); seite.setzen('n6', '1');
  assert.deepEqual(seite.stand(), ['6,0', '1 Arbeit', '1 schlechter als 4 (100 %)']);
  seite.klick('spiegelDrucken');
  assert.equal(seite.gedruckt(), 1);
});
