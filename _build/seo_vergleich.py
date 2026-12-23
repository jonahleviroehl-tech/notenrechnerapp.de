"""Vergleicht zwei Stände der Website auf alles, was für die Suche zählt.

Aufruf: python3 _build/seo_vergleich.py <alter Ordner> [<neuer Ordner>]
Den alten Stand liefert z. B.: git archive origin/main | tar -x -C /tmp/alt
Gemeldet werden Verluste: Titel, Beschreibung, Canonical, Robots, Social-Angaben,
strukturierte Daten, Überschriften, Wörter, interne Links, Bilder samt Alternativtext.
"""
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from urllib.parse import urljoin, urldefrag
import json
import re
import sys
from bs4 import BeautifulSoup, Comment

BASE = 'https://notenrechnerapp.de/'
FIXED = ['CNAME', 'robots.txt', 'sitemap.xml', 'image-sitemap.xml', 'llms.txt', '.nojekyll',
         '734a95d3a20b4b1aaa2eb419054ae6a7.txt', 'google41f3d662ac468524.html']

def facts(path, rel):
    soup = BeautifulSoup(path.read_text(), 'html.parser')
    url = urljoin(BASE, rel.replace('index.html', ''))
    clean = lambda t: re.sub(r'\s+', ' ', t.replace('\xa0', ' ')).strip()
    out = {
        'title': clean(soup.title.get_text()) if soup.title else None,
        'lang': soup.html.get('lang') if soup.html else None,
        'meta': sorted((m.get('name') or m.get('property'), m.get('content')) for m in soup.select('meta[name], meta[property]')),
        'link': sorted((' '.join(l['rel']), l.get('hreflang') or '', l.get('href')) for l in soup.select('link[rel]') if 'stylesheet' not in l['rel']),
        'schema': [json.loads(s.string) for s in soup.select('script[type="application/ld+json"]')],
        'images': Counter((urljoin(url, i.get('src', '')), i.get('alt')) for i in soup.select('img')),
        'links': Counter(urljoin(url, a['href']) for a in soup.select('a[href]')),
        'ids': {n['id'] for n in soup.select('[id]')},
    }
    for tag in soup(['script', 'style', 'svg']): tag.decompose()
    for c in soup.find_all(string=lambda t: isinstance(t, Comment)): c.extract()
    for level in ('h1', 'h2', 'h3'): out[level] = [clean(h.get_text(' ')) for h in soup.select(level)]
    out['words'] = Counter(re.findall(r'[\wÄÖÜäöüß]+', soup.body.get_text(' ').lower())) if soup.body else Counter()
    return out

def compare(args):
    old, new, rel = args
    a, b, notes = facts(old / rel, rel), None, []
    if not (new / rel).exists(): return rel, ['SEITE FEHLT'], 0, 0, set(), set(a['links'])
    b = facts(new / rel, rel)
    for key in ('title', 'lang', 'meta', 'link', 'schema'):
        if a[key] != b[key]: notes.append(f'{key} geändert')
    for key in ('h1', 'h2', 'h3'):
        # H1 darf wachsen, H2 und H3 müssen einzeln wieder auftauchen
        gone = [h for h in a[key] if h not in ' '.join(b[key])] if key == 'h1' else (Counter(a[key]) - Counter(b[key])).elements()
        for h in gone: notes.append(f'{key} fehlt: {h}')
    gone = a['words'] - b['words']
    lost = sorted(w for w in gone if w not in b['words'])
    if lost: notes.append('Wörter ganz verschwunden: ' + ', '.join(lost))
    internal = lambda c: {urldefrag(u)[0] for u in c if u.startswith(BASE)}
    if internal(a['links']) - internal(b['links']): notes.append('interne Links fehlen: ' + ', '.join(sorted(internal(a['links']) - internal(b['links']))))
    for img in a['images']:
        if img not in b['images'] and 'logo' not in img[0]: notes.append(f'Bild fehlt: {img}')
    page = urljoin(BASE, rel.replace('index.html', ''))
    anchors = {page + '#' + i for i in a['ids'] - b['ids']}
    return rel, notes, sum(a['words'].values()), sum(b['words'].values()), anchors, set(a['links'])

if __name__ == '__main__':
    old = Path(sys.argv[1]).resolve()
    new = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent
    pages = sorted(str(p.relative_to(old)) for p in old.rglob('*.html') if '_build' not in p.parts)
    bad, lost_anchors, targets = 0, set(), set()
    with ProcessPoolExecutor(4) as pool:
        for rel, notes, wa, wb, anchors, links in pool.map(compare, [(old, new, r) for r in pages]):
            lost_anchors |= anchors
            targets |= links
            if notes or wa != wb:
                print(f'{rel}: {wa} -> {wb} Wörter')
                for n in notes: print('   ', n); bad += 1
    for u in sorted(lost_anchors & targets): print('Sprungziel fehlt:', u); bad += 1
    for f in FIXED:
        if (old / f).read_bytes() != (new / f).read_bytes(): print('GEÄNDERT:', f); bad += 1
    print(f'{len(pages)} Seiten verglichen, {bad} Verluste')
    raise SystemExit(1 if bad else 0)
