# Fotos de la casa → img/fotos/ en WebP y JPG a sus tamaños, NUNCA ampliadas (regla dura del encargo).
#   python -I -X utf8 scripts/fotos.py
# - Anchos: si el original mide 760 px o menos, solo su ancho real; si no, 800 y su ancho real.
# - Gradación suave y común (para que parezcan de la misma casa): se quita un tercio del tinte cálido (hacia el gris
#   medio), se recortan los extremos al 0,4 % y se levanta un poco la exposición (gamma 0,92). Color, no recorte ni
#   fondo nuevo.
# - De qué apartamento es cada foto: el que dice SU web (la carpeta de la foto en su web: amarillo, naranja, azul, rojo,
#   naranja-2) y, para las cuatro grandes y las de Turismo Asturias, lo que dice DATOS. Las que repiten la misma vista
#   que una grande (habitacion-3 del Amarillo y del Naranja, hall y habitacion-4 del Azul) no se usan: va la grande.
# - home__cycling.jpg y home__trekking.jpg son de banco de imágenes y no son de Somiedo: NO se usan.
import json
from pathlib import Path
from PIL import Image, ImageOps
import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
O = RAIZ / 'ref/origen'
DEST = RAIZ / 'img/fotos'
DEST.mkdir(parents=True, exist_ok=True)
W = 'web/apartamentos__'
F = [
    # nombre, fichero, apartamento, estancia, alt
    ('fachada-verano', 'facebook/perfil-fachada.jpg', 'casa', 'fuera', 'La casa en verano: planta baja de piedra con la puerta de madera, la galería de madera acristalada encima, el cuerpo de la izquierda pintado de azul cobalto y tres buhardillas en el tejado, con la ladera verde detrás'),
    ('fachada-nieve', 'turismo-asturias/AR0517_LagosdeSaliencia_1.jpg', 'casa', 'fuera', 'La misma fachada en invierno, con nieve en el tejado y en las peñas de detrás'),
    ('amarillo-dormitorio-grande', W + 'apartamento-2-habitacion-1-lagos-de-saliencia-somiedo.jpg', 'amarillo', 'dormitorio', 'Dormitorio del Amarillo: pared de mostaza, piedra vista encima del cabecero, colcha blanca con manta de punto y la ventana de contraventanas de madera'),
    ('amarillo-dormitorio-ta', 'turismo-asturias/AR0517_LagosdeSaliencia_3.jpg', 'amarillo', 'dormitorio', 'El dormitorio del Amarillo visto desde la puerta, con la ventana abierta al verde'),
    ('amarillo-dormitorio-2', W + 'amarillo__thumb__habitacion-2.jpg', 'amarillo', 'dormitorio', 'La cama del Amarillo junto a la pared de rayas amarillas y blancas'),
    ('amarillo-dormitorio-3', W + 'amarillo__thumb__habitacion.jpg', 'amarillo', 'dormitorio', 'Dormitorio del Amarillo con el armario de madera al lado de la cama'),
    ('amarillo-salon', W + 'amarillo__thumb__salon.jpg', 'amarillo', 'salon', 'Salón del Amarillo: sofá gris, butaca de mimbre y la chimenea negra delante de la pared de piedra'),
    ('amarillo-salon-cocina', W + 'amarillo__thumb__salon-cocina.jpg', 'amarillo', 'salon', 'El salón del Amarillo con la cocina al fondo'),
    ('amarillo-cocina', 'turismo-asturias/AR0517_LagosdeSaliencia_4.jpg', 'amarillo', 'cocina', 'La cocina del Amarillo: azulejo amarillo, placa, microondas y lavadora'),
    ('naranja-dormitorio-grande', W + 'apartamento-3-habitacion-2-lagos-de-saliencia-somiedo.jpg', 'naranja', 'dormitorio', 'Dormitorio de matrimonio del Naranja: pared naranja, cabecero de forja y la ventana de madera'),
    ('naranja-dormitorio-2', W + 'naranja__thumb__habitacion-4.jpg', 'naranja', 'dormitorio', 'La cama de matrimonio del Naranja con el armario de madera'),
    ('naranja-dormitorio-3', W + 'naranja__thumb__habitacion-5.jpg', 'naranja', 'dormitorio', 'La habitación de las dos camas individuales del Naranja'),
    ('naranja-salon', W + 'naranja__thumb__salon.jpg', 'naranja', 'salon', 'Salón del Naranja: mesa de madera, chimenea negra, sofá y una cortina larga'),
    ('naranja-cocina', W + 'naranja__thumb__cocina.jpg', 'naranja', 'cocina', 'La cocina del Naranja, blanca, con la mesa de madera y la pared de rayas naranjas y blancas'),
    ('azul-salon-grande', W + 'apartamento-4-salon-lagos-de-saliencia-somiedo.jpg', 'azul', 'salon', 'Salón del Azul: pared de rayas azules y blancas, sofá, butaca de mimbre, mesa y la cocina a la derecha'),
    ('azul-dormitorio-grande', W + 'apartamento-4-habitacion-1-lagos-de-saliencia-somiedo.jpg', 'azul', 'dormitorio', 'Dormitorio del Azul: pared azul, piedra vista bajo el techo inclinado y la ventana de madera'),
    ('azul-salon-ta', 'turismo-asturias/AR0517_LagosdeSaliencia_2.jpg', 'azul', 'salon', 'El salón del Azul con la luz de la ventana grande y las lámparas blancas'),
    ('azul-dormitorio-2', W + 'azul__thumb__habitacion.jpg', 'azul', 'dormitorio', 'El otro dormitorio del Azul, con piedra vista y rayas azules junto a la ventana'),
    ('azul-dormitorio-3', W + 'azul__thumb__habitacion-5.jpg', 'azul', 'dormitorio', 'Cama de matrimonio del Azul contra la pared de piedra'),
    ('azul-cocina', W + 'azul__thumb__salon-cocina.jpg', 'azul', 'cocina', 'La cocina del Azul, abierta al salón, con el pasillo al fondo'),
    ('rojo-salon', W + 'rojo__thumb__salon.jpg', 'rojo', 'salon', 'Salón abuhardillado del Rojo: rayas rojas y blancas, vigas de madera, sofá y butaca de mimbre'),
    ('rojo-salon-2', W + 'rojo__thumb__salon-2.jpg', 'rojo', 'salon', 'El salón del Rojo con la mesa de comer y la chimenea'),
    ('rojo-cocina', W + 'rojo__thumb__cocina.jpg', 'rojo', 'salon', 'La cocina del Rojo, en el mismo salón, con la pared roja'),
    ('rojo-dormitorio', W + 'rojo__thumb__habitacion.jpg', 'rojo', 'dormitorio', 'Dormitorio del Rojo bajo el techo inclinado, con la pared de rayas rojas y blancas'),
    ('rojo-dormitorio-2', W + 'rojo__thumb__habitacion-2.jpg', 'rojo', 'dormitorio', 'La cama de matrimonio del Rojo y el armario de madera'),
    ('naranja-buhardilla-dormitorio', W + 'naranja-2__thumb__habitacion.jpg', 'naranja-buhardilla', 'dormitorio', 'Dormitorio del Naranja abuhardillado con la pared de rayas naranjas y blancas y la ventana en el tejado'),
    ('naranja-buhardilla-dormitorio-2', W + 'naranja-2__thumb__habitacion-3.jpg', 'naranja-buhardilla', 'dormitorio', 'La cama de matrimonio del Naranja abuhardillado bajo el techo inclinado'),
    ('naranja-buhardilla-dormitorio-3', W + 'naranja-2__thumb__habitacion-4.jpg', 'naranja-buhardilla', 'dormitorio', 'Otro dormitorio del Naranja abuhardillado, con el armario de madera'),
    ('naranja-buhardilla-salon', W + 'naranja-2__thumb__hall.jpg', 'naranja-buhardilla', 'salon', 'Salón-cocina del Naranja abuhardillado bajo las vigas, con el sofá y la mesa de madera'),
    ('naranja-buhardilla-cocina', W + 'naranja-2__thumb__cocina.jpg', 'naranja-buhardilla', 'salon', 'La cocina y la chimenea del Naranja abuhardillado, con la pared naranja'),
]


