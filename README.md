# Lagos de Saliencia · «Cada uno, su color»

Propuesta de web para **Lagos de Saliencia** (La Torre s/n, 33840 Saliencia, Somiedo, Asturias; registro AR0517,
3 llaves): una casa de piedra con galería de madera y un cuerpo pintado de azul cobalto, con cinco apartamentos rurales
**cada uno pintado de su color**. No la han encargado. Una sola página (`index.html`) más legales y 404. **En local, sin
publicar y sin commits.** `noindex, nofollow` en todas las páginas. Solo castellano.

Encargo: `ENCARGO.md`. Datos: `ref/DATOS-SALIENCIA.md` → `data/saliencia.json` (lo que no está ahí, en
[`PENDIENTES.md`](PENDIENTES.md)). El 3D («De casa a los lagos»), la casa comprobada sobre el Catastro y el camino a
los lagos son del agente Lugar 3D: sus notas, en [`LUGAR.md`](LUGAR.md).

## El concepto: «Cada uno, su color»

**Las paredes de sus apartamentos hechas portada.** Su marca es el azul cobalto de la fachada (y del logo); dentro,
cada apartamento está pintado de un color, y en tres de ellos con rayas verticales. La web es eso: el azul de la
fachada y, encima, cinco bandas, una por apartamento.

- **Portada** (`js/portada.js`): sobre el cobalto, «Lagos de Saliencia» en grande y cinco bandas verticales con su
  color. Donde la pared de verdad es a rayas, la banda lleva sus rayas; los dos abuhardillados, el borde de arriba en
  la pendiente del tejado.
  - **Ratón**: la banda que tienes debajo se abre (las otras ceden sitio y se quedan con el nombre en vertical) y se
    convierte en la ficha del apartamento: nombre, personas, dormitorios, camas, precio por noche, «abuhardillado» si
    lo es y **una foto suya enmarcada como una ventana de la galería** (madera y cuarterones blancos), a su tamaño o
    menor. «Ver el apartamento» baja a su ficha; «Ver fechas» abre el simulador con ese apartamento elegido.
  - **Dedo**: tocar abre o cierra; arrastrar en horizontal recorre las cinco; en vertical, la página baja
    (`touch-action: pan-y`). En el móvil las bandas van apiladas en horizontal y la abierta ocupa casi todo el bloque
    (las demás, de 34 px, se siguen tocando).
  - **Teclado**: las cinco son botones (`aria-expanded`); flechas para moverse, Intro para abrir, Escape para cerrar,
    Tab entra en la ficha abierta.
  - **Sin JS o con movimiento reducido**: cinco enlaces quietos, con su nombre, personas y precio.
- **Al bajar (versión «Color»)**, las cinco bandas se estrechan hasta quedarse como **un muestrario de cinco colores**:
  a la derecha en el ordenador, abajo en fila en el móvil. Acompaña a «La casa» y a los apartamentos, marca el que se
  ve (crece y dice su nombre) y cada color lleva a su apartamento. Cuando se acaban los apartamentos, se va con ellos.
  Es una capa fija con cinco cajas; un rAF por fotograma de scroll mueve su posición y tamaño. Empieza a formarse cuando
  las bandas ya se han visto enteras (en el móvil quedan más abajo).
- **El color de cada apartamento es solo suyo**: su banda, su ficha (fondo entero de su color, con el texto que mejor se
  lee según APCA), su índice, su chip del simulador y su calendario. El resto es azul, piedra y madera.
- **El pie lo cierra** (§5 bis): las cinco bandas otra vez, juntas y en reposo, sobre el azul de la fachada.

Lectura de diseño (`design-taste-frontend`): web de alojamiento rural para parejas y familias que deciden y reservan;
lenguaje de bloques de color sobre el azul de su marca; diales **7 / 5 / 3**. Un tema claro (piedra), con tres tramos de
cobalto (portada, «La casa», pie) y uno de noche (el 3D). Todo recto (radio 0), como las bandas y las rayas. Sin GSAP ni
Lenis. Sin modo oscuro del sistema: el color es el concepto.

### La letra (autoalojada en `fuentes/`, SIL OFL; `scripts/fuentes.py`)

