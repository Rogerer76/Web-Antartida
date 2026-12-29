// ─────────────────────────────────────────────────────────────────────────────
// Lógica de la API, compartida por la Netlify Function (producción) y por el
// modo demo del navegador. Recibe un "store" con la misma forma que Netlify
// Blobs (getWithMetadata / setJSON) y una función env(nombre) para las claves.
// ─────────────────────────────────────────────────────────────────────────────

export const VERSION_DATOS = 1;

export const ENCUESTA_POR_DEFECTO = [
  { id: 'mano', etiqueta: '¿Diestro o zurdo?', tipo: 'opcion', opciones: ['Diestro', 'Zurdo', 'Ambidiestro'], requerido: true, enFicha: true },
  { id: 'reves', etiqueta: 'Revés', tipo: 'opcion', opciones: ['A una mano', 'A dos manos'], enFicha: true },
  { id: 'lado', etiqueta: 'Lado preferido en dobles', tipo: 'opcion', opciones: ['Drive (derecha)', 'Revés (izquierda)', 'Me da igual'], enFicha: true },
  { id: 'mejor_golpe', etiqueta: 'Mejor golpe', tipo: 'opcion', opciones: ['Saque', 'Devolución', 'Drive', 'Revés', 'Volea', 'Smash', 'Globo', 'Drop'], enFicha: true },
  { id: 'golpe_a_mejorar', etiqueta: 'Golpe que querés mejorar', tipo: 'opcion', opciones: ['Saque', 'Devolución', 'Drive', 'Revés', 'Volea', 'Smash', 'Globo', 'Drop'] },
  { id: 'estilo', etiqueta: 'Estilo de juego', tipo: 'opcion', opciones: ['Saque y red', 'Fondo de cancha', 'Contragolpe', 'Todo terreno'], enFicha: true },
  { id: 'anios_jugando', etiqueta: '¿Hace cuántos años jugás?', tipo: 'numero', enFicha: true },
  { id: 'superficie', etiqueta: 'Superficie preferida', tipo: 'opcion', opciones: ['Polvo de ladrillo', 'Cemento', 'Sintético', 'Me da igual'] },
  { id: 'raqueta', etiqueta: 'Raqueta', tipo: 'texto' },
  { id: 'idolo', etiqueta: 'Jugador o jugadora favorita', tipo: 'texto' },
  { id: 'disponibilidad', etiqueta: '¿Qué días podés jugar?', tipo: 'multiple', opciones: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] },
  { id: 'talle', etiqueta: 'Talle de remera', tipo: 'opcion', opciones: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] },
  { id: 'cabala', etiqueta: 'Cábala antes de jugar', tipo: 'texto' },
  { id: 'comentarios', etiqueta: '¿Algo más que quieras contarle al capitán?', tipo: 'parrafo' },
];

export const FORMATO_SERIE_POR_DEFECTO = [
  { id: 'C1', nombre: 'Caballeros 1', modalidad: 'caballeros' },
  { id: 'C2', nombre: 'Caballeros 2', modalidad: 'caballeros' },
  { id: 'M1', nombre: 'Mixto 1', modalidad: 'mixto' },
  { id: 'M2', nombre: 'Mixto 2', modalidad: 'mixto' },
  { id: 'D1', nombre: 'Damas', modalidad: 'damas' },
];

// Datos básicos que solo ve el capitán (los jugadores pueden cargarlos, no leerlos).
export const CAMPOS_PRIVADOS = ['dni', 'socioGeba'];
// Número para wa.me: solo dígitos, con código de país. Para celulares de
// Argentina WhatsApp usa 54 9 + código de área + número (sin 0 ni 15).
export function numeroWhatsapp(texto) {
  let d = String(texto || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = '54' + d.slice(1);
  if (d.length === 10) d = '54' + d;
  if (d.startsWith('54') && !d.startsWith('549')) d = '549' + d.slice(2);
  return d.length >= 11 && d.length <= 15 ? d : '';
}

// Quién ve cada pregunta de la encuesta:
//   equipo  → la responde el jugador y la ve todo el equipo
//   capitan → la responde el jugador y solo la ve el capitán
//   notas   → la completa y la ve solo el capitán (los jugadores ni la ven)
export const VISIBILIDADES = ['equipo', 'capitan', 'notas'];
export const visibilidad = (q) => (VISIBILIDADES.includes(q?.visibilidad) ? q.visibilidad : 'equipo');
const vacio = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

// Ids que no pueden usarse como preguntas de la encuesta (ya son datos básicos).
export const IDS_RESERVADOS = ['celular', 'dni', 'socio_geba', 'socioGeba', 'geba', 'foto', 'nacimiento'];

export const PUNTOS_POR_DEFECTO = { partidoGanado: 1, serieGanada: 0, serieEmpatada: 0, seriePerdida: 0 };

export function configPorDefecto() {
  return {
    equipo: { nombre: 'Antártida', lema: 'Equipo de dobles' },
    // Cuenta regresiva del Inicio (se cambia en Capitán → Ajustes y links).
    proximoTorneo: { nombre: 'Torneo interno 2027', inicio: '2027-08-07' },
    // Botón "Escribile al capitán": el número se carga desde el sitio, no va en el código.
    contacto: { whatsapp: '', nombre: '' },
    encuesta: structuredClone(ENCUESTA_POR_DEFECTO),
    version: VERSION_DATOS,
  };
}

const COLECCIONES = ['jugadores', 'partidos', 'torneos'];
const ID_VALIDO = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_BODY = 1_000_000;        // 1 MB para escrituras normales
const MAX_IMPORT = 8_000_000;      // 8 MB para importar un respaldo
const MAX_TEXTO = 4000;
const MAX_FOTO_B64 = 500_000;      // ~370 KB de imagen (el navegador la achica antes a ~60 KB)
const TIPOS_FOTO = ['image/jpeg', 'image/webp', 'image/png'];

// ── utilidades ───────────────────────────────────────────────────────────────

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });

const error = (status, mensaje) => json({ error: mensaje }, status);

