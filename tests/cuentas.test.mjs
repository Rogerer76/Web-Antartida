// Pruebas de cuentas individuales: códigos, ingreso con DNI, sesiones y permisos.
import assert from 'node:assert/strict';
import { createHandler, crearStoreLocal } from '../public/js/core.js';

const store = crearStoreLocal();
const env = (k) => ({ CLAVE_EQUIPO: 'raqueta', CLAVE_CAPITAN: 'capi123' })[k];
const api = createHandler({ store, env });

async function call(method, path, body, { clave, sesion } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (clave) headers['x-clave'] = clave;
  if (sesion) headers['x-sesion'] = sesion;
  const res = await api(new Request('https://x.test/api' + path, { method, headers, body: body ? JSON.stringify(body) : undefined }));
  return { status: res.status, data: await res.json() };
}
const capi = { clave: 'capi123' };

// Plantel y encuesta con una pregunta privada y una nota del capitán
await call('PUT', '/jugadores/j1', { nombre: 'Ana', apellido: 'Paz', genero: 'F', dni: '30123456', socioGeba: '111' }, capi);
await call('PUT', '/jugadores/j2', { nombre: 'Beto', genero: 'M' }, capi);
await call('PUT', '/config', { encuesta: [
  { id: 'golpe', etiqueta: 'Mejor golpe', tipo: 'texto' },
  { id: 'lesion', etiqueta: 'Lesiones', tipo: 'texto', visibilidad: 'capitan' },
  { id: 'nivel', etiqueta: 'Nivel', tipo: 'escala', visibilidad: 'notas' },
] }, capi);
await call('PUT', '/jugadores/j1', { nombre: 'Ana', apellido: 'Paz', genero: 'F', dni: '30123456', socioGeba: '111', ficha: { golpe: 'Volea', lesion: 'Muñeca', nivel: '4' } }, capi);

let r = await call('GET', '/estado');
assert.equal(r.data.claveEquipo, true);

