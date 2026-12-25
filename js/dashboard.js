// ============================================================
//  DASHBOARD.JS – Gestión de alertas del usuario
// ============================================================

let alertaSeleccionadaId = null;
let BECAS = []; // Becas cargadas desde la API para el dashboard
let NOTIFICACIONES = []; // Cargadas dinámicamente desde Supabase

// ---- Etiquetas legibles de filtros -------------------------
function resumenFiltros(filtros) {
  const partes = [];
  if (filtros.tipo)       partes.push(filtros.tipo);
  if (filtros.region)     partes.push(filtros.region);
  if (filtros.area && filtros.area !== 'Cualquier área') partes.push(filtros.area);
  if (filtros.importeMin) partes.push('Desde ' + filtros.importeMin + ' €');
  if (filtros.importeMax) partes.push('Hasta ' + filtros.importeMax + ' €');
  if (filtros.plazo)      partes.push(filtros.plazo);
  if (filtros.busqueda)   partes.push('"' + filtros.busqueda + '"');
  return partes.length ? partes : ['Todas las becas'];
}

// ---- Contar coincidencias de un filtro ---------------------
function contarCoincidencias(filtros) {
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  return BECAS.filter(b => {
    const dias = Math.ceil((new Date(b.deadline) - hoy) / 86400000);
    if (filtros.tipo   && b.tipo !== filtros.tipo) return false;
    if (filtros.region && b.region !== filtros.region && b.region !== 'Nacional') return false;
    if (filtros.area   && b.area !== filtros.area && b.area !== 'Cualquier área') return false;
    if (filtros.importeMin && b.importe && b.importe.max < filtros.importeMin) return false;
    if (filtros.importeMax && b.importe && b.importe.min > filtros.importeMax) return false;
    if (filtros.plazo === 'abiertas' && dias < 0) return false;
    return true;
  }).length;
}

// ---- Formatear fecha corta ---------------------------------
function fmtFecha(iso) {
  return new Date(iso).toLocaleDateString('es-ES', { day:'2-digit', month:'short', year:'numeric' });
}

// ---- Render de una alerta ----------------------------------
function renderAlerta(alerta) {
  const tags = resumenFiltros(alerta.filtros);
  const n    = contarCoincidencias(alerta.filtros);
  const id   = alerta.id;

  return `
  <div class="alerta-card" id="alerta-${id}">
    <div class="alerta-info">
      <div class="alerta-nombre">${escapeHtml(alerta.nombre)}</div>
      <div class="alerta-tags">
        ${tags.map(t => `<span class="alerta-tag">${escapeHtml(t)}</span>`).join('')}
      </div>
      <div class="alerta-coincidencias">${n} beca${n !== 1 ? 's' : ''} coincide${n !== 1 ? 'n' : ''} ahora</div>
    </div>
    <div class="alerta-actions">
      <label class="toggle" title="Activar/desactivar">
        <input type="checkbox" ${alerta.activo ? 'checked' : ''} onchange="toggleAlerta('${id}', this.checked)">
        <span class="toggle-slider"></span>
      </label>
      <button class="btn btn-secondary btn-sm" data-id="${id}" data-nombre="${escapeHtml(alerta.nombre)}" onclick="editarAlerta(this.dataset.id, this.dataset.nombre)" aria-label="Renombrar alerta" title="Renombrar alerta"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg></button>
      <button class="btn btn-danger btn-sm" onclick="eliminarAlerta('${id}')" aria-label="Eliminar alerta" title="Eliminar alerta"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></button>
    </div>
  </div>`;
}

