'use strict';
// Contraseña olvidada: el enlace del correo deja el token detrás de la «#».
//   node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');

function abrir(pathname, hash) {
  const destino = [];
  const limpiada = [];
  const ventana = {
    URLSearchParams,
    location: { pathname, search: '', hash, replace: (u) => destino.push(u) },
    history: { replaceState: (_a, _b, u) => limpiada.push(u) },
  };
  ventana.window = ventana;
  vm.runInNewContext(leer('js/enlace-recuperacion.js'), ventana);
  return { destino, limpiada, datos: ventana.BecaMaxRecuperacion };
}
const ENLACE = '#access_token=abc&expires_in=3600&refresh_token=def&token_type=bearer&type=recovery';

test('si el enlace de recuperación acaba en la portada, lleva a la página de la contraseña nueva', () => {
  assert.deepStrictEqual(abrir('/', ENLACE).destino, ['/pages/nueva-contrasena' + ENLACE]);
});

test('en la página, el token se guarda en memoria y desaparece de la dirección', () => {
  for (const ruta of ['/pages/nueva-contrasena', '/pages/nueva-contrasena.html']) {
    const r = abrir(ruta, ENLACE);
    assert.deepStrictEqual(r.destino, []);
    assert.deepStrictEqual({ ...r.datos }, { accessToken: 'abc', refreshToken: 'def' });
    assert.deepStrictEqual(r.limpiada, [ruta]);
  }
  assert.strictEqual(abrir('/pages/nueva-contrasena', '').datos, undefined, 'abierta a mano: sin token');
  assert.strictEqual(abrir('/pages/nueva-contrasena', '#error=access_denied&error_code=otp_expired').datos, undefined);
});

test('un enlace caducado que acaba en la portada se explica en la página de acceso; lo demás no se toca', () => {
  assert.deepStrictEqual(abrir('/', '#error=access_denied&error_code=otp_expired&error_description=x').destino, ['/pages/auth?error=enlace']);
  for (const hash of ['', '#boletin', '#access_token=abc&type=signup']) assert.deepStrictEqual(abrir('/', hash).destino, [], hash);
  assert.match(leer('pages/auth.html'), /enlace: '/);
});

test('la portada y la página lo cargan ANTES que el aviso de errores, que manda la dirección a Discord', () => {
  for (const p of ['index.html', 'pages/nueva-contrasena.html']) {
    const html = leer(p);
    const i = html.indexOf('<script src="/js/enlace-recuperacion.js"></script>');
    assert.ok(i > 0, p);
    assert.ok(i < html.indexOf('error-reporter.js'), p);
  }
});

test('el aviso de errores nunca manda lo que va detrás de la «#»', () => {
  const enviados = [];
  const oyentes = {};
  const ventana = {
    location: { hostname: 'becamax.vercel.app', href: 'https://becamax.vercel.app/?q=1#access_token=secreto&type=signup' },
    navigator: { sendBeacon: (_u, b) => enviados.push(b.texto) },
    Blob: function (partes) { this.texto = partes.join(''); },
    addEventListener: (t, f) => { oyentes[t] = f; },
  };
  ventana.window = ventana;
  vm.runInNewContext(leer('js/error-reporter.js'), ventana);
  oyentes.error({ message: 'x', filename: 'a.js', lineno: 1, colno: 1 });
  assert.strictEqual(JSON.parse(enviados[0]).page, 'https://becamax.vercel.app/?q=1');
});