// Código de activación: solo el capitán lo genera
r = await call('POST', '/cuentas/j1/codigo', null, { clave: 'raqueta' });
assert.equal(r.status, 403);
r = await call('POST', '/cuentas/j1/codigo', null, capi);
assert.equal(r.status, 200);
assert.match(r.data.codigo, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
const codigoAna = r.data.codigo;
assert.ok(r.data.cuentas.j1.codigoVence);

// Activación: código malo, DNI que no coincide, contraseña corta
r = await call('POST', '/activar', { codigo: 'AAAA-BBBB', dni: '30123456', clave: 'secreta1' });
assert.equal(r.status, 400);
r = await call('POST', '/activar', { codigo: codigoAna, dni: '99999999', clave: 'secreta1' });
assert.equal(r.status, 400, 'DNI distinto al de la ficha');
r = await call('POST', '/activar', { codigo: codigoAna, dni: '30123456', clave: '123' });
assert.equal(r.status, 400, 'contraseña corta');
// Activación correcta (el código se acepta en minúsculas y sin guion)
r = await call('POST', '/activar', { codigo: codigoAna.toLowerCase().replace('-', ''), dni: '30.123.456', clave: 'secreta1' });
assert.equal(r.status, 200, JSON.stringify(r.data));
const sesionAna = r.data.sesion;
assert.equal(r.data.jugadorId, 'j1');
assert.equal(r.data.rol, 'jugador');
// El código no sirve dos veces
r = await call('POST', '/activar', { codigo: codigoAna, dni: '30123456', clave: 'otra123' });
assert.equal(r.status, 400);

// Con su sesión, Ana ve lo suyo completo (menos las notas) y no lo privado de otros
r = await call('GET', '/datos', null, { sesion: sesionAna });
assert.equal(r.data.yo, 'j1');
assert.equal(r.data.tipo, 'cuenta');
assert.equal(r.data.cuentas, undefined, 'un jugador no recibe las cuentas');
let ana = r.data.jugadores.find((j) => j.id === 'j1');
assert.equal(ana.dni, '30123456');
assert.equal(ana.socioGeba, '111');
assert.equal(ana.ficha.lesion, 'Muñeca', 've su respuesta privada');
assert.equal(ana.ficha.nivel, undefined, 'no ve la nota del capitán');
assert.deepEqual(r.data.config.encuesta.map((q) => q.id), ['golpe', 'lesion']);

// Permisos: edita lo suyo, no lo ajeno ni crea fichas
r = await call('PUT', '/jugadores/j1', { ...ana, apodo: 'Anita', ficha: { ...ana.ficha, lesion: '' } }, { sesion: sesionAna });
assert.equal(r.status, 200);
assert.equal(r.data.apodo, 'Anita');
r = await call('GET', '/datos', null, capi);
const anaCap = r.data.jugadores.find((j) => j.id === 'j1');
assert.equal(anaCap.ficha.lesion, '', 'la dueña puede borrar su respuesta privada');
assert.equal(anaCap.ficha.nivel, '4', 'la nota del capitán sigue');
r = await call('PUT', '/jugadores/j2', { nombre: 'Beto hackeado' }, { sesion: sesionAna });
assert.equal(r.status, 403);
r = await call('PUT', '/jugadores/j9', { nombre: 'Nuevo' }, { sesion: sesionAna });
assert.equal(r.status, 403);
r = await call('PUT', '/fotos/j2', { tipo: 'image/jpeg', datos: 'AAAA' }, { sesion: sesionAna });
assert.equal(r.status, 403);
r = await call('PUT', '/jugadores/j1', { ...ana, dni: '' }, { sesion: sesionAna });
assert.equal(r.status, 400, 'con cuenta activa el DNI no puede quedar vacío');
// Los partidos quedan firmados por quien los carga
r = await call('PUT', '/partidos/p1', { fecha: '2027-01-05', ladoA: [{ id: 'j1' }], ladoB: [{ nombre: 'X' }], sets: [[6, 1], [6, 1]], ganador: 'A', cargadoPor: 'j2' }, { sesion: sesionAna });
assert.equal(r.data.cargadoPor, 'j1');

// Ingreso con DNI y contraseña
r = await call('POST', '/login', { dni: '30123456', clave: 'mala' });
assert.equal(r.status, 401);
r = await call('POST', '/login', { dni: '30.123.456', clave: 'secreta1' });
assert.equal(r.status, 200);
const sesionAna2 = r.data.sesion;
r = await call('POST', '/login', { dni: '11111111', clave: 'secreta1' });
assert.equal(r.status, 401, 'DNI sin cuenta');

// Segundo jugador: su DNI se toma al activar; no puede usar un DNI ajeno
r = await call('POST', '/cuentas/j2/codigo', null, capi);
const codigoBeto = r.data.codigo;
r = await call('POST', '/activar', { codigo: codigoBeto, dni: '30123456', clave: 'betobeto' });
assert.equal(r.status, 409);
r = await call('POST', '/activar', { codigo: codigoBeto, dni: '28000111', clave: 'betobeto' });
assert.equal(r.status, 200);
const sesionBeto = r.data.sesion;
r = await call('GET', '/datos', null, { sesion: sesionBeto });
const anaVistaPorBeto = r.data.jugadores.find((j) => j.id === 'j1');
assert.equal(anaVistaPorBeto.dni, '');
assert.equal(anaVistaPorBeto.privados.dni, true);
assert.equal(r.data.jugadores.find((j) => j.id === 'j2').dni, '28000111');
// DNI repetido al editar
r = await call('PUT', '/jugadores/j2', { nombre: 'Beto', dni: '30123456' }, capi);
assert.equal(r.status, 409);

// Co-capitán: Ana pasa a ser capitana sin volver a entrar
r = await call('PUT', '/cuentas/j1', { esCapitan: true }, capi);
assert.equal(r.data.cuentas.j1.esCapitan, true);
r = await call('GET', '/datos', null, { sesion: sesionAna });
assert.equal(r.data.rol, 'capitan');
assert.ok(r.data.cuentas, 'como capitana ve las cuentas');
r = await call('PUT', '/cuentas/j1', { esCapitan: false }, { sesion: sesionAna });
assert.equal(r.status, 200);
r = await call('GET', '/datos', null, { sesion: sesionAna });
assert.equal(r.data.rol, 'jugador');

// Cambiar contraseña: cierra las otras sesiones y devuelve una nueva
r = await call('POST', '/cuenta/clave', { actual: 'mala', nueva: 'nueva123' }, { sesion: sesionAna });
assert.equal(r.status, 400);
r = await call('POST', '/cuenta/clave', { actual: 'secreta1', nueva: 'nueva123' }, { sesion: sesionAna });
assert.equal(r.status, 200);
const sesionAna3 = r.data.sesion;
r = await call('GET', '/datos', null, { sesion: sesionAna2 });
assert.equal(r.status, 401, 'la sesión vieja quedó cerrada');
r = await call('GET', '/datos', null, { sesion: sesionAna3 });
assert.equal(r.status, 200);
r = await call('POST', '/login', { dni: '30123456', clave: 'nueva123' });
assert.equal(r.status, 200);

// Salir cierra esa sesión
r = await call('POST', '/salir', null, { sesion: sesionAna3 });
r = await call('GET', '/datos', null, { sesion: sesionAna3 });
assert.equal(r.status, 401);

// Quitar acceso: la sesión de Beto deja de servir y no puede entrar
r = await call('DELETE', '/cuentas/j2', null, capi);
assert.equal(r.data.cuentas.j2.activa, false);
r = await call('GET', '/datos', null, { sesion: sesionBeto });
assert.equal(r.status, 401);
r = await call('POST', '/login', { dni: '28000111', clave: 'betobeto' });
assert.equal(r.status, 401);

// Llave del capitán y clave del equipo como sesiones
r = await call('POST', '/login', { clave: 'capi123' });
const sesionCapi = r.data.sesion;
assert.equal(r.data.rol, 'capitan');
r = await call('POST', '/login', { clave: 'raqueta' });
const sesionEquipo = r.data.sesion;
r = await call('GET', '/datos', null, { sesion: sesionEquipo });
assert.equal(r.data.tipo, 'equipo');
// El capitán apaga la clave del equipo
r = await call('PUT', '/config', { acceso: { claveEquipo: false } }, { sesion: sesionCapi });
assert.equal(r.status, 200);
r = await call('GET', '/datos', null, { sesion: sesionEquipo });
assert.equal(r.status, 401, 'las sesiones con la clave del equipo se cierran');
r = await call('POST', '/login', { clave: 'raqueta' });
assert.equal(r.status, 401);
assert.match(r.data.error, /DNI/);
r = await call('GET', '/datos', null, { clave: 'raqueta' });
assert.equal(r.status, 401);
r = await call('GET', '/estado');
assert.equal(r.data.claveEquipo, false);
r = await call('GET', '/datos', null, { sesion: sesionCapi });
assert.equal(r.data.acceso.claveEquipoActiva, false);

// Si cambia la llave del capitán en Netlify, las sesiones viejas de esa llave se cierran
const otraLlave = createHandler({ store, env: (k) => ({ CLAVE_CAPITAN: 'llave-nueva' })[k] });
const res = await otraLlave(new Request('https://x.test/api/datos', { headers: { 'x-sesion': sesionCapi } }));
assert.equal(res.status, 401);
// Sin CLAVE_EQUIPO el sitio funciona igual (solo hace falta CLAVE_CAPITAN)
const res2 = await otraLlave(new Request('https://x.test/api/estado'));
assert.equal((await res2.json()).configurado, true);

// Demasiados intentos con un DNI: bloqueo temporal
for (let i = 0; i < 6; i++) await call('POST', '/login', { dni: '30123456', clave: 'mal' + i });
r = await call('POST', '/login', { dni: '30123456', clave: 'nueva123' });
assert.equal(r.status, 429);

// Borrar un jugador borra también su cuenta
r = await call('DELETE', '/jugadores/j2', null, capi);
r = await call('GET', '/datos', null, capi);
assert.equal(r.data.cuentas.j2, undefined);

console.log('Cuentas: todas las pruebas pasaron ✔');