// ---- Render becas recomendadas (todas las alertas activas mezcladas) --
function renderBecasRecomendadas(alertas) {
  const activas = alertas.filter(a => a.activo);
  if (!activas.length) {
    document.getElementById('becasRecomendadas').innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-icon"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg></div>
        <h3>Sin alertas activas</h3>
        <p>Activa al menos una alerta para ver las becas recomendadas.</p>
      </div>`;
    return;
  }

  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const idsVistos = new Set();
  const recomendadas = [];

  activas.forEach(a => {
    BECAS.forEach(b => {
      if (idsVistos.has(b.id)) return;
      const dias = Math.ceil((new Date(b.deadline) - hoy) / 86400000);
      if (dias < 0) return;
      const f = a.filtros;
      if (f.tipo   && b.tipo !== f.tipo) return;
      if (f.region && b.region !== f.region && b.region !== 'Nacional') return;
      if (f.area   && b.area !== f.area && b.area !== 'Cualquier área') return;
      if (f.importeMin && b.importe && b.importe.max < f.importeMin) return;
      if (f.importeMax && b.importe && b.importe.min > f.importeMax) return;
      idsVistos.add(b.id);
      recomendadas.push(b);
    });
  });

  if (!recomendadas.length) {
    document.getElementById('becasRecomendadas').innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-icon"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></div>
        <h3>Sin coincidencias actuales</h3>
        <p>No hay becas abiertas que encajen con tus filtros ahora mismo.</p>
      </div>`;
    return;
  }

  // Reutilizar renderCard de app.js
  document.getElementById('becasRecomendadas').innerHTML =
    recomendadas.sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
                .map((b, i) => renderCard(b, i * 40))
                .join('');
}

// ---- Helper Funciones --------------------------------------
async function cargarBecasPerfil() {
  const { data: { session } } = await AuthAPI.getSession();
  if (!session) return;

  const { data: perfil } = await PerfilAPI.getMine();

  if (!perfil || (!perfil.tipo_estudio && !perfil.region && (!perfil.area || perfil.area === 'Cualquier área'))) {
    document.getElementById('becasPerfil').innerHTML = `
      <div class="empty-state" style="grid-column:1/-1; padding:40px 20px;">
        <div class="empty-icon" style="font-size:2.5rem; margin-bottom:10px;"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
        <h3>Perfil incompleto</h3>
        <p>Configura lo que estudias para recibir recomendaciones automáticas aquí.</p>
        <a href="perfil.html" class="btn btn-primary btn-sm" style="margin-top:12px;">Configurar perfil</a>
      </div>`;
    return;
  }
  
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const edadUsuario = perfil.fecha_nacimiento ? calcularEdad(perfil.fecha_nacimiento) : null;

  const recomendadas = BECAS.filter(b => {
    const dias = Math.ceil((new Date(b.deadline) - hoy) / 86400000);
    if (dias < 0) return false;
    if (perfil.tipo_estudio && b.tipo !== perfil.tipo_estudio) return false;
    if (perfil.region && b.region !== perfil.region && b.region !== 'Nacional') return false;
    if (perfil.area && perfil.area !== 'Cualquier área' && b.area !== perfil.area && b.area !== 'Cualquier área') return false;
    // Edad/renta: solo excluye cuando AMBOS lados (perfil y beca) tienen el
    // dato -- si falta en cualquiera de los dos, se muestra igualmente (es
    // mejor mostrar de mas que ocultar una beca a la que si podrias optar).
    if (edadUsuario !== null && b.edad_min != null && edadUsuario < Number(b.edad_min)) return false;
    if (edadUsuario !== null && b.edad_max != null && edadUsuario > Number(b.edad_max)) return false;
    // PostgREST devuelve las columnas `numeric` como string para no perder
    // precision -- comparar sin convertir seria lexicografico ("9000" >
    // "11939" por el primer caracter), no numerico. Number() explicito.
    if (perfil.renta_familiar_anual != null && b.renta_max != null && Number(perfil.renta_familiar_anual) > Number(b.renta_max)) return false;
    return true;
  });

  if (!recomendadas.length) {
    document.getElementById('becasPerfil').innerHTML = `
      <div class="empty-state" style="grid-column:1/-1; padding:40px 20px;">
        <div class="empty-icon" style="font-size:2.5rem; margin-bottom:10px;"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></div>
        <h3>Sin coincidencias</h3>
        <p>No hay becas abiertas que encajen estrictamente con tu perfil actual.</p>
      </div>`;
    return;
  }
  
  document.getElementById('becasPerfil').innerHTML =
    recomendadas.sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
                .map((b, i) => renderCard(b, i * 40))
                .join('');
}

