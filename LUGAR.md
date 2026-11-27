# Lugar 3D · «De casa a los lagos»

## Avance (agente Lugar 3D)

Actualizado: 2026-11-27, al terminar. Todo el encargo de Lugar 3D está hecho; sin commit (lo hace el chat principal).

**Hecho**
- La casa → `data/lugar-casa.json` (Catastro `C00301200QH37C`, 43,088234, −6,143194, 1.097 m). Script `scripts/lugar-casa.py`;
  prueba a ojo en `ref/raw/lugar-casa-orto.jpg`.
- La ruta → `data/lugar-ruta.json` (carretera 7,6 km + senda 4,0 km; La Vuelta con fuentes). Script `scripts/lugar-ruta.py`.
- La escena → `data/lugar-escena.json` e `img/lugar/` (31 ficheros, 4,9 MB). Script `scripts/lugar-datos.py`.
- El módulo: `js/lugar.js` (plan B, API y escena 3D en un solo fichero), `css/lugar.css`, `vendor/three-0.160.0.module.min.js`.
- La prueba: `scripts/lugar-prueba.mjs` + `scripts/lugar-prueba.html`. Última pasada: **109 bien, 0 mal**.

**A medias**: nada.

**Siguiente paso**: que Álvaro mire el 3D pintado en su Chrome (ver «Qué mirar») y corregir lo que vea.

**Procesos en marcha**: ninguno mío (puerto 8966 libre; el navegador de la prueba se cerró).

## Para Web: las cifras (ya están; úsalas tal cual)

Todo sale de `data/lugar-ruta.json` y `data/lugar-casa.json`. **Las mismas cifras en toda la web**: si escribes una,
cópiala de aquí o léela del JSON.

| Qué | Cifra | Campo |
|---|---|---|
| La casa | 43,088234, −6,143194 · **1.097 m** · Catastro `C00301200QH37C` | `lugar-casa.json` |
| De la casa al Alto de La Farrapona (carretera SD-2) | **7,6 km** · **15 min** en coche (OSRM) | `farrapona.km`, `farrapona.minutosCoche` |
| Cota del alto | **1.708 m** (el MDT05 y el `ele` de OSM coinciden) | `farrapona.cota` |
| Desnivel de la subida | **+610 m** (de 1.098 m en la carretera junto a la casa a 1.708) | `farrapona.desnivel` |
| Pendiente media | **8,0 %** | `farrapona.pendiente_media` |
| Pendiente máxima | **9,5 %** el kilómetro más duro (desde el km 3,5); **10,7 %** en 200 m (km 4,3) | `farrapona.pendiente_max`, `pendiente_max_200m` |
| Perfil por km | 3,7 · 7,6 · 9,0 · 9,0 · 9,2 · 8,8 · 9,0 · 8,0 % | `farrapona.porKm` |
| Senda del alto a los cuatro lagos (PR-AS 15) | **4,0 km** · **+154 m / −202 m** · **1 h 20 min** solo ida (MIDE); se vuelve por el mismo camino | `senda` |
| Todo (casa → último lago) | **11,6 km** | `kmTotal` |

**Los lagos, en el orden en que se pasan desde el alto** (el ENCARGO los nombra al revés; el orden real de la senda es
este, y el 3D va así):

| # | Lago (nombre de OSM) | Agua (MDT05) | Superficie | km desde la casa |
|---|---|---|---|---|
| 1 | Lago de La Cueva | 1.566 m | 6,65 ha | 9,0 |
| 2 | Lago Almagrera o La Mina | 1.710 m | 0,63 ha | 10,0 |
| 3 | Lago Cerveriz | 1.645 m | 6,59 ha | 11,2 |
| 4 | Lago Calabazosa o Negro | 1.634 m | 15,59 ha | 11,6 (fin) |

**La Vuelta en La Farrapona** (llegadas en lo alto, cada una con su fuente; `farrapona.vuelta`): **2011** Rein Taaramäe
(etapa 14, Astorga; Cycling Weekly) · **2014** Alberto Contador (etapa 16, San Martín del Rey Aurelio; Cyclingnews) ·
**2020** David Gaudu (etapa 11, Villaviciosa; lavuelta.es) · **2025** Marc Soler (etapa 14, Avilés; lavuelta.es). No se
afirma que sean todas, ni se ha comprobado por qué vertiente subió cada etapa (la de Somiedo pasa por Saliencia).
Escríbelo como «la meta de La Vuelta en 2011, 2014, 2020 y 2025», sin «siempre» ni «todas».

