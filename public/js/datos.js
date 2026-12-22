// Capa de datos: sesión, llamadas a la API y caché local del estado.
// En Netlify habla con /api (la función). Sin API (abriendo el archivo local
// o en una vista previa) corre en "modo demo" con la misma lógica, guardando
// en este navegador.

import { createHandler, crearStoreLocal } from './core.js';
import { datosDemo } from './demo.js';
import { fotosEnMemoria } from './ui.js';

// ── localStorage con red de seguridad ──
const memoria = new Map();
export const almacen = {
  leer(k) { try { return localStorage.getItem(k); } catch { return memoria.get(k) ?? null; } },
  escribir(k, v) { try { localStorage.setItem(k, v); } catch { memoria.set(k, v); } },
  borrar(k) { try { localStorage.removeItem(k); } catch { memoria.delete(k); } },
};

export const sesion = {
  modo: 'remoto',          // 'remoto' | 'demo'
  motivoDemo: '',
  clave: almacen.leer('antartida:clave') || '',
  rol: almacen.leer('antartida:rol') || '',
  yo: almacen.leer('antartida:yo') || '',
};

export const estado = {
  jugadores: [],
  partidos: [],
  torneos: [],
  config: { equipo: { nombre: 'Antártida' }, encuesta: [] },
  cargado: false,
};

// ── modo demo ──
const PREFIJO_DEMO = 'antartida-demo:';
let manejadorDemo = null;
const CLAVES_DEMO = { CLAVE_EQUIPO: 'equipo', CLAVE_CAPITAN: 'capitan' };

function iniciarDemo(motivo) {
  sesion.modo = 'demo';
  sesion.motivoDemo = motivo;
  const persist = {
    leer: (k) => almacen.leer(PREFIJO_DEMO + k),
    escribir: (k, v) => almacen.escribir(PREFIJO_DEMO + k, v),
    borrar: (k) => almacen.borrar(PREFIJO_DEMO + k),
  };
  if (!persist.leer('jugadores')) sembrarDemo(persist);
  manejadorDemo = createHandler({ store: crearStoreLocal(persist), env: (k) => CLAVES_DEMO[k] });
  if (!sesion.clave) guardarSesion('capitan', 'capitan');
}

function sembrarDemo(persist) {
  const d = datosDemo();
  const col = (arr) => ({ items: Object.fromEntries(arr.map((x) => [x.id, x])) });
  const env = (data) => JSON.stringify({ etag: '"demo"', data });
  persist.escribir('jugadores', env(col(d.jugadores)));
  persist.escribir('partidos', env(col(d.partidos)));
  persist.escribir('torneos', env(col(d.torneos)));
  persist.escribir('config', env(d.config));
}

export function reiniciarDemo() {
  for (const k of ['jugadores', 'partidos', 'torneos', 'config']) almacen.borrar(PREFIJO_DEMO + k);
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIJO_DEMO + 'fotos/')) localStorage.removeItem(k);
  } catch { /* sin localStorage */ }
}

// Decide si hay API real o corremos en demo.
export async function detectarModo() {
  const forzarDemo = location.protocol === 'file:' || new URLSearchParams(location.search).has('demo');
  if (forzarDemo) { iniciarDemo('local'); return { configurado: true }; }
  try {
    const r = await fetch('/api/estado', { cache: 'no-store' });
    const tipo = r.headers.get('content-type') || '';
    if (r.ok && tipo.includes('json')) {
      const d = await r.json();
      sesion.modo = 'remoto';
      return { configurado: d.configurado };
    }
    if (r.status >= 500) throw new Error(`El servidor respondió con error ${r.status}.`);
    iniciarDemo('sin-api');
    return { configurado: true };
  } catch (e) {
    if (navigator.onLine === false) throw new Error('Sin conexión a internet. Revisá la conexión y volvé a intentar.');
    if (e instanceof TypeError) { iniciarDemo('sin-api'); return { configurado: true }; }
    throw e;
  }
}

export function guardarSesion(clave, rol) {
  sesion.clave = clave;
  sesion.rol = rol;
  almacen.escribir('antartida:clave', clave);
  almacen.escribir('antartida:rol', rol);
}
export function cerrarSesion() {
  sesion.clave = '';
  sesion.rol = '';
  almacen.borrar('antartida:clave');
  almacen.borrar('antartida:rol');
}
export function definirYo(id) {
  sesion.yo = id || '';
  if (id) almacen.escribir('antartida:yo', id); else almacen.borrar('antartida:yo');
}

// ── llamadas ──
export class ErrorApi extends Error {
  constructor(status, mensaje) { super(mensaje); this.status = status; }
}

