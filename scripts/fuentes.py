# Letra AUTOALOJADA: Mona Sans (SIL Open Font License 1.1), variable en anchura (75-125) y peso (200-900).
# Una sola familia en toda la web: estrecha y alta en los titulares (como las rayas verticales de sus paredes) y de
# anchura normal en el texto y las cifras (tabulares). Baja de Google Fonts los woff2 latin y latin-ext y escribe
# css/fuentes.css; baja también el TTF a ref/raw/fuentes/ (para la imagen og y para comprobar glifos).
#   python -I -X utf8 scripts/fuentes.py
import re, time, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DEST = RAIZ / 'fuentes'; DEST.mkdir(exist_ok=True)
RAW = RAIZ / 'ref/raw/fuentes'; RAW.mkdir(parents=True, exist_ok=True)
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
CONSULTA = 'family=Mona+Sans:wdth,wght@75..125,200..900'
TTF = {'MonaSans.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/monasans/MonaSans%5Bwdth,wght%5D.ttf'}


def pedir(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


css = ['/* Letra autoalojada (scripts/fuentes.py). Mona Sans, SIL Open Font License 1.1. Subconjuntos latin y latin-ext. */']
hoja = pedir('https://fonts.googleapis.com/css2?' + CONSULTA + '&display=swap').decode('utf-8')
for sub, bloque in re.findall(r'/\* ([a-z-]+) \*/\s*(@font-face \{.*?\})', hoja, re.S):
    if sub not in ('latin', 'latin-ext'):
        continue
    url = re.search(r'url\((https://[^)]+\.woff2)\)', bloque).group(1)
    peso = re.search(r'font-weight: ([\d ]+)', bloque).group(1).strip()
    anch = re.search(r'font-stretch: ([^;]+);', bloque)
    rango = re.search(r'unicode-range: ([^;]+);', bloque).group(1)
    f = f'mona-sans-{sub}.woff2'
    if not (DEST / f).exists():
        (DEST / f).write_bytes(pedir(url)); time.sleep(0.4)
    css.append(f'@font-face {{ font-family: "Mona Sans"; font-style: normal; font-weight: {peso}; font-stretch: {anch.group(1) if anch else "75% 125%"}; font-display: swap; src: url(../fuentes/{f}) format("woff2"); unicode-range: {rango}; }}')
    print(sub, f)
# letra de reserva con proporciones parecidas (menos salto al cargar)
css.append('@font-face { font-family: "Mona Sans reserva"; src: local("Arial"); size-adjust: 100%; ascent-override: 92%; descent-override: 24%; line-gap-override: 0%; }')
(RAIZ / 'css/fuentes.css').write_text('\n'.join(css) + '\n', encoding='utf-8')
for f, url in TTF.items():
    if not (RAW / f).exists():
        try:
            (RAW / f).write_bytes(pedir(url))
        except Exception as e:
            print('sin TTF', f, e)

from fontTools.ttLib import TTFont
NECESARIOS = '€ñÑáéíóúüÁÉÍÓÚ¡¿«»º·’°'
for f in sorted(DEST.glob('*-latin.woff2')):
    t = TTFont(f)
    cmap = t.getBestCmap()
    faltan = [c for c in NECESARIOS if ord(c) not in cmap]
    feats = sorted({fr.FeatureTag for fr in t['GSUB'].table.FeatureList.FeatureRecord}) if 'GSUB' in t else []
    print(' ', f.name, f.stat().st_size // 1024, 'KB', 'faltan: ' + ' '.join(faltan) if faltan else 'glifos bien', 'tnum' in feats and 'tnum' or 'SIN tnum', [a.axisTag for a in t['fvar'].axes] if 'fvar' in t else '')
print('→ css/fuentes.css, fuentes/*.woff2')
