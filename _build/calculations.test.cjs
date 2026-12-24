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
