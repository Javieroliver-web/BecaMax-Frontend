'use strict';
// Los anuncios de Google se piden solo con permiso de Marketing y solo para los huecos que se ven. Con el hueco
// escondido, cada visita que aceptaba las cookies daba dos errores (avisos de Discord del 26/12/2026).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');

/** Una visita con las cookies ya elegidas. `anchos`: lo que mide cada hueco de anuncio de la página (0 = escondido). */
function visita({ marketing, anchos }) {
  const huecos = anchos.map((offsetWidth) => ({ offsetWidth, dataset: {} }));
  const descargas = [];
  const miradores = [];
  class ResizeObserver {
    constructor(avisar) { this.avisar = avisar; this.mirados = new Set(); miradores.push(this); }
    // El de verdad avisa una primera vez al empezar a mirar, aunque el hueco mida 0.
    observe(h) { this.mirados.add(h); this.avisar([{ target: h }]); }
    unobserve(h) { this.mirados.delete(h); }
  }
  const document = {
    querySelector: () => huecos[0] || null,
    querySelectorAll: (sel) => huecos.filter((h) => !(sel.includes('[data-pedido]') && h.dataset.pedido)),
    getElementById: (id) => descargas.find((s) => s.id === id) || null,
    createElement: () => ({ setAttribute() {} }),
    head: { appendChild: (s) => descargas.push(s) },
  };
  const codigo = leer('js/cookies.js');
  const version = /VERSION: '([^']+)'/.exec(codigo)[1];
  const elegido = JSON.stringify({ marketing, version, fecha: new Date().toISOString() });
  const window = { document, ResizeObserver, location: { hostname: 'becamax.vercel.app' } };
  const sitio = { window, document, ResizeObserver, localStorage: { getItem: () => elegido, setItem() {}, removeItem() {} } };
  vm.runInNewContext(codigo, sitio);
  /** El navegador avisa a quien mire un hueco en cuanto deja de medir 0. */
  const pintar = () => miradores.forEach((m) => {
    const vistos = [...m.mirados].filter((h) => h.offsetWidth).map((target) => ({ target }));
    if (vistos.length) m.avisar(vistos);
  });
  pintar();
  return { huecos, descargas, pintar, consentimiento: window.BecaMaxConsent, pedidos: () => (window.adsbygoogle || []).length };
}

test('con el hueco escondido no se pide nada a Google, aunque se acepten todas las cookies', () => {
  const v = visita({ marketing: true, anchos: [0] });
  assert.strictEqual(v.descargas.length, 0);
  assert.strictEqual(v.pedidos(), 0);
});

test('con el hueco a la vista se pide un anuncio, y uno solo aunque se vuelvan a aceptar las cookies', () => {
  const v = visita({ marketing: true, anchos: [728] });
  assert.strictEqual(v.descargas.length, 1);
  assert.match(v.descargas[0].src, /^https:\/\/pagead2\.googlesyndication\.com\//);
  assert.strictEqual(v.pedidos(), 1);
  v.consentimiento.unlockAds();
  v.pintar();
  assert.strictEqual(v.descargas.length, 1);
  assert.strictEqual(v.pedidos(), 1);
});

test('si el hueco aparece más tarde, como en la ficha de una beca, se pide entonces', () => {
  const v = visita({ marketing: true, anchos: [0] });
  v.huecos[0].offsetWidth = 300;
  v.pintar();
  assert.strictEqual(v.descargas.length, 1);
  assert.strictEqual(v.pedidos(), 1);
});

test('sin permiso de Marketing no se pide ningún anuncio', () => {
  const v = visita({ marketing: false, anchos: [728] });
  assert.strictEqual(v.descargas.length, 0);
  assert.strictEqual(v.pedidos(), 0);
});

test('ninguna página pide el anuncio por su cuenta: eso lo hace cookies.js', () => {
  const htmls = fs.readdirSync(RAIZ, { recursive: true }).map(String).filter((f) => f.endsWith('.html') && !/node_modules/.test(f));
  assert.ok(htmls.length > 10);
  for (const f of htmls) assert.doesNotMatch(leer(f), /adsbygoogle[^;\n]*\.push\(/, f);
});

/** Una visita con bloqueador de anuncios. `activados`: si la página tiene algún hueco de anuncio sin esconder. */
function visitaConBloqueador({ activados }) {
  const avisos = [];
  let revisar;
  const hueco = { closest: (sel) => (sel === '[aria-hidden="true"]' && !activados ? {} : null) };
  const document = {
    body: { appendChild: (e) => { if (e.id === 'adblock-overlay') avisos.push(e); }, contains: () => false },
    createElement: () => ({ style: {}, setAttribute() {}, classList: { add() {} } }),
    getElementById: () => (avisos.length ? { addEventListener() {} } : null),
    querySelectorAll: () => [hueco],
  };
  vm.runInNewContext(leer('js/adblock.js'), { document, window: {}, setTimeout: (f) => { revisar = f; } });
  revisar();
  return avisos.length;
}

test('sin anuncios activados, a quien lleva bloqueador no se le pide que lo quite', () => {
  assert.strictEqual(visitaConBloqueador({ activados: false }), 0);
});

test('el día que haya anuncios, el aviso del bloqueador vuelve a salir', () => {
  assert.strictEqual(visitaConBloqueador({ activados: true }), 1);
});

test('los huecos de las páginas llevan aria-hidden, que es lo que mira el aviso del bloqueador, y su comentario lo dice', () => {
  for (const p of ['index.html', 'pages/dashboard.html', 'pages/beca-detalle.html']) {
    const html = leer(p);
    assert.match(html, /class="[^"]*ad-container"[^>]*display:none[^>]*aria-hidden="true">\s*(?:<[^>]*>\s*)*<ins class="adsbygoogle/, p);
    assert.match(html, /Quitar el "display:none"\s+y el "aria-hidden"/, p);
  }
});

test('la tarjeta de financiación empieza escondida: si no, la portada da un salto al cargar', () => {
  assert.match(leer('index.html'), /<div class="stat"[^>]* hidden>\s*<div class="stat-value font-heading" id="statFinanciacion"/);
});
