/* Genera los *.src.html de las páginas legales y el 404 con una plantilla común (receta de ../la-laguna-somiedo-web).
   Uso: node scripts/legales.mjs  (después, node construir.mjs)
   Titular: DESCONOCIDO (su web no tiene páginas legales): «[titular por confirmar]» y a PENDIENTES. Solo castellano;
   noindex en todas. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/saliencia.json'), 'utf8'));
const C = D.contacto;
const TEL = `<a href="tel:${C.telefono.tel}">${C.telefono.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const TITULAR = `<dl>
  <dt>Titular</dt><dd>${D.titular}</dd>
  <dt>NIF</dt><dd>[por confirmar]</dd>
  <dt>Domicilio</dt><dd>${D.lugar.calle}, ${D.lugar.cp} ${D.lugar.pueblo}, ${D.lugar.municipio} (${D.lugar.provincia})</dd>
  <dt>Nombre comercial</dt><dd>${D.nombre}</dd>
  <dt>Teléfono</dt><dd>${TEL}</dd>
  <dt>Correo</dt><dd>${CORREO}</dd>
  <dt>Registro de turismo</dt><dd>${D.registro} (apartamentos rurales, ${D.llaves} llaves, Principado de Asturias)</dd>
</dl>
<p class="aviso">Por confirmar con la casa antes de publicar: el nombre y el NIF de la persona o empresa titular. Esta web es una propuesta que nadie ha encargado todavía; su web actual no tiene aviso legal.</p>`;

const paginas = {
  'aviso-legal': {
    titulo: 'Aviso legal',
    cuerpo: `
<p>En cumplimiento del artículo 10 de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), estos son los datos del titular de esta web:</p>
${TITULAR}
<h2>Uso de la web</h2>
<p>Esta web informa sobre ${D.nombre}: cinco apartamentos rurales en Saliencia (Somiedo, Asturias). Los precios por noche son los que publica la casa y son orientativos: el precio, la disponibilidad y las condiciones de cada reserva los da Booking, donde se reserva.</p>
<p>El calendario de «Ver fechas» es una <b>demostración</b>: enseña cómo funcionaría un motor de reservas propio. Los días ocupados son de ejemplo y no reserva nada. «Seguir en Booking» abre la ficha del apartamento en booking.com con las fechas elegidas; la reserva existe cuando Booking la confirma.</p>
<h2>Propiedad intelectual</h2>
<p>Los textos son de esta web y de la casa. El logotipo es de ${D.nombre}. Las fotos de la casa y de los apartamentos son las que publican su web, su página de Facebook y Turismo Asturias.</p>
<p class="aviso">Por confirmar con la casa: el uso de sus fotos y de su logotipo.</p>
<p>El relieve, las cotas y la foto aérea salen del Instituto Geográfico Nacional (MDT y PNOA): «© Instituto Geográfico Nacional», CC BY 4.0. Las carreteras, las sendas, los lagos y los sitios son de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL, <a href="https://www.openstreetmap.org/copyright">openstreetmap.org/copyright</a>), con el enrutador OSRM. La parcela de la casa, de la Dirección General del Catastro. Los finales de etapa de La Vuelta, de lavuelta.es.</p>
<p>La letra Mona Sans se usa con su licencia libre (SIL Open Font License) y va alojada en esta misma web. Los iconos son de Phosphor Icons (licencia MIT).</p>
<h2>Responsabilidad</h2>
<p>Los enlaces a otras webs (Booking, el mapa de Google, Facebook, Google Maps) llevan a servicios de terceros con sus propias condiciones. Los tiempos por carretera son orientativos y no cuentan el tráfico, las paradas ni el estado de la carretera en invierno.</p>
<h2>Ley aplicable</h2>
<p>Estas condiciones se rigen por la ley española.</p>`,
  },
  privacidad: {
    titulo: 'Política de privacidad',
    cuerpo: `
<h2>Responsable</h2>
${TITULAR}
<h2>Qué datos tratamos y para qué</h2>
<p>Los que nos das al escribirnos o al llamarnos: nombre, teléfono, correo, las fechas, cuántos venís y lo que quieras contarnos. Los usamos para contestarte y gestionar tu reserva.</p>
<p>Al alojarte, la ley obliga a registrar los datos de los viajeros y comunicarlos a las autoridades (Real Decreto 933/2021).</p>
<h2>El calendario de la web</h2>
<p>El calendario no pide, no guarda ni envía ningún dato tuyo: funciona en tu navegador. «Pedirlo por correo» abre tu programa de correo con las fechas escritas, y lo envías tú. «Seguir en Booking» abre booking.com; los datos de la reserva y del pago los recoge Booking, con su propia política de privacidad.</p>
<h2>Base legal y plazos</h2>
<p>La base es tu consentimiento al escribirnos, la gestión de la reserva que pides y, para el registro de viajeros, una obligación legal. Los datos se guardan mientras dura la relación y, después, el tiempo que exige la ley.</p>
<h2>Con quién se comparten</h2>
<p>Con nadie, salvo lo que obliga la ley (el registro de viajeros).</p>
<h2>Tus derechos</h2>
<p>Puedes pedir el acceso, la rectificación, la supresión, la oposición, la limitación o la portabilidad de tus datos escribiendo a ${CORREO} o llamando al ${TEL}. Si crees que no se han respetado, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es">aepd.es</a>).</p>
<h2>Lo que guarda esta web en tu navegador</h2>
<p>Una sola cosa: <code>saliencia-cookies</code> en el almacenamiento local, para recordar que ya has visto el aviso de cookies. Más detalles en <a href="cookies.html">cookies</a>.</p>`,
  },
  cookies: {
    titulo: 'Política de cookies',
    cuerpo: `
<p>Esta web no usa cookies propias de análisis ni de publicidad.</p>
<h2>Lo que se guarda en tu navegador</h2>
<ul>
  <li><b>saliencia-cookies</b> (almacenamiento local): recuerda que has visto el aviso, para no enseñártelo en cada visita. Es técnica y no caduca sola; puedes borrarla desde tu navegador.</li>
</ul>
<h2>Servicios de terceros</h2>
<ul>
  <li><b>Google Maps</b>: el mapa de «Cómo llegar» solo se carga si pulsas «Ver el mapa». A partir de ese momento, Google puede poner sus cookies. «La ruta en Google Maps» abre Google Maps en otra pestaña.</li>
  <li><b>Booking</b>: «Reservar este en Booking» y «Seguir en Booking» abren booking.com en otra pestaña, con sus propias cookies.</li>
  <li><b>Facebook</b>: el enlace abre Facebook; hasta que lo pulsas, no se carga nada suyo.</li>
</ul>
<h2>Las letras, los dibujos, los mapas y el 3D</h2>
<p>La letra, las bandas de colores, el calendario, las distancias y la escena en 3D se sirven desde esta misma web y se dibujan en tu navegador: no ponen cookies ni llaman a otros servidores.</p>
<p>Puedes volver a ver el aviso desde «Preferencias de cookies», en el pie de la página.</p>`,
  },
  accesibilidad: {
    titulo: 'Declaración de accesibilidad',
    cuerpo: `
<p>El titular se compromete a que esta web sea accesible conforme a la norma UNE-EN 301 549 (nivel AA de las WCAG 2.1).</p>
<h2>Situación de cumplimiento</h2>
<p class="aviso">Por completar tras la revisión de accesibilidad previa a la publicación.</p>
<p>La web se ha construido para poder usarse entera con el teclado y con lector de pantalla: contrastes de al menos 4,5:1 en el texto (comprobados también sobre el color de cada apartamento), foco visible, textos alternativos en las fotos, las cinco bandas de la portada, el calendario y la lista de sitios con flechas, y animaciones que se quitan si tu sistema pide reducir el movimiento (las bandas se quedan quietas, como enlaces). El color de cada apartamento nunca es la única pista: siempre va su nombre. El 3D es un apoyo: la información está también en el texto.</p>
<h2>Contenido de terceros</h2>
<p>El mapa de Google y Booking no dependen de esta web: su accesibilidad es la de sus servicios.</p>
<h2>Contacto</h2>
<p>Si encuentras una barrera, llama al ${TEL} o escribe a ${CORREO}. Te daremos la información en un formato accesible.</p>`,
  },
};

const cabeza = (titulo) => `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo} · Lagos de Saliencia</title>
<link rel="stylesheet" href="css/fuentes.css">
<link rel="stylesheet" href="css/base.css">
<link rel="stylesheet" href="css/legal.css">
<link rel="icon" href="marca/favicon.svg" type="image/svg+xml">
<link rel="icon" href="marca/favicon-32.png" sizes="32x32" type="image/png">
</head>`;
const BANDAS = `<ol class="legal-bandas" aria-hidden="true">${D.apartamentos.map((a) => `<li data-color="${a.id === 'azul' ? 'azul-apto' : a.id}"${a.rayas ? ' data-rayas' : ''}${a.abuhardillado ? ' data-buhardilla' : ''}></li>`).join('')}</ol>`;
const MARCA = `<a class="legal-marca" href="./" aria-label="Lagos de Saliencia, a la portada">Lagos de Saliencia</a>`;

for (const [nombre, p] of Object.entries(paginas)) {
  fs.writeFileSync(path.join(RAIZ, `${nombre}.src.html`), `${cabeza(p.titulo)}
<body>
<header class="legal-cab cobalto">
  <div class="env">
    ${MARCA}
    <a class="volver" href="./">Volver a la portada</a>
  </div>
  ${BANDAS}
</header>
<main class="legal">
  <div class="env">
    <h1>${p.titulo}</h1>
${p.cuerpo}
  </div>
</main>
<footer class="legal-pie">
  <div class="env">
    <a href="aviso-legal.html">Aviso legal</a>
    <a href="privacidad.html">Privacidad</a>
    <a href="cookies.html">Cookies</a>
    <a href="accesibilidad.html">Accesibilidad</a>
  </div>
</footer>
</body>
</html>
`);
  console.log(`${nombre}.src.html`);
}
// el 404: las cinco bandas en reposo y un hueco donde iría la sexta (esa página no existe)
fs.writeFileSync(path.join(RAIZ, '404.src.html'), `${cabeza('Página no encontrada')}
<body class="no-hay cobalto">
  <main class="no">
    <ol class="no__bandas" aria-hidden="true">${D.apartamentos.map((a) => `<li data-color="${a.id === 'azul' ? 'azul-apto' : a.id}"${a.rayas ? ' data-rayas' : ''}${a.abuhardillado ? ' data-buhardilla' : ''}></li>`).join('')}<li class="no__hueco"></li></ol>
    <h1>Este color no está en la casa</h1>
    <p>La página que buscas no existe o ha cambiado de sitio. Los cinco apartamentos siguen en Saliencia, cada uno de su color.</p>
    <p><a class="btn btn--blanco" href="./">Volver a la portada</a> <a class="btn btn--linea" href="./#apartamentos">Ver los apartamentos</a></p>
  </main>
</body>
</html>
`);
console.log('404.src.html');