class HttpError extends Error {
  constructor(status, mensaje) { super(mensaje); this.status = status; }
}

// Copia profunda que recorta textos largos y descarta valores no JSON.
function limpiar(valor, profundidad = 0) {
  if (profundidad > 12) return null;
  if (valor === null || typeof valor === 'boolean') return valor;
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  if (typeof valor === 'string') return valor.slice(0, MAX_TEXTO);
  if (Array.isArray(valor)) return valor.slice(0, 2000).map((v) => limpiar(v, profundidad + 1));
  if (typeof valor === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(valor).slice(0, 500)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (v === undefined || typeof v === 'function') continue;
      out[k.slice(0, 80)] = limpiar(v, profundidad + 1);
    }
    return out;
  }
  return null;
}

async function leerCuerpo(req, max = MAX_BODY) {
  const texto = await req.text();
  if (texto.length > max) throw new HttpError(413, 'El contenido es demasiado grande.');
  if (!texto) return {};
  try { return JSON.parse(texto); } catch { throw new HttpError(400, 'El contenido no es JSON válido.'); }
}

function igualSeguro(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  let dif = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) dif |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return dif === 0;
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// ── criptografía (WebCrypto: anda igual en Netlify y en el navegador) ───────

const te = new TextEncoder();
const aB64 = (bytes) => btoa(String.fromCharCode(...bytes));
const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const aleatorio = (n) => crypto.getRandomValues(new Uint8Array(n));
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256(texto) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(texto))));
}

export const ITERACIONES = 120_000;
// Contraseña → hash PBKDF2-SHA256 con sal propia. Nunca se guarda la contraseña.
export async function hashClave(clave, sal = aB64(aleatorio(16)), iter = ITERACIONES) {
  const llave = await crypto.subtle.importKey('raw', te.encode(clave), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: deB64(sal), iterations: iter }, llave, 256);
  return { hash: aB64(new Uint8Array(bits)), sal, iter };
}

// Códigos de activación: 8 caracteres sin letras ni números que se confundan.
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const nuevoCodigo = () => [...aleatorio(8)].map((b) => ALFABETO[b % 32]).join('');
export const normalizarCodigo = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const formatoCodigo = (c) => `${c.slice(0, 4)}-${c.slice(4)}`;

const DIA = 86_400_000;
const VIGENCIA_CODIGO = 14 * DIA;
const SESION_LARGA = 180 * DIA;
const SESION_CORTA = 2 * DIA;
const MIN_CLAVE = 6;

// ── handler ──────────────────────────────────────────────────────────────────

