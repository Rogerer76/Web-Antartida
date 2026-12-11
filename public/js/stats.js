// Cálculos: partidos normalizados, estadísticas por jugador, parejas y tabla
// de posiciones. Sin dependencias del DOM (se prueba con Node).

export const MODALIDADES = { caballeros: 'Caballeros', mixto: 'Mixto', damas: 'Damas', singles: 'Singles' };

// Resumen de sets desde el lado A. Un tercer set con 10 o más puntos se toma
// como súper tie-break: cuenta como set y como un solo game.
export function resumenSets(sets = []) {
  let sa = 0, sb = 0, ga = 0, gb = 0;
  sets.forEach(([a, b], i) => {
    if (a === b) return;
    if (a > b) sa++; else sb++;
    const superTb = i === 2 && Math.max(a, b) >= 10;
    if (superTb) { if (a > b) ga++; else gb++; } else { ga += a; gb += b; }
  });
  return { sa, sb, ga, gb };
}

export function ganadorPorSets(sets) {
  const { sa, sb } = resumenSets(sets);
  if (sa === sb) return null;
  return sa > sb ? 'A' : 'B';
}

export const textoSets = (sets = [], invertir = false) =>
  sets.map(([a, b]) => (invertir ? `${b}-${a}` : `${a}-${b}`)).join('  ');

// Todos los partidos (amistosos + torneos) con la misma forma:
// { id, origen, fecha, modalidad, ladoA, ladoB, sets, ganador:'A'|'B', ... }
export function partidosNormalizados(data) {
  const out = [];
  for (const p of data.partidos || []) {
    if (!p.ganador) continue;
    out.push({ ...p, origen: 'amistoso' });
  }
  for (const t of data.torneos || []) {
    const equipos = new Map((t.equipos || []).map((e) => [e.id, e]));
    for (const s of t.series || []) {
      for (const slot of t.formato || []) {
        const m = s.partidos?.[slot.id];
        if (!m || !m.ganador) continue;
        out.push({
          id: `${t.id}:${s.id}:${slot.id}`,
          origen: 'torneo',
          torneoId: t.id,
          torneoNombre: t.nombre,
          serieId: s.id,
          fechaNro: s.fecha,
          fecha: s.dia || `${t.anio}-01-01`,
          modalidad: slot.modalidad,
          slot: slot.nombre,
          ladoA: m.local || [],
          ladoB: m.visitante || [],
          equipoA: equipos.get(s.localId)?.nombre || '',
          equipoB: equipos.get(s.visitanteId)?.nombre || '',
          sets: m.sets || [],
          ganador: m.ganador === 'L' ? 'A' : 'B',
          wo: Boolean(m.wo),
        });
      }
    }
  }
  return out.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || String(b.id).localeCompare(String(a.id)));
}

export function filtrar(partidos, f = {}) {
  return partidos.filter((p) => {
    if (f.anio && !String(p.fecha || '').startsWith(String(f.anio))) return false;
    if (f.origen && p.origen !== f.origen) return false;
    if (f.modalidad && p.modalidad !== f.modalidad) return false;
    if (f.torneoId && p.torneoId !== f.torneoId) return false;
    if (f.jugadorId && !ladoDe(p, f.jugadorId)) return false;
    return true;
  });
}

export function ladoDe(p, jugadorId) {
  if ((p.ladoA || []).some((r) => r.id === jugadorId)) return 'A';
  if ((p.ladoB || []).some((r) => r.id === jugadorId)) return 'B';
  return null;
}

const claveRef = (r) => (r.id ? r.id : 'x:' + String(r.nombre || '').trim().toLowerCase());

export function statsJugador(jugadorId, partidos) {
  const s = {
    pj: 0, pg: 0, pp: 0, setsG: 0, setsP: 0, gamesG: 0, gamesP: 0,
    porModalidad: {}, porOrigen: {}, companeros: {}, rivales: {},
    forma: [], racha: { tipo: null, n: 0 }, mejorRacha: 0,
  };
  const cronologico = [...partidos].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
  let rachaG = 0;
  for (const p of cronologico) {
    const lado = ladoDe(p, jugadorId);
    if (!lado) continue;
    const gano = p.ganador === lado;
    s.pj++;
    if (gano) s.pg++; else s.pp++;
    const r = resumenSets(p.sets);
    s.setsG += lado === 'A' ? r.sa : r.sb;
    s.setsP += lado === 'A' ? r.sb : r.sa;
    s.gamesG += lado === 'A' ? r.ga : r.gb;
    s.gamesP += lado === 'A' ? r.gb : r.ga;
    for (const [mapa, k] of [[s.porModalidad, p.modalidad], [s.porOrigen, p.origen]]) {
      mapa[k] ||= { pj: 0, pg: 0 };
      mapa[k].pj++;
      if (gano) mapa[k].pg++;
    }
    const propios = lado === 'A' ? p.ladoA : p.ladoB;
    const otros = lado === 'A' ? p.ladoB : p.ladoA;
    for (const c of propios.filter((x) => x.id !== jugadorId)) {
      const k = claveRef(c);
      s.companeros[k] ||= { ref: c, pj: 0, pg: 0 };
      s.companeros[k].pj++;
      if (gano) s.companeros[k].pg++;
    }
    for (const c of otros) {
      const k = claveRef(c);
      s.rivales[k] ||= { ref: c, pj: 0, pg: 0 };
      s.rivales[k].pj++;
      if (gano) s.rivales[k].pg++;
    }
    s.forma.push(gano ? 'G' : 'P');
    rachaG = gano ? rachaG + 1 : 0;
    s.mejorRacha = Math.max(s.mejorRacha, rachaG);
  }
  // racha actual
  for (let i = s.forma.length - 1; i >= 0; i--) {
    if (!s.racha.tipo) s.racha.tipo = s.forma[i];
    if (s.forma[i] !== s.racha.tipo) break;
    s.racha.n++;
  }
  s.pct = s.pj ? s.pg / s.pj : 0;
  s.ultimos = s.forma.slice(-5).reverse();
  return s;
}

