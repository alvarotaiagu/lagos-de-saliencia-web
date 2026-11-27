# Favicons, manifest e imagen og (1200×630).
#   python -I -X utf8 scripts/marca.py   → marca/favicon.svg, marca/*.png, marca/logo.png, manifest.json, img/og.jpg
# - El LOGO (ref/origen/web/logo.png, 60 × 45, azul #3342B4) va TAL CUAL: no se redibuja ni se vectoriza. En el favicon
#   SVG va incrustado como PNG; en los iconos grandes, ampliado con suavizado (saldrá blando hasta que llegue el logo en
#   vector: a PENDIENTES).
# - La imagen og: el concepto de la portada («Cada uno, su color»): el azul cobalto de la fachada, las cinco bandas con
#   su color (rayas donde la pared es a rayas, pendiente del tejado en las dos abuhardilladas) y el nombre en Mona Sans
#   estrecha. Sin fotos (ninguna aguanta 1200 px).
import base64, json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
(RAIZ / 'marca').mkdir(exist_ok=True)
D = json.loads((RAIZ / 'data/saliencia.json').read_text(encoding='utf-8'))
PIEDRA = '#E7E8E3'
COBALTO = '#3342B4'
PINTURA = {'amarillo': '#E3B132', 'naranja': '#D9621C', 'azul': '#243A73', 'rojo': '#C93A22', 'naranja-buhardilla': '#F2962E'}

logo = Image.open(RAIZ / 'ref/origen/web/logo.png').convert('RGBA')
logo.save(RAIZ / 'marca/logo.png')
b64 = base64.b64encode((RAIZ / 'ref/origen/web/logo.png').read_bytes()).decode()
(RAIZ / 'marca/favicon.svg').write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="' + PIEDRA + '"/>'
    '<image x="2" y="9.5" width="60" height="45" href="data:image/png;base64,' + b64 + '"/></svg>\n', encoding='utf-8')


def icono(lado, f, margen):
    im = Image.new('RGBA', (lado, lado), PIEDRA)
    w = int(lado * (1 - 2 * margen))
    h = round(w * logo.height / logo.width)
    r = logo.resize((w, h), Image.LANCZOS)
    im.alpha_composite(r, ((lado - w) // 2, (lado - h) // 2))
    im.convert('RGB').save(RAIZ / 'marca' / f)


icono(32, 'favicon-32.png', 0.03)
icono(180, 'apple-touch-icon.png', 0.14)
icono(512, 'icono-512.png', 0.16)
(RAIZ / 'manifest.json').write_text(json.dumps({
    'name': 'Lagos de Saliencia · Apartamentos rurales', 'short_name': 'Lagos de Saliencia', 'lang': 'es', 'start_url': './',
    'display': 'browser', 'background_color': COBALTO, 'theme_color': COBALTO,
    'icons': [{'src': 'marca/icono-512.png', 'sizes': '512x512', 'type': 'image/png'}, {'src': 'marca/apple-touch-icon.png', 'sizes': '180x180', 'type': 'image/png'}]},
    ensure_ascii=False, indent=1), encoding='utf-8')

# ---- og: 1200 × 630
W, H = 1200, 630
og = Image.new('RGB', (W, H), COBALTO)
d = ImageDraw.Draw(og)
x0, ancho, hueco, arriba, abajo = 712, 84, 14, 70, H
for i, a in enumerate(D['apartamentos']):
    x = x0 + i * (ancho + hueco)
    c = PINTURA[a['id']]
    alto_pend = 46 if a['abuhardillado'] else 0
    pol = [(x, arriba + alto_pend), (x + ancho, arriba), (x + ancho, abajo), (x, abajo)] if a['abuhardillado'] else [(x, arriba), (x + ancho, arriba), (x + ancho, abajo), (x, abajo)]
    d.polygon(pol, fill=c)
    if a['rayas']:
        capa = Image.new('L', (W, H), 0)
        dc = ImageDraw.Draw(capa)
        for k in range(1, 6, 2):
            dc.rectangle([x + k * ancho / 6, 0, x + (k + 1) * ancho / 6 - 1, H], fill=255)
        mascara = Image.new('L', (W, H), 0)
        ImageDraw.Draw(mascara).polygon(pol, fill=255)
        from PIL import ImageChops
        og.paste(Image.new('RGB', (W, H), '#F4F1EA'), (0, 0), ImageChops.multiply(capa, mascara))
f = RAIZ / 'ref/raw/fuentes/MonaSans.ttf'


def letra(tam, anch, peso):
    t = ImageFont.truetype(str(f), tam)
    try:
        t.set_variation_by_axes([anch, peso])
    except Exception as e:
        print('sin ejes', e)
    return t


d = ImageDraw.Draw(og)
d.text((64, 150), 'Lagos de', font=letra(118, 75, 760), fill='#FFFFFF')
d.text((64, 268), 'Saliencia', font=letra(118, 75, 760), fill='#FFFFFF')
d.text((66, 420), 'Somiedo · 3 llaves', font=letra(34, 100, 520), fill='#FFFFFF')
d.text((66, 466), 'Cinco apartamentos, cada uno de su color', font=letra(28, 100, 420), fill='#DCE1FA')
og.save(RAIZ / 'img/og.jpg', quality=86, optimize=True)
print('→ marca/favicon.svg, marca/*.png, manifest.json, img/og.jpg')