**Mona Sans**, una sola familia con eje de anchura: **estrecha (75 %) y gruesa** en titulares, nombres y cifras, como las
rayas verticales de sus paredes; **anchura normal** en el texto. Cifras tabulares. Tiene €, ñ, tildes y « ». Sin serif.

### Los colores (`css/base.css`; `node scripts/paleta.mjs`: todas las parejas llegan)

| Uso | Color |
|---|---|
| Azul cobalto (marca, fondo de portada, «La casa» y pie): el del logo, `#3342B4` (texto blanco 8,1:1). La fachada mide `#132A84` a la sombra y `#224DAE` al sol | `#3342B4` · hondo `#26338F` |
| Piedra (fondo) / tramo alterno / fichas | `#E7E8E3` · `#DADBD5` · `#F4F4F1` |
| Tinta / secundario | `#0E1633` · `#464C60` |
| Madera de la galería (marcos de ventana, gimnasio) · blanco de los cuarterones | `#7A4A2A` · `#F4F1EA` |
| Noche (el 3D) | fondo `#0C1230`, texto `#EEF0F8`, enlaces `#AFBDFF` |

Los cinco, **aclarados al color de pintura que se ve** (DATOS los mide oscuros por la luz de las fotos) y su pareja de
texto elegida con APCA:

| Apartamento | Medido | Pintura (banda) | Fondo de su ficha | Texto |
|---|---|---|---|---|
| Amarillo | `#A67C20` | `#E3B132` | `#E3B132` | tinta (Lc 64) |
| Naranja | `#89440D` | `#D9621C` | `#AF4B16` (un punto más hondo para llevar texto blanco) | blanco (Lc 82) |
| Azul | `#2D3D56` | `#243A73` | `#243A73` | blanco |
| Rojo | `#87240D` | `#C93A22` | `#B2321C` | blanco |
| Naranja abuhardillado | `#74431E` | `#F2962E` | `#F2962E` | tinta |

Ningún texto se apaga con opacidad: se apaga con color.

## Las secciones

1. **Portada** «Cada uno, su color» (arriba).
2. **La casa**, sobre el azul: la fachada de verano a su tamaño (720 px) y la de invierno encima, más pequeña; 3 llaves,
   abierta todo el año, Parque Natural y Reserva de la Biosfera; y sus materiales como un muestrario (piedra, madera,
   azul cobalto, teja).
3. **Los cinco apartamentos**: cada ficha con el fondo de su color y la pared (lisa o a rayas) en el borde izquierdo;
   cifras grandes (personas, dormitorios, camas, € la noche), sus camas exactas, «abuhardillado» si lo es, la foto
   grande donde la hay, **galería por estancias** (índice que marca la que se ve, fotos sin marcos a la misma altura) y
   «Reservar este en Booking» (su `#room_`) y «Ver fechas». Tres composiciones: foto grande a la izquierda (Amarillo,
   Azul), a la derecha (Naranja) y la abuhardillada, con el borde de arriba en pendiente (Rojo, Naranja abuhardillado).
   Arriba, un índice pegajoso con los cinco (es el que queda sin el muestrario: versión sobria y movimiento reducido).
4. **Lo que comparten**: sauna (cobalto, grande), gimnasio (madera) y terraza, y «en cada apartamento» con iconos.
   Sin fotos: no las hay (a pendientes).
5. **De casa a los lagos** (`#lugar`, Lugar 3D). Texto de la Web con las cifras de `data/lugar-ruta.json`: 7,6 km de
   carretera hasta 1.708 m, 610 m de subida al 8,0 %; meta de La Vuelta en 2011, 2014, 2020 y 2025 (fuentes en
   `ref/raw/vuelta-fuente.txt` y en el JSON de Lugar); 4,0 km y 1 h 20 min a pie por los cuatro lagos, en el orden en que
   se pasan. Respaldo de la Web: el perfil real del camino con sus hitos.
6. **Desde la casa** (`js/distancias.js`): **el tiempo como bandas**. «Tengo 30 min / 1 hora / medio día» o el
   deslizador fijan cuánto coche tienes (de ida); cada sitio es una banda tan larga como lo que se tarda, en azul si te da
   tiempo y rayada si no. Al elegir uno, su ficha: minutos, km, carreteras y «La ruta en Google Maps». Catorce sitios.
   Sin JS, la tabla. **A pie y en bici** va dentro: los lagos, el Lago del Valle, el Real Camín de la Mesa (GR 101 en OSM),
   las brañas y La Farrapona en bici (cifras de Lugar).
