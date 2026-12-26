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
  assert.doesNotMatch(leer('pages/perfil.html'), /solo te recomendaremos las que realmente puedes solicitar/);
  assert.doesNotMatch(leer('js/perfil.js'), /ahora más precisas/);
});

test('la privacidad cuenta quién recibe la IP y qué queda del registro antiguo de visitas', () => {
  const privacidad = leer('pages/legal/privacidad.html');
  assert.match(privacidad, /Upstash/);
  assert.match(privacidad, /Registro antiguo de visitas/);
  assert.doesNotMatch(privacidad, /Utilizamos Resend para enviarte/);
  assert.match(leer('pages/legal/cookies.html'), /becamax_pase_navegacion/);
});