Cuidado con dos cosas:
- **La cota de la casa (1.097) y la de la salida de la subida (1.098)** son dos puntos distintos (el centro de la casa
  y la carretera a 18 m). El desnivel (+610 m) es el de la carretera.
- **El km de cada lago** es el punto de la senda que más se le acerca (entre 14 y 54 m de la orilla). El PR no baja a
  la orilla de La Cueva ni de La Mina: pasa por encima.

## La casa (`data/lugar-casa.json`)

**Es la parcela `C00301200QH37C` del Catastro, «LG Saliencia 12(A)»** (su «La Torre s/n» es el barrio; el Catastro numera
por el lugar). Cómo se ha comprobado:

1. **Catastro, uso**: de los 149 edificios en 490 × 490 m alrededor del GPS de Turismo Asturias (43,0881539, −6,1432806),
   uno a uno con `Consulta_DNPRC`, solo dos tienen uso «Ocio y Hostelería». Uno es el **Albergue de Saliencia** (LG
   Saliencia 23; el nodo del albergue de OSM cae encima). El otro es esta casa.
2. **Catastro, ficha**: reforma de **2007**; **399 m²**: semisótano (almacén, 101 m²), baja (hotelero, 108), primera
   (hotelero, 112) y **bajo cubierta (hotelero, 76: los dos abuhardillados)**. Cuadra con cinco apartamentos en tres plantas.
3. **Catastro, planta** (`BuildingPart`): cuerpo de **13 × 7 m** con una banda de ~1,2 m en voladizo en la fachada
   **suroeste** (la galería) con dos «dientes» de una planta más (las buhardillas sobre ella). La fachada mira al **216°**.
4. **El GPS de Turismo Asturias cae a 11 m, en la plaza, delante de esa fachada** (no en otra casa).
5. **Ortofoto PNOA z19** (`ref/raw/lugar-casa-orto.jpg`, con los contornos del Catastro encima): tejado de teja con las
   marcas de buhardillas y chimeneas; la plaza delante; la ladera caliza al noreste, detrás (como en la foto de Facebook).
6. **El hórreo**: delante a la derecha de la fachada en las dos fotos; ahí el Catastro tiene `C00309600QH37C`, almacén de
   27 m² de una planta (1945), con tejado cuadrado a cuatro aguas en la ortofoto. **Que sea el hórreo es deducción**, no dato
   del Catastro (`probable: true` en el JSON).

Cota: **1.097 m** (MDT05 en el centro de la planta). El nodo «Saliencia» de OSM dice `ele=1120` (es el pueblo).

## Qué hace el 3D

Recorrido con el scroll (escenario `position: sticky` en una pista de 720 vh; 600 en pantallas ≤ 820 px), sin GSAP ni
secuestro del scroll. **«Saltar el recorrido»** es lo primero que encuentra el teclado; **«Ver el mapa»** pasa al plan B.

| Scroll | Cámara |
|---|---|
| 0 – 7 % | **La casa**: en la plaza, a 23 m de la fachada de la galería y a 1,7 m del suelo (la vista de sus fotos, con el hórreo delante a la derecha); se eleva hacia el raíl |
| 7 – 95 % | **La carretera** (km 0 → 7,6): 430 m por detrás y ~240 m por encima, mirando 500 m por delante, para ver las revueltas. **El alto**: el scroll se detiene un poco y el contador dice «meta de La Vuelta en 2011, 2014, 2020 y 2025». **La senda** (7,6 → 11,6): 170 m por detrás y ~85 m por encima; cada km de senda gasta el doble de scroll que uno de carretera, con una parada en cada lago, cuya orilla se dibuja al llegar |
| 95 – 100 % | **El final**: baja a la orilla del Lago Calabazosa o Negro, donde acaba la senda, mirando lago adentro |