7. **Ver fechas** (`js/reserva.js`): el **simulador**, marcado como demostración con la frase del encargo. Los cinco
   con su color, calendario de dos meses con ocupados de ejemplo (fijos por apartamento), personas hasta el máximo de
   cada uno, total con el precio de su web, estancia mínima de 2 noches marcada como supuesto, **«Seguir en Booking»**
   (`?checkin=…&checkout=…&group_adults=…&no_rooms=1&group_children=0#room_<id>`) y «Pedirlo por correo» (mailto con las
   fechas). Al lado, teléfono y correo para pedirlo directo.
8. **Cómo llegar**: sus indicaciones desde Asturias y desde Madrid reescritas, con tiempos de OSRM (Madrid, **por el
   puerto de Somiedo** como dicen ellos: OSRM sin ese paso manda por La Farrapona y Torrestío); contacto y Google Maps
   solo al pulsar. Pie con el logo tal cual (60 px), AR0517 y las cinco bandas.

Legales (`scripts/legales.mjs`) con «[titular por confirmar]». 404 «Este color no está en la casa» (las cinco bandas y
un hueco).

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/fuentes.py   # Mona Sans → fuentes/ y css/fuentes.css (y el TTF a ref/raw/fuentes/)
python -I -X utf8 scripts/fotos.py     # img/fotos/ (WebP y JPG a su ancho real; 800 y real las grandes) + fotos.json
python -I -X utf8 scripts/marca.py     # favicons (el logo tal cual), manifest e img/og.jpg (el concepto, sin fotos)
node scripts/iconos.mjs                # Phosphor «light» (MIT) → partes/iconos.html
node scripts/distancias-buscar.mjs     # búsqueda de los sitios en OSM (solo para fijar sus ids)
node scripts/distancias-rutas.mjs      # OSRM desde la casa de data/lugar-casa.json → data/distancias.json
node scripts/legales.mjs               # *.src.html de las legales y el 404
node scripts/paleta.mjs                # contraste WCAG + APCA (sale con 1 si algo no llega)
node construir.mjs                     # partes + datos → *.html; versionar.mjs pone ?v=<huella>
node verificar.mjs                     # Playwright, puerto 8965 (PUERTO=… si está ocupado)
```

- **Las fotos**: cada una con el apartamento que dice su web (la carpeta donde la tiene). Las cuatro grandes (1182 px)
  y las de Turismo Asturias, con lo que dice DATOS. Las que repiten la vista de una grande no se usan. Gradación suave y
  común (un tercio del tinte cálido fuera, gamma 0,92). `home__cycling` y `home__trekking` (banco de imágenes): fuera.
  **Ninguna foto se ve por encima de su tamaño**: cada `<img>` lleva su ancho real en `--nat` y el CSS no la deja pasar
  de ahí (lo comprueba `verificar.mjs` en toda la página, a 1280 y 390, y en el visor).
- **Distancias: solo OSRM y OSM.** El Ecomuseo de Somiedo no está en OSM: se mide hasta Veigas y así se dice.
- **Si Lugar cambia sus JSON**: `node scripts/distancias-rutas.mjs && node construir.mjs` (la casa y La Farrapona salen
  de ahí: las mismas cifras en toda la web).

## Módulos y contrato con Lugar 3D

| Módulo | Agente | Hueco | Ficheros |
|---|---|---|---|
| `portada` | Web | `.portada__bandas[data-modulo="portada"]` (respaldo: cinco enlaces) | `js/portada.js` |
| `lugar` | Lugar 3D | `#lugar [data-modulo="lugar"]` (respaldo: el perfil del camino) | `js/lugar.js`, `css/lugar.css`, `img/lugar/`, `data/lugar*.json` |
| `distancias` | Web | `[data-modulo="distancias"]` (respaldo: la tabla) | `js/distancias.js` |
| `reserva` | Web | `[data-modulo="reserva"]` (respaldo: cinco enlaces a Booking) | `js/reserva.js` |

