'use strict';
// Letras y librerías salen de la propia web: ni Google Fonts ni jsDelivr se
// enteran de quién la visita, y nadie de fuera puede cambiar el código.
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');
const SUPABASE = 'js/vendor/supabase-js-2.121.0.js';
const htmls = () => fs.readdirSync(RAIZ, { recursive: true }).map((f) => String(f).replace(/\\/g, '/'))
  .filter((f) => f.endsWith('.html') && !/^(node_modules|\.git)\//.test(f));

test('ninguna página ni hoja de estilos pide nada a Google Fonts ni a jsDelivr', () => {
  for (const f of [...htmls(), 'css/styles.css', 'vercel.json']) {
    assert.doesNotMatch(leer(f), /fonts\.googleapis|fonts\.gstatic|jsdelivr|unpkg|cdnjs/, f);
  }
});

test('todas las páginas cargan la misma copia de supabase-js, y es la original', () => {
  for (const f of htmls()) {
    const html = leer(f);
    if (!html.includes('js/supabase.js')) continue;
    const src = /<script src="([^"]*vendor[^"]*)"/.exec(html)?.[1];
    assert.ok(src, `${f} no carga la librería`);
    const absoluta = src.startsWith('/') ? src.slice(1) : path.posix.join(path.posix.dirname(f), src);
    assert.strictEqual(absoluta, SUPABASE, f);
    assert.ok(html.indexOf(src) < html.indexOf('js/supabase.js'), `${f}: la librería va antes`);
  }
  const [aviso, ...codigo] = leer(SUPABASE).replace(/\r/g, '').split('\n');
  assert.match(aviso, /MIT/);
  // sha256 de dist/umd/supabase.js en el paquete 2.121.0 de npm.
  assert.strictEqual(crypto.createHash('sha256').update(codigo.join('\n')).digest('hex'), '4ec3b7e87b1e41c3b11e62ff3a5a066bb8f35cc18a9f06ea97e03ed58952b782');
});

test('los archivos de letra que pide la hoja de estilos existen', () => {
  const pedidos = [...leer('css/styles.css').matchAll(/url\(['"]?(fuentes\/[^'")]+)/g)].map((m) => m[1]);
  assert.ok(pedidos.length >= 2);
  for (const p of pedidos) assert.strictEqual(fs.readFileSync(path.join(RAIZ, 'css', p)).toString('latin1', 0, 4), 'wOF2', p);
});
