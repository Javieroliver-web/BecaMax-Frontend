// ============================================================
//  BECAS-COMUN.JS – Plazos, filtros y orden de las becas.
//  Las mismas cuentas en la portada, el panel y la ficha, y las mismas que hace
//  la API (src/utils/filtrosBecas.js de Backend-BecaMax): si cambia algo aquí,
//  hay que cambiarlo allí. Se carga antes que app.js y dashboard.js.
// ============================================================

// 'YYYY-MM-DD' de hoy en España: los plazos son de aquí, mire quien mire.
// Por partes: en iOS 17.0 a 17.3 el formato «en-CA» no sale como AAAA-MM-DD.
function hoyEnEspana() {
  const partes = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const p = Object.fromEntries(partes.map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}`;
}

// [año, mes, día] de una fecha guardada, o null si no se entiende.
function partesDeFecha(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''));
  return m ? [Number(m[1]), Number(m[2]) - 1, Number(m[3])] : null;
}

// Días de calendario hasta el plazo: 0 es el último día, negativo es cerrada.
// Sin un plazo legible cuenta como cerrada: nunca se enseña como abierta.
function diasRestantes(deadline) {
  const fin = partesDeFecha(deadline);
  if (!fin) return -Infinity;
  return Math.round((Date.UTC(...fin) - Date.UTC(...partesDeFecha(hoyEnEspana()))) / 86400000);
}

function formatFecha(iso, opciones = { day: '2-digit', month: 'short', year: 'numeric' }) {
  const partes = partesDeFecha(iso);
  return partes ? new Date(...partes).toLocaleDateString('es-ES', opciones) : 'Sin fecha';
}

function urgencia(dias) {
  if (dias < 0)   return 'cerrada';
  if (dias <= 7)  return 'urgente';
  if (dias <= 30) return 'proximo';
  return 'disponible';
}

function urgenciaLabel(u, dias) {
  if (u === 'cerrada') return 'Cerrada';
  if (dias === 0) return 'Último día';
  return `${dias}d restantes`;
}

// `filtros`: los del buscador o los de una alerta guardada (las antiguas pueden
// no tener todos los campos). plazo 'abiertas' quita solo las cerradas.
function filtrarBecas(becas, filtros) {
  const { busqueda, tipo, region, area, importeMin, importeMax, plazo, edad, renta } = filtros || {};
  const hay = v => v !== null && v !== undefined && v !== '';
  const q = String(busqueda ?? '').trim().toLowerCase();
  return becas.filter(b => {
    const u = urgencia(diasRestantes(b.deadline));

    if (tipo   && b.tipo !== tipo)   return false;
    if (region && b.region !== region && b.region !== 'Nacional') return false;
    if (area   && b.area !== area && b.area !== 'Cualquier área') return false;
    if (hay(importeMin) && b.importe && b.importe.max < Number(importeMin)) return false;
    if (hay(importeMax) && b.importe && b.importe.min > Number(importeMax)) return false;
    // Edad/renta: solo excluye cuando la beca tiene el dato -- si falta, se
    // muestra igualmente (es mejor mostrar de mas que ocultar una beca a la que
    // si podrias optar). PostgREST devuelve las columnas `numeric` como string:
    // sin Number() la comparacion seria lexicografica ("9000" > "11939").
    if (hay(edad) && b.edad_min != null && Number(edad) < Number(b.edad_min)) return false;
    if (hay(edad) && b.edad_max != null && Number(edad) > Number(b.edad_max)) return false;
    if (hay(renta) && b.renta_max != null && Number(renta) > Number(b.renta_max)) return false;

    if (['urgente', 'proximo', 'disponible'].includes(plazo) && u !== plazo) return false;
    if (plazo === 'abiertas' && u === 'cerrada') return false;

    if (!q) return true;
    return [b.nombre, b.entidad, ...(Array.isArray(b.etiquetas) ? b.etiquetas : [])]
      .some(t => String(t ?? '').toLowerCase().includes(q));
  });
}

// Lo que enseña el panel: lo que encaja y todavía se puede pedir.
function filtrarAbiertas(becas, filtros) {
  return filtrarBecas(becas, filtros).filter(b => diasRestantes(b.deadline) >= 0);
}

// Las abiertas siempre delante. Entre las cerradas, primero la que cerró hace menos.
function ordenarBecas(becas, orden = 'deadline') {
  const dias = new Map(becas.map(b => [b, diasRestantes(b.deadline)]));
  return [...becas].sort((a, b) => {
    const cerradaA = dias.get(a) < 0;
    const cerradaB = dias.get(b) < 0;
    if (cerradaA !== cerradaB) return cerradaA ? 1 : -1;
    if (orden === 'importe_desc') return (b.importe?.max ?? 0) - (a.importe?.max ?? 0);
    if (orden === 'importe_asc')  return (a.importe?.min ?? 0) - (b.importe?.min ?? 0);
    if (orden === 'nombre')       return a.nombre.localeCompare(b.nombre, 'es');
    if (dias.get(a) === dias.get(b)) return 0;
    return (dias.get(a) - dias.get(b)) * (cerradaA ? -1 : 1);
  });
}