async function llamar(metodo, ruta, cuerpo, { sinClave = false, cache = 'no-store' } = {}) {
  const base = sesion.modo === 'demo' ? 'https://demo.local' : location.origin;
  const req = new Request(base + '/api' + ruta, {
    method: metodo,
    headers: { 'content-type': 'application/json', ...(sinClave ? {} : { 'x-clave': sesion.clave }) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    cache,
  });
  let res;
  try {
    res = sesion.modo === 'demo' ? await manejadorDemo(req) : await fetch(req);
  } catch {
    throw new ErrorApi(0, 'No pudimos conectarnos. Revisá la conexión y volvé a intentar.');
  }
  let data = null;
  try { data = await res.json(); } catch { /* respuesta vacía */ }
  if (!res.ok) {
    if (res.status === 401 && !sinClave) {
      cerrarSesion();
      window.dispatchEvent(new CustomEvent('antartida:sesion-vencida'));
    }
    throw new ErrorApi(res.status, data?.error || `Error ${res.status}`);
  }
  return data;
}

export async function ingresar(clave) {
  const r = await llamar('POST', '/login', { clave }, { sinClave: true });
  guardarSesion(clave, r.rol);
  return r.rol;
}

export async function cargarTodo() {
  const d = await llamar('GET', '/datos');
  estado.jugadores = d.jugadores;
  estado.partidos = d.partidos;
  estado.torneos = d.torneos;
  estado.config = d.config;
  estado.cargado = true;
  if (d.rol && d.rol !== sesion.rol) guardarSesion(sesion.clave, d.rol);
  return estado;
}

export const cargarPublico = () => llamar('GET', '/publico', undefined, { sinClave: true });

function reemplazar(col, item) {
  const i = estado[col].findIndex((x) => x.id === item.id);
  if (i >= 0) estado[col][i] = item; else estado[col].push(item);
  return item;
}
function quitar(col, id) {
  estado[col] = estado[col].filter((x) => x.id !== id);
}

export const api = {
  guardarJugador: async (j) => reemplazar('jugadores', await llamar('PUT', `/jugadores/${j.id}`, j)),
  borrarJugador: async (id) => { await llamar('DELETE', `/jugadores/${id}`); quitar('jugadores', id); },
  guardarPartido: async (p) => reemplazar('partidos', await llamar('PUT', `/partidos/${p.id}`, p)),
  borrarPartido: async (id) => { await llamar('DELETE', `/partidos/${id}`); quitar('partidos', id); },
  guardarTorneo: async (t) => reemplazar('torneos', await llamar('PUT', `/torneos/${t.id}`, t)),
  borrarTorneo: async (id) => { await llamar('DELETE', `/torneos/${id}`); quitar('torneos', id); },
  guardarSerie: async (torneoId, serieId, partidos, dia) =>
    reemplazar('torneos', await llamar('PUT', `/torneos/${torneoId}/series/${serieId}`, { partidos, dia })),
  guardarConfig: async (cfg) => { estado.config = await llamar('PUT', '/config', cfg); return estado.config; },
  subirFoto: async (id, foto) => reemplazar('jugadores', await llamar('PUT', `/fotos/${id}`, foto)),
  borrarFoto: async (id) => reemplazar('jugadores', await llamar('DELETE', `/fotos/${id}`)),
  importar: (respaldo) => llamar('POST', '/importar', respaldo),
};

// ── fotos ──
// Se piden con la clave (no van en la dirección) y quedan en memoria mientras
// la pestaña está abierta; el navegador además las guarda en caché por versión.
const pedidas = new Map();
export function fotoDataUrl(id, version) {
  const k = `${id}:${version}`;
  if (fotosEnMemoria.has(k)) return Promise.resolve(fotosEnMemoria.get(k));
  if (!pedidas.has(k)) {
    pedidas.set(k, llamar('GET', `/fotos/${id}?v=${encodeURIComponent(version)}`, undefined, { cache: 'default' })
      .then((f) => { const url = `data:${f.tipo};base64,${f.datos}`; fotosEnMemoria.set(k, url); return url; })
      .finally(() => pedidas.delete(k)));
  }
  return pedidas.get(k);
}

// Completa las fotos de los avatares que quedaron en pantalla.
export function cargarFotos(raiz = document) {
  raiz.querySelectorAll('img[data-foto]:not([data-lista])').forEach((img) => {
    img.dataset.lista = '1';
    fotoDataUrl(img.dataset.foto, img.dataset.v)
      .then((url) => { img.src = url; img.hidden = false; img.closest('.avatar')?.classList.add('con-foto'); })
      .catch(() => { /* sin foto: quedan las iniciales */ });
  });
}

// ── consultas frecuentes ──
export const jugador = (id) => estado.jugadores.find((j) => j.id === id);
export const torneo = (id) => estado.torneos.find((t) => t.id === id);
export const esCapitan = () => sesion.rol === 'capitan';

export function nombreJugador(j, largo = false) {
  if (!j) return '—';
  if (largo) return [j.nombre, j.apellido].filter(Boolean).join(' ');
  return j.apodo || [j.nombre, j.apellido ? j.apellido[0] + '.' : ''].filter(Boolean).join(' ');
}
export function nombreRef(r) {
  if (!r) return '—';
  if (r.id) return nombreJugador(jugador(r.id));
  return r.nombre || '—';
}
export const nombresLado = (lado = []) => lado.map(nombreRef).join(' / ') || '—';

export function jugadoresActivos() {
  return estado.jugadores
    .filter((j) => j.activo !== false)
    .sort((a, b) => nombreJugador(a, true).localeCompare(nombreJugador(b, true), 'es'));
}

// Torneo "actual": en curso, si no el próximo, si no el último finalizado.
export function torneoActual() {
  const orden = (t) => (t.estado === 'en_curso' ? 0 : t.estado === 'proximo' ? 1 : 2);
  return [...estado.torneos].sort((a, b) => orden(a) - orden(b) || b.anio - a.anio)[0] || null;
}