- **La casa** (`construirCasa` en `js/lugar.js`): planta del Catastro (largo, fondo, orientación) y alzado de sus fotos:
  planta baja de sillarejo gris con la puerta, dos ventanas y la escalera de piedra; el pilar de piedra bajo la galería;
  **la galería de madera** en voladizo (faldón de tabla, cuatro cuerpos de 6 × 3 cuarterones blancos, tabla arriba); **el
  cuerpo azul** (los 3 m de la izquierda vista de frente, de arriba abajo, `#224DAE`, el azul medido al sol) con tres
  ventanas y su tejadillo; **tejado de teja** a dos aguas que cubre la galería; **dos buhardillas azules** en el faldón
  delantero (la tercera es la del cuerpo azul); **dos chimeneas de piedra**; aleros de canto claro. **Las alturas (3,3 m la
  baja, alero a 7 m, cuerpo azul a 9 m), la pendiente (30°) y el reparto de huecos son a ojo de las fotos.** Sin ventanas
  encendidas de noche (no se inventan).
- **El hórreo**: cuatro pegollos con sus muelas, caja de madera y tejado de teja a cuatro aguas, sobre la planta de
  `C00309600QH37C`.
- **El pueblo**: los 199 cuerpos del Catastro alrededor, extruidos con su número de plantas y el tejado del color que
  tienen en la ortofoto.
- **Relieve** a escala real: MDT05 a 20 m en una caja de 7,7 × 7,6 km (40 m en ligera, móvil o calidad baja), el pueblo a
  4 m y un anillo MDT25 a 200 m de 36 × 36 km con falda en el borde. ~400.000 triángulos en escritorio, ~178.000 en ligera.
- **Ortofoto PNOA**: base a 3,8 m/px (7,5 en ligera), **20 bloques de 1 km a ~1 m/px** junto a la ruta que se piden de dos
  en dos al acercarse la cámara (no en ligera), el pueblo a 0,23 m/px.
- **La luz**: sol y luna de ahora (`Saliencia.ahora()`, con `?fecha=` y `?hora=`), color del cielo según la altura del
  sol, disco del sol, luna con su fase, estrellas. El suelo, en colores de vértices: N·L × **la sombra que echa el
  relieve** (marcha por las alturas en el navegador, por tandas de 8 ms, solo cuando cambia el sol; en el pueblo entran los
  edificios). Casas y lagos: Lambert con el sol y el cielo. Sin mapa de sombras.
- **Los lagos, sin reflejo** (es el recurso de La Laguna): cada uno es su contorno de OSM a la cota de su agua, **del color
  que tiene en la ortofoto** (mediana dentro del contorno) con la luz de ahora; al llegar a cada uno se dibuja su orilla.
  **El de La Mina sale casi seco en la ortofoto** (pardo, `#968b6b`): se pinta así; en el mapa, con orilla a trazos.
- **La ruta** es una cinta sobre la malla (no es su ancho real: carretera 12 m, senda 5 m, para verla desde el aire): lo
  andado en `--acento`, lo que falta en `--texto` a trazos; una marca en el punto en que vamos.
- **El contador**: km grande («4,2 km de 11,6»), cota y **pendiente de la carretera en ±100 m** («· 9,2 %»; en la senda,
  «· a pie») y el hito o «Subiendo · Siguiente: Carbonedo, a 0,4 km». En cada lago: «Lago Cerveriz · agua a 1.645 m ·
  6,6 ha». Abajo, **el perfil entero en pequeño**, que se rellena con lo andado, con la raya del alto y botones (casa,
  alto y los cuatro lagos). Rótulos de los hitos sobre el relieve (5 a la vez, 3 en móvil; solo si el relieve no los tapa).

### Plan B (en el mismo hueco)

**El mapa a tinta y el perfil de la subida.** Seis cifras (7,6 km · +610 m · 8,0 % · 9,5 % · 4,0 km · 1 h 20 min); el mapa
con **curvas de nivel** cada 25 m (maestras cada 100) y el sombreado del relieve como máscaras que pinta la CSS en
`--texto`, **la sombra que echan ahora las montañas** (de noche, velo), la carretera (trazo lleno), la senda (a trazos),
los cuatro lagos con su color y los hitos con rótulos que se colocan solos sin pisarse; **el perfil como los de La
Vuelta**, un bloque por kilómetro con su pendiente escrita y más intenso cuanto más empina, y la senda aparte; debajo,
«Meta de La Vuelta en lo alto: 2011 (Rein Taaramäe), …», **cada año enlazado a su fuente**; **una regla «Recorre la ruta»**
(con teclado; también se arrastra sobre el perfil): «km 4,4 · 1.427 m · 10,7 % · en Carbonedo»; y la lista de hitos.