export const listaCompaneros = (s) =>
  Object.values(s.companeros).sort((a, b) => b.pg - a.pg || b.pg / b.pj - a.pg / a.pj || b.pj - a.pj);

export function ranking(jugadores, partidos) {
  return jugadores
    .map((j) => ({ jugador: j, ...statsJugador(j.id, partidos) }))
    .filter((r) => r.pj > 0)
    .sort((a, b) => b.pg - a.pg || b.pct - a.pct || a.pp - b.pp);
}

// Parejas formadas por dos jugadores del equipo en el mismo lado.
export function parejas(partidos) {
  const mapa = {};
  for (const p of partidos) {
    for (const lado of ['A', 'B']) {
      const ids = (lado === 'A' ? p.ladoA : p.ladoB).filter((r) => r.id).map((r) => r.id).sort();
      if (ids.length !== 2) continue;
      const k = ids.join('+');
      mapa[k] ||= { ids, pj: 0, pg: 0 };
      mapa[k].pj++;
      if (p.ganador === lado) mapa[k].pg++;
    }
  }
  return Object.values(mapa)
    .map((x) => ({ ...x, pct: x.pg / x.pj }))
    .sort((a, b) => b.pg - a.pg || b.pct - a.pct || b.pj - a.pj);
}

// ── Torneos ─────────────────────────────────────────────────────────────────

export function resultadoSerie(torneo, serie) {
  let l = 0, v = 0, jugados = 0;
  for (const slot of torneo.formato || []) {
    const m = serie.partidos?.[slot.id];
    if (!m || !m.ganador) continue;
    jugados++;
    if (m.ganador === 'L') l++; else v++;
  }
  const total = (torneo.formato || []).length;
  return { l, v, jugados, total, completa: total > 0 && jugados === total, empezada: jugados > 0 };
}

export function tablaPosiciones(torneo) {
  const pts = { partidoGanado: 1, serieGanada: 0, serieEmpatada: 0, seriePerdida: 0, ...(torneo.puntos || {}) };
  const filas = new Map(
    (torneo.equipos || []).map((e) => [
      e.id,
      { equipo: e, sj: 0, sg: 0, se: 0, sp: 0, pg: 0, pp: 0, setsG: 0, setsP: 0, gamesG: 0, gamesP: 0, pts: 0 },
    ])
  );
  for (const s of torneo.series || []) {
    const L = filas.get(s.localId);
    const V = filas.get(s.visitanteId);
    if (!L || !V) continue;
    for (const slot of torneo.formato || []) {
      const m = s.partidos?.[slot.id];
      if (!m || !m.ganador) continue;
      const r = resumenSets(m.sets);
      if (m.ganador === 'L') { L.pg++; V.pp++; } else { V.pg++; L.pp++; }
      L.setsG += r.sa; L.setsP += r.sb; L.gamesG += r.ga; L.gamesP += r.gb;
      V.setsG += r.sb; V.setsP += r.sa; V.gamesG += r.gb; V.gamesP += r.ga;
    }
    const res = resultadoSerie(torneo, s);
    if (res.completa) {
      L.sj++; V.sj++;
      if (res.l > res.v) { L.sg++; V.sp++; } else if (res.v > res.l) { V.sg++; L.sp++; } else { L.se++; V.se++; }
    }
  }
  const lista = [...filas.values()].map((f) => ({
    ...f,
    difPartidos: f.pg - f.pp,
    difSets: f.setsG - f.setsP,
    difGames: f.gamesG - f.gamesP,
    pts: f.pg * pts.partidoGanado + f.sg * pts.serieGanada + f.se * pts.serieEmpatada + f.sp * pts.seriePerdida,
  }));
  lista.sort(
    (a, b) =>
      b.pts - a.pts || b.sg - a.sg || b.difPartidos - a.difPartidos || b.difSets - a.difSets || b.difGames - a.difGames ||
      a.equipo.nombre.localeCompare(b.equipo.nombre)
  );
  lista.forEach((f, i) => (f.pos = i + 1));
  return lista;
}

// Fixture todos contra todos (método del círculo). idaYVuelta duplica invirtiendo localía.
export function generarFixture(equipos, { idaYVuelta = false, inicio = '', diasEntreFechas = 7 } = {}) {
  const ids = equipos.map((e) => e.id);
  if (ids.length < 2) return [];
  if (ids.length % 2) ids.push(null); // fecha libre
  const n = ids.length;
  const rondas = [];
  let rot = [...ids];
  for (let r = 0; r < n - 1; r++) {
    const cruces = [];
    for (let i = 0; i < n / 2; i++) {
      const a = rot[i];
      const b = rot[n - 1 - i];
      if (a && b) cruces.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rondas.push(cruces);
    rot = [rot[0], rot[n - 1], ...rot.slice(1, n - 1)];
  }
  const todas = idaYVuelta ? [...rondas, ...rondas.map((c) => c.map(([a, b]) => [b, a]))] : rondas;
  const series = [];
  todas.forEach((cruces, i) => {
    const dia = inicio ? sumarDias(inicio, i * diasEntreFechas) : '';
    cruces.forEach(([localId, visitanteId]) => series.push({ id: idCorto(), fecha: i + 1, dia, localId, visitanteId, partidos: {} }));
  });
  return series;
}

export function sumarDias(iso, dias) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function idCorto() {
  const a = Date.now().toString(36).slice(-5);
  const b = Math.random().toString(36).slice(2, 8);
  return a + b;
}
