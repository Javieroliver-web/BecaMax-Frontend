'use strict';
// Lo que la web promete tiene que ser verdad hoy.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');
const paginas = () => ['index.html', '404.html', ...fs.readdirSync(path.join(RAIZ, 'pages')).filter((f) => f.endsWith('.html')).map((f) => `pages/${f}`)];

// Las alertas por correo no salen: su remitente es de un dominio que no existe.
// Cuando haya uno verificado en Resend, se pueden volver a prometer y esta
// prueba sobra.
test('nadie promete avisos por correo mientras no salgan', () => {
  const promesa = /(alertas?|avis[a-záéíóú]*|recib[a-záéíóú]*|notific[a-záéíóú]*)\b[^.<]{0,90}\b(por|a tu|en tu) (e-?mail|correo)/i;
  for (const p of [...paginas(), 'js/app.js', 'js/dashboard.js']) {
    // La sección del boletín está oculta hasta que se encienda (CONFIG.BOLETIN_ACTIVO).
    const texto = leer(p).replace(/<section id="boletin"[\s\S]*?<\/section>/, '')
      .replace(/Los avisos por correo todavía no están en marcha\./g, '');
    assert.doesNotMatch(texto, promesa, p);
  }
});

test('la portada no presume de lo que no es', () => {
  assert.doesNotMatch(leer('index.html'), /miles de convocatorias|100% Precisión|no la verás|más avanzada/i);
});

test('el boletín no se ofrece hasta que se encienda', () => {
  assert.match(leer('js/config.js'), /BOLETIN_ACTIVO: (true|false)/);
  assert.match(leer('index.html'), /<section id="boletin"[^>]* hidden/);
  assert.match(leer('js/boletin.js'), /CONFIG\.BOLETIN_ACTIVO/);
});

test('las páginas legales cuentan lo que hay: sin Vercel Analytics, con DiceBear, y los anuncios solo si se activan', () => {
  const cookies = leer('pages/legal/cookies.html');
  const privacidad = leer('pages/legal/privacidad.html');
  for (const t of [cookies, privacidad]) {
    assert.doesNotMatch(t, /Vercel Web Analytics|IP aproximada|Mostramos anuncios|Utilizamos Google AdSense|Contamos las visitas/);
    assert.match(t, /Ahora mismo no mostramos anuncios/);
  }
  assert.match(privacidad, /DiceBear/);
});

test('nadie promete avisos ni becas filtradas por edad o renta que hoy no se dan', () => {
  assert.doesNotMatch(leer('pages/auth.html'), /Solo te avisaremos/);
  assert.match(leer('pages/auth.html'), /todavía no mandamos avisos/i);
  // La BDNS no trae la edad ni la renta: pedirlas en el perfil no serviría de nada. Solo lo ve quien ya las dio, para borrarlas.
  assert.match(leer('pages/perfil.html'), /<div class="auth-card" id="seccionRecomendacion" hidden/);
  assert.match(leer('js/perfil.js'), /seccionRecomendacion'\)\.hidden = !data\.fecha_nacimiento && data\.renta_familiar_anual == null/);
});

test('la privacidad cuenta quién recibe la IP y qué queda del registro antiguo de visitas', () => {
  const privacidad = leer('pages/legal/privacidad.html');
  assert.match(privacidad, /Upstash/);
  assert.match(privacidad, /Registro antiguo de visitas: entre el 30 de agosto y el 24 de septiembre de 2026/);
  assert.match(privacidad, /pides un correo/, 'la huella del correo también se guarda al recuperar la contraseña');
  assert.doesNotMatch(privacidad, /Utilizamos Resend para enviarte/);
  assert.match(leer('pages/legal/cookies.html'), /becamax_pase_navegacion/);
});

test('«Continuar con Google» no se ofrece hasta que se active, y los avisos de esa página se siguen viendo', () => {
  assert.match(leer('js/config.js'), /GOOGLE_ACTIVO: (true|false)/);
  const auth = leer('pages/auth.html');
  const zona = /<div class="auth-google" id="zonaGoogle" hidden>[\s\S]*?<div class="auth-divider">[\s\S]*?<\/div>\s*<\/div>/.exec(auth)?.[0];
  assert.match(zona, /id="btnGoogle"/);
  assert.match(auth, /zonaGoogle'\)\.hidden = !CONFIG\.GOOGLE_ACTIVO/);
  // Ahí sale también «ese enlace ha caducado»: no puede quedar escondido con el botón.
  assert.match(auth, /id="googleError"/);
  assert.doesNotMatch(zona, /id="googleError"/);
});
