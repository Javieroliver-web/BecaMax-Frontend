'use strict';
// La web llama a la API por su propio dominio: Safari (iPhone, iPad y Mac) y
// otros navegadores bloquean las cookies de otros sitios, y sin cookie no hay
// sesión. Vercel reenvía /api a la API (rewrites de vercel.json).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');
const vercel = JSON.parse(leer('vercel.json'));

function config(hostname) {
  const ctx = { window: { location: { hostname, href: `https://${hostname}/` } }, URL };
  vm.runInNewContext(`${leer('js/config.js')}\nthis.CONFIG = CONFIG;`, ctx);
  return ctx.CONFIG;
}

test('publicada, la API está en el mismo dominio que la web; en local, en el puerto 3000', () => {
  assert.strictEqual(config('becamax.vercel.app').API_URL, '/api');
  assert.strictEqual(new URL(`${config('becamax.vercel.app').BASE_URL}/api/db/x`, 'https://becamax.vercel.app/pages/a').href, 'https://becamax.vercel.app/api/db/x');
  assert.strictEqual(config('localhost').API_URL, 'http://localhost:3000/api');
});

test('vercel.json reenvía /api a la API y no guarda sus respuestas en la CDN', () => {
  assert.deepStrictEqual(vercel.rewrites, [{ source: '/api/:path*', destination: 'https://beca-max-backend.vercel.app/api/:path*' }]);
  const api = vercel.headers.find((h) => h.source === '/api/(.*)');
  assert.deepStrictEqual(api.headers, [{ key: 'x-vercel-enable-rewrite-caching', value: '0' }]);
});

test('ninguna página ni script llama directamente al dominio de la API', () => {
  const archivos = fs.readdirSync(RAIZ, { recursive: true }).map(String)
    .filter((f) => /\.(js|html)$/.test(f) && !/^(tests|node_modules|\.git)/.test(f));
  assert.deepStrictEqual(archivos.filter((f) => leer(f).includes('beca-max-backend')), []);
});
