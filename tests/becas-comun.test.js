'use strict';
// Plazos y filtros de las becas: las mismas cuentas en la portada, el panel y
// la ficha (js/becas-comun.js). Con la hora de Madrid, que es donde fallaba.
process.env.TZ = 'Europe/Madrid';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');

// Carga varios scripts juntos, como hace el navegador, con «ahora» fijado.
function cargar(archivos, { ahora = '2026-12-24T10:00:00', extra = {} } = {}) {
  const fijo = new Date(ahora).getTime();
  class Fecha extends Date { constructor(...a) { super(...(a.length ? a : [fijo])); } static now() { return fijo; } }
  const elementos = {};
  const el = (id) => (elementos[id] ??= { id, style: {}, textContent: '', innerHTML: '', checked: false, value: '', classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, parentElement: { style: {} }, parentNode: { insertBefore() {} } });
  const ctx = {
    Date: Fecha, URL, URLSearchParams, console: { info() {}, warn() {}, error() {} }, setTimeout, clearTimeout,
    CONFIG: { API_URL: '/api' }, escapeHtml: String, safeUrl: String, showToast() {}, AnalyticsAPI: { track() {} },
    document: { getElementById: el, createElement: () => ({ set textContent(v) { this.innerHTML = String(v); } }), addEventListener() {}, querySelector: () => null },
    window: { location: { pathname: '/', search: '' } }, localStorage: { getItem: () => null, setItem() {} },
    ...extra,
  };
  vm.runInNewContext(archivos.map(leer).join('\n') + '\nthis.fijarBecas = (b) => { if (typeof BECAS !== "undefined") BECAS = b; };'
    + '\nthis.filtros = () => typeof filtrosActivos !== "undefined" && filtrosActivos;', ctx);
  return Object.assign(ctx, { el });
}
const COMUN = 'js/becas-comun.js';
const beca = (id, deadline, extra = {}) => ({ id, nombre: `Beca ${id}`, entidad: 'X', tipo: 'fp', region: 'Andalucía', area: 'Cualquier área', importe: null, etiquetas: null, requisitos: [], descripcion: '', url: 'https://x.es', deadline, ...extra });

for (const [nombre, archivos] of [['portada', [COMUN, 'js/app.js']], ['panel', [COMUN, 'js/dashboard.js']]]) {
  test(`${nombre}: el último día dice «Último día» y al siguiente la beca está cerrada`, () => {
    const dia = (ahora) => { const c = cargar(archivos, { ahora }); const d = c.diasRestantes('2026-12-24'); return [d, c.urgencia(d), c.urgenciaLabel(c.urgencia(d), d)]; };
    assert.deepStrictEqual(dia('2026-12-23T09:00:00'), [1, 'urgente', '1d restantes']);
    assert.deepStrictEqual(dia('2026-12-24T00:10:00'), [0, 'urgente', 'Último día']);
    assert.deepStrictEqual(dia('2026-12-24T23:50:00'), [0, 'urgente', 'Último día']);
    assert.deepStrictEqual(dia('2026-12-25T00:10:00'), [-1, 'cerrada', 'Cerrada']);
  });
}

test('los días cuentan bien aunque haya un cambio de hora por medio, y sin plazo claro es cerrada', () => {
  assert.strictEqual(cargar([COMUN], { ahora: '2026-10-24T20:00:00' }).diasRestantes('2026-10-26'), 2);
  assert.strictEqual(cargar([COMUN], { ahora: '2027-03-27T01:00:00' }).diasRestantes('2027-03-29'), 2);
  const c = cargar([COMUN]);
  assert.ok(c.diasRestantes(null) < 0 && c.diasRestantes('mañana') < 0);
  assert.strictEqual(c.formatFecha('2026-12-24'), '24 dic 2026');
});

test('la fecha del plazo es la misma aunque el visitante esté en América', () => {
  const { execFileSync } = require('node:child_process');
  const codigo = `${leer(COMUN)};console.log(formatFecha('2026-12-24'))`;
  assert.strictEqual(execFileSync(process.execPath, ['-e', codigo], { env: { ...process.env, TZ: 'America/Bogota' } }).toString().trim(), '24 dic 2026');
});