export function createHandler({ store, env }) {
  const claveEquipo = () => (env('CLAVE_EQUIPO') || '').trim();
  const claveCapitan = () => (env('CLAVE_CAPITAN') || '').trim();
  const configurado = () => Boolean(claveCapitan());

  async function leer(clave, porDefecto) {
    const r = await store.getWithMetadata(clave, { type: 'json' });
    return r && r.data != null ? r.data : porDefecto();
  }

  // Lee-modifica-escribe con control optimista (ETag). Si dos personas guardan
  // a la vez, la segunda reintenta sobre la versión nueva: nadie pisa a nadie.
  async function mutar(clave, porDefecto, fn) {
    for (let intento = 0; intento < 8; intento++) {
      const actual = await store.getWithMetadata(clave, { type: 'json' });
      const base = actual && actual.data != null ? actual.data : porDefecto();
      const resultado = await fn(structuredClone(base));
      const nuevo = resultado.doc;
      const opciones = actual && actual.etag ? { onlyIfMatch: actual.etag } : { onlyIfNew: true };
      const { modified } = await store.setJSON(clave, nuevo, opciones);
      if (modified) return resultado.valor;
      await espera(40 + Math.random() * 120 * (intento + 1));
    }
    throw new HttpError(409, 'Mucha gente guardando a la vez. Probá de nuevo en unos segundos.');
  }

  const coleccionVacia = () => ({ items: {} });

  // ── acceso ──

  async function claveEquipoActiva(cfg) {
    if (!claveEquipo()) return false;
    const c = cfg || (await leer('config', configPorDefecto));
    return c.acceso?.claveEquipo !== false;
  }
  const huella = async (clave) => (await sha256('antartida:' + clave)).slice(0, 24);

  // Quién hace el pedido: { rol: 'capitan'|'jugador', jugadorId, tipo: 'cuenta'|'capitan'|'equipo' }
  //   cuenta  → entró con su DNI y contraseña
  //   capitan → entró con la llave del capitán (CLAVE_CAPITAN)
  //   equipo  → entró con la clave compartida del equipo (CLAVE_EQUIPO), si sigue activa
  async function autenticar(req) {
    const token = (req.headers.get('x-sesion') || '').trim();
    if (token) {
      if (!/^[a-f0-9]{64}$/.test(token)) return null;
      const s = (await store.getWithMetadata(`sesiones/${await sha256(token)}`, { type: 'json' }))?.data;
      if (!s || Date.parse(s.vence) < Date.now()) return null;
      if (s.tipo === 'cuenta') {
        const c = (await leer('cuentas', coleccionVacia)).items?.[s.jugadorId];
        if (!c?.hash || c.v !== s.v) return null;
        return { rol: c.esCapitan ? 'capitan' : 'jugador', jugadorId: s.jugadorId, tipo: 'cuenta' };
      }
      if (s.tipo === 'capitan' && s.huella === (await huella(claveCapitan()))) return { rol: 'capitan', jugadorId: null, tipo: 'capitan' };
      if (s.tipo === 'equipo' && claveEquipo() && s.huella === (await huella(claveEquipo())) && (await claveEquipoActiva())) {
        return { rol: 'jugador', jugadorId: null, tipo: 'equipo' };
      }
      return null;
    }
    // Compatibilidad: clave general en cada pedido (versiones anteriores del sitio).
    const clave = (req.headers.get('x-clave') || '').trim();
    if (clave && igualSeguro(clave, claveCapitan())) return { rol: 'capitan', jugadorId: null, tipo: 'capitan' };
    if (clave && claveEquipo() && igualSeguro(clave, claveEquipo()) && (await claveEquipoActiva())) return { rol: 'jugador', jugadorId: null, tipo: 'equipo' };
    return null;
  }

  async function exigir(req, rolMinimo) {
    if (!configurado()) throw new HttpError(503, 'Falta configurar CLAVE_CAPITAN en Netlify.');
    const a = await autenticar(req);
    if (!a) throw new HttpError(401, 'Tu sesión venció o ya no es válida. Volvé a ingresar.');
    if (rolMinimo === 'capitan' && a.rol !== 'capitan') throw new HttpError(403, 'Solo el capitán puede hacer esto.');
    return a;
  }

  // Con cuenta propia solo se edita lo propio. La clave compartida del equipo
  // (mientras siga activa) mantiene el comportamiento anterior.
  function exigirPropio(a, jugadorId) {
    if (a.rol === 'capitan' || a.tipo === 'equipo') return;
    if (a.jugadorId !== jugadorId) throw new HttpError(403, 'Solo podés cambiar tu propia ficha.');
  }

  const veTodo = (a, jugadorId) => a.rol === 'capitan' || (a.tipo === 'cuenta' && a.jugadorId === jugadorId);

  async function crearSesion({ tipo, jugadorId = null, v = 0, huellaClave = '', recordar }) {
    const token = hex(aleatorio(32));
    await store.setJSON(`sesiones/${await sha256(token)}`, {
      tipo, jugadorId, v, huella: huellaClave,
      creada: new Date().toISOString(),
      vence: new Date(Date.now() + (recordar ? SESION_LARGA : SESION_CORTA)).toISOString(),
    });
    return token;
  }

  // Frena a quien prueba contraseñas: 6 errores seguidos bloquean 15 minutos.
  async function revisarIntentos(clave) {
    const d = (await store.getWithMetadata(clave, { type: 'json' }))?.data;
    if (d && d.n >= 6 && Date.now() - Date.parse(d.desde) < 15 * 60_000) {
      throw new HttpError(429, 'Demasiados intentos fallidos. Esperá 15 minutos o pedile un código nuevo al capitán.');
    }
  }
  async function sumarIntento(clave) {
    let d = (await store.getWithMetadata(clave, { type: 'json' }))?.data;
    if (!d || Date.now() - Date.parse(d.desde) > 15 * 60_000) d = { n: 0, desde: new Date().toISOString() };
    d.n++;
    await store.setJSON(clave, d);
  }

  function resumenCuentas(cuentas) {
    const ahora = Date.now();
    return Object.fromEntries(
      Object.entries(cuentas.items || {}).map(([id, c]) => [id, {
        activa: Boolean(c.hash),
        esCapitan: Boolean(c.esCapitan),
        codigoVence: c.codigo && Date.parse(c.codigo.vence) > ahora ? c.codigo.vence : null,
        activada: c.activada || null,
        ultimoIngreso: c.ultimoIngreso || null,
      }])
    );
  }

  async function datosCompletos(a) {
    const [jugadores, partidos, torneos, equipos, config] = await Promise.all([
      leer('jugadores', coleccionVacia),
      leer('partidos', coleccionVacia),
      leer('torneos', coleccionVacia),
      leer('equipos', coleccionVacia),
      leer('config', configPorDefecto),
    ]);
    const cfg = { ...configPorDefecto(), ...config };
    return {
      jugadores: Object.values(jugadores.items || {}).map((j) => paraRol(j, a, cfg)),
      partidos: Object.values(partidos.items || {}),
      torneos: Object.values(torneos.items || {}),
      equipos: Object.values(equipos.items || {}),
      config: configParaRol(cfg, a),
      _cfg: cfg,
    };
  }

  // ── validaciones por entidad ──

  const soloDigitos = (v) => String(v ?? '').replace(/\D/g, '');

  function validarJugador(body, id, previo, a, cfg, { otros, cuenta }) {
    const j = limpiar(body) || {};
    const nombre = String(j.nombre || '').trim();
    if (!nombre) throw new HttpError(400, 'El nombre es obligatorio.');
    let dni = soloDigitos(j.dni).slice(0, 10);
    if (dni && (dni.length < 6 || dni.length > 9)) throw new HttpError(400, 'El DNI no parece válido. Escribilo sin puntos, por ejemplo 30123456.');
    const out = {
      id,
      nombre,
      apellido: String(j.apellido || '').trim(),
      apodo: String(j.apodo || '').trim(),
      genero: j.genero === 'F' ? 'F' : 'M',
      nacimiento: /^\d{4}-\d{2}-\d{2}$/.test(j.nacimiento || '') ? j.nacimiento : '',
      celular: String(j.celular || '').trim().slice(0, 30),
      dni,
      socioGeba: String(j.socioGeba || '').trim().slice(0, 20),
      foto: previo?.foto || '', // la foto solo cambia por /api/fotos
      activo: j.activo !== false,
      ficha: fusionarFicha(j.ficha, previo, a, cfg),
      creado: previo?.creado || j.creado || new Date().toISOString(),
      actualizado: new Date().toISOString(),
    };
    // Quien no ve los datos privados de esta ficha: si los manda vacíos, se conservan.
    if (!veTodo(a, id)) for (const k of CAMPOS_PRIVADOS) if (!out[k] && previo?.[k]) out[k] = previo[k];
    dni = out.dni;
    if (dni) {
      const repetido = otros.find((o) => o.id !== id && o.dni === dni);
      if (repetido) throw new HttpError(409, a.rol === 'capitan' ? `Ese DNI ya está en la ficha de ${repetido.nombre} ${repetido.apellido || ''}`.trim() + '.' : 'Ese DNI ya está cargado en otra ficha. Avisale al capitán.');
    }
    if (!dni && cuenta?.hash) throw new HttpError(400, 'El DNI es el usuario para entrar al sitio: no puede quedar vacío.');
    return out;
  }

  // Lo que recibe cada uno de una ficha: el capitán y el dueño de la ficha ven
  // todo (salvo las notas del capitán, que solo ve el capitán). El resto no ve
  // DNI, Nº de socio ni respuestas privadas; solo sabe qué está cargado.
  function paraRol(j, a, cfg) {
    if (!j || a.rol === 'capitan') return j;
    const propio = a.tipo === 'cuenta' && a.jugadorId === j.id;
    const copia = { ...j, ficha: { ...(j.ficha || {}) } };
    if (!propio) {
      copia.privados = { ficha: {} };
      for (const k of CAMPOS_PRIVADOS) { copia.privados[k] = Boolean(j[k]); copia[k] = ''; }
    }
    for (const q of cfg?.encuesta || []) {
      const vis = visibilidad(q);
      if (vis === 'equipo' || (vis === 'capitan' && propio)) continue;
      if (vis === 'capitan' && !vacio(j.ficha?.[q.id])) copia.privados.ficha[q.id] = true;
      delete copia.ficha[q.id];
    }
    return copia;
  }

  // La encuesta que recibe un jugador: sin las preguntas que son notas del capitán.
  function configParaRol(cfg, a) {
    if (a.rol === 'capitan') return cfg;
    const { acceso, ...resto } = cfg;
    return { ...resto, encuesta: (cfg.encuesta || []).filter((q) => visibilidad(q) !== 'notas') };
  }

  // Ficha que guarda alguien que no es capitán: nunca pisa las notas del
  // capitán, y si no ve las respuestas privadas, tampoco las borra.
  function fusionarFicha(fichaBody, previo, a, cfg) {
    const nueva = fichaBody && typeof fichaBody === 'object' && !Array.isArray(fichaBody) ? fichaBody : {};
    if (a.rol === 'capitan') return nueva;
    const propio = veTodo(a, previo?.id);
    const ficha = { ...(previo?.ficha || {}), ...nueva };
    for (const q of cfg?.encuesta || []) {
      const vis = visibilidad(q);
      const anterior = previo?.ficha?.[q.id];
      const restaurar = () => { if (anterior === undefined) delete ficha[q.id]; else ficha[q.id] = anterior; };
      if (vis === 'notas') restaurar();
      else if (vis === 'capitan' && !propio && vacio(nueva[q.id])) restaurar();
    }
    return ficha;
  }

  const ref = (r) => {
    if (!r || typeof r !== 'object') return null;
    if (r.id && ID_VALIDO.test(r.id)) return { id: r.id };
    const nombre = String(r.nombre || '').trim();
    return nombre ? { nombre } : null;
  };
  const lado = (arr) => (Array.isArray(arr) ? arr.slice(0, 2).map(ref).filter(Boolean) : []);
  const sets = (arr) =>
    (Array.isArray(arr) ? arr : [])
      .slice(0, 5)
      .map((s) => (Array.isArray(s) ? [Math.max(0, Math.min(99, parseInt(s[0], 10))), Math.max(0, Math.min(99, parseInt(s[1], 10)))] : null))
      .filter((s) => s && Number.isFinite(s[0]) && Number.isFinite(s[1]));

  function validarPartido(body, id, previo, a) {
    const p = limpiar(body) || {};
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(p.fecha || '') ? p.fecha : '';
    if (!fecha) throw new HttpError(400, 'La fecha del partido es obligatoria.');
    const ladoA = lado(p.ladoA);
    const ladoB = lado(p.ladoB);
    if (!ladoA.length || !ladoB.length) throw new HttpError(400, 'Faltan jugadores en alguno de los lados.');
    return {
      id,
      fecha,
      modalidad: ['caballeros', 'mixto', 'damas', 'singles'].includes(p.modalidad) ? p.modalidad : 'caballeros',
      ladoA,
      ladoB,
      sets: sets(p.sets),
      ganador: p.ganador === 'A' || p.ganador === 'B' ? p.ganador : null,
      wo: Boolean(p.wo),
      lugar: String(p.lugar || ''),
      notas: String(p.notas || ''),
      cargadoPor: previo?.cargadoPor || a.jugadorId || String(p.cargadoPor || ''),
      editadoPor: previo ? a.jugadorId || '' : '',
      creado: previo?.creado || new Date().toISOString(),
      actualizado: new Date().toISOString(),
    };
  }

  function validarResultadoSerie(partidosBody) {
    const out = {};
    if (!partidosBody || typeof partidosBody !== 'object') return out;
    for (const [slot, m] of Object.entries(partidosBody)) {
      if (!ID_VALIDO.test(slot) || !m || typeof m !== 'object') continue;
      out[slot] = {
        local: lado(m.local),
        visitante: lado(m.visitante),
        sets: sets(m.sets),
        ganador: m.ganador === 'L' || m.ganador === 'V' ? m.ganador : null,
        wo: Boolean(m.wo),
      };
    }
    return out;
  }

  // El capitán edita la estructura del torneo; los resultados de cada serie se
  // conservan desde lo guardado (solo cambian vía PUT .../series/:sid).
  function fusionarTorneo(body, id, existente) {
    const t = limpiar(body) || {};
    const nombre = String(t.nombre || '').trim();
    if (!nombre) throw new HttpError(400, 'El torneo necesita un nombre.');
    const equipos = (Array.isArray(t.equipos) ? t.equipos : [])
      .filter((e) => e && ID_VALIDO.test(e.id) && String(e.nombre || '').trim())
      .map((e) => ({ id: e.id, nombre: String(e.nombre).trim(), propio: Boolean(e.propio) }));
    const formato = (Array.isArray(t.formato) && t.formato.length ? t.formato : FORMATO_SERIE_POR_DEFECTO)
      .filter((f) => f && ID_VALIDO.test(f.id))
      .map((f) => ({
        id: f.id,
        nombre: String(f.nombre || f.id),
        modalidad: ['caballeros', 'mixto', 'damas', 'singles'].includes(f.modalidad) ? f.modalidad : 'caballeros',
      }));
    const previas = new Map((existente?.series || []).map((s) => [s.id, s]));
    const series = (Array.isArray(t.series) ? t.series : [])
      .filter((s) => s && ID_VALIDO.test(s.id))
      .map((s) => ({
        id: s.id,
        fecha: Math.max(1, parseInt(s.fecha, 10) || 1),
        dia: /^\d{4}-\d{2}-\d{2}$/.test(s.dia || '') ? s.dia : '',
        localId: String(s.localId || ''),
        visitanteId: String(s.visitanteId || ''),
        partidos: previas.get(s.id)?.partidos || {},
      }));
    const puntos = { ...PUNTOS_POR_DEFECTO };
    for (const k of Object.keys(puntos)) if (t.puntos && Number.isFinite(Number(t.puntos[k]))) puntos[k] = Number(t.puntos[k]);
    return {
      id,
      nombre,
      anio: parseInt(t.anio, 10) || new Date().getFullYear(),
      estado: ['proximo', 'en_curso', 'finalizado'].includes(t.estado) ? t.estado : 'proximo',
      equipos,
      formato,
      puntos,
      series,
      notas: String(t.notas || ''),
      creado: existente?.creado || new Date().toISOString(),
      actualizado: new Date().toISOString(),
    };
  }

  // Versión pública (sin fichas): nombres de nuestros jugadores resueltos.
  function torneosPublicos(torneos, jugadores) {
    const nombres = new Map(
      jugadores.map((j) => [j.id, j.apodo || `${j.nombre}${j.apellido ? ' ' + j.apellido[0] + '.' : ''}`])
    );
    const pub = (r) => (r.id ? { nombre: nombres.get(r.id) || '—' } : { nombre: r.nombre });
    return torneos.map((t) => ({
      ...t,
      series: (t.series || []).map((s) => ({
        ...s,
        partidos: Object.fromEntries(
          Object.entries(s.partidos || {}).map(([k, m]) => [k, { ...m, local: (m.local || []).map(pub), visitante: (m.visitante || []).map(pub) }])
        ),
      })),
    }));
  }

  const validarClaveNueva = (clave) => {
    const c = String(clave || '');
    if (c.length < MIN_CLAVE) throw new HttpError(400, `La contraseña tiene que tener al menos ${MIN_CLAVE} caracteres.`);
    if (c.length > 200) throw new HttpError(400, 'La contraseña es demasiado larga.');
    return c;
  };

  // ── rutas ──

  async function rutear(req) {
    const url = new URL(req.url);
    const partes = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    const [recurso, id, sub, subId] = partes;
    const m = req.method.toUpperCase();

    if (recurso === 'estado' && m === 'GET') {
      return json({ ok: true, configurado: configurado(), claveEquipo: configurado() && (await claveEquipoActiva()), version: VERSION_DATOS });
    }

    // Ingreso: con DNI y contraseña, o con una clave general (capitán o equipo).
    if (recurso === 'login' && m === 'POST') {
      if (!configurado()) throw new HttpError(503, 'Falta configurar CLAVE_CAPITAN en Netlify.');
      const body = await leerCuerpo(req);
      const recordar = body.recordar !== false;
      const dni = soloDigitos(body.dni);
      if (dni) {
        const claveIntentos = `intentos/${await sha256('dni:' + dni)}`;
        await revisarIntentos(claveIntentos);
        const [jugadores, cuentas] = await Promise.all([leer('jugadores', coleccionVacia), leer('cuentas', coleccionVacia)]);
        const j = Object.values(jugadores.items || {}).find((x) => x.dni === dni);
        const c = j ? cuentas.items?.[j.id] : null;
        // Se calcula el hash aunque no exista la cuenta, para no delatar qué DNI tienen cuenta.
        const calculado = await hashClave(String(body.clave || ''), c?.sal, c?.iter);
        if (!c?.hash || !igualSeguro(calculado.hash, c.hash)) {
          await sumarIntento(claveIntentos);
          await espera(400);
          throw new HttpError(401, 'DNI o contraseña incorrectos.');
        }
        await store.delete(claveIntentos);
        await mutar('cuentas', coleccionVacia, (doc) => {
          if (doc.items[j.id]) doc.items[j.id].ultimoIngreso = new Date().toISOString();
          return { doc, valor: true };
        });
        const sesion = await crearSesion({ tipo: 'cuenta', jugadorId: j.id, v: c.v, recordar });
        return json({ sesion, rol: c.esCapitan ? 'capitan' : 'jugador', tipo: 'cuenta', jugadorId: j.id });
      }
      const clave = String(body.clave || '').trim();
      if (clave && igualSeguro(clave, claveCapitan())) {
        const sesion = await crearSesion({ tipo: 'capitan', huellaClave: await huella(claveCapitan()), recordar });
        return json({ sesion, rol: 'capitan', tipo: 'capitan', jugadorId: null });
      }
      if (clave && claveEquipo() && igualSeguro(clave, claveEquipo())) {
        if (!(await claveEquipoActiva())) throw new HttpError(401, 'La clave del equipo ya no se usa. Entrá con tu DNI y tu contraseña.');
        const sesion = await crearSesion({ tipo: 'equipo', huellaClave: await huella(claveEquipo()), recordar });
        return json({ sesion, rol: 'jugador', tipo: 'equipo', jugadorId: null });
      }
      await espera(600);
      throw new HttpError(401, 'Esa clave no es correcta.');
    }

    // Primera vez: código del capitán + DNI + contraseña nueva.
    if (recurso === 'activar' && m === 'POST') {
      if (!configurado()) throw new HttpError(503, 'Falta configurar CLAVE_CAPITAN en Netlify.');
      const body = await leerCuerpo(req);
      const dni = soloDigitos(body.dni);
      if (dni.length < 6 || dni.length > 9) throw new HttpError(400, 'Escribí tu DNI sin puntos, por ejemplo 30123456.');
      const clave = validarClaveNueva(body.clave);
      const codigo = normalizarCodigo(body.codigo);
      const hashCodigo = await sha256('codigo:' + codigo);
      const [jugadores, cuentas] = await Promise.all([leer('jugadores', coleccionVacia), leer('cuentas', coleccionVacia)]);
      const jid = Object.keys(cuentas.items || {}).find((k) => {
        const c = cuentas.items[k];
        return c.codigo && c.codigo.hash === hashCodigo && Date.parse(c.codigo.vence) > Date.now();
      });
      if (!codigo || !jid) {
        await espera(600);
        throw new HttpError(400, 'El código no es válido o ya venció. Pedile uno nuevo al capitán.');
      }
      const j = jugadores.items?.[jid];
      if (!j) throw new HttpError(404, 'La ficha de ese código ya no existe. Avisale al capitán.');
      if (j.dni && j.dni !== dni) throw new HttpError(400, 'Ese DNI no coincide con el de tu ficha. Revisalo o avisale al capitán.');
      if (Object.values(jugadores.items).some((o) => o.id !== jid && o.dni === dni)) throw new HttpError(409, 'Ese DNI ya está en otra ficha. Avisale al capitán.');
      if (!j.dni) {
        await mutar('jugadores', coleccionVacia, (doc) => {
          if (doc.items[jid]) { doc.items[jid].dni = dni; doc.items[jid].actualizado = new Date().toISOString(); }
          return { doc, valor: true };
        });
      }
      const h = await hashClave(clave);
      const cuenta = await mutar('cuentas', coleccionVacia, (doc) => {
        const c = doc.items[jid];
        if (!c?.codigo || c.codigo.hash !== hashCodigo) throw new HttpError(400, 'El código ya se usó. Pedile uno nuevo al capitán.');
        Object.assign(c, h, { codigo: null, v: (c.v || 0) + 1, activada: new Date().toISOString(), ultimoIngreso: new Date().toISOString() });
        return { doc, valor: c };
      });
      const sesion = await crearSesion({ tipo: 'cuenta', jugadorId: jid, v: cuenta.v, recordar: body.recordar !== false });
      return json({ sesion, rol: cuenta.esCapitan ? 'capitan' : 'jugador', tipo: 'cuenta', jugadorId: jid });
    }

    if (recurso === 'salir' && m === 'POST') {
      const token = (req.headers.get('x-sesion') || '').trim();
      if (/^[a-f0-9]{64}$/.test(token)) await store.delete(`sesiones/${await sha256(token)}`);
      return json({ ok: true });
    }

    // Cambiar la propia contraseña (cierra la sesión en los otros dispositivos).
    if (recurso === 'cuenta' && id === 'clave' && m === 'POST') {
      const a = await exigir(req, 'jugador');
      if (a.tipo !== 'cuenta') throw new HttpError(400, 'Entraste con una clave general: no hay contraseña propia para cambiar.');
      const body = await leerCuerpo(req);
      const nueva = validarClaveNueva(body.nueva);
      const c = (await leer('cuentas', coleccionVacia)).items?.[a.jugadorId];
      const actual = await hashClave(String(body.actual || ''), c.sal, c.iter);
      if (!igualSeguro(actual.hash, c.hash)) { await espera(400); throw new HttpError(400, 'La contraseña actual no es correcta.'); }
      const h = await hashClave(nueva);
      const cuenta = await mutar('cuentas', coleccionVacia, (doc) => {
        Object.assign(doc.items[a.jugadorId], h, { v: (doc.items[a.jugadorId].v || 0) + 1 });
        return { doc, valor: doc.items[a.jugadorId] };
      });
      const sesion = await crearSesion({ tipo: 'cuenta', jugadorId: a.jugadorId, v: cuenta.v, recordar: body.recordar !== false });
      return json({ ok: true, sesion });
    }

    // Accesos de cada jugador (solo capitán)
    if (recurso === 'cuentas' && id) {
      if (!ID_VALIDO.test(id)) throw new HttpError(400, 'Identificador inválido.');
      await exigir(req, 'capitan');
      const jugadores = await leer('jugadores', coleccionVacia);
      if (!jugadores.items?.[id]) throw new HttpError(404, 'No encontramos a ese jugador.');
      const nueva = () => ({ hash: null, v: 0, esCapitan: false, codigo: null, creada: new Date().toISOString() });

      if (sub === 'codigo' && m === 'POST') {
        const codigo = nuevoCodigo();
        const vence = new Date(Date.now() + VIGENCIA_CODIGO).toISOString();
        const hashCodigo = await sha256('codigo:' + codigo);
        await mutar('cuentas', coleccionVacia, (doc) => {
          doc.items[id] ||= nueva();
          doc.items[id].codigo = { hash: hashCodigo, vence };
          return { doc, valor: true };
        });
        return json({ codigo: formatoCodigo(codigo), vence, cuentas: resumenCuentas(await leer('cuentas', coleccionVacia)) });
      }
      if (!sub && m === 'PUT') {
        const body = await leerCuerpo(req);
        await mutar('cuentas', coleccionVacia, (doc) => {
          doc.items[id] ||= nueva();
          if (typeof body.esCapitan === 'boolean') doc.items[id].esCapitan = body.esCapitan;
          return { doc, valor: true };
        });
        return json({ cuentas: resumenCuentas(await leer('cuentas', coleccionVacia)) });
      }
      if (!sub && m === 'DELETE') {
        await mutar('cuentas', coleccionVacia, (doc) => {
          const c = doc.items[id];
          if (c) Object.assign(c, { hash: null, sal: null, codigo: null, v: (c.v || 0) + 1 });
          return { doc, valor: true };
        });
        return json({ cuentas: resumenCuentas(await leer('cuentas', coleccionVacia)) });
      }
    }

    if (recurso === 'publico' && m === 'GET') {
      const d = await datosCompletos({ rol: 'capitan' });
      return json({ equipo: d.config.equipo, torneos: torneosPublicos(d.torneos, d.jugadores) });
    }

    if (recurso === 'datos' && m === 'GET') {
      const a = await exigir(req, 'jugador');
      const { _cfg, ...d } = await datosCompletos(a);
      const extra = {};
      if (a.rol === 'capitan') {
        extra.cuentas = resumenCuentas(await leer('cuentas', coleccionVacia));
        extra.acceso = { claveEquipoDisponible: Boolean(claveEquipo()), claveEquipoActiva: await claveEquipoActiva(_cfg) };
      }
      return json({ ...d, ...extra, rol: a.rol, tipo: a.tipo, yo: a.jugadorId });
    }

    if (recurso === 'config' && m === 'PUT') {
      await exigir(req, 'capitan');
      const body = limpiar(await leerCuerpo(req)) || {};
      const valor = await mutar('config', configPorDefecto, (doc) => {
        if (body.equipo) doc.equipo = { nombre: String(body.equipo.nombre || doc.equipo?.nombre || 'Antártida'), lema: String(body.equipo.lema || '') };
        if (body.proximoTorneo) {
          const inicio = String(body.proximoTorneo.inicio || '');
          doc.proximoTorneo = {
            nombre: String(body.proximoTorneo.nombre || '').trim().slice(0, 80),
            inicio: /^\d{4}-\d{2}-\d{2}$/.test(inicio) ? inicio : '',
          };
        }
        if (body.contacto) {
          const numero = numeroWhatsapp(body.contacto.whatsapp);
          if (String(body.contacto.whatsapp || '').trim() && !numero) throw new HttpError(400, 'Ese número no parece válido. Escribilo con código de país y de área, por ejemplo +54 11 5578-1151.');
          doc.contacto = { whatsapp: numero, nombre: String(body.contacto.nombre || '').trim().slice(0, 40) };
        }
        if (body.acceso && typeof body.acceso.claveEquipo === 'boolean') doc.acceso = { ...(doc.acceso || {}), claveEquipo: body.acceso.claveEquipo };
        if (Array.isArray(body.encuesta)) {
          doc.encuesta = body.encuesta
            .filter((q) => q && ID_VALIDO.test(q.id) && !IDS_RESERVADOS.includes(q.id) && String(q.etiqueta || '').trim())
            .map((q) => ({
              id: q.id,
              etiqueta: String(q.etiqueta).trim(),
              tipo: ['texto', 'parrafo', 'numero', 'fecha', 'opcion', 'multiple', 'escala', 'tabla', 'ranking'].includes(q.tipo) ? q.tipo : 'texto',
              opciones: Array.isArray(q.opciones) ? q.opciones.map(String).filter(Boolean).slice(0, 40) : [],
              // Solo para el tipo "tabla": títulos de columna, cantidad de renglones y qué va en cada casilla.
              columnas: Array.isArray(q.columnas) ? q.columnas.map((c) => String(c).trim().slice(0, 60)).filter(Boolean).slice(0, 8) : [],
              filas: Math.max(1, Math.min(20, parseInt(q.filas, 10) || 6)),
              celdas: ['jugador', 'equipo'].includes(q.celdas) ? q.celdas : 'texto',
              // Solo para el tipo "ranking": qué se ordena y cuántas posiciones (0 = todos).
              fuente: q.fuente === 'jugadores' ? 'jugadores' : 'equipos',
              posiciones: Math.max(0, Math.min(40, parseInt(q.posiciones, 10) || 0)),
              requerido: Boolean(q.requerido),
              enFicha: Boolean(q.enFicha),
              visibilidad: visibilidad(q),
              ayuda: String(q.ayuda || ''),
            }));
        }
        doc.version = VERSION_DATOS;
        return { doc, valor: doc };
      });
      return json(valor);
    }

    if (recurso === 'importar' && m === 'POST') {
      await exigir(req, 'capitan');
      const body = limpiar(await leerCuerpo(req, MAX_IMPORT)) || {};
      for (const col of COLECCIONES) {
        if (!Array.isArray(body[col])) throw new HttpError(400, `El respaldo no tiene "${col}".`);
      }
      for (const col of COLECCIONES) {
        const items = {};
        for (const it of body[col]) if (it && ID_VALIDO.test(it.id)) items[it.id] = it;
        await store.setJSON(col, { items });
      }
      if (Array.isArray(body.equipos)) {
        const items = {};
        for (const it of body.equipos) if (it && ID_VALIDO.test(it.id)) items[it.id] = it;
        await store.setJSON('equipos', { items });
      }
      if (body.config && typeof body.config === 'object') await store.setJSON('config', { ...configPorDefecto(), ...body.config });
      return json({ ok: true });
    }

    // Equipos de la categoría (los rivales y el nuestro). Por ahora, solo el nombre.
    if (recurso === 'equipos' && id) {
      if (!ID_VALIDO.test(id)) throw new HttpError(400, 'Identificador inválido.');
      await exigir(req, 'capitan');
      if (m === 'PUT') {
        const body = limpiar(await leerCuerpo(req)) || {};
        const nombre = String(body.nombre || '').trim().replace(/\s+/g, ' ').slice(0, 80);
        if (!nombre) throw new HttpError(400, 'El equipo necesita un nombre.');
        const valor = await mutar('equipos', coleccionVacia, (doc) => {
          const repetido = Object.values(doc.items).find((e) => e.id !== id && e.nombre.toLowerCase() === nombre.toLowerCase());
          if (repetido) throw new HttpError(409, `Ya hay un equipo que se llama “${repetido.nombre}”.`);
          const previo = doc.items[id];
          const propio = Boolean(body.propio);
          if (propio) for (const e of Object.values(doc.items)) e.propio = false; // uno solo es el nuestro
          doc.items[id] = { id, nombre, propio, creado: previo?.creado || new Date().toISOString(), actualizado: new Date().toISOString() };
          return { doc, valor: Object.values(doc.items) };
        });
        return json({ equipos: valor });
      }
      if (m === 'DELETE') {
        const valor = await mutar('equipos', coleccionVacia, (doc) => {
          delete doc.items[id];
          return { doc, valor: Object.values(doc.items) };
        });
        return json({ equipos: valor });
      }
    }

    if (recurso === 'fotos' && id) {
      if (!ID_VALIDO.test(id)) throw new HttpError(400, 'Identificador inválido.');
      const a = await exigir(req, 'jugador');
      const clave = `fotos/${id}`;

      if (m === 'GET') {
        const r = await store.getWithMetadata(clave, { type: 'json' });
        if (!r?.data) throw new HttpError(404, 'Ese jugador no tiene foto.');
        // Con ?v= la dirección cambia en cada foto nueva: se puede guardar en caché.
        const cache = url.searchParams.get('v') ? { 'cache-control': 'private, max-age=31536000, immutable' } : {};
        return json(r.data, 200, cache);
      }

      exigirPropio(a, id);
      const cfg = await leer('config', configPorDefecto);

      if (m === 'PUT') {
        const body = await leerCuerpo(req);
        const tipo = String(body.tipo || '');
        const datos = String(body.datos || '');
        if (!TIPOS_FOTO.includes(tipo)) throw new HttpError(400, 'La foto tiene que ser JPG, PNG o WebP.');
        if (!datos || datos.length > MAX_FOTO_B64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(datos)) throw new HttpError(400, 'La foto es demasiado grande o está dañada.');
        const existe = (await leer('jugadores', coleccionVacia)).items?.[id];
        if (!existe) throw new HttpError(404, 'Primero guardá la ficha del jugador.');
        await store.setJSON(clave, { tipo, datos });
        const valor = await mutar('jugadores', coleccionVacia, (doc) => {
          const j = doc.items[id];
          if (!j) throw new HttpError(404, 'No encontramos a ese jugador.');
          j.foto = Date.now().toString(36);
          j.actualizado = new Date().toISOString();
          return { doc, valor: j };
        });
        return json(paraRol(valor, a, cfg));
      }

      if (m === 'DELETE') {
        await store.delete(clave);
        const valor = await mutar('jugadores', coleccionVacia, (doc) => {
          const j = doc.items[id];
          if (!j) throw new HttpError(404, 'No encontramos a ese jugador.');
          j.foto = '';
          j.actualizado = new Date().toISOString();
          return { doc, valor: j };
        });
        return json(paraRol(valor, a, cfg));
      }
    }

    if (COLECCIONES.includes(recurso) && id) {
      if (!ID_VALIDO.test(id)) throw new HttpError(400, 'Identificador inválido.');

      // Resultado de una serie de torneo (cualquier jugador del equipo)
      if (recurso === 'torneos' && sub === 'series' && subId && m === 'PUT') {
        await exigir(req, 'jugador');
        const body = await leerCuerpo(req);
        const resultado = validarResultadoSerie(limpiar(body.partidos));
        const valor = await mutar('torneos', coleccionVacia, (doc) => {
          const t = doc.items[id];
          if (!t) throw new HttpError(404, 'No encontramos ese torneo.');
          const s = (t.series || []).find((x) => x.id === subId);
          if (!s) throw new HttpError(404, 'No encontramos esa serie.');
          s.partidos = resultado;
          if (/^\d{4}-\d{2}-\d{2}$/.test(body.dia || '')) s.dia = body.dia;
          t.actualizado = new Date().toISOString();
          return { doc, valor: t };
        });
        return json(valor);
      }

      if (m === 'PUT') {
        const a = await exigir(req, recurso === 'torneos' ? 'capitan' : 'jugador');
        if (recurso === 'jugadores') exigirPropio(a, id);
        const body = await leerCuerpo(req);
        const cfg = recurso === 'jugadores' ? await leer('config', configPorDefecto) : null;
        const cuentas = recurso === 'jugadores' ? await leer('cuentas', coleccionVacia) : null;
        const valor = await mutar(recurso, coleccionVacia, (doc) => {
          const previo = doc.items[id];
          let item;
          if (recurso === 'jugadores') item = validarJugador(body, id, previo, a, cfg, { otros: Object.values(doc.items), cuenta: cuentas.items?.[id] });
          else if (recurso === 'partidos') item = validarPartido(body, id, previo, a);
          else item = fusionarTorneo(body, id, previo);
          doc.items[id] = item;
          return { doc, valor: item };
        });
        return json(recurso === 'jugadores' ? paraRol(valor, a, cfg) : valor);
      }

      if (m === 'DELETE') {
        await exigir(req, recurso === 'partidos' ? 'jugador' : 'capitan');
        await mutar(recurso, coleccionVacia, (doc) => {
          delete doc.items[id];
          return { doc, valor: true };
        });
        if (recurso === 'jugadores') {
          await store.delete(`fotos/${id}`).catch(() => {});
          await mutar('cuentas', coleccionVacia, (doc) => { delete doc.items[id]; return { doc, valor: true }; });
        }
        return json({ ok: true });
      }
    }

    throw new HttpError(404, 'Ruta de la API inexistente.');
  }

  return async function handle(req) {
    try {
      return await rutear(req);
    } catch (e) {
      if (e instanceof HttpError) return error(e.status, e.message);
      console.error(e);
      return error(500, 'Error inesperado del servidor. Probá de nuevo.');
    }
  };
}

