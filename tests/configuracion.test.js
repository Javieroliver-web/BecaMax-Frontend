'use strict';
// Configuración: lo que se elige aquí tiene que hacer algo de verdad.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');

function abrir({ guardado = {}, respuestas = {} } = {}) {
  const almacen = new Map(Object.entries(guardado));
  const elementos = {};
  const el = (id) => (elementos[id] ??= {
    id, hidden: true, disabled: false, textContent: '', value: '', style: {}, oyentes: {},
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener(t, f) { this.oyentes[t] = f; },
  });
  const r = { almacen, el, avisos: [], pedidas: [], bd: [], destino: [] };
  const consulta = (tabla) => {
    const q = { tabla, filtros: {} };
    q.update = (campos) => { q.campos = campos; return q; };
    q.eq = (c, v) => { q.filtros[c] = v; return q; };
    q.then = (ok) => { r.bd.push({ tabla, campos: q.campos, filtros: q.filtros }); return Promise.resolve({ error: respuestas.bd || null }).then(ok); };
    return q;
  };
  const ctx = {
    console: { error() {} }, setTimeout: (f) => f(), URL,
    localStorage: { getItem: (k) => almacen.get(k) ?? null, setItem: (k, v) => almacen.set(k, String(v)), removeItem: (k) => almacen.delete(k) },
    document: { getElementById: el, body: el('body'), addEventListener: (_t, f) => { r.listo = f; } },
    window: { location: { set href(v) { r.destino.push(v); } } },
    CONFIG: { API_URL: '/api' }, ICON_SUN: '', ICON_MOON: '',
    showToast: (texto, tipo) => r.avisos.push([tipo, texto]),
    requireAuth: async () => ({ user: { id: 'id-de-ana' } }),
    AuthAPI: {
      getSession: async () => ({ data: { session: { user: { id: 'id-de-ana' } } } }),
      signOut: async () => { r.pedidas.push('signOut'); },
      borrarCuenta: async () => { r.pedidas.push('borrarCuenta'); return respuestas.borrar || { data: {}, error: null }; },
    },
    supabaseClient: { from: consulta, rpc: async (n) => { r.pedidas.push(n); return { error: null }; } },
  };
  vm.runInNewContext(`${leer('js/configuracion.js')}\nthis.api = { pausarAlertas: typeof pausarAlertas === 'function' && pausarAlertas, ejecutarEliminacionCuenta };`, ctx);
  return Object.assign(r, ctx.api);
}

test('ya no hay ajustes de correo que solo se guardan en el navegador', () => {
  const html = leer('pages/configuracion.html');
  assert.doesNotMatch(html, /toggleCorreos|confFrecuencia/);
  assert.doesNotMatch(leer('js/configuracion.js'), /setItem\('becamax_(correos|frecuencia)'/);
  assert.match(html, /href="dashboard\.html"/, 'lleva al panel, donde las alertas sí se apagan');
});

test('«Pausar todas mis alertas» las pausa en la base de datos, solo las propias', async () => {
  const p = abrir({ guardado: { becamax_frecuencia: 'nunca' } });
  await p.pausarAlertas();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(p.bd)), [{ tabla: 'filtros_guardados', campos: { activo: false }, filtros: { user_id: 'id-de-ana' } }]);
  assert.strictEqual(p.avisos[0][0], 'success');
  assert.ok(!p.almacen.has('becamax_frecuencia'), 'el ajuste viejo ya está cumplido');
});

test('si no se pueden pausar, se dice; no se da por hecho', async () => {
  const p = abrir({ guardado: { becamax_correos: 'false' }, respuestas: { bd: { message: 'caída' } } });
  await p.pausarAlertas();
  assert.strictEqual(p.avisos[0][0], 'error');
  assert.ok(p.almacen.has('becamax_correos'));
});

test('a quien había apagado los correos aquí se le cuenta que no llegó a aplicarse', async () => {
  for (const [guardado, visible] of [[{ becamax_correos: 'false' }, true], [{ becamax_frecuencia: 'nunca' }, true], [{ becamax_correos: 'true', becamax_frecuencia: 'diario' }, false], [{}, false]]) {
    const p = abrir({ guardado });
    await p.listo();
    assert.strictEqual(!p.el('avisoAjusteAntiguo').hidden, visible, JSON.stringify(guardado));
  }
});

test('eliminar la cuenta usa la ruta que borra también la foto y el boletín', async () => {
  const p = abrir({ guardado: { becamax_favorites: '["1"]' } });
  await p.ejecutarEliminacionCuenta();
  assert.deepStrictEqual(p.pedidas, ['borrarCuenta']);
  assert.ok(!p.almacen.has('becamax_favorites'));
  assert.deepStrictEqual(p.destino, ['../index.html']);
});

test('con la API antigua (404) se sigue pudiendo eliminar la cuenta; con otro fallo no se repite por otro lado', async () => {
  const vieja = abrir({ respuestas: { borrar: { data: null, error: { message: 'Ruta no encontrada', status: 404 } } } });
  await vieja.ejecutarEliminacionCuenta();
  assert.deepStrictEqual(vieja.pedidas, ['borrarCuenta', 'delete_my_account', 'signOut']);

  const falla = abrir({ respuestas: { borrar: { data: null, error: { message: 'Error interno', status: 500 } } } });
  await falla.ejecutarEliminacionCuenta();
  assert.deepStrictEqual(falla.pedidas, ['borrarCuenta']);
  assert.deepStrictEqual(falla.destino, []);
  assert.strictEqual(falla.avisos[0][0], 'error');
});
