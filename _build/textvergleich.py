"""Prüft Wortgleichheit: Eine reine Gestaltungsänderung darf an keiner Seite Inhalt verändern.

Aufruf: python3 _build/textvergleich.py <alter Ordner> [<neuer Ordner>]
Strenger als seo_vergleich.py: Text samt Reihenfolge, Überschriften, Links mit Linktext, Bilder,
Beschriftungen für Vorleseprogramme, Formularwerte, Kopfangaben und strukturierte Daten müssen
genau übereinstimmen. Auch zusätzlicher Text ist ein Fehler.
"""
from difflib import SequenceMatcher
from pathlib import Path
import re
import sys
from bs4 import BeautifulSoup, Comment

TEXT_ATTRS = ['alt', 'title', 'placeholder', 'aria-label', 'aria-labelledby', 'aria-describedby', 'lang', 'role', 'for', 'name']
FIELD_ATTRS = ['id', 'type', 'value', 'min', 'max', 'step', 'inputmode', 'pattern', 'selected', 'autocomplete']
clean = lambda t: re.sub(r'\s+', ' ', t).strip()

def facts(path):
    soup = BeautifulSoup(path.read_text(), 'html.parser')
    out = {
        'Titel': [soup.title.string] if soup.title else [],
        'Kopfangaben': [str(sorted(m.attrs.items())) for m in soup.select('meta')],
        'Kopfverweise': [str(sorted(l.attrs.items(), key=str)) for l in soup.select('link') if 'stylesheet' not in l['rel']],
        'Strukturierte Daten': [s.string for s in soup.select('script[type="application/ld+json"]')],
        'Links': [f"{a.get('href')} | {a.get('target')} | {a.get('rel')} | {a.get('download')} | {clean(a.get_text(' '))}" for a in soup.select('a')],
        'Bilder': [f"{i.get('src')} | {i.get('alt')} | {i.get('width')}x{i.get('height')}" for i in soup.select('img')],
        'Sprungziele': sorted(n['id'] for n in soup.select('[id]')),
        'Felder': [str([(k, n.get(k)) for k in FIELD_ATTRS]) for n in soup.select('input, select, option, button, output, textarea')],
        'Beschriftungen': [f'{n.name} {k}={n[k]}' for n in (soup.body or soup).find_all(True) for k in TEXT_ATTRS if n.has_attr(k)],
    }
    for level in range(1, 7): out[f'H{level}'] = [clean(h.get_text(' ')) for h in soup.select(f'h{level}')]
    out['Skripttexte'] = [t for s in soup.select('script') if s.get('type') != 'application/ld+json' and s.string
                          for t in re.findall(r"""'([^'\n]*)'|"([^"\n]*)\"""", s.string) for t in [re.sub(r'<[^>]*>?', '', t) for t in t] if re.search(r'[A-Za-zÄÖÜäöüß]{3,} [A-Za-zÄÖÜäöüß]', t)]
    for tag in soup(['script', 'style']): tag.decompose()
    for c in soup.find_all(string=lambda t: isinstance(t, Comment)): c.extract()
    # Ohne Trennzeichen: Auch ein verlorenes oder neues Leerzeichen zwischen zwei Elementen fällt auf.
    out['Text'] = re.findall(r'\S+', (soup.body or soup).get_text())
    return out

if __name__ == '__main__':
    old = Path(sys.argv[1]).resolve()
    new = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent
    listing = lambda root: {str(p.relative_to(root)) for p in root.rglob('*.html') if '_build' not in p.parts and '.git' not in p.parts}
    pages, bad, words = sorted(listing(old) | listing(new)), 0, 0
    for rel in pages:
        if not (old / rel).exists() or not (new / rel).exists():
            print(f'{rel}: Seite fehlt auf einer Seite des Vergleichs'); bad += 1; continue
        a, b = facts(old / rel), facts(new / rel)
        words += len(b['Text'])
        for key in a:
            if a[key] == b[key]: continue
            bad += 1
            print(f'{rel}: {key}')
            for tag, i1, i2, j1, j2 in SequenceMatcher(None, a[key], b[key], False).get_opcodes():
                if tag != 'equal': print('    alt:', ' '.join(a[key][i1:i2])[:300], '\n    neu:', ' '.join(b[key][j1:j2])[:300])
    print(f'{len(pages)} Seiten, {words} Wörter verglichen, {bad} Abweichungen')
    raise SystemExit(1 if bad else 0)