// ── store en memoria / localStorage (tests y modo demo) ──────────────────────

export function crearStoreLocal(persistencia) {
  // persistencia: { leer(clave), escribir(clave, string), borrar(clave) } u omitido (memoria)
  const memoria = new Map();
  const leerRaw = (k) => (persistencia ? persistencia.leer(k) : memoria.get(k) ?? null);
  const escribirRaw = (k, v) => (persistencia ? persistencia.escribir(k, v) : memoria.set(k, v));
  const borrarRaw = (k) => (persistencia ? persistencia.borrar?.(k) : memoria.delete(k));
  return {
    async getWithMetadata(clave) {
      const raw = leerRaw(clave);
      if (raw == null) return null;
      const { etag, data } = JSON.parse(raw);
      return { data: structuredClone(data), etag, metadata: {} };
    },
    async setJSON(clave, data, opciones = {}) {
      const raw = leerRaw(clave);
      const actual = raw == null ? null : JSON.parse(raw);
      if (opciones.onlyIfNew && actual) return { modified: false };
      if (opciones.onlyIfMatch && (!actual || actual.etag !== opciones.onlyIfMatch)) return { modified: false };
      const etag = `"${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}"`;
      escribirRaw(clave, JSON.stringify({ etag, data }));
      return { modified: true, etag };
    },
    async delete(clave) {
      borrarRaw(clave);
    },
  };
}