| Caso | Qué se ve |
|---|---|
| Escritorio con WebGL2 | el 3D desde el principio; mientras carga, el mapa compacto dentro del escenario |
| Móvil (≤ 820 px o puntero grueso) o ahorro de datos | plan B + botón **«Ver el recorrido en 3D · descarga unos 1,5 MB»** (Three.js y las imágenes no se piden hasta pulsar); al pulsar, versión ligera |
| `prefers-reduced-motion`, `movimiento: false`, `densidad: 'sobria'`, sin WebGL2, `?sin-webgl` | plan B, sin botón |
| `navigator.webdriver` (Playwright) | plan B; `?lugar=3d` lo fuerza (solo para pruebas; nunca con WebGL de verdad) |
| Falla la carga o se pierde el contexto | vuelve solo al plan B (sin ofrecer el 3D otra vez) |
| Fallan los datos | se repone el respaldo de Web |

### Calidad

Niveles 3 → 0 (DPR 1,5 / 1 / 0,85 / 0,7). Empieza en 3 (en ligera y móvil, en 1). Media de 45 cuadros **con el scroll en
marcha**: si pasa de 31 ms, un escalón abajo; en el 1, el relieve pasa a 40 m. Se pinta solo cuando algo cambia; fuera de
pantalla no pinta. `?fps` enseña fps, calidad, DPR, triángulos, altura de la cámara, km y sol. Sin `transmission`, sin
`RectAreaLight`, sin bloom, **sin ningún `ShaderMaterial` propio**, colores en sRGB (`'#hex'`).

## Para Web (cómo montarlo)

1. **Cargar** (ya está en `partes/cabeza.html` e `index.src.html`): `css/lugar.css` y `js/lugar.js` con `defer`, después de
   `js/ahora.js`. **Three.js no lo cargas tú**: `lugar.js` hace `import()` de `vendor/three-0.160.0.module.min.js` (copia
   propia de Three.js r160, MIT, 655 KB) solo cuando va a enseñar el 3D. Sin CDN ni import map. La escena va dentro del
   mismo `lugar.js`: no hay más JS.
2. **Montar**: `Saliencia.lugar.montar(el, { movimiento, densidad, webgl })` → `{ destruir(), estado(), ver3d(), verPlano(),
   irA(km), listo }`. `irA(km)` lleva el recorrido (o la regla del mapa) a ese km. `estado()` da `{ modo, km, hito,
   calidad, motivo, t3 }`. El HTML de `el` se guarda y se repone al destruir.
3. **A sangre**: el módulo ocupa todo el ancho de `[data-modulo="lugar"]` (sin padding ni ancho máximo). El mapa y los
   créditos se alinean solos con tu titular (`width: var(--env)`).
4. **Sticky**: `top: var(--lugar-arriba, var(--cabecera))`. Ningún antepasado de `[data-modulo="lugar"]` puede llevar
   `overflow` (salvo `overflow-x: clip` en `html`/`body`) ni `transform`/`filter`.
5. **Variables que lee** (las de `#lugar`): `--fondo`, `--texto`, `--texto-suave`, `--acento`, `--linea`, `--sobre-acento`,
   `--letra-titular`, `--letra-texto`, `--letra-cifras`, `--env`, `--cabecera`. No define ninguna y **no usa los cinco
   colores de apartamento**. Dentro del escenario del 3D los textos son claros fijos con velos (van sobre la imagen).
6. **Clases**: todo cuelga de `.lugar-mod` con prefijo `lugar__`.
7. **Las cifras**: arriba, «Para Web: las cifras».
8. **Privacidad**: el módulo no pide nada fuera de la web; solo hay cuatro enlaces (las fuentes de La Vuelta) que abre el
   visitante. Créditos a la vista (IGN CC BY 4.0, OSM ODbL, OSRM, Catastro): conviene repetirlos en el aviso legal.
9. **Caché**: los `fetch` de `lugar.js` llevan la misma `?v=` que `versionar.mjs` le ponga a su `<script>`; si se rehacen
   solo los datos o las imágenes, tocar `lugar.js`.
