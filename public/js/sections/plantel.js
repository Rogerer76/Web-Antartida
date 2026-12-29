import { html, raw, icono, avatar, edad, aFecha, nombreMes, pct, formatoDni } from '../ui.js';
import { estado, sesion, jugador, jugadoresActivos, nombreJugador, nombreRef, esCapitan, tieneCuenta } from '../datos.js';
import { partidosNormalizados, filtrar, statsJugador, listaCompaneros, MODALIDADES } from '../stats.js';
import { tarjetaJugador, listaPartidos, medidor, figuraGanados, forma, textoRespuesta, respuestaHTML, primeraLinea } from '../componentes.js';
import { preguntasEncuesta } from './mi-ficha.js';
import { visibilidad } from '../core.js';

const lista = {
  ruta: '/plantel',
  titulo: 'Plantel',
  subtitulo: () => `${jugadoresActivos().length} jugadores en el equipo`,
  nav: { etiqueta: 'Plantel', icono: 'plantel', orden: 40, movil: true, tambien: ['jugador'] },
  render() {
    const ps = partidosNormalizados(estado);
    const activos = jugadoresActivos();
    const inactivos = estado.jugadores.filter((j) => j.activo === false);
    const grilla = (js) => html`<div class="grilla-jugadores">${js.map((j) => tarjetaJugador(j, statsJugador(j.id, ps)))}</div>`;
    return html`
      <div class="filtros seccion">
        <input type="search" id="buscar-jugador" placeholder="Buscar por nombre o apodo" aria-label="Buscar jugador" style="max-width:320px">
        ${esCapitan() || !tieneCuenta() ? html`<a class="btn sec chico" href="#/mi-ficha/nuevo">${icono('mas_signo')}Sumar jugador</a>` : ''}
      </div>
      ${activos.length ? grilla(activos) : html`<div class="vacio"><p>Todavía no hay jugadores. Compartí la encuesta para que cada uno haga su ficha.</p><a class="btn" href="#/mi-ficha">Hacer mi ficha</a></div>`}
      ${inactivos.length ? html`<details class="seccion"><summary class="muted">Ex jugadores e inactivos (${inactivos.length})</summary><div style="margin-top:12px">${grilla(inactivos)}</div></details>` : ''}`;
  },
  montar(raiz) {
    const input = raiz.querySelector('#buscar-jugador');
    input?.addEventListener('input', () => {
      const t = input.value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      raiz.querySelectorAll('.tarjeta-jugador').forEach((a) => {
        const txt = a.textContent.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        a.classList.toggle('oculto', t && !txt.includes(t));
      });
    });
  },
};

// Celular para todos; DNI y Nº de socio GEBA solo para el capitán.
function contacto(j, esYo) {
  const celular = j.celular || j.ficha?.celular || '';
  const filas = [];
  if (celular) filas.push(html`<div><dt>Celular</dt><dd><a href="tel:${celular.replace(/[^\d+]/g, '')}">${celular}</a></dd></div>`);
  if (esCapitan() || (tieneCuenta() && esYo)) {
    filas.push(html`<div><dt>DNI ${icono('candado')}</dt><dd>${j.dni ? formatoDni(j.dni) : html`<span class="muted">Sin cargar</span>`}</dd></div>`);
    filas.push(html`<div><dt>Nº de socio GEBA ${icono('candado')}</dt><dd>${j.socioGeba || html`<span class="muted">Sin cargar</span>`}</dd></div>`);
  } else if (esYo) {
    const faltan = [!j.privados?.dni && 'DNI', !j.privados?.socioGeba && 'Nº de socio GEBA'].filter(Boolean);
    filas.push(html`<div><dt>Para la inscripción ${icono('candado')}</dt><dd>${faltan.length ? html`<span class="muted">Falta: ${faltan.join(' y ')}</span>` : 'DNI y Nº de socio cargados'}</dd></div>`);
  }
  if (!filas.length) return '';
  const nota = esCapitan() ? 'Los datos con candado solo los ves vos' : tieneCuenta() && esYo ? 'Los datos con candado solo los ven vos y el capitán' : '';
  return html`<section class="seccion"><div class="seccion-cab"><h2>Contacto</h2>${nota ? html`<span class="muted chico">${nota}</span>` : ''}</div>
    <dl class="ficha-datos ficha-contacto">${filas}</dl></section>`;
}

function aniosDe(ps) {
  return [...new Set(ps.map((p) => String(p.fecha).slice(0, 4)))].sort().reverse();
}