`Saliencia.<mod>.montar(el, { movimiento, densidad, webgl })` → `{ destruir() }`. `main.js` monta la portada al cargar y
el resto al acercarse (900 px); si un módulo falla, vuelve su respaldo. `js/ahora.js` va el primero:
`Saliencia.ahora()` con `?fecha=` y `?hora=`. Eventos: `saliencia:resize` (resizes de verdad, no la barra del móvil),
`saliencia:densidad` y `saliencia:apto` (el apartamento que se ve). La Web no carga Three.js. Puerto de la Web: **8965**.

## Mando de densidades (solo con `?revision`)

`index.html?revision` enseña «Versión: **Color** / **Sobria**» abajo a la izquierda (se aparta mientras está el aviso de
cookies). Sin `?revision` no existe. No guarda nada en el navegador (va en la dirección: `&densidad=sobria`).

- **Color** (cargada): el muestrario que se forma al bajar y las fichas con el fondo entero de su color.
- **Sobria**: las bandas de la portada se quedan (con su gesto), pero sin muestrario; las fichas, sobre piedra, con su
  color solo en la pared de la izquierda (más ancha); y **añade** la tabla «Los cinco, de un vistazo».

### Receta de borrado (antes de enseñársela al cliente como web suya)

1. `partes/cabeza.html`: borrar desde `// MANDO DE MAQUETA` hasta `// fin del MANDO DE MAQUETA`.
2. `partes/pie.html`: borrar desde `<!-- MANDO DE MAQUETA` hasta `<!-- fin del MANDO DE MAQUETA -->`.
3. `js/main.js`: borrar el bloque `/* ============ 11. MANDO DE MAQUETA` … `/* fin del MANDO DE MAQUETA */`.
4. `css/estilos.css`: borrar desde `/* ============ MANDO DE MAQUETA` hasta `/* fin del MANDO DE MAQUETA */`.
5. `node construir.mjs && node verificar.mjs` (el bloque 1 comprueba esta receta sobre copias en memoria).

## Nivel (§5 bis) y «no repetir» (§3 bis)

- **Fórmula rota**: sin cortina, sin pila sticky, sin marquesina, sin cursor propio, sin letra a letra, sin botones
  magnéticos, sin GSAP ni Lenis. **Pieza propia**: las cinco bandas de sus paredes que se abren en la ficha de cada
  apartamento y, al bajar, se quedan de muestrario-índice.
- **Gesto táctil del hero**: tocar abre, arrastrar en horizontal recorre las cinco, en vertical baja la página (probado
  con toques reales por CDP, bloque 12).
- **El objeto se completa en el pie**: las cinco bandas juntas, en reposo.
- **Foco con la forma del motivo**: recto, como una muestra de pintura, con la banda gruesa a la izquierda.
- **Menú §5 bis**: ninguna opción (en webs reales es opcional). El dato real que hay (sus precios, OSRM, el MDT) no
  cambia en vivo.

`node ../plantillas-negocios-web/scripts/repeticion.mjs ../lagos-de-saliencia-web` (2026-11-27): en las últimas diez
webs no domina ninguna pieza; «lagos-de-saliencia-web usa: ninguna del kit» → **Repite 0 de las dominantes (tope 2).**

## Rendimiento

Medido el 2026-11-27 en `verificar.mjs` (bloque 11: 412×915, escala 1, CPU ×4, 4G lenta 1,6 Mb/s y 150 ms, 3D
vacío, con movimiento): **LCP 2,40 s** (el titular de la portada, que espera a la letra), **CLS 0**, **ninguna tarea
larga** al cargar. **INP sin medir.** Va justo de los 2,5 s: si hiciera falta, quitar `latin-ext` del precargado no
ayuda (ya solo se precarga `latin`); lo siguiente sería subconjuntar Mona Sans a lo que usa la página.
- **El muestrario**: con la CPU ×4, cada paso de scroll tarda dos fotogramas (mediana 33 ms, p90 34 ms: lo que marca el
  refresco, no el trabajo). Solo cambia posición y tamaño de cinco cajas; no hay bucle: se pinta en el rAF del scroll y
  para cuando no hay scroll. Sin canvas ni WebGL en la parte de la Web, así que no hay DPR que topar ni calidad que bajar.
