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

// ── handler ──────────────────────────────────────────────────────────────────

export function createHandler({ store, env }) {
  const claveEquipo = () => (env('CLAVE_EQUIPO') || '').trim();
  const claveCapitan = () => (env('CLAVE_CAPITAN') || '').trim();
  const configurado = () => Boolean(claveEquipo() && claveCapitan());

  function rolDe(req) {
    const clave = (req.headers.get('x-clave') || '').trim();
    if (!clave) return null;
    if (igualSeguro(clave, claveCapitan())) return 'capitan';
    if (igualSeguro(clave, claveEquipo())) return 'jugador';
    return null;
  }

  function exigir(req, rolMinimo) {
    if (!configurado()) throw new HttpError(503, 'Faltan configurar CLAVE_EQUIPO y CLAVE_CAPITAN en Netlify.');
    const rol = rolDe(req);
    if (!rol) throw new HttpError(401, 'Clave incorrecta o vencida. Volvé a ingresar.');
    if (rolMinimo === 'capitan' && rol !== 'capitan') throw new HttpError(403, 'Solo el capitán puede hacer esto.');
    return rol;
  }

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

  async function datosCompletos(rol = 'capitan') {
    const [jugadores, partidos, torneos, config] = await Promise.all([
      leer('jugadores', coleccionVacia),
      leer('partidos', coleccionVacia),
      leer('torneos', coleccionVacia),
      leer('config', configPorDefecto),
    ]);
    const cfg = { ...configPorDefecto(), ...config };
    return {
      jugadores: Object.values(jugadores.items || {}).map((j) => paraRol(j, rol, cfg)),
      partidos: Object.values(partidos.items || {}),
      torneos: Object.values(torneos.items || {}),
      config: configParaRol(cfg, rol),
    };
  }

  // ── validaciones por entidad ──

  const soloDigitos = (v) => String(v ?? '').replace(/\D/g, '');

  function validarJugador(body, id, previo, rol, cfg) {
    const j = limpiar(body) || {};
    const nombre = String(j.nombre || '').trim();
    if (!nombre) throw new HttpError(400, 'El nombre es obligatorio.');
    const dni = soloDigitos(j.dni).slice(0, 10);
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
      ficha: fusionarFicha(j.ficha, previo, rol, cfg),
      creado: previo?.creado || j.creado || new Date().toISOString(),
      actualizado: new Date().toISOString(),
    };
    // Un jugador no ve los datos privados: si los manda vacíos, se conservan los guardados.
    if (rol !== 'capitan') for (const k of CAMPOS_PRIVADOS) if (!out[k] && previo?.[k]) out[k] = previo[k];
    return out;
  }

  // Lo que recibe un jugador (no capitán): sin DNI, sin Nº de socio y sin las
  // respuestas privadas. Solo se le dice qué datos privados ya están cargados.
  function paraRol(j, rol, cfg) {
    if (rol === 'capitan' || !j) return j;
    const copia = { ...j, ficha: { ...(j.ficha || {}) }, privados: { ficha: {} } };
    for (const k of CAMPOS_PRIVADOS) { copia.privados[k] = Boolean(j[k]); copia[k] = ''; }
    for (const q of cfg?.encuesta || []) {
      const vis = visibilidad(q);
      if (vis === 'equipo') continue;
      if (vis === 'capitan' && !vacio(j.ficha?.[q.id])) copia.privados.ficha[q.id] = true;
      delete copia.ficha[q.id];
    }
    return copia;
  }

  // La encuesta que recibe un jugador: sin las preguntas que son notas del capitán.
  function configParaRol(cfg, rol) {
    if (rol === 'capitan') return cfg;
    return { ...cfg, encuesta: (cfg.encuesta || []).filter((q) => visibilidad(q) !== 'notas') };
  }

  // Ficha que guarda un jugador: no puede leer ni pisar lo privado.
  function fusionarFicha(fichaBody, previo, rol, cfg) {
    const nueva = fichaBody && typeof fichaBody === 'object' && !Array.isArray(fichaBody) ? fichaBody : {};
    if (rol === 'capitan') return nueva;
    const ficha = { ...(previo?.ficha || {}), ...nueva };
    for (const q of cfg?.encuesta || []) {
      const vis = visibilidad(q);
      const anterior = previo?.ficha?.[q.id];
      const restaurar = () => { if (anterior === undefined) delete ficha[q.id]; else ficha[q.id] = anterior; };
      if (vis === 'notas') restaurar();
      else if (vis === 'capitan' && vacio(nueva[q.id])) restaurar();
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

  function validarPartido(body, id) {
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
      cargadoPor: String(p.cargadoPor || ''),
      creado: p.creado || new Date().toISOString(),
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

  // ── rutas ──

  async function rutear(req) {
    const url = new URL(req.url);
    const partes = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    const [recurso, id, sub, subId] = partes;
    const m = req.method.toUpperCase();

    if (recurso === 'estado' && m === 'GET') return json({ ok: true, configurado: configurado(), version: VERSION_DATOS });

    if (recurso === 'login' && m === 'POST') {
      if (!configurado()) throw new HttpError(503, 'Faltan configurar CLAVE_EQUIPO y CLAVE_CAPITAN en Netlify.');
      const body = await leerCuerpo(req);
      const falso = new Request(req.url, { headers: { 'x-clave': String(body.clave || '') } });
      const rol = rolDe(falso);
      if (!rol) {
        await espera(600); // frena intentos a lo bruto
        throw new HttpError(401, 'Esa clave no es correcta.');
      }
      return json({ rol });
    }

    if (recurso === 'publico' && m === 'GET') {
      const d = await datosCompletos();
      return json({ equipo: d.config.equipo, torneos: torneosPublicos(d.torneos, d.jugadores) });
    }

    if (recurso === 'datos' && m === 'GET') {
      const rol = exigir(req, 'jugador');
      return json({ ...(await datosCompletos(rol)), rol });
    }

    if (recurso === 'config' && m === 'PUT') {
      exigir(req, 'capitan');
      const body = limpiar(await leerCuerpo(req)) || {};
      const valor = await mutar('config', configPorDefecto, (doc) => {
        if (body.equipo) doc.equipo = { nombre: String(body.equipo.nombre || doc.equipo?.nombre || 'Antártida'), lema: String(body.equipo.lema || '') };
        if (Array.isArray(body.encuesta)) {
          doc.encuesta = body.encuesta
            .filter((q) => q && ID_VALIDO.test(q.id) && !IDS_RESERVADOS.includes(q.id) && String(q.etiqueta || '').trim())
            .map((q) => ({
              id: q.id,
              etiqueta: String(q.etiqueta).trim(),
              tipo: ['texto', 'parrafo', 'numero', 'fecha', 'opcion', 'multiple', 'escala'].includes(q.tipo) ? q.tipo : 'texto',
              opciones: Array.isArray(q.opciones) ? q.opciones.map(String).filter(Boolean).slice(0, 40) : [],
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
      exigir(req, 'capitan');
      const body = limpiar(await leerCuerpo(req, MAX_IMPORT)) || {};
      for (const col of COLECCIONES) {
        if (!Array.isArray(body[col])) throw new HttpError(400, `El respaldo no tiene "${col}".`);
      }
      for (const col of COLECCIONES) {
        const items = {};
        for (const it of body[col]) if (it && ID_VALIDO.test(it.id)) items[it.id] = it;
        await store.setJSON(col, { items });
      }
      if (body.config && typeof body.config === 'object') await store.setJSON('config', { ...configPorDefecto(), ...body.config });
      return json({ ok: true });
    }

    if (recurso === 'fotos' && id) {
      if (!ID_VALIDO.test(id)) throw new HttpError(400, 'Identificador inválido.');
      const rol = exigir(req, 'jugador');
      const clave = `fotos/${id}`;
      const cfg = await leer('config', configPorDefecto);

      if (m === 'GET') {
        const r = await store.getWithMetadata(clave, { type: 'json' });
        if (!r?.data) throw new HttpError(404, 'Ese jugador no tiene foto.');
        // Con ?v= la dirección cambia en cada foto nueva: se puede guardar en caché.
        const cache = url.searchParams.get('v') ? { 'cache-control': 'private, max-age=31536000, immutable' } : {};
        return json(r.data, 200, cache);
      }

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
        return json(paraRol(valor, rol, cfg));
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
        return json(paraRol(valor, rol, cfg));
      }
    }

    if (COLECCIONES.includes(recurso) && id) {
      if (!ID_VALIDO.test(id)) throw new HttpError(400, 'Identificador inválido.');

      // Resultado de una serie de torneo (cualquier jugador del equipo)
      if (recurso === 'torneos' && sub === 'series' && subId && m === 'PUT') {
        exigir(req, 'jugador');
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
        const rol = exigir(req, recurso === 'torneos' ? 'capitan' : 'jugador');
        const body = await leerCuerpo(req);
        const cfg = recurso === 'jugadores' ? await leer('config', configPorDefecto) : null;
        const valor = await mutar(recurso, coleccionVacia, (doc) => {
          const previo = doc.items[id];
          let item;
          if (recurso === 'jugadores') item = validarJugador(body, id, previo, rol, cfg);
          else if (recurso === 'partidos') item = validarPartido({ ...body, creado: previo?.creado }, id);
          else item = fusionarTorneo(body, id, previo);
          doc.items[id] = item;
          return { doc, valor: item };
        });
        return json(recurso === 'jugadores' ? paraRol(valor, rol, cfg) : valor);
      }

      if (m === 'DELETE') {
        exigir(req, recurso === 'partidos' ? 'jugador' : 'capitan');
        await mutar(recurso, coleccionVacia, (doc) => {
          delete doc.items[id];
          return { doc, valor: true };
        });
        if (recurso === 'jugadores') await store.delete(`fotos/${id}`).catch(() => {});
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
