// Utilidades de interfaz: plantillas seguras, íconos, formatos y avisos.

class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Raw(String(s ?? ''));

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function fmt(v) {
  if (v == null || v === false || v === true) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(fmt).join('');
  return esc(v);
}

// Plantilla que escapa todo lo interpolado salvo lo marcado con raw() o html``.
export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += fmt(vals[i]) + strings[i + 1];
  return new Raw(out);
}

// ── Íconos (trazo simple, 24×24) ──
const P = {
  inicio: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  partidos: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6c3.2 3.2 3.2 9.6 0 12.8M18.4 5.6c-3.2 3.2-3.2 9.6 0 12.8"/>',
  torneo: '<path d="M7 4h10v4a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/><path d="M12 13v4M8 21h8M9 17h6v4H9z"/>',
  plantel: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.4 3-5.5 6-5.5s5.4 2.1 6 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.6c2.4.2 4 1.9 4.5 4.4"/>',
  estadisticas: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  ficha: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  capitan: '<path d="M12 3 4 6v5c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10V6l-8-3Z"/><path d="M9 12l2 2 4-4"/>',
  mas: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  mas_signo: '<path d="M12 5v14M5 12h14"/>',
  volver: '<path d="M15 5l-7 7 7 7"/>',
  subir: '<path d="M6 15l6-6 6 6"/>',
  bajar: '<path d="M6 9l6 6 6-6"/>',
  borrar: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="M14 6l4 4"/>',
  salir: '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>',
  descargar: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  tabla: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16"/>',
  torta: '<path d="M4 21h16M5 21v-7h14v7M8 14v-3M12 14v-3M16 14v-3M8 8v-.5M12 8v-.5M16 8v-.5"/>',
  chat: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9.5h8M8 12.5h5"/>',
  candado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  camara: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  enlace: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
};
export const icono = (n) =>
  raw(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`);

// ── Escudo y facetas ──
export const escudo = (conTexto = true) =>
  raw(`<svg viewBox="0 0 400 400" role="img" aria-label="Escudo de Antártida">
  <rect width="400" height="400" fill="#6F9BDA"/>
  <polygon points="8,84 228,14 396,100 314,168 292,128 140,126 84,172" fill="#F3F4F9"/>
  <polygon points="8,84 84,172 140,126 292,128 314,168 396,100 396,252 300,272 8,300" fill="#C3C1DB"/>
  <polygon points="300,272 396,252 396,400 324,400" fill="#A9A8CA"/>
  <polygon points="8,300 300,272 324,400 8,400" fill="#3A4168"/>
  ${conTexto ? '<text x="202" y="246" text-anchor="middle" font-family="Saira, sans-serif" font-weight="500" font-size="47" style="font-stretch:125%" letter-spacing="2" fill="#2B3150">ANTARTIDA</text>' : ''}
</svg>`);

export const marcaChica = () =>
  raw(`<svg viewBox="0 0 400 400" aria-hidden="true">
  <rect width="400" height="400" fill="#6F9BDA"/>
  <polygon points="0,110 220,30 400,120 314,196 290,150 140,148 84,206" fill="#F3F4F9"/>
  <polygon points="0,110 84,206 140,148 290,150 314,196 400,120 400,280 300,300 0,330" fill="#C3C1DB"/>
  <polygon points="300,300 400,280 400,400 326,400" fill="#A9A8CA"/>
  <polygon points="0,330 300,300 326,400 0,400" fill="#3A4168"/>
</svg>`);

// Facetas de montaña para el fondo de la banda (ancladas a la derecha).
export const facetas = () =>
  raw(`<svg class="facetas" viewBox="0 0 1200 220" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
  <polygon points="560,220 800,92 930,150 1200,60 1200,220" fill="#2f3659"/>
  <polygon points="800,92 905,34 1040,96 930,150" fill="#4a5179"/>
  <polygon points="905,34 960,0 1200,0 1200,60 1040,96" fill="#8a8db3"/>
  <polygon points="960,0 1085,0 1040,96 1012,52" fill="#c3c1db"/>
  <polygon points="1085,0 1200,0 1200,60 1040,96" fill="#a9a8ca"/>
  <polygon points="1012,52 1040,96 905,34 960,0" fill="#6f9bda" opacity=".55"/>
</svg>`);

// Fotos ya descargadas (clave "id:versión" → data URL). Las completa datos.js.
export const fotosEnMemoria = new Map();

// Avatar: facetas del escudo con las iniciales, o la foto recortada en hexágono.
export function avatar(j, grande = false) {
  const ini = iniciales(j);
  const lista = j?.foto ? fotosEnMemoria.get(`${j.id}:${j.foto}`) : null;
  return html`<span class="avatar ${grande ? 'grande' : ''} ${lista ? 'con-foto' : ''}" aria-hidden="true">
    <svg viewBox="0 0 44 44"><polygon points="22,2 41,12 41,32 22,42 3,32 3,12" fill="${j?.genero === 'F' ? '#c3c1db' : '#d6e2f5'}"/><polygon points="3,12 22,2 41,12 31,17 22,12 12,17" fill="#f3f4f9"/></svg>
    <span>${ini}</span>
    ${j?.foto ? (lista ? html`<img class="foto" src="${lista}" alt="">` : html`<img class="foto" data-foto="${j.id}" data-v="${j.foto}" alt="" hidden>`) : ''}
  </span>`;
}

export function iniciales(j) {
  if (!j) return '?';
  const a = (j.nombre || '').trim()[0] || '';
  const b = (j.apellido || '').trim()[0] || '';
  return (a + b).toUpperCase() || '?';
}

// ── Formatos ──
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export const aFecha = (iso) => (iso ? new Date(iso + 'T12:00:00') : null);
export const hoyISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export function fechaLarga(iso) {
  const d = aFecha(iso);
  return d ? `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES_LARGOS[d.getMonth()]}` : '';
}
export function fechaCorta(iso) {
  const d = aFecha(iso);
  return d ? `${d.getDate()} ${MESES[d.getMonth()]}` : '';
}
export const diaMes = (iso) => {
  const d = aFecha(iso);
  return d ? { dia: d.getDate(), mes: MESES[d.getMonth()], anio: d.getFullYear() } : { dia: '—', mes: '', anio: '' };
};
export const nombreMes = (m) => MESES_LARGOS[m];

export function edad(nacimiento) {
  const d = aFecha(nacimiento);
  if (!d) return null;
  const h = new Date();
  let e = h.getFullYear() - d.getFullYear();
  if (h.getMonth() < d.getMonth() || (h.getMonth() === d.getMonth() && h.getDate() < d.getDate())) e--;
  return e;
}

export const pct = (x) => `${Math.round(x * 100)}%`;
export const formatoDni = (d) => String(d || '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// ── Avisos ──
let toastTimer;
export function avisar(mensaje, tipo = 'ok') {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div');
  el.className = `toast ${tipo === 'error' ? 'error' : ''}`;
  el.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
  el.textContent = mensaje;
  document.body.appendChild(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), tipo === 'error' ? 6000 : 3200);
}

export function confirmar({ titulo, texto = '', aceptar = 'Confirmar', peligro = false }) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.className = 'dialogo';
    d.innerHTML = String(html`<h3>${titulo}</h3><p class="muted">${texto}</p>
      <div class="acciones fin"><button class="btn sec" value="no">Cancelar</button>
      <button class="btn ${peligro ? 'peligro' : ''}" value="si">${aceptar}</button></div>`);
    document.body.appendChild(d);
    d.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) { d.close(b.value); }
    });
    d.addEventListener('close', () => { resolve(d.returnValue === 'si'); d.remove(); });
    d.showModal();
  });
}

// Deshabilita un botón mientras corre una promesa.
export async function conBoton(boton, fn) {
  const t = boton?.innerHTML;
  if (boton) { boton.disabled = true; boton.textContent = 'Guardando…'; }
  try { return await fn(); } finally { if (boton) { boton.disabled = false; boton.innerHTML = t; } }
}

export function descargarArchivo(nombre, contenido, tipo = 'application/json') {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