- Las fichas de la portada (y sus cinco fotos) no se construyen hasta el primer gesto sobre las bandas.
- `index.html` pesa unos 110 KB (16 de iconos en línea); las fotos van en WebP con JPG de respaldo, perezosas salvo la
  fachada.

## Verificación

`node verificar.mjs` (2026-11-27, puerto 8965, una pasada completa): **158 bien, 0 mal**
(`ref/raw/verificar-final.log`). Doce bloques: archivos, textos, fotos y contrato; portada quieta a cuatro tamaños;
la casa, las fichas, la galería y el visor (cada foto abre la suya, ninguna ampliada en toda la página a 1280 y 390);
mapa y cookies; el hueco del 3D (sin pintar WebGL: `js/lugar.js` y `css/lugar.css` se sirven vacíos); «Desde la casa»
(los tres atajos, el deslizador y los catorce sitios); el simulador (apartamento elegido desde su ficha, total, URL de
Booking, mínimo de noches, máximo de personas); móvil (menú y barra del navegador); sin JS, legales y 404; foco y mando;
rendimiento; y, con movimiento, el gesto con ratón, teclado y dedo, el muestrario al bajar (escritorio y móvil), el pie y
la recarga. Antes, por bloques, salieron cuatro fallos y se arreglaron: el índice de la galería no marcaba la última
estancia, el muestrario fijo con margen negativo no se iba al acabarse los apartamentos (ahora es fijo y se desplaza
con ellos), el «scale» del color marcado multiplicaba su posición (ahora se mueve con `translate`) y en el móvil el
muestrario se formaba antes de que se vieran las bandas (ahora empieza cuando ya se han visto enteras).

## Qué mirar en Chrome

**Nadie ha visto la web pintada**: las pruebas miden comportamiento, no aspecto (sin capturas, por las reglas del PC).
Lo único mirado a ojo: la imagen og (`img/og.jpg`, sin navegador) y las fotos con su gradación.

1. **La portada**: que el titular y las cinco bandas respiren a 1280×800 y a 1440×900; que las rayas se lean como
   pared y no como código de barras (`--r: 14px` en `css/estilos.css`); la pendiente de las dos abuhardilladas.
2. **El gesto**: pasar el ratón por las cinco y salir; la ficha abierta (¿la ventana de madera con los cuarterones queda
   bonita o tapa la foto? `.ventana::after`); en el móvil, tocar y arrastrar en horizontal.
3. **El muestrario** al bajar: que la transición de bandas a muestrario se lea como «se estrechan» y no como un salto;
   el nombre del apartamento que sale junto al color marcado; en el móvil, la fila de abajo.
4. **Las fichas**: los cinco fondos enteros de color (¿demasiado? la sobria es la alternativa), la galería por
   estancias y el visor.
5. **Desde la casa**: «Tengo 30 min / 1 hora / medio día» y el deslizador.
6. **Ver fechas**: elegir fechas en dos apartamentos y pulsar «Seguir en Booking» una vez (no se ha abierto Booking).
7. `?revision` → **Sobria**. Y el **foco** con Tab.

## Decisiones tomadas (y por qué)

- **El Rojo lleva rayas en su banda**: sus fotos enseñan rayas rojas y blancas en el dormitorio y el salón (DATOS decía
  «lisa con piedra vista»). Se cambia con `rayas` en `data/saliencia.json`. El Naranja se queda liso (sus dormitorios son
  lisos con piedra; solo la cocina tiene rayas).
- **El orden de los lagos** es el de la senda (de Lugar): La Cueva, Almagrera o La Mina, Cerveriz, Calabazosa o Negro.
- **Cómo llegar desde Madrid, por su camino**: OSRM con el puerto de Somiedo de paso obligado (sin él, va por La
  Farrapona y Torrestío).
- **«Medio día» = hasta 1 h 30 de coche de ida** (dicho en la página).
- **Sin WhatsApp, sin reseñas, sin control de paleta** (la marca es el azul de su fachada y su logo; el PLIEGO lo pide en
  plantillas ficticias), **sin modo oscuro del sistema**.
- **Sin fotos de paisaje de Wikimedia**: el paisaje lo ponen el 3D y su plan B.
