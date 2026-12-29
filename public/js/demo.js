// Datos de ejemplo para el modo demo (nombres inventados).
import { configPorDefecto, FORMATO_SERIE_POR_DEFECTO, PUNTOS_POR_DEFECTO } from './core.js';
import { generarFixture, sumarDias } from './stats.js';

function azar(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function datosDemo() {
  const r = azar(20261211);
  const elegir = (arr) => arr[Math.floor(r() * arr.length)];
  const mezclar = (arr) => [...arr].sort(() => r() - 0.5);

  const hombres = [
    ['Federico', 'Molina', 'Fede'], ['Martín', 'Ibarra', ''], ['Diego', 'Roldán', 'Dieguito'], ['Pablo', 'Sosa', ''],
    ['Nicolás', 'Ferreyra', 'Nico'], ['Juan', 'Paz', 'Juanchi'], ['Tomás', 'Quiroga', 'Tomi'], ['Lucas', 'Benítez', ''],
    ['Gonzalo', 'Arce', 'Gonza'], ['Sebastián', 'Luna', 'Seba'], ['Andrés', 'Vidal', ''], ['Hernán', 'Ojeda', ''],
  ];
  const mujeres = [
    ['Carolina', 'Ríos', 'Caro'], ['Valeria', 'Méndez', 'Vale'], ['Florencia', 'Ledesma', 'Flor'], ['Lucía', 'Herrera', 'Lu'],
    ['Mariana', 'Cabrera', ''], ['Paula', 'Giménez', 'Pau'], ['Sofía', 'Navarro', 'Sofi'], ['Daniela', 'Correa', 'Dani'],
  ];
  const cfg = configPorDefecto();
  const q = Object.fromEntries(cfg.encuesta.map((x) => [x.id, x]));

  const jugadores = [...hombres.map((n) => [...n, 'M']), ...mujeres.map((n) => [...n, 'F'])].map(([nombre, apellido, apodo, genero], i) => {
    const mes = (i * 5) % 12;
    const dia = ((i * 7) % 27) + 1;
    const anio = 1972 + Math.floor(r() * 26);
    const ficha = {
      mano: r() < 0.18 ? 'Zurdo' : 'Diestro',
      reves: r() < 0.55 ? 'A dos manos' : 'A una mano',
      lado: elegir(q.lado.opciones),
      mejor_golpe: elegir(q.mejor_golpe.opciones),
      golpe_a_mejorar: elegir(q.golpe_a_mejorar.opciones),
      estilo: elegir(q.estilo.opciones),
      anios_jugando: 2 + Math.floor(r() * 25),
      superficie: elegir(q.superficie.opciones),
      raqueta: elegir(['Babolat Pure Drive', 'Wilson Blade', 'Head Speed', 'Yonex Ezone', 'Wilson Clash', 'Head Gravity']),
      disponibilidad: mezclar(q.disponibilidad.opciones).slice(0, 2 + Math.floor(r() * 3)),
      talle: genero === 'F' ? elegir(['S', 'M']) : elegir(['M', 'L', 'XL']),
      cabala: elegir(['', 'Siempre la misma muñequera', 'Saco con la pelota de la suerte', '', 'Mate antes de entrar']),
    };
    if (i === 3 || i === 17) delete ficha.mejor_golpe; // fichas incompletas de ejemplo
    return {
      id: `j${String(i + 1).padStart(2, '0')}`,
      nombre, apellido, apodo, genero,
      celular: `11 5555-${String(100 + i * 7).padStart(4, '0')}`, // números ficticios
      socioGeba: i % 6 === 5 ? '' : String(41000 + i * 137),
      dni: i === 0 ? '12345678' : '', // DNI de ejemplo para probar el ingreso
      foto: '',
      nacimiento: i === 0 ? '1984-12-11' : `${anio}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`,
      activo: true,
      ficha,
      creado: '2026-01-05T12:00:00.000Z',
      actualizado: '2026-01-05T12:00:00.000Z',
    };
  });
  const H = jugadores.filter((j) => j.genero === 'M');
  const M = jugadores.filter((j) => j.genero === 'F');
  // "fuerza" oculta para que las estadísticas tengan forma
  const fuerza = Object.fromEntries(jugadores.map((j) => [j.id, 0.35 + r() * 0.4]));

  const externos = ['Ramiro', 'Ezequiel', 'Facundo', 'Matías', 'Agustín', 'Bruno', 'Leandro', 'Cecilia', 'Romina', 'Julieta', 'Natalia', 'Inés', 'Germán', 'Ariel'];
  const set = (gana) => {
    const p = r() < 0.15 ? 5 : Math.floor(r() * 5);
    const g = p === 5 ? 7 : 6;
    return gana ? [g, p] : [p, g];
  };
  const sets = (ganaA) => {
    if (r() < 0.62) return [set(ganaA), set(ganaA)];
    const tercero = r() < 0.5 ? (ganaA ? [10, 4 + Math.floor(r() * 5)] : [4 + Math.floor(r() * 5), 10]) : set(ganaA);
    return r() < 0.5 ? [set(!ganaA), set(ganaA), tercero] : [set(ganaA), set(!ganaA), tercero];
  };

  // ── Amistosos ──
  const partidos = [];
  for (let i = 0; i < 72; i++) {
    const mod = elegir(['caballeros', 'caballeros', 'mixto', 'damas', 'caballeros', 'mixto']);
    const pool = mod === 'damas' ? M : H;
    const a1 = elegir(pool);
    const a2 = mod === 'mixto' ? elegir(M) : elegir(pool.filter((x) => x !== a1));
    const contraEquipo = r() < 0.3;
    let ladoB;
    if (contraEquipo) {
      const resto = (mod === 'damas' ? M : H).filter((x) => x !== a1 && x !== a2);
      const b1 = elegir(resto);
      const b2 = mod === 'mixto' ? elegir(M.filter((x) => x !== a2)) : elegir(resto.filter((x) => x !== b1));
      ladoB = [{ id: b1.id }, { id: b2.id }];
    } else {
      const [e1, e2] = mezclar(externos);
      ladoB = [{ nombre: e1 }, { nombre: e2 }];
    }
    const fA = fuerza[a1.id] + fuerza[a2.id];
    const fB = contraEquipo ? fuerza[ladoB[0].id] + fuerza[ladoB[1].id] : 1.05;
    const ganaA = r() < fA / (fA + fB);
    const mesDia = new Date(2026, 0, 3 + Math.floor((i / 72) * 330) + Math.floor(r() * 4));
    const fecha = mesDia.toISOString().slice(0, 10);
    partidos.push({
      id: `p${String(i + 1).padStart(3, '0')}`,
      fecha,
      modalidad: mod,
      ladoA: [{ id: a1.id }, r() < 0.12 ? { nombre: elegir(externos) } : { id: a2.id }],
      ladoB,
      sets: sets(ganaA),
      ganador: ganaA ? 'A' : 'B',
      wo: false,
      lugar: elegir(['Club Náutico', 'Parque Norte', 'Polideportivo', 'Club del barrio', '']),
      notas: '',
      cargadoPor: a1.id,
      creado: fecha + 'T20:00:00.000Z',
      actualizado: fecha + 'T20:00:00.000Z',
    });
  }

  // ── Torneos ──
  const nombresEquipos = ['Antártida', 'Los Teros', 'Las Lengas', 'Cumbre Azul', 'La Volea', 'Revés Cruzado', 'Punto de Quiebre', 'Los Arrayanes'];
  const equipos = nombresEquipos.map((nombre, i) => ({ id: `e${i + 1}`, nombre, propio: i === 0 }));
  const rivalesH = ['Ramiro A.', 'Ezequiel T.', 'Facundo L.', 'Matías R.', 'Agustín P.', 'Bruno C.', 'Leandro V.', 'Germán S.'];
  const rivalesM = ['Cecilia B.', 'Romina D.', 'Julieta F.', 'Natalia G.', 'Inés M.', 'Laura K.'];

  function llenarSerie(s, formato, fuerzaEquipo) {
    const partidosSerie = {};
    // Cada jugador del equipo juega un solo partido por fecha.
    const hs = mezclar(H);
    const ms = mezclar(M);
    for (const slot of formato) {
      const lado = (eqId) => {
        if (eqId === 'e1') {
          if (slot.modalidad === 'damas') return [{ id: ms.pop().id }, { id: ms.pop().id }];
          if (slot.modalidad === 'mixto') return [{ id: hs.pop().id }, { id: ms.pop().id }];
          return [{ id: hs.pop().id }, { id: hs.pop().id }];
        }
        if (slot.modalidad === 'damas') { const [x, y] = mezclar(rivalesM); return [{ nombre: x }, { nombre: y }]; }
        if (slot.modalidad === 'mixto') return [{ nombre: elegir(rivalesH) }, { nombre: elegir(rivalesM) }];
        const [x, y] = mezclar(rivalesH); return [{ nombre: x }, { nombre: y }];
      };
      const fL = fuerzaEquipo[s.localId];
      const fV = fuerzaEquipo[s.visitanteId];
      const ganaL = r() < fL / (fL + fV);
      partidosSerie[slot.id] = { local: lado(s.localId), visitante: lado(s.visitanteId), sets: sets(ganaL), ganador: ganaL ? 'L' : 'V', wo: false };
    }
    s.partidos = partidosSerie;
  }

  const formato = structuredClone(FORMATO_SERIE_POR_DEFECTO);
  const fuerzaEq = Object.fromEntries(equipos.map((e, i) => [e.id, i === 0 ? 1.15 : 0.7 + r() * 0.6]));

  // 2025: finalizado, todas las fechas cargadas
  const fx2025 = generarFixture(equipos, { inicio: '2025-09-06', diasEntreFechas: 7 });
  fx2025.forEach((s, i) => { s.id = `s25${i}`; llenarSerie(s, formato, fuerzaEq); });
  // 2026: en curso, 5 de 7 fechas jugadas
  const fx2026 = generarFixture(mezclar(equipos), { inicio: '2026-09-12', diasEntreFechas: 7 });
  fx2026.forEach((s, i) => { s.id = `s26${i}`; if (s.fecha <= 5) llenarSerie(s, formato, fuerzaEq); });

  const torneos = [
    {
      id: 't2025', nombre: 'Torneo de Dobles 2025', anio: 2025, estado: 'finalizado',
      equipos, formato, puntos: { ...PUNTOS_POR_DEFECTO }, series: fx2025, notas: '',
      creado: '2025-08-20T12:00:00.000Z', actualizado: '2025-11-30T12:00:00.000Z',
    },
    {
      id: 't2026', nombre: 'Torneo de Dobles 2026', anio: 2026, estado: 'en_curso',
      equipos, formato, puntos: { ...PUNTOS_POR_DEFECTO }, series: fx2026, notas: '',
      creado: '2026-08-20T12:00:00.000Z', actualizado: sumarDias('2026-09-12', 28) + 'T12:00:00.000Z',
    },
  ];

  cfg.equipo = { nombre: 'Antártida', lema: 'Equipo de dobles' };
  cfg.contacto = { whatsapp: '5491100000000', nombre: '' }; // número de ejemplo, no existe
  // Cuentas de ejemplo: Federico ya entra con DNI 12345678 y contraseña "antartida";
  // Martín tiene pendiente el código DEMO-2027 para activar la suya.
  const cuentas = {
    items: {
      j01: { hash: 'emWd2yuAOnm55XlUjJghUZWu6Dy5yflR0G9GjYFuW2k=', sal: 'koA0+Zp8yVNMqdZLZvEbXA==', iter: 120000, v: 1, esCapitan: false, codigo: null, activada: '2026-12-01T12:00:00.000Z', ultimoIngreso: '2026-12-20T21:10:00.000Z' },
      j02: { hash: null, v: 0, esCapitan: false, codigo: { hash: '93e6f892bf3894ee311d790dc1e2cfc96dbcc3aa1d6149a2fffc53911ca361ed', vence: '2099-12-31T00:00:00.000Z' } },
    },
  };
  const equiposCat = nombresEquipos.map((nombre, i) => ({ id: `c${i + 1}`, nombre, propio: i === 0, creado: '2026-08-20T12:00:00.000Z', actualizado: '2026-08-20T12:00:00.000Z' }));
  return { jugadores, partidos, torneos, config: cfg, cuentas, equipos: equiposCat };
}
