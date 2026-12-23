// Registro de secciones. Para sumar una sección nueva:
//   1. Creá un archivo en esta carpeta (copiá sections/_plantilla.js).
//   2. Importalo acá y agregalo a la lista.
// Cada archivo exporta una sección o una lista de secciones (ver plantilla).
import inicio from './inicio.js';
import partidos from './partidos.js';
import torneos from './torneos.js';
import plantel from './plantel.js';
import estadisticas from './estadisticas.js';
import miFicha from './mi-ficha.js';
import capitan from './capitan.js';
import miCuenta from './mi-cuenta.js';
import tablaPublica from './tabla-publica.js';

export default [inicio, partidos, torneos, plantel, estadisticas, miFicha, miCuenta, capitan, tablaPublica].flat();