// ---- Carga de becas desde la API (con fallback estático) ---
async function cargarBecasDesdeAPI() {
  const API_URL = CONFIG.API_URL;
  try {
    const res = await fetch(`${API_URL}/becas?limit=100`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const result = await res.json();
    BECAS = result.data || [];
  } catch {
    if (typeof BECAS_ESTATICAS !== 'undefined') BECAS = BECAS_ESTATICAS;
  }
}

// ---- Funciones CRUD (Alertas) ------------------------------
async function cargarAlertas() {
  const { data: { session } } = await AuthAPI.getSession();
  if (!session) return;

  const { data: alertas, error } = await supabaseClient
    .from('filtros_guardados')
    .select('*')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: false });

  const lista = document.getElementById('alertasList');
  const countEl = document.getElementById('alertasCount');

  if (error || !alertas || alertas.length === 0) {
    countEl.textContent = '0 alertas';
    lista.innerHTML = `
      <div class="dashboard-empty">
        <div class="dashboard-empty-icon"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg></div>
        <h3>Sin alertas guardadas</h3>
        <p>Ve al buscador, aplica filtros y guarda una alerta para ver aquí las becas que encajan.</p>
        <a href="../index.html" class="btn btn-primary">Ir al buscador</a>
      </div>`;
    renderBecasRecomendadas([]);
    return;
  }

  countEl.textContent = `${alertas.length} alerta${alertas.length !== 1 ? 's' : ''}`;
  lista.innerHTML = alertas.map(renderAlerta).join('');
  renderBecasRecomendadas(alertas);
}

async function toggleAlerta(id, activo) {
  const { error } = await supabaseClient
    .from('filtros_guardados')
    .update({ activo })
    .eq('id', id);
  if (error) showToast('Error al actualizar la alerta', 'error');
  else showToast(activo ? 'Alerta activada' : 'Alerta pausada', 'info');
}

function editarAlerta(id, nombreActual) {
  alertaSeleccionadaId = id;
  document.getElementById('editAlertaNombre').value = nombreActual;
  document.getElementById('modalEditarAlerta').classList.add('active');
}

async function guardarEditAlerta() {
  const nuevoNombre = document.getElementById('editAlertaNombre').value.trim();
  if (!nuevoNombre || !alertaSeleccionadaId) return;

  const { error } = await supabaseClient
    .from('filtros_guardados')
    .update({ nombre: nuevoNombre })
    .eq('id', alertaSeleccionadaId);

  document.getElementById('modalEditarAlerta').classList.remove('active');
  alertaSeleccionadaId = null;

  if (error) showToast('Error al renombrar', 'error');
  else { showToast('Alerta renombrada', 'success'); await cargarAlertas(); }
}

async function eliminarAlerta(id) {
  // Toast de confirmación no bloqueante en lugar de confirm() nativo
  const c = document.getElementById('toastContainer');
  const t = document.createElement('div');
  t.className = 'toast info';
  t.style.cssText = 'flex-direction:column;align-items:flex-start;gap:10px;max-width:300px;pointer-events:all;';
  t.innerHTML = `
    <span>¿Eliminar esta alerta?</span>
    <div style="display:flex;gap:8px;width:100%">
      <button onclick="this.closest('.toast').remove()" class="btn btn-ghost btn-sm" style="flex:1">Cancelar</button>
      <button id="confirmDeleteBtn_${id}" class="btn btn-danger btn-sm" style="flex:1">Eliminar</button>
    </div>`;
  c.appendChild(t);
  setTimeout(() => t.remove(), 6000);

  document.getElementById(`confirmDeleteBtn_${id}`).addEventListener('click', async () => {
    t.remove();
    const { error } = await supabaseClient.from('filtros_guardados').delete().eq('id', id);
    if (error) showToast('Error al eliminar', 'error');
    else { showToast('Alerta eliminada', 'info'); await cargarAlertas(); }
  });
}

// ---- Edad a partir de la fecha de nacimiento (para el filtro de recomendadas)
function calcularEdad(fechaNacimiento) {
  const hoy = new Date();
  const nacimiento = new Date(fechaNacimiento);
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const m = hoy.getMonth() - nacimiento.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nacimiento.getDate())) edad--;
  return edad;
}

