'use strict';
// Notificaciones del panel: se abren con el teclado, un lector de pantalla las
// anuncia como botones y al leerlas dejan de salir como nuevas.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');

function abrirPanel(filas) {
  const elementos = {};
  const el = (id) => (elementos[id] ??= { id, innerHTML: '', textContent: '', classList: { add() {}, remove() {} }, querySelector: () => null });
  const escritas = [];
  const consulta = () => {
    const q = { select: () => q, eq: () => q, order: () => q, limit: () => q, update: (c) => { q.campos = c; return q; } };
    // La lectura devuelve lo que hay en la base: todavía sin leer.
    q.then = (ok) => { if (q.campos) escritas.push(q.campos); return Promise.resolve({ data: filas.map((f) => ({ ...f })), error: null }).then(ok); };
    return q;
  };
  const ctx = {
    console, CONFIG: { API_URL: '/api' }, showToast() {}, AnalyticsAPI: { track() {} }, window: { location: {} },
    document: { getElementById: el, addEventListener() {} },
    AuthAPI: { getSession: async () => ({ data: { session: { user: { id: 'ana' } } } }) },
    supabaseClient: { from: consulta },
    escapeHtml: (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'),
  };
  vm.runInNewContext(leer('js/dashboard.js'), ctx);
  return Object.assign(ctx, { el, escritas });
}
const fila = (extra) => ({ id: 'n1', titulo: 'Nuevas becas', texto: 'Hay 1', leida: false, created_at: '2026-12-24T09:00:00Z', url_destino: null, ...extra });

test('cada notificación es un botón, sin bloques dentro, y dice si está sin leer', async () => {
  const p = abrirPanel([fila(), fila({ id: 'n2', leida: true, url_destino: 'dashboard.html' })]);
  await p.renderNotificaciones();
  const html = p.el('notificationsList').innerHTML;
  assert.strictEqual((html.match(/<button type="button" class="notification-item/g) || []).length, 2);
  assert.doesNotMatch(html, /<div/);
  assert.strictEqual((html.match(/Sin leer/g) || []).length, 1);
});

test('una dirección rara guardada en la notificación no se cuela en el código', async () => {
  const p = abrirPanel([fila({ url_destino: "x');alert('1" })]);
  await p.renderNotificaciones();
  assert.doesNotMatch(p.el('notificationsList').innerHTML, /x'\);alert/);
});

test('al leerlas dejan de salir como nuevas, aunque la base aún no lo sepa', async () => {
  const p = abrirPanel([fila(), fila({ id: 'n2' })]);
  await p.renderNotificaciones();
  await p.marcarNotificacionLeida('n1', '');
  await new Promise((ok) => setTimeout(ok, 5));
  assert.strictEqual((p.el('notificationsList').innerHTML.match(/unread/g) || []).length, 1);
  await p.marcarTodasLeidas();
  await new Promise((ok) => setTimeout(ok, 5));
  assert.doesNotMatch(p.el('notificationsList').innerHTML, /unread/);
  assert.strictEqual(p.escritas.length, 2);
});

test('los enlaces legales del inicio de sesión van subrayados: no se distinguen solo por el color', () => {
  assert.match(leer('css/styles.css'), /\.auth-google-legal a\{[^}]*text-decoration:underline/);
});