10. **Peso** (nada en el LCP): `lugar.js` 105 KB y `lugar.css` 15 KB sin minificar · plan B 363 KB · 3D ligero/móvil 1,2 MB
    · 3D escritorio 1,95 MB al enseñarse, 4,9 MB con los 20 bloques.

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/lugar-casa.py     # la casa (Catastro + PNOA) → data/lugar-casa.json, ref/raw/lugar-casa-orto.jpg
python -I -X utf8 scripts/lugar-ruta.py     # OSRM, OSM (Overpass), MDT05 → data/lugar-ruta.json
python -I -X utf8 scripts/lugar-datos.py    # alturas, ortofotos, edificios, lagos, curvas → data/lugar-escena.json, img/lugar/
node scripts/lugar-prueba.mjs               # pruebas; --sin-navegador: solo las de Node
```

`scripts/lugar-comun.py` es el utillaje (de La Laguna y Camín). User-Agent genérico `datos-mapa-script/1.0 (uso puntual)`.
Coordenadas locales en metros desde el centro de la casa: x al este, z al sur, y = cota. Alturas en PNG RGB:
`(R·256 + G) / 10 − 100` m. Caché de descargas en `ref/raw/lugar-cache/` (**89 MB**). `ref/` entero ya está en
`.gitignore`: no viajan ni la caché ni `ref/raw/lugar-casa-orto.jpg`.

| Fuente | Servicio | Uso |
|---|---|---|
| MDT05 / MDT25 IGN | WCS `servicios.idee.es/wcs-inspire/mdt` | cotas de la ruta, relieve, agua de los lagos, curvas |
| PNOA | WMTS `www.ign.es/wmts/pnoa-ma` (z11, z15, z17, z19) | suelo; color de tejados y lagos; comprobar la casa |
| Catastro | INSPIRE `wfsBU` (Building, BuildingPart), `Consulta_DNPRC` | la casa, el hórreo, el pueblo |
| OSM | Overpass (`overpass-api.de`, con espejos) | senda (PR-AS 15, relation 5373049), alto, lagos, parajes, miradores |
| OSRM | `router.project-osrm.org` (coche) | la carretera de la casa al alto, km y minutos |

**Por dónde va**: la carretera es la **SD-2 «Saliencia - Límite Provincia de León»** (OSRM: 7,594 km, 14,8 min; la suma de
su geometría, 7,587). La senda sale del nodo «Alto de la Farrapona» por el aparcamiento y la pista con `ref=PR-AS15` (way
96463396, 1 km, fuera de la relación) y sigue la relación del PR-AS 15 «Ruta de los Ḷḷagos»: 3,82 de sus 3,97 km. En cada
lago se toma **el punto del PR más cercano** (no las sendillas que bajan a la orilla), para que la senda no haga idas y
vueltas.

## Pruebas

`node scripts/lugar-prueba.mjs` (servidor propio en el **8966**, un solo Chromium **con WebGL desactivado**, 1280×800 y
390×844, escala 1; se cierra en `finally`; se niega a arrancar si hay otro `chrome-headless-shell` en marcha). Última
pasada (2026-11-27, con el código final): **109 bien, 0 mal**.

1. **Node**: sol (21-jun, 70,35°), luna, frase del cielo, la ruta por km, la pendiente, la lectura, la sombra.
2. **Datos**: el contrato de `lugar-casa.json` y `lugar-ruta.json`; km crecientes; suma de la ruta −0,12 %; **la subida
   rehecha desde la ruta publicada** (7,59 km, +610 m, 8,04 %, km más duro 9,52 %) y la senda (+155/−203 m, MIDE 81 min);
   el alto contra el `ele` de OSM (1.708 = 1.708); los cuatro lagos en orden y a < 80 m de la senda; hitos sobre la ruta
   con su cota; La Vuelta con URL y fuente; ficheros y pesos.
3. **Plan B** (escritorio y móvil): sin JS, el respaldo; el mapa, cifras, 4 lagos, 8 bloques del perfil, La Vuelta con
   enlaces, rótulos sin pisarse, sombra del 21-dic 15:30 y velo de noche, regla (también con teclado), lista, créditos,
   sin scroll horizontal, sin pedir Three.js, sin errores, `destruir()`.
4. **Escena con `WebGLRenderer` falso** (Three.js real, no pinta): monta sin NaN (398.554 triángulos, 134 llamadas, 64
   teselas, 199 edificios, la casa en 45 piezas, 4 lagos a su cota); **en p = 0 la cámara está en la plaza a 23 m de la
   casa, a 1,7 m del suelo y fuera de cualquier edificio**; en los 11 hitos, el contador da el km, la cota, la pendiente y
   el nombre del JSON, la marca está sobre la ruta, la barra en su sitio y la orilla del lago encendida; el raíl, entre 28 y
   401 m sobre el suelo; 20 bloques de ortofoto cargados por el camino; sol de junio (100 % al sol), del 21-dic 16:30
   (35 %) y noche; «Saltar el recorrido» con teclado; fuera de pantalla no pinta; «Ver el mapa»; `destruir()`; `?ligera`;
   el móvil (botón; sin pedir nada hasta pulsar; luego relieve a 40 m y ortofotos pequeñas).
5. **Three.js de verdad contra un contexto WebGL de pega** (sin GPU, no pinta): 12 programas, 24 shaders, sin errores ni
   avisos de Three.js.

**No comprobado: nada se ha pintado con WebGL.** Nadie ha visto la casa, la galería, los colores, la luz, los lagos ni los
fps. No hay GLSL propio (todo son materiales de Three.js), pero sus shaders no se han compilado.

## Qué mirar (Álvaro, en su Chrome)

`python -m http.server 8966` en la carpeta de la web y abrir **`http://localhost:8966/scripts/lugar-prueba.html?fps`**
(solo el módulo) o la página de Web.

