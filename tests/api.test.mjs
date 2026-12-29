// Prueba de la API con un store en memoria que imita a Netlify Blobs.
import assert from 'node:assert/strict';
import { createHandler, crearStoreLocal } from '../public/js/core.js';

const store = crearStoreLocal();
const env = (k) => ({ CLAVE_EQUIPO: 'raqueta', CLAVE_CAPITAN: 'capi123' })[k];
const api = createHandler({ store, env });

async function call(method, path, body, clave) {
  const res = await api(
    new Request('https://x.test/api' + path, {
      method,
      headers: { 'content-type': 'application/json', ...(clave ? { 'x-clave': clave } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
  );
  return { status: res.status, data: await res.json() };
}

let r = await call('GET', '/estado');
assert.equal(r.data.configurado, true);

r = await call('POST', '/login', { clave: 'mala' });
assert.equal(r.status, 401);
r = await call('POST', '/login', { clave: 'raqueta' });
assert.equal(r.data.rol, 'jugador');
r = await call('POST', '/login', { clave: 'capi123' });
assert.equal(r.data.rol, 'capitan');

r = await call('GET', '/datos');
assert.equal(r.status, 401);

// Jugadores
r = await call('PUT', '/jugadores/j1', { nombre: 'Ana', genero: 'F', nacimiento: '1990-05-02', ficha: { mano: 'Zurdo' } }, 'raqueta');
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.equal(r.data.ficha.mano, 'Zurdo');
r = await call('PUT', '/jugadores/j2', { nombre: 'Beto' }, 'raqueta');
r = await call('PUT', '/jugadores/bad id!', { nombre: 'X' }, 'raqueta');
assert.equal(r.status, 400);
r = await call('PUT', '/jugadores/j3', { nombre: '' }, 'raqueta');
assert.equal(r.status, 400);

// Escrituras concurrentes: 25 partidos a la vez, ninguno se pierde
await Promise.all(
  Array.from({ length: 25 }, (_, i) =>
    call('PUT', `/partidos/p${i}`, { fecha: '2026-03-0' + ((i % 9) + 1), ladoA: [{ id: 'j1' }, { nombre: 'Invitado' }], ladoB: [{ nombre: 'R1' }, { nombre: 'R2' }], sets: [[6, 3], [6, 4]], ganador: 'A' }, 'raqueta')
  )
);
r = await call('GET', '/datos', null, 'raqueta');
assert.equal(r.data.partidos.length, 25, 'se perdieron partidos en escrituras concurrentes');
assert.equal(r.data.jugadores.length, 2);
assert.equal(r.data.rol, 'jugador');

// Partido inválido
r = await call('PUT', '/partidos/px', { fecha: '', ladoA: [], ladoB: [] }, 'raqueta');
assert.equal(r.status, 400);

// Torneos: solo capitán crea
const torneo = {
  nombre: 'Torneo 2027', anio: 2027, estado: 'en_curso',
  equipos: [{ id: 'e1', nombre: 'Antártida', propio: true }, { id: 'e2', nombre: 'Los Teros' }],
  series: [{ id: 's1', fecha: 1, localId: 'e1', visitanteId: 'e2' }],
};
r = await call('PUT', '/torneos/t1', torneo, 'raqueta');
assert.equal(r.status, 403);
r = await call('PUT', '/torneos/t1', torneo, 'capi123');
assert.equal(r.status, 200);
assert.equal(r.data.formato.length, 5);

// Resultado de serie (jugador)
r = await call('PUT', '/torneos/t1/series/s1', { partidos: { C1: { local: [{ id: 'j2' }], visitante: [{ nombre: 'Pepe' }], sets: [[6, 2], [6, 2]], ganador: 'L' } } }, 'raqueta');
assert.equal(r.status, 200);
assert.equal(r.data.series[0].partidos.C1.ganador, 'L');

// El capitán edita la estructura y NO pisa los resultados cargados
r = await call('PUT', '/torneos/t1', { ...torneo, nombre: 'Torneo 2027 (Apertura)' }, 'capi123');
assert.equal(r.data.series[0].partidos.C1.ganador, 'L', 'la edición del torneo borró resultados');
assert.equal(r.data.nombre, 'Torneo 2027 (Apertura)');

// Público: sin fichas, nombres resueltos
r = await call('GET', '/publico');
assert.equal(r.status, 200);
assert.equal(r.data.torneos[0].series[0].partidos.C1.local[0].nombre, 'Beto');
assert.equal(JSON.stringify(r.data).includes('Zurdo'), false);

// Config (capitán)
r = await call('PUT', '/config', { encuesta: [{ id: 'q1', etiqueta: 'Mejor golpe', tipo: 'opcion', opciones: ['Drive', 'Revés'] }] }, 'raqueta');
assert.equal(r.status, 403);
r = await call('PUT', '/config', { encuesta: [{ id: 'q1', etiqueta: 'Mejor golpe', tipo: 'opcion', opciones: ['Drive', 'Revés'] }] }, 'capi123');
assert.equal(r.data.encuesta.length, 1);

// Borrados
r = await call('DELETE', '/jugadores/j2', null, 'raqueta');
assert.equal(r.status, 403);
r = await call('DELETE', '/partidos/p0', null, 'raqueta');
assert.equal(r.status, 200);

// Importar respaldo
const respaldo = (await call('GET', '/datos', null, 'capi123')).data;
r = await call('POST', '/importar', { ...respaldo, partidos: [] }, 'capi123');
assert.equal(r.status, 200);
r = await call('GET', '/datos', null, 'capi123');
assert.equal(r.data.partidos.length, 0);
assert.equal(r.data.jugadores.length, 2);

// Datos básicos privados: el jugador los carga pero no los ve; el capitán sí
r = await call('PUT', '/jugadores/j1', { nombre: 'Ana', genero: 'F', celular: '11 5555-0101', dni: '30.123.456', socioGeba: 'G-4821' }, 'raqueta');
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.equal(r.data.dni, '', 'el jugador no debería recibir el DNI');
assert.equal(r.data.privados.dni, true);
assert.equal(r.data.celular, '11 5555-0101');
r = await call('GET', '/datos', null, 'raqueta');
const anaJugador = r.data.jugadores.find((j) => j.id === 'j1');
assert.equal(anaJugador.dni, ''); assert.equal(anaJugador.socioGeba, ''); assert.equal(anaJugador.privados.socioGeba, true);
r = await call('GET', '/datos', null, 'capi123');
const anaCapitan = r.data.jugadores.find((j) => j.id === 'j1');
assert.equal(anaCapitan.dni, '30123456'); assert.equal(anaCapitan.socioGeba, 'G-4821');
// Un jugador que guarda sin DNI no lo borra
await call('PUT', '/jugadores/j1', { nombre: 'Ana', genero: 'F', dni: '' }, 'raqueta');
r = await call('GET', '/datos', null, 'capi123');
assert.equal(r.data.jugadores.find((j) => j.id === 'j1').dni, '30123456');
// El capitán sí puede borrarlo
await call('PUT', '/jugadores/j1', { ...anaCapitan, dni: '' }, 'capi123');
r = await call('GET', '/datos', null, 'capi123');
assert.equal(r.data.jugadores.find((j) => j.id === 'j1').dni, '');
r = await call('PUT', '/jugadores/j1', { nombre: 'Ana', dni: '12' }, 'raqueta');
assert.equal(r.status, 400, 'DNI demasiado corto');
// Público: sin datos de jugadores
r = await call('GET', '/publico');
assert.equal(JSON.stringify(r.data).includes('5555'), false);

// Fotos
const pixel = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
r = await call('PUT', '/fotos/j1', { tipo: 'image/jpeg', datos: pixel });
assert.equal(r.status, 401, 'sin clave no se sube');
r = await call('PUT', '/fotos/noexiste', { tipo: 'image/jpeg', datos: pixel }, 'raqueta');
assert.equal(r.status, 404);
r = await call('PUT', '/fotos/j1', { tipo: 'image/gif', datos: pixel }, 'raqueta');
assert.equal(r.status, 400);
r = await call('PUT', '/fotos/j1', { tipo: 'image/jpeg', datos: 'no es base64 !!' }, 'raqueta');
assert.equal(r.status, 400);
r = await call('PUT', '/fotos/j1', { tipo: 'image/jpeg', datos: pixel }, 'raqueta');
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.ok(r.data.foto, 'el jugador queda con versión de foto');
const version = r.data.foto;
r = await call('GET', `/fotos/j1?v=${version}`, null, 'raqueta');
assert.equal(r.data.datos, pixel);
// Editar la ficha no pisa la foto
r = await call('PUT', '/jugadores/j1', { nombre: 'Ana', genero: 'F', foto: '' }, 'raqueta');
assert.equal(r.data.foto, version);
r = await call('DELETE', '/fotos/j1', null, 'raqueta');
assert.equal(r.data.foto, '');
r = await call('GET', '/fotos/j1', null, 'raqueta');
assert.equal(r.status, 404);

// La encuesta no acepta preguntas con ids de datos básicos
r = await call('PUT', '/config', { encuesta: [{ id: 'celular', etiqueta: 'Celular', tipo: 'texto' }, { id: 'q2', etiqueta: 'Otra', tipo: 'texto' }] }, 'capi123');
assert.deepEqual(r.data.encuesta.map((q) => q.id), ['q2']);

// Preguntas privadas
r = await call('PUT', '/config', { encuesta: [
  { id: 'golpe', etiqueta: 'Mejor golpe', tipo: 'texto' },
  { id: 'salud', etiqueta: '¿Alguna lesión?', tipo: 'texto', visibilidad: 'capitan' },
  { id: 'nivel', etiqueta: 'Nivel según el capitán', tipo: 'escala', visibilidad: 'notas' },
] }, 'capi123');
assert.deepEqual(r.data.encuesta.map((q) => q.visibilidad), ['equipo', 'capitan', 'notas']);
// El jugador responde la pública y la privada; intenta escribir la nota del capitán
r = await call('PUT', '/jugadores/j2', { nombre: 'Beto', ficha: { golpe: 'Drive', salud: 'Rodilla', nivel: '5' } }, 'raqueta');
assert.equal(r.data.ficha.golpe, 'Drive');
assert.equal(r.data.ficha.salud, undefined, 'el jugador no recibe la respuesta privada');
assert.equal(r.data.privados.ficha.salud, true);
// El capitán ve la privada y la nota no quedó escrita por el jugador
r = await call('GET', '/datos', null, 'capi123');
let beto = r.data.jugadores.find((j) => j.id === 'j2');
assert.equal(beto.ficha.salud, 'Rodilla');
assert.equal(beto.ficha.nivel, undefined, 'un jugador no puede escribir notas del capitán');
// El capitán escribe la nota
await call('PUT', '/jugadores/j2', { ...beto, ficha: { ...beto.ficha, nivel: '4' } }, 'capi123');
// Como jugador: no ve ni la pregunta de notas ni las respuestas privadas
r = await call('GET', '/datos', null, 'raqueta');
assert.deepEqual(r.data.config.encuesta.map((q) => q.id), ['golpe', 'salud']);
beto = r.data.jugadores.find((j) => j.id === 'j2');
assert.equal(JSON.stringify(beto).includes('Rodilla'), false);
assert.equal(beto.ficha.nivel, undefined);
assert.equal(beto.privados.ficha.nivel, undefined, 'ni siquiera sabe si hay nota');
// El jugador vuelve a guardar sin tocar lo privado: no se pierde nada
await call('PUT', '/jugadores/j2', { ...beto, ficha: { ...beto.ficha, golpe: 'Revés' } }, 'raqueta');
r = await call('GET', '/datos', null, 'capi123');
beto = r.data.jugadores.find((j) => j.id === 'j2');
assert.deepEqual([beto.ficha.golpe, beto.ficha.salud, beto.ficha.nivel], ['Revés', 'Rodilla', '4']);
// El jugador puede cambiar su respuesta privada
await call('PUT', '/jugadores/j2', { nombre: 'Beto', ficha: { salud: 'Ninguna' } }, 'raqueta');
r = await call('GET', '/datos', null, 'capi123');
assert.equal(r.data.jugadores.find((j) => j.id === 'j2').ficha.salud, 'Ninguna');

// Pregunta tipo tabla con texto en varios renglones
r = await call('PUT', '/config', { encuesta: [{ id: 'raq', etiqueta: 'Ordená al equipo\nTené en cuenta:\n1. Estrategia\n2. Cabeza', tipo: 'tabla', columnas: ['R1', 'R2', 'R3', ''], filas: 7, celdas: 'jugador' }] }, 'capi123');
assert.deepEqual(r.data.encuesta[0].columnas, ['R1', 'R2', 'R3']);
assert.equal(r.data.encuesta[0].filas, 7);
assert.equal(r.data.encuesta[0].celdas, 'jugador');
assert.ok(r.data.encuesta[0].etiqueta.includes('\n2. Cabeza'), 'se conservan los renglones');
r = await call('PUT', '/jugadores/j1', { nombre: 'Ana', genero: 'F', ficha: { raq: [['j1', 'j2', ''], ['', 'j3', '']] } }, 'capi123');
assert.deepEqual(r.data.ficha.raq, [['j1', 'j2', ''], ['', 'j3', '']]);

// Equipos de la categoría
r = await call('PUT', '/equipos/e1', { nombre: 'Los Teros' }, 'raqueta');
assert.equal(r.status, 403, 'solo el capitán carga equipos');
r = await call('PUT', '/equipos/e1', { nombre: '  Los   Teros ' }, 'capi123');
assert.equal(r.status, 200);
assert.equal(r.data.equipos[0].nombre, 'Los Teros');
r = await call('PUT', '/equipos/e2', { nombre: 'los teros' }, 'capi123');
assert.equal(r.status, 409, 'nombre repetido');
r = await call('PUT', '/equipos/e2', { nombre: 'Antártida', propio: true }, 'capi123');
r = await call('PUT', '/equipos/e3', { nombre: 'Las Lengas', propio: true }, 'capi123');
assert.equal(r.data.equipos.filter((e) => e.propio).length, 1, 'uno solo es el nuestro');
r = await call('GET', '/datos', null, 'raqueta');
assert.equal(r.data.equipos.length, 3, 'todos ven la lista de equipos');
r = await call('DELETE', '/equipos/e3', null, 'capi123');
assert.equal(r.data.equipos.length, 2);
// Pregunta de ranking
r = await call('PUT', '/config', { encuesta: [{ id: 'rk', etiqueta: 'Ordená los equipos', tipo: 'ranking', fuente: 'equipos', posiciones: '' }, { id: 'tb', etiqueta: 'Equipos por nivel', tipo: 'tabla', columnas: ['A', 'B'], celdas: 'equipo' }] }, 'capi123');
assert.equal(r.data.encuesta[0].tipo, 'ranking');
assert.equal(r.data.encuesta[0].posiciones, 0);
assert.equal(r.data.encuesta[1].celdas, 'equipo');
// Respaldo viejo (sin equipos) se sigue pudiendo restaurar; uno nuevo trae los equipos
const resp = (await call('GET', '/datos', null, 'capi123')).data;
r = await call('POST', '/importar', { jugadores: resp.jugadores, partidos: resp.partidos, torneos: resp.torneos, config: resp.config }, 'capi123');
assert.equal(r.status, 200);
assert.equal((await call('GET', '/datos', null, 'capi123')).data.equipos.length, 2, 'sin equipos en el respaldo, quedan los que había');
r = await call('POST', '/importar', { ...resp, equipos: [{ id: 'e9', nombre: 'Punto de Quiebre' }] }, 'capi123');
assert.deepEqual((await call('GET', '/datos', null, 'capi123')).data.equipos.map((e) => e.nombre), ['Punto de Quiebre']);

// Cuenta regresiva y WhatsApp del capitán
r = await call('GET', '/datos', null, 'raqueta');
assert.equal(r.data.config.proximoTorneo.inicio, '2027-08-07', 'la fecha por defecto llega aunque no se haya guardado');
r = await call('PUT', '/config', { contacto: { whatsapp: '+54.11.5578.1151', nombre: 'Fabri' } }, 'raqueta');
assert.equal(r.status, 403);
r = await call('PUT', '/config', { contacto: { whatsapp: '+54.11.5578.1151', nombre: 'Fabri' }, proximoTorneo: { nombre: 'Torneo interno 2027', inicio: '2027-08-07' } }, 'capi123');
assert.equal(r.data.contacto.whatsapp, '5491155781151');
r = await call('PUT', '/config', { contacto: { whatsapp: '123' } }, 'capi123');
assert.equal(r.status, 400);
r = await call('GET', '/datos', null, 'raqueta');
assert.equal(r.data.config.contacto.whatsapp, '5491155781151', 'los jugadores reciben el número para el botón');
r = await call('GET', '/publico');
assert.equal(JSON.stringify(r.data).includes('5491155781151'), false, 'la tabla pública no muestra el número');

// Sin claves configuradas
const sinClaves = createHandler({ store, env: () => '' });
const res = await sinClaves(new Request('https://x.test/api/datos', { headers: { 'x-clave': 'x' } }));
assert.equal(res.status, 503);

console.log('API: todas las pruebas pasaron ✔');