// ---- Helpers (los mismos que app.js, para las recomendadas)
function diasRestantes(deadline) {
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  return Math.ceil((new Date(deadline) - hoy) / 86400000);
}
function urgencia(dias) {
  if (dias < 0) return 'cerrada';
  if (dias <= 7) return 'urgente';
  if (dias <= 30) return 'proximo';
  return 'disponible';
}
function urgenciaLabel(u, dias) {
  if (u === 'cerrada') return 'Cerrada';
  return `${dias}d restantes`;
}
function formatImporte(b) {
  if (!b.importe) return 'Consultar';
  if (b.importe.min === b.importe.max) return b.importe.min.toLocaleString('es-ES') + ' €';
  return b.importe.min.toLocaleString('es-ES') + ' – ' + b.importe.max.toLocaleString('es-ES') + ' €';
}
function tipoLabel(t) {
  const map = { universitaria:'Universitaria', bachillerato:'Bachillerato', fp:'FP', master:'Máster', idiomas:'Idiomas', investigacion:'Investigación', movilidad:'Movilidad', artistica:'Artística', formacion:'Formación', primaria:'Primaria/ESO' };
  return map[t] || t;
}
function renderCard(b, delay = 0) {
  const dias = diasRestantes(b.deadline);
  const u = urgencia(dias);
  const pct = u === 'cerrada' ? 100 : Math.max(0, Math.min(100, 100 - (dias / 365) * 100));
  return `
  <article class="beca-card ${u === 'cerrada' ? 'cerrada' : ''}" style="animation-delay:${delay}ms">
    <div class="card-top"><div class="card-badges">
      <span class="badge badge-tipo">${escapeHtml(tipoLabel(b.tipo))}</span>
      <span class="badge badge-${u}">${escapeHtml(urgenciaLabel(u, dias))}</span>
    </div></div>
    <div class="card-body">
      <div class="card-nombre">${escapeHtml(b.nombre)}</div>
      <div class="card-entidad">${escapeHtml(b.entidad)}</div>
      <p class="card-desc">${escapeHtml(b.descripcion)}</p>
    </div>
    <div class="card-meta">
      <div class="meta-item"><div class="meta-label">Importe</div><div class="meta-value">${formatImporte(b)}</div></div>
      <div class="meta-item"><div class="meta-label">Plazo</div><div class="meta-value">${new Date(b.deadline).toLocaleDateString('es-ES',{day:'2-digit',month:'short',year:'numeric'})}</div></div>
    </div>
    <div class="countdown-bar"><div class="countdown-fill ${u}" style="width:${pct}%"></div></div>
    <div class="card-actions">
      <a href="beca-detalle.html?id=${escapeHtml(b.id)}" class="btn btn-secondary btn-sm">Detalles</a>
      <a href="${safeUrl(b.url)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Ver beca ↗</a>
    </div>
  </article>`;
}

// ---- Notificaciones -----------------------------------------
async function renderNotificaciones() {
  const { data: { session } } = await AuthAPI.getSession();
  if (!session) return;

  const { data, error } = await supabaseClient
    .from('notificaciones')
    .select('*')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: false })
    .limit(20);

  if (!error && data) NOTIFICACIONES = data;

  const lista = document.getElementById('notificationsList');
  const badges = [document.getElementById('notifBadge'), document.getElementById('notifBadgeMobile')];
  const sinLeer = NOTIFICACIONES.filter(n => !n.leida).length;

  badges.forEach(badge => {
    if (sinLeer > 0) {
      badge.textContent = sinLeer;
      badge.classList.add('active');
    } else {
      badge.classList.remove('active');
    }
  });

  if (NOTIFICACIONES.length === 0) {
    lista.innerHTML = `<p style="text-align:center;color:var(--text-muted);padding:40px 0;">No tienes notificaciones.</p>`;
    return;
  }

  lista.innerHTML = NOTIFICACIONES.map(n => {
    const fechaStr = new Date(n.created_at).toLocaleDateString('es-ES', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' });
    return `
    <div class="notification-item ${n.leida ? '' : 'unread'}" onclick="marcarNotificacionLeida('${n.id}', '${n.url_destino || ''}')">
      <div class="notif-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg></div>
      <div class="notif-content">
        <div class="notif-title">${escapeHtml(n.titulo)}</div>
        <div class="notif-text">${escapeHtml(n.texto)}</div>
        <div class="notif-time">${fechaStr}</div>
      </div>
    </div>
  `}).join('');
}

