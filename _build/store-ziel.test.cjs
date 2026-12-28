// Wohin „App laden“ und der App-Hinweis führen, je Gerät und auf jeder Seite.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.join(__dirname, '..');
const skript = fs.readFileSync(path.join(root, 'assets/store-ziel.js'), 'utf8');
const seiten = fs.readdirSync(root, { recursive: true }).filter(f => f.endsWith('.html') && fs.readFileSync(path.join(root, f), 'utf8').includes('href="/#app-download"'));

const GERAETE = {
  iPhone: ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1', 5, 'apple'],
  'iPhone, Desktop-Website': ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15', 5, 'apple'],
  'iPad, meldet sich als Mac': ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15', 5, 'apple'],
  'iPad, mobile Website': ['Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1', 5, 'apple'],
  'Android-Handy': ['Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', 5, 'play'],
  'Android-Tablet': ['Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', 5, 'play'],
  'Android-Tablet, Desktop-Ansicht': ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', 5, 'play'],
  'Linux ohne Touchscreen': ['Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', 0, ''],
  Mac: ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15', 0, ''],
  'Windows mit Touchscreen': ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', 10, ''],
  Chromebook: ['Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', 10, ''],
};

/** Führt das Skript aus und tippt auf einen Link mit diesem Ziel. */
function antippen(html, userAgent, maxTouchPoints, href, art = 'click') {
  const links = [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(m => ({ href: m[1].replaceAll('&amp;', '&') }));
  const hoerer = {};
  const document = {
    querySelector: s => links.find(l => l.href.includes(/href\*="([^"]+)"/.exec(s)[1])) ?? null,
    addEventListener: (typ, f) => { hoerer[typ] = f; },
  };
  vm.runInNewContext(skript, { navigator: { userAgent, maxTouchPoints }, document });
  const link = { href, closest: s => (link.href === /href="([^"]+)"/.exec(s)[1] ? link : null) };
  hoerer[art]?.({ target: link });
  return link.href;
}

const gruppe = f => /^(notenschluessel-rechner|ihk-notenschluessel)[\\/].+[\\/]index\.html$/.test(f) ? 'regional_calculators'
  : /^(android|tablet|notenverwaltungs-apps-vergleich)[\\/]/.test(f) ? 'app_pages' : 'general_calculators';

test('Jede Unterseite führt je Gerät in den richtigen Store, mit der Kampagne ihrer Seitengruppe', () => {
  assert.ok(seiten.length >= 77, `nur ${seiten.length} Seiten`);
  for (const datei of seiten) {
    const html = fs.readFileSync(path.join(root, datei), 'utf8'), ct = gruppe(datei);
    const ziele = {
      apple: `https://apps.apple.com/de/app/der-notenrechner/id1662507346?pt=125935959&ct=${ct}&mt=8`,
      play: `https://play.google.com/store/apps/details?id=com.notenrechner.App&referrer=utm_source%3Dnotenrechnerapp.de%26utm_medium%3Dwebsite%26utm_campaign%3D${ct}`,
      '': '/#app-download',
    };
    for (const [geraet, [ua, touch, store]] of Object.entries(GERAETE)) for (const art of ['pointerdown', 'click']) {
      assert.equal(antippen(html, ua, touch, '/#app-download', art), ziele[store], `${datei}, ${geraet}, ${art}`);
    }
  }
});

test('Andere Links bleiben, wie sie sind', () => {
  const html = fs.readFileSync(path.join(root, 'notendurchschnitt/index.html'), 'utf8');
  for (const href of ['/#klassenablauf', '/notenpunkte-tabelle/', '#app-download']) assert.equal(antippen(html, GERAETE.iPhone[0], 5, href), href);
});