const ficha = {
  ruta: '/jugador/:id',
  titulo: ({ params }) => nombreJugador(jugador(params.id), true),
  subtitulo: ({ params }) => {
    const j = jugador(params.id);
    if (!j) return '';
    const partes = [];
    if (j.apodo) partes.push(`“${j.apodo}”`);
    const e = edad(j.nacimiento);
    if (e != null) {
      const d = aFecha(j.nacimiento);
      partes.push(`${e} años, cumple el ${d.getDate()} de ${nombreMes(d.getMonth())}`);
    }
    return partes.join('. ');
  },
  volver: { href: '#/plantel', texto: 'Plantel' },
  render({ params, query }) {
    const j = jugador(params.id);
    if (!j) return html`<div class="vacio"><p>No encontramos a ese jugador.</p><a class="btn sec" href="#/plantel">Ver plantel</a></div>`;
    const todos = filtrar(partidosNormalizados(estado), { jugadorId: j.id });
    const anio = query.get('anio') || '';
    const origen = query.get('origen') || '';
    const ps = filtrar(todos, { anio, origen });
    const s = statsJugador(j.id, ps);
    const esYo = sesion.yo === j.id;
    const preguntas = preguntasEncuesta();
    const respondidas = preguntas.filter((q) => visibilidad(q) === 'equipo' && textoRespuesta(q, j.ficha?.[q.id]));
    // Tablas y rankings no entran en la grilla de la ficha técnica: van en "Más respuestas".
    const enLista = (q) => q.tipo === 'tabla' || q.tipo === 'ranking';
    const destacadas = respondidas.filter((q) => q.enFicha && !enLista(q));
    const otras = respondidas.filter((q) => !q.enFicha || enLista(q));
    // Solo para el capitán: respuestas privadas del jugador y sus propias notas.
    const privadas = esCapitan() ? preguntas.filter((q) => visibilidad(q) !== 'equipo') : [];
    // El dueño de la ficha (con su cuenta) ve sus propias respuestas privadas.
    const misPrivadas = !esCapitan() && tieneCuenta() && esYo ? preguntas.filter((q) => visibilidad(q) === 'capitan') : [];
    const companeros = listaCompaneros(s).slice(0, 6);
    const rivales = Object.values(s.rivales).sort((a, b) => b.pj - a.pj).slice(0, 5);
    const filtroHref = (cambios) => {
      const p = new URLSearchParams({ anio, origen, ...cambios });
      for (const [k, v] of [...p]) if (!v) p.delete(k);
      return `#/jugador/${j.id}${p.toString() ? '?' + p : ''}`;
    };

    return html`
      <div class="ficha-cab">${avatar(j, true)}
        <div class="acciones">
          ${esYo || esCapitan() ? html`<a class="btn sec chico" href="#/mi-ficha/${j.id}">${icono('editar')}${esYo ? 'Editar mi ficha' : 'Editar ficha'}</a>` : ''}
          <a class="btn sec chico" href="#/partidos?jugador=${j.id}">Ver sus partidos</a>
        </div>
      </div>

      ${contacto(j, esYo)}

      <section class="seccion">
        <div class="seccion-cab"><h2>Ficha técnica</h2></div>
        ${destacadas.length
          ? html`<dl class="ficha-datos">${destacadas.map((q) => html`<div><dt>${primeraLinea(q.etiqueta)}</dt><dd>${respuestaHTML(q, j.ficha[q.id])}</dd></div>`)}</dl>`
          : html`<div class="vacio"><p>${esYo ? 'Todavía no completaste tu ficha.' : 'Todavía no completó su ficha.'}</p>${esYo ? html`<a class="btn" href="#/mi-ficha/${j.id}">Completar ficha</a>` : ''}</div>`}
        ${otras.length
          ? html`<details style="margin-top:12px"><summary>Más respuestas de la encuesta</summary>
              <dl class="otras-respuestas">${otras.map((q) => html`<dt>${primeraLinea(q.etiqueta)}</dt><dd>${respuestaHTML(q, j.ficha[q.id])}</dd>`)}</dl></details>`
          : ''}
      </section>

      ${misPrivadas.length ? html`<section class="seccion">
        <div class="seccion-cab"><h2>Tus respuestas privadas</h2><a href="#/mi-ficha">Editar</a></div>
        <div class="panel pad bloque-privado" style="padding-bottom:14px">
          <p class="tit">${icono('candado')}Solo las ven vos y el capitán</p>
          <dl class="otras-respuestas">${misPrivadas.map((q) => html`<dt>${primeraLinea(q.etiqueta)}</dt><dd>${textoRespuesta(q, j.ficha?.[q.id]) ? respuestaHTML(q, j.ficha?.[q.id]) : html`<span class="muted">Sin responder</span>`}</dd>`)}</dl>
        </div></section>` : ''}

      ${privadas.length ? html`<section class="seccion">
        <div class="seccion-cab"><h2>Solo para vos</h2><a href="#/mi-ficha/${j.id}">Editar</a></div>
        <div class="panel pad bloque-privado" style="padding-bottom:14px">
          <p class="tit">${icono('candado')}Respuestas privadas del jugador y tus notas. Nadie más las ve.</p>
          <dl class="otras-respuestas">${privadas.map((q) => html`<dt>${primeraLinea(q.etiqueta)} <span class="etiqueta-vis">${visibilidad(q) === 'notas' ? 'tu nota' : 'respondió el jugador'}</span></dt>
            <dd>${textoRespuesta(q, j.ficha?.[q.id]) ? respuestaHTML(q, j.ficha?.[q.id]) : html`<span class="muted">${visibilidad(q) === 'notas' ? 'Sin completar' : 'Sin responder'}</span>`}</dd>`)}</dl>
        </div></section>` : ''}

      <section class="seccion">
        <div class="seccion-cab"><h2>Números</h2>
          <div class="filtros" style="margin:0">
            <select aria-label="Año" onchange="location.hash=this.value">
              <option value="${filtroHref({ anio: '' })}">Todos los años</option>
              ${aniosDe(todos).map((a) => html`<option value="${filtroHref({ anio: a })}" ${anio === a ? raw('selected') : ''}>${a}</option>`)}
            </select>
            <select aria-label="Tipo de partido" onchange="location.hash=this.value">
              <option value="${filtroHref({ origen: '' })}">Amistosos y torneo</option>
              <option value="${filtroHref({ origen: 'amistoso' })}" ${origen === 'amistoso' ? raw('selected') : ''}>Solo amistosos</option>
              <option value="${filtroHref({ origen: 'torneo' })}" ${origen === 'torneo' ? raw('selected') : ''}>Solo torneo</option>
            </select>
          </div>
        </div>
        <div class="cifras">
          <div class="cifra"><div class="lbl">Partidos jugados</div><div class="val">${s.pj}</div></div>
          <div class="cifra"><div class="lbl">Ganados</div><div class="val">${s.pg}</div><div class="det">${s.pj ? `${pct(s.pct)} de efectividad` : ''}</div></div>
          <div class="cifra"><div class="lbl">Perdidos</div><div class="val">${s.pp}</div></div>
          <div class="cifra"><div class="lbl">Racha actual</div><div class="val">${s.racha.n || '—'}</div><div class="det">${s.racha.n ? (s.racha.tipo === 'G' ? (s.racha.n === 1 ? 'ganado' : 'ganados seguidos') : (s.racha.n === 1 ? 'perdido' : 'perdidos seguidos')) : ''}</div>
          </div>
        </div>
        <div class="acciones chico" style="margin-top:12px"><span>Últimos partidos</span>${forma(s.ultimos)}${s.mejorRacha ? html`<span class="muted">Mejor racha: ${s.mejorRacha} ganados seguidos</span>` : ''}</div>
      </section>

      ${s.pj ? html`<div class="columnas dos seccion">
        <section><div class="seccion-cab"><h3>Con quién gana más</h3></div>
          <div class="panel pad"><ul class="medidores">${companeros.map((c) => medidor({
            nombre: nombreRef(c.ref), href: c.ref.id ? `#/jugador/${c.ref.id}` : null, valor: c.pg / c.pj, figura: figuraGanados(c.pg, c.pj),
          }))}</ul>${companeros.length ? '' : html`<p class="muted chico" style="margin:0">Sin compañeros registrados.</p>`}</div></section>
        <section><div class="seccion-cab"><h3>Por modalidad</h3></div>
          <div class="panel pad"><ul class="medidores">${Object.entries(s.porModalidad).map(([k, v]) => medidor({
            nombre: MODALIDADES[k] || k, valor: v.pg / v.pj, figura: figuraGanados(v.pg, v.pj),
          }))}</ul></div>
          <div class="seccion-cab" style="margin-top:20px"><h3>Rivales más frecuentes</h3></div>
          <div class="panel pad"><ul class="medidores">${rivales.map((c) => medidor({
            nombre: nombreRef(c.ref), href: c.ref.id ? `#/jugador/${c.ref.id}` : null, valor: c.pg / c.pj, figura: figuraGanados(c.pg, c.pj),
          }))}</ul></div></section>
      </div>` : ''}

      <section class="seccion">
        <div class="seccion-cab"><h2>Partidos</h2></div>
        ${listaPartidos(ps.slice(0, 15), { jugadorId: j.id, vacio: 'Sin partidos con estos filtros.' })}
        ${ps.length > 15 ? html`<p class="chico" style="margin-top:10px"><a href="#/partidos?jugador=${j.id}">Ver los ${ps.length} partidos</a></p>` : ''}
      </section>`;
  },
};

export default [lista, ficha];