async function marcarNotificacionLeida(id, url) {
  const notif = NOTIFICACIONES.find(n => n.id === id);
  if (notif && !notif.leida) {
    notif.leida = true; // Actualización optimista
    renderNotificaciones(); // Re-renderizar rápido
    
    // Sincronizar en background
    await supabaseClient.from('notificaciones').update({ leida: true }).eq('id', id);
  }
  
  if (url) {
    window.location.href = url;
  } else {
    showToast('Marcada como leída', 'info');
  }
}

async function marcarTodasLeidas() {
  const sinLeer = NOTIFICACIONES.filter(n => !n.leida).map(n => n.id);
  if (sinLeer.length === 0) return;

  // Optimista
  NOTIFICACIONES.forEach(n => n.leida = true);
  renderNotificaciones();
  showToast('Todas las notificaciones leídas', 'success');

  // Background sync
  const { data: { session } } = await AuthAPI.getSession();
  if (session) {
    await supabaseClient.from('notificaciones').update({ leida: true }).eq('user_id', session.user.id).eq('leida', false);
  }
}

// ---- Init ---------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  const session = await requireAuth();
  if (!session) return;

  const nombre = session.user.user_metadata?.nombre || session.user.email.split('@')[0];
  const nameEl = document.getElementById('headerUserName');
  if (nameEl) nameEl.textContent = nombre;

  // Render Skeletons temporales en los grids mientras carga
  const skeletonHTML = Array(3).fill('').map(() => `
    <article class="skeleton-card">
      <div style="display:flex;justify-content:space-between">
        <div style="display:flex;gap:8px"><div class="skeleton-badge"></div><div class="skeleton-badge"></div></div>
        <div class="skeleton-badge" style="width:32px;height:32px;border-radius:8px"></div>
      </div>
      <div class="skeleton-line long tall" style="margin-top:8px"></div>
      <div class="skeleton-line short"></div>
      <div style="margin-top:12px"><div class="skeleton-line full"></div><div class="skeleton-line medium" style="margin-top:4px"></div></div>
    </article>
  `).join('');
  const gridPerfil = document.getElementById('becasPerfil');
  const gridRec = document.getElementById('becasRecomendadas');
  if (gridPerfil) gridPerfil.innerHTML = skeletonHTML;
  if (gridRec) gridRec.innerHTML = skeletonHTML;

  // Cargar todo en paralelo
  const [,, perfilData] = await Promise.all([
    cargarBecasDesdeAPI(),
    cargarAlertas(),
    PerfilAPI.getMine()
  ]);
  await cargarBecasPerfil(); // Depende de BECAS ya cargado
  renderNotificaciones();

  // Favoritos (requiere BECAS cargado)
  if (typeof initFavorites === 'function') {
    await initFavorites(session.user.id);
    renderFavoritosSection('becasFavoritos');
  }

  const perfil = perfilData?.data;
  if (perfil && perfil.rol === 'admin') {
    const adminLink = document.getElementById('adminLink');
    const adminLinkMobile = document.getElementById('adminLinkMobile');
    if (adminLink) adminLink.style.display = 'inline-block';
    if (adminLinkMobile) adminLinkMobile.style.display = 'block';
  }

  // Eventos Notificaciones
  const abrirNotificaciones = () => document.getElementById('modalNotificaciones').classList.add('active');
  document.getElementById('btnNotifications').addEventListener('click', abrirNotificaciones);
  document.getElementById('btnNotificationsMobile').addEventListener('click', abrirNotificaciones);
  document.getElementById('btnCerrarNotifModal').addEventListener('click', () => {
    document.getElementById('modalNotificaciones').classList.remove('active');
  });
  document.getElementById('btnMarcarTodoLeido').addEventListener('click', marcarTodasLeidas);
  
  // Cerrar modal al clickar fuera
  document.getElementById('modalNotificaciones').addEventListener('click', e => {
    if (e.target === e.currentTarget) e.currentTarget.classList.remove('active');
  });

  document.getElementById('btnGuardarEditAlerta').addEventListener('click', guardarEditAlerta);
  document.getElementById('btnCerrarEditModal').addEventListener('click', () => {
    document.getElementById('modalEditarAlerta').classList.remove('active');
  });
  document.getElementById('modalEditarAlerta').addEventListener('click', e => {
    if (e.target === e.currentTarget) e.currentTarget.classList.remove('active');
  });
});