def gradar(im):
    a = np.asarray(im).astype(np.float32) / 255.0
    medias = a.reshape(-1, 3).mean(0)
    gris = medias.mean()
    gan = 1 + 0.33 * (gris / np.maximum(medias, 1e-3) - 1)
    a = np.clip(a * gan, 0, 1)
    lo, hi = np.percentile(a, 0.4), np.percentile(a, 99.6)
    a = np.clip((a - lo) / max(hi - lo, 1e-3), 0, 1)
    a = a ** 0.92
    return Image.fromarray((a * 255 + 0.5).astype(np.uint8))


salida = []
for nombre, fichero, apto, estancia, alt in F:
    im = gradar(ImageOps.exif_transpose(Image.open(O / fichero)).convert('RGB'))
    w, h = im.size
    anchos = [w] if w <= 760 else [800, w]
    for a in anchos:
        r = im if a == w else im.resize((a, round(h * a / w)), Image.LANCZOS)
        base = DEST / f'{nombre}-{a}'
        r.save(base.with_suffix('.jpg'), quality=82, optimize=True, progressive=True)
        r.save(base.with_suffix('.webp'), quality=80, method=6)
    salida.append({'nombre': nombre, 'origen': fichero, 'apto': apto, 'estancia': estancia, 'alt': alt, 'ancho': w, 'alto': h, 'anchos': anchos})
    print(nombre.ljust(34), w, h, anchos)
(DEST / 'fotos.json').write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
print('→ img/fotos/ (%d fotos), img/fotos/fotos.json' % len(salida))
