import assert from 'node:assert/strict';
import { resumenSets, ganadorPorSets, statsJugador, partidosNormalizados, parejas, tablaPosiciones, generarFixture, resultadoSerie } from '../public/js/stats.js';

// Sets y súper tie-break
assert.deepEqual(resumenSets([[6, 4], [3, 6], [10, 8]]), { sa: 2, sb: 1, ga: 10, gb: 10 });
assert.equal(ganadorPorSets([[6, 4], [3, 6], [8, 10]]), 'B');
assert.equal(ganadorPorSets([[6, 4]]), 'A');
assert.equal(ganadorPorSets([]), null);

// Estadísticas de jugador
const data = {
  partidos: [
    { id: 'a', fecha: '2026-01-01', modalidad: 'caballeros', ladoA: [{ id: 'j1' }, { id: 'j2' }], ladoB: [{ nombre: 'X' }, { nombre: 'Y' }], sets: [[6, 1], [6, 2]], ganador: 'A' },
    { id: 'b', fecha: '2026-01-08', modalidad: 'caballeros', ladoA: [{ id: 'j1' }, { id: 'j2' }], ladoB: [{ nombre: 'X' }, { nombre: 'Y' }], sets: [[2, 6], [2, 6]], ganador: 'B' },
    { id: 'c', fecha: '2026-01-15', modalidad: 'mixto', ladoA: [{ id: 'j1' }, { id: 'j3' }], ladoB: [{ id: 'j2' }, { nombre: 'Z' }], sets: [[6, 4], [6, 4]], ganador: 'A' },
    { id: 'd', fecha: '2026-01-22', modalidad: 'mixto', ladoA: [{ id: 'j1' }, { id: 'j3' }], ladoB: [{ nombre: 'Q' }, { nombre: 'Z' }], sets: [[6, 4], [6, 4]], ganador: 'A' },
  ],
  torneos: [],
};
const ps = partidosNormalizados(data);
const s1 = statsJugador('j1', ps);
assert.equal(s1.pj, 4); assert.equal(s1.pg, 3); assert.equal(s1.pp, 1);
assert.deepEqual(s1.racha, { tipo: 'G', n: 2 });
assert.equal(s1.mejorRacha, 2);
assert.deepEqual(s1.ultimos, ['G', 'G', 'P', 'G']);
assert.equal(s1.companeros.j3.pg, 2);
const s2 = statsJugador('j2', ps);
assert.equal(s2.pj, 3); assert.equal(s2.pg, 1);
const par = parejas(ps);
assert.equal(par[0].ids.join('+'), 'j1+j3'); assert.equal(par[0].pg, 2);

// Tabla de posiciones
const equipos = [{ id: 'e1', nombre: 'Antártida', propio: true }, { id: 'e2', nombre: 'Teros' }, { id: 'e3', nombre: 'Lengas' }, { id: 'e4', nombre: 'Volea' }];
const fixture = generarFixture(equipos, { inicio: '2027-03-06' });
assert.equal(fixture.length, 6); // 4 equipos → 3 fechas × 2 series
const cruces = new Set(fixture.map((s) => [s.localId, s.visitanteId].sort().join('-')));
assert.equal(cruces.size, 6, 'cada par se cruza una vez');
assert.equal(fixture.filter((s) => s.fecha === 3)[0].dia, '2027-03-20');
const fx5 = generarFixture(equipos.slice(0, 3).concat({ id: 'e5', nombre: 'Cinco' }, { id: 'e6', nombre: 'Seis' }), { idaYVuelta: true });
assert.equal(fx5.length, 20); // 5 equipos ida y vuelta: 10 × 2

const formato = [
  { id: 'C1', modalidad: 'caballeros' }, { id: 'C2', modalidad: 'caballeros' },
  { id: 'M1', modalidad: 'mixto' }, { id: 'M2', modalidad: 'mixto' }, { id: 'D1', modalidad: 'damas' },
];
const m = (g, sets) => ({ local: [], visitante: [], ganador: g, sets });
const torneo = {
  equipos, formato, puntos: { partidoGanado: 1, serieGanada: 2 },
  series: [
    { id: 's1', localId: 'e1', visitanteId: 'e2', partidos: { C1: m('L', [[6, 2], [6, 2]]), C2: m('L', [[6, 2], [6, 2]]), M1: m('V', [[2, 6], [2, 6]]), M2: m('L', [[6, 4], [3, 6], [10, 5]]), D1: m('V', [[4, 6], [4, 6]]) } },
    { id: 's2', localId: 'e3', visitanteId: 'e4', partidos: { C1: m('L', [[6, 0], [6, 0]]) } }, // serie incompleta
  ],
};
const t = tablaPosiciones(torneo);
assert.equal(t[0].equipo.id, 'e1'); assert.equal(t[0].pg, 3); assert.equal(t[0].sg, 1); assert.equal(t[0].pts, 3 + 2);
assert.equal(t.find((f) => f.equipo.id === 'e2').pts, 2);
assert.equal(t.find((f) => f.equipo.id === 'e3').sj, 0, 'serie incompleta no cuenta como jugada');
assert.equal(t.find((f) => f.equipo.id === 'e3').pg, 1, 'pero sus partidos sí suman');
assert.deepEqual(resultadoSerie(torneo, torneo.series[0]), { l: 3, v: 2, jugados: 5, total: 5, completa: true, empezada: true });

console.log('Estadísticas: todas las pruebas pasaron ✔');