1. **Que se pinte** y la consola sin errores. Con `?fps`: si la calidad baja sola a 1 o 0, va justo.
2. **La casa** (el principio): que se reconozca la de las fotos: piedra abajo, la galería con sus cuarterones, el cuerpo
   azul a la izquierda, las dos buhardillas azules, el hórreo delante a la derecha. Si algo sale al revés (la galería
   detrás, el azul a la derecha), una captura: el giro sale del rumbo 216° del Catastro.
3. **La subida**: que la cámara siga las revueltas sin marear ni meterse en el monte, que la cinta no flote ni se hunda y
   que la pendiente del contador tenga sentido.
4. **El alto y la senda**: la frase de La Vuelta; la senda más despacio; que cada lago se reconozca con su color y su
   orilla al llegar; La Mina, casi seca.
5. **La luz**: `?fecha=2026-12-21&hora=16:30` (sombras largas), `?hora=13:00`, `?hora=23:00` (estrellas, luna).
6. **Móvil real**: el mapa, el botón «Ver el recorrido en 3D», que el scroll no se trabe y que el contador no tape la barra.
7. Si va a menos de 5 fps: Chrome sin aceleración por hardware (`chrome://settings/system`).

## Trampas (de esta vez)

- **El GPS de Turismo Asturias sí era el bueno**, pero el pueblo está apretado (25 edificios a menos de 50 m): se
  comprobó por el uso «Ocio y Hostelería» del Catastro, no por cercanía.
- **Las teselas del MDT dependen de la caja**: al agrandarla, las cotas de la ruta cambiaron décimas (pendiente máxima
  9,4 → 9,5 %; senda +145 → +154 m). Si se cambia la caja, borrar `ref/raw/lugar-cache/mdt*.tif` y pasar los tres scripts
  en orden.
- **El PR-AS 15 no llega al alto en la relación de OSM**: el último kilómetro (la pista del aparcamiento) es una vía suelta
  con `ref=PR-AS15`. Se cuenta como PR.
- **La Cueva y La Mina quedan por debajo del PR** (46 y 54 m): si se fuerza la senda hasta su orilla, el camino más corto
  hace idas y vueltas y la cámara retrocede.
- **El WFS del Catastro con una caja de ~1 km² no respondió en minutos**; con 490 × 490 m, sí.
- **Aviso para La Laguna** (`la-laguna-somiedo-web/js/lugar/escena.js`): allí las alturas de los edificios para la sombra
  se guardan absolutas (suelo + plantas) y luego se suman a la superficie, así que entran en la marcha con ~1.200 m de más
  y ensombrecen el pueblo. Aquí van relativas al suelo. No lo he tocado.

## Pendiente

- Que Álvaro vea el 3D pintado (nadie lo ha visto).
- Las alturas de la casa, la pendiente del tejado y el número y sitio de los huecos: a ojo de dos fotos. El hórreo: probable.
- La Vuelta: no se sabe si las cuatro etapas subieron por Saliencia (la vertiente de Somiedo) ni si hay más llegadas.
- Nombres retocados respecto a OSM: «Mirador Pena la Cueva» → «Peña»; «La Mineria del Hierro…» → «Minería». Nada más.
- El Lago de La Mina sale casi seco en la ortofoto: no se dice nada de su estado en los textos.
