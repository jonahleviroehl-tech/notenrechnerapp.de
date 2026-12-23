/* Startseite: der Klausurenstapel wandert beim Scrollen ins Telefon.
   Reines HTML, CSS und Vektorbilder, keine Bibliothek, keine fremden Server.
   Läuft nur mit gewünschter Bewegung und genug Fensterhöhe. Sonst, und bei jedem Fehler,
   bleibt die Seite bei Text und Standbildern (Klasse "buehne-an" fehlt dann an <html>). */
(() => {
  'use strict';
  const root = document.documentElement;
  const scene = document.getElementById('szene');
  if (!scene || root.dataset.buehne === 'aus') return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const flat = matchMedia('(orientation: landscape) and (max-height: 599px)');
  const wide = matchMedia('(min-width: 900px)');

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const smooth = t => t * t * (3 - 2 * t);
  const $ = id => document.getElementById(id);

  function build(giveUp) {
  /* ---------- Beispielklasse, gerechnet wie in der App (50-%-Schlüssel) ---------- */
  const KEY = [98, 95, 92, 88, 85, 81, 76, 72, 67, 61, 56, 50, 43, 37, 30, 0];
  const MAX = 70;
  const grade = p => 15 - KEY.findIndex(t => Math.round((p / MAX) * 1e4) / 100 >= t);
  const bucket = g => (g >= 13 ? 1 : g >= 10 ? 2 : g >= 7 ? 3 : g >= 4 ? 4 : g >= 1 ? 5 : 6);
  const COLOR = ['', '#15803D', '#4D7C0F', '#A16207', '#C2410C', '#B91C1C', '#7F1D1D'];
  const CLASS = [['Aaron', 45], ['Alfred', 67], ['Amy', 34], ['Anna', 56], ['Ben', 69], ['Freddy', 34], ['Julius', 52],
    ['Karl', 61], ['Lara', 28], ['Lena', 65], ['Lisa', 51], ['Marie', 54], ['Max', 17], ['Mia', 40], ['Nele', null],
    ['Oskar', 68], ['Paul', 53], ['Sophie', 60], ['Tim', 51], ['Tom', 67], ['Yara', 55]];
  const PTS = CLASS.filter(c => c[1] !== null).map(c => c[1]);
  const N = PTS.length;
  const G = PTS.map(grade);
  const COUNT = [1, 2, 3, 4, 5, 6].map(b => G.filter(g => bucket(g) === b).length);

  /* ---------- Klausurbögen: Linien, Handschrift und Rotstift als Vektorbild ---------- */
  const DIGIT = {
    0: 'M14 6C6 4 3 14 5 22C7 29 16 28 18 18C20 8 15 4 10 6', 1: 'M5 12L12 4L11 28', 2: 'M4 10C6 3 17 3 16 11C15 18 6 22 4 27L18 26',
    3: 'M5 6C10 2 17 5 14 11C13 14 9 14 9 14C16 14 18 20 14 25C11 28 6 28 4 25', 4: 'M12 4L4 18L18 17M13 11L12 29',
    5: 'M16 4L7 5L6 14C12 11 18 15 16 22C14 28 7 29 4 25', 6: 'M14 4C7 8 4 16 5 22C7 29 16 28 16 21C16 15 8 14 5 20',
    7: 'M4 5L17 5C13 12 10 20 9 29M6 16L15 15', 8: 'M13 5C6 3 4 10 9 14C15 18 17 24 11 27C5 29 3 22 8 17C12 13 17 8 13 5',
    9: 'M15 11C13 17 5 16 5 10C6 3 15 3 15 10C16 18 13 25 9 29', '/': 'M15 2L4 31'
  };
  const redPen = t => `<svg class="punkte" viewBox="0 0 92 40">${[...t].map((c, i) => `<path transform="translate(${i * 18} ${(i % 2) * 1.4})" d="${DIGIT[c]}"/>`).join('')}<path d="M2 37C28 33 60 35 90 32"/></svg>`;
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const LETTER = [['c1.5-.7 2.1-3.3.8-3.3c-1.4 0-1.3 3.6.9 3.3', 1.9], ['c1.5-.7 2.1-3.3.8-3.3c-1.4 0-1.3 3.6.9 3.3', 1.9],
    ['c1.9-1.9 2.6-7.4 1.2-7.4c-1.3 0-1.4 7 .7 7.4', 2.1], ['l.5-2.9l-.1 2.9c.5-2.6 2.2-3.7 2.2-1.7c0 1.2-.3 1.9.6 1.7', 3.2],
    ['l.6-2.8c-.6 3 .8 3.6 1.8 1.2l.5-1.3c-.5 2.5-.2 3.1.6 2.9', 3.4], ['c-.3-3 2.6-4 2.7-1.6c0 2.4-2.8 2.4-2.6.2c.9-1.5 1.9 1.6 2.9 1.4', 3.1],
    ['c.2-3 2.6-3.6 2.6-1.4l-.6 4.4c-.4 2.4-2.6 1.6-1.6-.4c.7-1.4 1.6-1.9 2.4-2.6', 2.9], ['l.8-5.6l-.6 5c0 .8.5.8 1 .5', 1.3]];
  const sheet = i => {
    let lines = '', ink = '', red = '';
    for (let y = 58; y < 290; y += 11.5) lines += `M8 ${y}H202`;
    for (let y = 57; y < 278; y += 11.5) {
      let x = 12;
      const end = y > 262 ? 70 : 136 - rnd() * 22;
      while (x < end) {
        ink += `M${x.toFixed(1)} ${(y - 0.6 + rnd() * 0.5).toFixed(1)}`;
        for (let q = 2 + ((rnd() * 7) | 0); q--;) { const l = LETTER[(rnd() * LETTER.length) | 0]; ink += l[0]; x += l[1]; }
        x += 3.6 + rnd() * 1.6;
      }
      const m = rnd();
      if (m < 0.23) red += `M${(152 + rnd() * 6).toFixed(1)} ${y - 5}l3 4l6-9`;
      else if (m < 0.36) red += `M${(30 + rnd() * 40).toFixed(1)} ${y + 1.5}q3-2 6 0t6 0t6 0t6 0t6 0`;
    }
    return `<symbol id="bogen-${i}" viewBox="0 0 210 297"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${lines}" stroke="#C6D3E8" stroke-width=".6"/><path d="M146 0V297" stroke="#E6A9A6" stroke-width=".8"/><g stroke="#2C4590"><path d="M12 24H70M12 33H52" stroke-width="1.6" stroke-dasharray="9 2.5 14 3" opacity=".75"/><path d="${ink}" stroke-width=".72" opacity=".88"/></g><path d="${red}" stroke="#C3272E" stroke-width="1.3"/></g></symbol>`;
  };

  /* ---------- Aufbau ---------- */
  // Die Hülle ist so lang wie die Vorführung. Darin klebt die Bühne und scrollt am Ende mit weg.
  const shell = document.createElement('div');
  shell.className = 'huelle';
  shell.setAttribute('aria-hidden', 'true');
  const stage = document.createElement('div');
  stage.className = 'buehne';
  shell.appendChild(stage);
  const desk = document.createElement('div');
  desk.className = 'tisch';
  stage.appendChild(desk);
  scene.prepend(shell);
  const add = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; desk.appendChild(d); return d; };

  const pileShadow = add('schatten');
  const phoneShadow = add('schatten');
  const LIST = ['', '#2E7D32', '#558B2F', '#B87A00', '#EF6C00', '#C62828', '#C62828'];
  const phone = add('tel', `<div class="schirm"><div class="liste"><div class="oben"><i>Zurück</i>Deutsch Arbeit 2 / 16.1</div><div class="stand"><div><b id="b-geschrieben">0/21</b>Geschrieben</div><div><b id="b-schnitt">–</b>Durchschnitt</div><div><b>70</b>Max. Punkte</div></div><div class="deck"><span>Schüler</span><span>Punkte</span><span>Note</span><span>Fehlt</span></div><div class="zeilen">${CLASS.map(([n, p]) => p === null
    ? `<div class="zeile"><span>${n}</span><s>Fehlt</s><b class="ruhig">–</b><i>✓</i></div>`
    : `<div class="zeile offen"><span>${n}</span><u>${p}</u><b style="color:${LIST[bucket(grade(p))]}">${grade(p)}</b><i>F</i></div>`).join('')}</div></div><img alt="" width="603" height="1311"><img alt="" width="603" height="1311"></div>`);
  const [imgClass, imgReport] = phone.querySelectorAll('img');
  const rows = [...phone.querySelectorAll('.offen')];
  const rowIndex = rows.map(r => [...r.parentNode.children].indexOf(r));
  const rowBox = phone.querySelector('.zeilen');

  const EXAMS = [['Deutsch Arbeit 2', 14, 40], ['Deutsch Test 1', 4, 20], ['Deutsch Arbeit 1', 14, 40]];
  const PARTS = [['September', 10], ['Oktober', 12], ['November', 12], ['Dezember', 1], ['Januar', 10]];
  const tr = (n, g, w) => `<tr><td>${n}</td><td style="color:${COLOR[bucket(g)]}">${g}</td><td>${w} %</td></tr>`;
  const pdf = add('pdf', `<small>Zeugnisnote</small><h3>Alfred, Deutsch 10b</h3><table>${EXAMS.map(e => tr(...e)).join('')}</table><table>${PARTS.map(p => tr(p[0], p[1], 20)).join('')}</table><p>Zeugnisnote <b>10</b></p>`);

  // Drei Bögen als Vorlage, jedes Blatt zeigt eine davon
  add('vorlagen', `<svg width="0" height="0">${[0, 1, 2].map(sheet).join('')}</svg>`);
  const sheets = PTS.map((p, i) => {
    const el = add('blatt leer', `<svg class="bogen"><use href="#bogen-${i % 3}"/></svg>${redPen(p + '/70')}`);
    return { el, f: 0, blank: true, dx: (rnd() - 0.5) * 7, dy: (rnd() - 0.5) * 7, r: (rnd() - 0.5) * 5 };
  });
  const card = add('karte', `<h3>Deutsch Arbeit 2 / 16.1</h3><small>21 / 21 bewertet, 50% Schlüssel</small><em>8,5</em><div class="balken">${COUNT.map((n, i) => `<i style="background:${COLOR[i + 1]}">${n}</i>`).join('')}</div><div class="achse">${[1, 2, 3, 4, 5, 6].map(n => `<span>${n}</span>`).join('')}</div>`);
  const bars = [...card.querySelectorAll('.balken i')];
  const term = [...EXAMS.map(e => ['arbeit', ...e]), ...PARTS.map(p => ['zettel', ...p])].map(([c, n, g]) => add(c, `${n}<b style="color:${COLOR[bucket(g)]}">${g}</b>`));
  const outWritten = $('b-geschrieben'), outMean = $('b-schnitt'), outLeft = $('noch'), hint = $('tipp');

  /* App-Bilder erst holen, wenn jemand scrollt oder die Seite eine Weile steht */
  let viewsLoaded = false;
  const loadViews = () => {
    if (viewsLoaded) return;
    viewsLoaded = true;
    imgClass.src = '/assets/app-klasse.webp';
    imgReport.src = '/assets/app-zeugnis.webp';
  };
  addEventListener('scroll', loadViews, { once: true, passive: true });
  addEventListener('load', () => setTimeout(loadViews, 4000), { once: true });

  /* ---------- Maße ---------- */
  const steps = [...scene.querySelectorAll('.schritt')];
  const copies = steps.map(s => s.querySelector('.copy'));
  const LAST = steps.length - 1;
  let small = true, K = 1, cw = 0, cam = [], tops = [], heights = [], seenW = 0, seenH = 0;
  // cx/cy Tischmitte in px, s Maß, rx Neigung, rz Drehung, t* Telefon, s* Stapel
  const measure = () => {
    cw = root.clientWidth;
    small = !wide.matches;
    K = small ? 1 : 1.4;
    const vh = innerHeight, sceneTop = scene.offsetTop;
    tops = steps.map(s => s.offsetTop + sceneTop);
    heights = steps.map(s => s.offsetHeight);
    const T = { tz: 10, sx: -420, sy: 0, trz: 0, rz: 0, tx: 0 };
    if (small) {
      const w = clamp(cw / 390, 0.8, 1.7), top = i => 78 + copies[i].offsetHeight + 14, room = i => vh - top(i) - 14;
      const fit = (i, need, max) => clamp(room(i) / need, 0.5, max * w);
      const s0 = clamp((room(0) - 26) / 455, 0.6, 0.94 * w), s1 = fit(1, 610, 0.95), s2 = fit(2, 430, 0.98), s3 = fit(3, 510, 0.95), s4 = fit(4, 500, 1);
      const free5 = vh - copies[5].offsetHeight - 70, s5 = clamp(free5 / 470, 0.5, 0.88 * w);
      if (hint) hint.style.visibility = room(0) < 190 ? 'hidden' : 'visible';
      const pair = { trz: 9, sx: -88, sy: 0, tz: 10, ts: 0.66, tx: 104 };
      cam = [
        { ...pair, cx: cw / 2, cy: top(0) + 208 * s0, s: s0, rx: 44, rz: -13, ty: 26 },
        { ...pair, cx: cw / 2, cy: top(1) + Math.min(290 * s1, room(1) * 0.52), s: s1, rx: 36, rz: -7, tx: 98, ty: -6, ts: 0.72, trz: 5, sx: -92, sy: 30 },
        { ...T, cx: cw / 2, cy: top(2) + 34 + 216 * s2, s: s2, rx: 0, ty: 110, ts: 1 },
        { ...T, cx: cw / 2, cy: top(3) + 12 + 218 * s3, s: s3, rx: 32, ty: 80, ts: 0.62 },
        { ...T, cx: cw / 2, cy: top(4) + 10 + 372 * s4, s: s4, rx: 6, ty: 255, ts: 0.98 },
        { ...pair, cx: cw / 2, cy: 62 + free5 * 0.5, s: s5, rx: 46, rz: -13, ty: 10 }];
    } else {
      const q = clamp(Math.min(cw / 1440, vh / 860), 0.62, 1.35), x = p => cw * p, y = p => vh * p;
      const pair = { trz: 9, sx: -112, sy: 0, tz: 10, ts: 0.76, tx: 128, ty: 16 };
      cam = [
        { ...pair, cx: x(0.735), cy: y(0.55), s: 1.23 * q, rx: 46, rz: -14 },
        { ...pair, cx: x(0.74), cy: y(0.55), s: 1.23 * q, rx: 38, rz: -9, tx: 120, ty: 0, ts: 0.78, trz: 5, sx: -118, sy: 16 },
        { ...T, cx: x(0.73), cy: y(0.56), s: 1.12 * q, rx: 6, ty: 20, ts: 1, sx: -900 },
        { ...T, cx: x(0.73), cy: y(0.52), s: 1.34 * q, rx: 32, ty: 96, ts: 0.6, sx: -900 },
        { ...T, cx: x(0.73), cy: y(0.62), s: 1.16 * q, rx: 8, ty: 275, ts: 0.98, sx: -900 },
        { ...pair, cx: x(0.735), cy: y(0.55), s: 1.23 * q, rx: 46, rz: -14 }];
    }
  };

  /* ---------- Bild je Scrollstand ---------- */
  const HOLD = 0.48;
  const termPos = i => (i < 3 ? [(i - 1) * (small ? 130 : 150), -150, (i - 1) * 4] : [(i - 5) * (small ? 80 : 98), small ? -28 : -30, [-5, 3, -2, 4, -3][i - 3]]);
  const show = (el, v) => { el.style.opacity = v; el.style.visibility = v < 0.01 ? 'hidden' : 'visible'; };
  const born = performance.now();
  let taps = 0, lastN = -1;

  function draw(P, now, dt) {
    let busy = false;
    const k = Math.min(Math.floor(P), LAST), l = P - k, u = k < LAST ? ease(clamp((l - HOLD) / (1 - HOLD))) : 0;
    const a = cam[k], b = cam[Math.min(k + 1, LAST)], c = {};
    for (const n in a) c[n] = lerp(a[n], b[n], u);
    const intro = 1 - easeOut(clamp((now - born) / 1100));
    if (intro > 0) busy = true;
    desk.style.transform = `translate(${c.cx}px,${c.cy + intro * 60}px) scale(${c.s}) rotateX(${c.rx + intro * 14}deg) rotateZ(${c.rz - intro * 8}deg)`;
    phone.style.transform = `translate3d(${c.tx}px,${c.ty}px,${c.tz}px) rotateZ(${c.trz}deg) scale(${c.ts / K})`;
    phoneShadow.style.transform = `translate3d(${c.tx + 8}px,${c.ty + 16}px,.5px) rotateZ(${c.trz}deg) scale(${c.ts * 1.32},${c.ts * 2.24})`;

    // Wie viele Blätter sind eingetragen: Scrollweg plus Antippen
    const fresh = k >= 4;
    let want = k === 0 ? clamp((l - 0.55) / 0.45) * 2 : k === 1 ? 2 + clamp(l / 0.46) * (N - 1.99) : k < 4 ? N : k === 4 && u <= 0.45 ? N : 0;
    want = Math.min(N, Math.floor(want) + (k < 2 ? taps : 0));
    let n = 0, left = 0;
    for (let i = 0; i < N; i++) {
      const s = sheets[i], goal = i < want ? 1 : 0;
      if (s.f !== goal) {
        busy = true;
        if (goal ? i === 0 || sheets[i - 1].f > 0.16 : i === N - 1 || sheets[i + 1].f < 0.84) s.f = clamp(s.f + (goal ? 1 : -1) * dt * (fresh ? 2.6 : 1.55));
      }
      if (s.f > 0.82) n++;
      left += 1 - s.f;
      const e = ease(s.f), h = (N - 1 - i) * 2.6, lift = e < 0.5 ? smooth(e * 2) : 1, land = e > 0.5 ? smooth((e - 0.5) * 2) : 0;
      const ax = c.sx + s.dx, ay = c.sy + s.dy;
      let x, y, z, rx = 0, rz, sc = 1, op;
      if (fresh) {
        x = ax; y = ay - e * 30; z = h + e * 620; rz = s.r + e * 12;
        op = 1 - smooth(clamp((e - 0.55) / 0.45));
      } else {
        x = lerp(lerp(ax, lerp(c.sx, c.tx, 0.42), lift), c.tx, land);
        y = lerp(lerp(ay, c.sy - 20, lift), c.ty - 30 * c.ts, land);
        z = lerp(lerp(h, 190, lift), 14, land);
        rx = -Math.sin(Math.PI * e) * c.rx * 0.72;
        rz = lerp(lerp(s.r, -c.rz * 0.8, lift), c.trz, land);
        sc = lerp(lerp(1, 1.04, lift), 0.2, land);
        op = (1 - smooth(clamp((land - 0.78) / 0.2))) * (k === 1 ? 1 - smooth(clamp(u * 2.5)) : k > 1 ? 0 : 1);
      }
      // Nur die obersten Blätter tragen Schrift, darunter reicht weißes Papier
      const blank = i > want + 2 || op < 0.01;
      if (blank !== s.blank) { s.blank = blank; s.el.classList.toggle('leer', blank); }
      show(s.el, op);
      if (op >= 0.01) s.el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,${z.toFixed(2)}px) rotateZ(${rz.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(${(sc / K).toFixed(4)})`;
    }
    pileShadow.style.opacity = clamp(left / 4) * (k === 1 ? 1 - u : k === 2 || k === 3 ? 0 : 1);
    pileShadow.style.transform = `translate3d(${c.sx + 10 + left * 0.7}px,${c.sy + 12 + left * 0.9}px,0) scale(${1.02 + left * 0.006})`;

    if (n !== lastN) {
      lastN = n;
      rows.forEach((r, i) => r.classList.toggle('da', i < n));
      const at = n ? rowIndex[n - 1] + 1 : 0;
      rowBox.style.transform = `translateY(calc(${-Math.max(0, Math.min(at, CLASS.length - 1) - 7)} * 47px * var(--k)))`;
      outWritten.textContent = n + '/21';
      const mean = n ? Math.round(G.slice(0, n).reduce((p, q) => p + q) / n) : 0;
      outMean.textContent = n ? mean : '–';
      outMean.style.color = n ? LIST[bucket(mean)] : '';
    }
    if (outLeft) { const t = String(k > 1 ? 0 : N - n); if (outLeft.textContent !== t) outLeft.textContent = t; }
    imgClass.style.opacity = (k === 1 && u > 0.55) || k === 2 ? 1 : 0;
    imgReport.style.opacity = (k === 2 && u > 0.5) || k === 3 || (k === 4 && u < 0.5) ? 1 : 0;

    // Klausurkarte tritt aus dem Bildschirm hervor
    const cq = k === 1 ? smooth(clamp(u * 3 - 2)) : k === 2 ? 1 - smooth(clamp(u * 2.5)) : 0;
    show(card, cq);
    card.style.transform = `translate3d(${c.tx}px,${c.ty + lerp(-60, -78, cq)}px,${lerp(12, small ? 70 : 110, cq)}px) scale(${(small ? 1 : 1.12) / K})`;
    const grown = (k === 2 && l < 0.75) || cq > 0.9;
    bars.forEach((x, i) => { x.style.flexGrow = grown ? COUNT[i] : 0; });

    // Drei Klausuren und fünf Teilnoten werden eine Zeugnisnote
    const tq = k === 2 ? clamp(u * 2.2 - 1.2) : k === 3 ? 1 : 0;
    term.forEach((el, i) => {
      const p = termPos(i), inn = easeOut(clamp(tq * 1.5 - i * 0.06)), go = k === 3 ? ease(clamp(l * 2.5 - 0.12 - i * 0.065)) : 0;
      show(el, inn * (1 - smooth(clamp((go - 0.75) / 0.25))));
      el.style.transform = `translate3d(${lerp(p[0], c.tx, go)}px,${lerp(p[1] - (1 - inn) * 160, c.ty, go)}px,${20 + (1 - inn) * 180 + Math.sin(Math.PI * go) * 120}px) rotateZ(${lerp(p[2], 0, go)}deg) scale(${lerp(1, 0.3, go) / K})`;
    });

    // Das PDF schiebt sich oben aus dem Telefon
    const out = k === 4 ? ease(clamp(l * 2.6)) : 0;
    show(pdf, k === 3 ? ease(clamp(u * 1.8 - 0.8)) : k === 4 ? 1 - smooth(clamp(u * 2.4)) : 0);
    pdf.style.transform = `translate3d(${c.tx}px,${c.ty - lerp(150, 465, out) * c.ts}px,3px) scale(${(c.ts * 0.92) / K})`;
    return busy;
  }

  const fade = P => copies.forEach((c, i) => {
    const d = P - i;
    const o = i === 0 && d <= 0 ? 1 : d < 0 ? smooth(clamp((d + 0.14) / 0.12)) : i === LAST ? 1 : 1 - smooth(clamp((d - 0.46) / 0.16));
    // Nur durchsichtig, nicht versteckt: Vorleseprogramme und Tab erreichen jeden Abschnitt
    c.style.opacity = o;
    c.style.pointerEvents = o < 0.5 ? 'none' : '';
    c.style.transform = o === 1 ? '' : `translateY(${((d < 0 ? 1 : -1) * (1 - o) * 14).toFixed(1)}px)`;
  });

  /* ---------- Takt: zeichnet nur, wenn sich etwas bewegt und die Bühne sichtbar ist ---------- */
  let P = null, active = true, running = false, visible = true, last = 0, hot = 0;
  const target = () => {
    let t = 0;
    for (let i = 0; i <= LAST; i++) if (scrollY >= tops[i]) t = i + Math.min((scrollY - tops[i]) / heights[i], 0.9999);
    return Math.min(t, LAST);
  };
  const loop = t => {
    if (!active) { running = false; return; }
    try { step(t); } catch (e) { giveUp(e); }
  };
  const step = t => {
    const dt = clamp((t - last) / 1000, 0.004, 0.05), T = target();
    last = t;
    if (P === null) P = T;
    const d = T - P;
    P = Math.abs(d) < 0.0004 ? T : P + d * (1 - Math.exp(-dt * 8));
    fade(P);
    const busy = draw(P, t, dt);
    if ((busy || P !== T || t < hot) && visible) requestAnimationFrame(loop); else running = false;
  };
  const kick = (ms = 0) => {
    hot = Math.max(hot, performance.now() + ms);
    if (active && !running && visible) { running = true; last = performance.now(); requestAnimationFrame(loop); }
  };
  const relayout = () => {
    if (!active) return;
    // Auf dem Handy ändert die Adressleiste nur die Höhe: nicht neu ausrichten
    if (seenW === root.clientWidth && small && Math.abs(innerHeight - seenH) < 130) return;
    seenW = root.clientWidth; seenH = innerHeight;
    measure(); kick(60);
  };
  relayout();
  addEventListener('resize', relayout);
  addEventListener('load', () => { if (active) { measure(); kick(); } });
  addEventListener('scroll', () => kick(), { passive: true });
  new IntersectionObserver(e => { visible = e[e.length - 1].isIntersecting; if (visible) kick(); }).observe(scene);

  steps[0].addEventListener('click', e => {
    if (!active || e.target.closest('a,button') || P > 0.6) return;
    const r = copies[0].getBoundingClientRect();
    if (small ? e.clientY < r.bottom : e.clientX < cw * 0.5) return;
    taps = Math.min(taps + 1, 8);
    if (hint) hint.style.opacity = 0;
    kick(900);
  });
  setTimeout(() => { if (P !== null && P < 0.1 && !taps) { taps = 1; kick(900); } }, 1600);

  const pause = () => {
    active = false;
    copies.forEach(c => c.removeAttribute('style'));
    if (outLeft) outLeft.textContent = '10';
  };
  const resume = () => { active = true; P = null; seenW = 0; relayout(); };
  return { pause, resume, remove: () => { pause(); shell.remove(); } };
  }

  /* ---------- An, Pause, Aufgeben ---------- */
  let stageApi = null, dead = false;
  const giveUp = error => {
    dead = true;
    root.classList.remove('buehne-an');
    if (stageApi) stageApi.remove(); else scene.querySelectorAll('.huelle').forEach(b => b.remove());
    if (error) console.error(error);
  };
  const sync = () => {
    if (dead) return;
    const on = 'IntersectionObserver' in window && !calm.matches && !flat.matches;
    root.classList.toggle('buehne-an', on);
    try {
      if (!on) { if (stageApi) stageApi.pause(); } else if (stageApi) stageApi.resume(); else stageApi = build(giveUp);
    } catch (e) { giveUp(e); }
  };
  sync();
  [calm, flat].forEach(q => q.addEventListener('change', sync));
  root.classList.add('buehne-bereit');
})();