test('panel: solo cuenta las abiertas que encajan con TODOS los filtros de la alerta', () => {
  const c = cargar([COMUN, 'js/dashboard.js']);
  c.fijarBecas([beca(1, '2026-03-01'), beca(2, '2027-01-10', { nombre: 'Beca de música' }), beca(3, '2027-01-10', { edad_max: 18 }), beca(4, '2027-06-01')]);
  assert.strictEqual(c.contarCoincidencias({}), 3);
  assert.strictEqual(c.contarCoincidencias({ busqueda: 'algo que no existe' }), 0);
  assert.strictEqual(c.contarCoincidencias({ busqueda: 'MÚSICA' }), 1);
  assert.strictEqual(c.contarCoincidencias({ edad: 25 }), 2);
  assert.strictEqual(c.contarCoincidencias({ plazo: 'disponible' }), 1);
  c.renderBecasRecomendadas([{ activo: true, filtros: { busqueda: 'música' } }]);
  assert.match(c.el('becasRecomendadas').innerHTML, /Beca de música/);
  assert.doesNotMatch(c.el('becasRecomendadas').innerHTML, /Beca 4/);
});

test('portada: enseña las abiertas por defecto, primero la que antes cierra, y «Limpiar» vuelve a eso', async () => {
  const pedidas = [];
  const becas = [beca(1, '2026-03-01'), beca(2, '2027-06-01'), beca(3, '2026-12-28'), beca(4, '2026-11-01')];
  const c = cargar([COMUN, 'js/app.js'], { extra: { fetch: async (u) => { pedidas.push(u); return { ok: true, json: async () => ({ data: becas, meta: { fuente: 'supabase' } }) }; } } });
  await c.cargarBecas();
  assert.match(pedidas[0], /plazo=abiertas/);
  assert.match(leer('index.html'), /id="filtroSoloAbiertas" checked/);
  const orden = (html) => [...html.matchAll(/card-nombre font-heading">Beca (\d)/g)].map((m) => Number(m[1]));
  assert.deepStrictEqual(orden(c.el('becasGrid').innerHTML), [3, 2]);
  c.filtros().plazo = '';
  c.renderGrid();
  assert.deepStrictEqual(orden(c.el('becasGrid').innerHTML), [3, 2, 4, 1], 'las cerradas, al final y de la más reciente a la más vieja');
});

test('portada: sin becas abiertas lo dice y explica cómo ver las cerradas; con la lista de reserva, avisa', async () => {
  const responder = (fuente) => ({ fetch: async () => ({ ok: true, json: async () => ({ data: [], meta: { fuente } }) }) });
  const bien = cargar([COMUN, 'js/app.js'], { extra: responder('supabase') });
  await bien.cargarBecas();
  assert.match(bien.el('becasGrid').innerHTML, /No hay becas abiertas/);
  assert.strictEqual(bien.el('avisoReserva').hidden, true);
  const caida = cargar([COMUN, 'js/app.js'], { extra: responder('estatico') });
  await caida.cargarBecas();
  assert.strictEqual(caida.el('avisoReserva').hidden, false);
  const sinApi = cargar([COMUN, 'js/app.js'], { extra: { fetch: async () => { throw new Error('sin red'); }, BECAS_ESTATICAS: [beca(1, '2026-03-01')] } });
  await sinApi.cargarBecas();
  assert.strictEqual(sinApi.el('avisoReserva').hidden, false);
  assert.strictEqual(sinApi.el('statTotal').textContent, 0);
});

test('embudo: abrir la portada no cuenta como búsqueda, aunque venga marcado «solo abiertas»', async () => {
  const pasos = [];
  const c = cargar([COMUN, 'js/app.js'], { extra: { AnalyticsAPI: { track: (e) => pasos.push(e) }, fetch: async () => ({ ok: true, json: async () => ({ data: [], meta: {} }) }) } });
  await c.cargarBecas();
  assert.deepStrictEqual(pasos, []);
  c.filtros().tipo = 'fp';
  await c.cargarBecas();
  assert.deepStrictEqual(pasos, ['busqueda']);
});

test('panel: pide las becas antes que las alertas, y aparte las abiertas', async () => {
  const pasos = [];
  const c = cargar([COMUN, 'js/dashboard.js'], { extra: {
    fetch: async (u) => { await new Promise((ok) => setTimeout(ok, 20)); pasos.push(u); return { ok: true, json: async () => ({ data: u.includes('abiertas') ? [beca(1, '2027-01-01')] : [beca(1, '2027-01-01'), beca(2, '2026-01-01')] }) }; },
    AuthAPI: { getSession: async () => ({ data: { session: { user: { id: 'ana' } } } }) },
    supabaseClient: { from: () => ({ select: () => ({ eq: () => ({ order: async () => ({ data: [{ id: 'a', nombre: 'A', activo: true, filtros: {} }] }) }) }) }) },
  } });
  await c.cargarBecasYAlertas();
  assert.strictEqual(pasos.length, 2);
  assert.match(c.el('alertasList').innerHTML, /1 beca coincide ahora/);
});

test('favoritos que ya no están en la lista: se dice, en vez de cargar para siempre', async () => {
  const c = cargar([COMUN, 'js/dashboard.js', 'js/favorites.js'], { extra: {
    supabaseClient: { from: () => ({ select: () => ({ eq: () => { const r = Promise.resolve({ data: [{ beca_id: '9' }] }); r.order = () => r; return r; } }) }) },
  } });
  c.fijarBecas([beca(1, '2027-01-01')]);
  await c.initFavorites('ana');
  await c.renderFavoritosSection('becasFavoritos');
  assert.match(c.el('becasFavoritos').innerHTML, /ya no está/);
  assert.doesNotMatch(c.el('becasFavoritos').innerHTML, /Cargando/);
});

test('cada página que usa las cuentas comunes las carga antes', () => {
  for (const [p, despues] of [['index.html', 'js/app.js'], ['pages/dashboard.html', '../js/dashboard.js'], ['pages/beca-detalle.html', 'function textoPlazo']]) {
    const html = leer(p);
    const i = html.indexOf('js/becas-comun.js"');
    assert.ok(i > 0 && i < html.indexOf(despues), p);
  }
});

test('los plazos salen bien aunque el navegador escriba «en-CA» con barras (iOS 17.0 a 17.3)', () => {
  class FormatoRaro extends Intl.DateTimeFormat {
    constructor(idioma, opciones) { super(idioma === 'en-CA' ? 'en-US' : idioma, opciones); }
  }
  const c = cargar([COMUN], { ahora: '2026-12-24T10:00:00', extra: { Intl: { DateTimeFormat: FormatoRaro } } });
  assert.strictEqual(c.hoyEnEspana(), '2026-12-24');
  assert.strictEqual(c.diasRestantes('2026-12-31'), 7);
});

test('la cifra de financiación solo cuenta las abiertas, y se esconde si ninguna dice su importe', () => {
  const c = cargar([COMUN, 'js/app.js'], { ahora: '2026-12-24T10:00:00' });
  const importe = (max) => ({ importe: { min: 1, max } });
  c.fijarBecas([beca(1, '2026-06-01', importe(30000)), beca(2, '2027-01-15')]);
  c.actualizarStats();
  assert.strictEqual(c.el('statFinanciacion').parentElement.hidden, true, 'la de 30.000 € está cerrada');
  c.fijarBecas([beca(1, '2026-06-01', importe(30000)), beca(2, '2027-01-15', importe(6000))]);
  c.actualizarStats();
  assert.strictEqual(c.el('statFinanciacion').parentElement.hidden, false);
  assert.match(c.el('statFinanciacion').textContent, /^6\.?000 €$/);
});

// Una API falsa: `paginas` son las becas de cada página; un Error en una página la hace fallar.
const apiPorPaginas = (paginas, pedidas = []) => async (u) => {
  pedidas.push(u);
  const n = Number(new URL(u, 'https://x.es').searchParams.get('page') || 1);
  if (paginas[n - 1] instanceof Error) throw paginas[n - 1];
  return { ok: true, json: async () => ({ data: paginas[n - 1], meta: { fuente: 'supabase', pages: paginas.length } }) };
};

test('con más de 100 becas se piden todas las páginas, en la portada y en el panel', async () => {
  const paginas = [[beca(1, '2027-01-01'), beca(2, '2027-01-02')], [beca(3, '2027-01-03')], [beca(4, '2027-01-04')]];
  const portada = cargar([COMUN, 'js/app.js'], { extra: { fetch: apiPorPaginas(paginas) } });
  await portada.cargarBecas();
  assert.strictEqual(portada.el('statTotal').textContent, 4);
  const panel = cargar([COMUN, 'js/dashboard.js'], { extra: { fetch: apiPorPaginas(paginas) } });
  await panel.cargarBecasDesdeAPI();
  assert.strictEqual(panel.contarCoincidencias({}), 4);
});

test('si falla una página que no es la primera, se enseñan las demás; y con una sola página no se pide otra', async () => {
  const c = cargar([COMUN, 'js/app.js'], { extra: { fetch: apiPorPaginas([[beca(1, '2027-01-01')], new Error('corte'), [beca(3, '2027-01-03')]]) } });
  await c.cargarBecas();
  assert.strictEqual(c.el('statTotal').textContent, 2);
  assert.strictEqual(c.el('avisoReserva').hidden, true);
  const pedidas = [];
  await cargar([COMUN, 'js/app.js'], { extra: { fetch: apiPorPaginas([[beca(1, '2027-01-01')]], pedidas) } }).cargarBecas();
  assert.strictEqual(pedidas.length, 1);
});

test('portada: una respuesta que llega tarde no pisa a la del último filtro', async () => {
  const c = cargar([COMUN, 'js/app.js'], { extra: { fetch: async (u) => {
    const lenta = !u.includes('tipo=fp');
    await new Promise((ok) => setTimeout(ok, lenta ? 40 : 5));
    return { ok: true, json: async () => ({ data: lenta ? [beca(1, '2027-01-01'), beca(2, '2027-01-01')] : [beca(3, '2027-01-01')], meta: { pages: 1 } }) };
  } } });
  const primera = c.cargarBecas();
  c.filtros().tipo = 'fp';
  await Promise.all([primera, c.cargarBecas()]);
  assert.strictEqual(c.el('statTotal').textContent, 1);
});

test('ficha: «no existe» solo si la API lo dice; con la base caída, la de reserva avisando o «prueba luego»', async () => {
  const reserva = [beca(5, '2027-01-01')];
  const con = (fetch) => cargar([COMUN], { extra: { fetch } });
  const responde = (status, cuerpo = {}) => con(async () => ({ ok: status === 200, status, json: async () => cuerpo }));
  const plano = async (c, id) => JSON.parse(JSON.stringify(await c.buscarBeca('/api', id, reserva)));
  const buena = beca(5, '2027-02-02');
  assert.deepStrictEqual(await plano(responde(200, { status: 'success', data: buena, meta: { fuente: 'supabase' } }), '5'), { beca: buena, esReserva: false });
  assert.deepStrictEqual(await plano(responde(200, { status: 'success', data: buena, meta: { fuente: 'estatico' } }), '5'), { beca: buena, esReserva: true });
  assert.deepStrictEqual(await plano(responde(404), '5'), { error: 'no-existe' }, 'no se inventa con la de reserva');
  assert.deepStrictEqual(await plano(responde(503), '99'), { error: 'caida' });
  assert.deepStrictEqual(await plano(responde(500), '5'), { beca: reserva[0], esReserva: true });
  assert.deepStrictEqual(await plano(con(async () => { throw new Error('sin red'); }), '99'), { error: 'caida' });
});
