import { html, raw, icono, avisar, conBoton, fechaLarga, pct } from '../ui.js';
import { estado, api, torneo, esCapitan, nombreJugador } from '../datos.js';
import { tablaPosiciones, resultadoSerie, partidosNormalizados, filtrar, ranking, parejas, MODALIDADES, ganadorPorSets } from '../stats.js';
import {
  marcadorSerie, tablaHTML, textoPuntos, ESTADOS_TORNEO, nombreEquipo, equipoPropio, medidor, figuraGanados,
  selectorJugador, leerSelector, activarSelectores, editorSets, leerSets,
} from '../componentes.js';

const noEncontrado = html`<div class="vacio"><p>No encontramos ese torneo.</p><a class="btn sec" href="#/torneos">Ver torneos</a></div>`;

// ── Lista ──
const lista = {
  ruta: '/torneos',
  titulo: 'Torneos',
  subtitulo: 'Tabla, fixture y resultados de cada año',
  nav: { etiqueta: 'Torneos', icono: 'torneo', orden: 30, movil: true, tambien: ['torneo'] },
  render() {
    const orden = { en_curso: 0, proximo: 1, finalizado: 2 };
    const ts = [...estado.torneos].sort((a, b) => orden[a.estado] - orden[b.estado] || b.anio - a.anio);
    return html`
      ${esCapitan() ? html`<div class="acciones seccion"><a class="btn" href="#/capitan/torneo/nuevo">${icono('mas_signo')}Nuevo torneo</a></div>` : ''}
      ${ts.length
        ? html`<ul class="lista panel seccion">${ts.map((t) => {
            const propio = equipoPropio(t);
            const fila = propio ? tablaPosiciones(t).find((f) => f.equipo.id === propio.id) : null;
            const jugadas = (t.series || []).some((s) => resultadoSerie(t, s).empezada);
            return html`<li><a class="serie-fila" href="#/torneo/${t.id}" style="grid-template-columns:1fr auto">
              <span><strong>${t.nombre}</strong><br><span class="muted chico">${ESTADOS_TORNEO[t.estado]}, ${t.equipos.length} equipos</span></span>
              <span class="num" style="text-align:right">${fila && jugadas ? html`<strong style="font-size:1.4rem">${fila.pos}º</strong><br><span class="muted chico">${fila.pts} pts</span>` : html`<span class="muted chico">Sin resultados</span>`}</span>
            </a></li>`;
          })}</ul>`
        : html`<div class="vacio"><p>Todavía no hay torneos.</p>${esCapitan() ? html`<a class="btn" href="#/capitan/torneo/nuevo">Crear el primero</a>` : html`<p class="chico">El capitán los carga desde su sección.</p>`}</div>`}`;
  },
};

// ── Detalle ──
function fixtureHTML(t) {
  const porFecha = new Map();
  for (const s of [...(t.series || [])].sort((a, b) => a.fecha - b.fecha)) {
    if (!porFecha.has(s.fecha)) porFecha.set(s.fecha, []);
    porFecha.get(s.fecha).push(s);
  }
  if (!porFecha.size) {
    return html`<div class="vacio"><p>El fixture todavía no está armado.</p>${esCapitan() ? html`<a class="btn sec" href="#/capitan/torneo/${t.id}">Armar fixture</a>` : ''}</div>`;
  }
  return html`${[...porFecha.entries()].map(([fecha, series]) => {
    const dia = series.find((s) => s.dia)?.dia;
    return html`<div class="fecha-grupo"><h3>Fecha ${fecha}${dia ? html` <small>${fechaLarga(dia)}</small>` : ''}</h3>
      <ul class="lista panel">${series.map((s) => {
        const r = resultadoSerie(t, s);
        const L = t.equipos.find((e) => e.id === s.localId);
        const V = t.equipos.find((e) => e.id === s.visitanteId);
        return html`<li><a class="serie-fila" href="#/torneo/${t.id}/serie/${s.id}">
          <span class="${r.completa && r.l > r.v ? 'gana' : ''}"><span class="${L?.propio ? 'propio' : ''}">${L?.nombre || '—'}</span></span>
          <span class="res ${r.empezada ? '' : 'pend'}">${r.empezada ? `${r.l} – ${r.v}` : 'vs'}</span>
          <span class="der ${r.completa && r.v > r.l ? 'gana' : ''}"><span class="${V?.propio ? 'propio' : ''}">${V?.nombre || '—'}</span></span>
        </a></li>`;
      })}</ul></div>`;
  })}`;
}

function jugadoresTorneoHTML(t) {
  const ps = filtrar(partidosNormalizados(estado), { torneoId: t.id });
  const rk = ranking(estado.jugadores, ps);
  const prs = parejas(ps).slice(0, 8);
  if (!rk.length) return html`<div class="vacio"><p>Cuando se carguen resultados con jugadores del equipo, acá aparecen sus números.</p></div>`;
  return html`<div class="columnas dos">
    <section><div class="seccion-cab"><h2>Jugadores</h2></div>
      <div class="tabla-wrap panel"><table class="tabla ranking">
        <thead><tr><th class="izq">Jugador</th><th>PJ</th><th>PG</th><th>PP</th><th>%</th></tr></thead>
        <tbody>${rk.map((r) => html`<tr><td class="jug"><a href="#/jugador/${r.jugador.id}">${nombreJugador(r.jugador, true)}</a></td>
          <td>${r.pj}</td><td>${r.pg}</td><td>${r.pp}</td><td>${pct(r.pct)}</td></tr>`)}</tbody>
      </table></div></section>
    <section><div class="seccion-cab"><h2>Parejas</h2></div>
      <div class="panel pad">${prs.length
        ? html`<ul class="medidores">${prs.map((p) => medidor({
            nombre: p.ids.map((id) => nombreJugador(estado.jugadores.find((j) => j.id === id))).join(' / '),
            valor: p.pct, figura: figuraGanados(p.pg, p.pj),
          }))}</ul>`
        : html`<p class="muted chico" style="margin:0">Sin parejas del equipo todavía.</p>`}</div></section>
  </div>`;
}

const detalle = {
  ruta: '/torneo/:id',
  titulo: ({ params }) => torneo(params.id)?.nombre || 'Torneo',
  subtitulo: ({ params }) => {
    const t = torneo(params.id);
    return t ? `${ESTADOS_TORNEO[t.estado]}. ${t.equipos.length} equipos, ${new Set((t.series || []).map((s) => s.fecha)).size} fechas.` : '';
  },
  volver: { href: '#/torneos', texto: 'Torneos' },
  render({ params, query }) {
    const t = torneo(params.id);
    if (!t) return noEncontrado;
    const tab = query.get('tab') || 'tabla';
    const pest = (id, txt) => html`<a href="#/torneo/${t.id}?tab=${id}" ${tab === id ? raw('aria-current="page"') : ''}>${txt}</a>`;
    let cuerpo;
    if (tab === 'fixture') cuerpo = fixtureHTML(t);
    else if (tab === 'jugadores') cuerpo = jugadoresTorneoHTML(t);
    else {
      cuerpo = html`${t.equipos.length ? tablaHTML(t) : html`<div class="vacio"><p>El torneo todavía no tiene equipos.</p></div>`}
        <p class="muted chico" style="margin-top:10px">${textoPuntos(t)} Desempate: series ganadas, diferencia de partidos, de sets y de games.
        Una serie cuenta como jugada cuando están cargados sus ${t.formato.length} partidos.</p>`;
    }
    return html`
      <nav class="pestanas" aria-label="Vistas del torneo">${pest('tabla', 'Tabla')}${pest('fixture', 'Fixture y resultados')}${pest('jugadores', 'Nuestros jugadores')}</nav>
      ${esCapitan() ? html`<div class="acciones" style="margin-bottom:16px"><a class="btn sec chico" href="#/capitan/torneo/${t.id}">${icono('editar')}Editar torneo</a></div>` : ''}
      ${cuerpo}`;
  },
};

// ── Serie (ver y cargar) ──
function formSerie(t, s) {
  const L = t.equipos.find((e) => e.id === s.localId);
  const V = t.equipos.find((e) => e.id === s.visitanteId);
  const genero = (mod, pos) => (mod === 'damas' ? 'F' : mod === 'caballeros' ? 'M' : mod === 'mixto' ? (pos === 0 ? 'M' : 'F') : null);
  const lado = (eq, pref, mod, refs = []) =>
    [0, 1].map((i) => html`<div style="${i ? 'margin-top:8px' : ''}">${selectorJugador(`${pref}${i}`, refs[i], {
      soloTexto: !eq?.propio, genero: genero(mod, i), etiqueta: mod === 'mixto' ? (i ? 'Jugadora' : 'Jugador') : 'Jugador',
      placeholder: `Nombre (opcional)`,
    })}</div>`);
  return html`<form id="form-serie" novalidate>
    <div class="panel pad seccion">
      <div class="fila-campos dos">
        <div class="campo"><label for="dia">Día de la fecha</label><input type="date" id="dia" name="dia" value="${s.dia || ''}"></div>
      </div>
      <p class="muted chico" style="margin:0">Podés guardar a medida que terminan los partidos: los que queden sin resultado se muestran como pendientes.</p>
    </div>
    ${t.formato.map((slot) => {
      const m = s.partidos?.[slot.id] || {};
      return html`<fieldset class="panel pad seccion" data-slot="${slot.id}">
        <legend style="float:left;width:100%;margin-bottom:12px"><h3>${slot.nombre}${slot.nombre.toLowerCase().includes(MODALIDADES[slot.modalidad].toLowerCase()) ? '' : html` <small class="muted" style="font-weight:400">${MODALIDADES[slot.modalidad]}</small>`}</h3></legend>
        <div class="versus" style="clear:both">
          <div class="lado-partido" data-lado="L"><p style="margin:0 0 8px;font-weight:600">${L?.nombre}</p>${lado(L, `${slot.id}-L`, slot.modalidad, m.local)}</div>
          <div class="vs" aria-hidden="true">vs</div>
          <div class="lado-partido" data-lado="V"><p style="margin:0 0 8px;font-weight:600">${V?.nombre}</p>${lado(V, `${slot.id}-V`, slot.modalidad, m.visitante)}</div>
        </div>
        <div style="margin-top:14px">${editorSets(`${slot.id}-r`, m.sets || [])}</div>
        <p class="estado-ganador" data-ganador-de="${slot.id}" aria-live="polite"></p>
        <label class="check"><input type="checkbox" name="${slot.id}-wo" ${m.wo ? raw('checked') : ''}> W.O. o abandono</label>
        <div class="opciones ${m.wo ? '' : 'oculto'}" data-manual="${slot.id}" style="margin-top:10px">
          <label><input type="radio" name="${slot.id}-g" value="L" ${m.wo && m.ganador === 'L' ? raw('checked') : ''}>Ganó ${L?.nombre}</label>
          <label><input type="radio" name="${slot.id}-g" value="V" ${m.wo && m.ganador === 'V' ? raw('checked') : ''}>Ganó ${V?.nombre}</label>
        </div>
      </fieldset>`;
    })}
    <div class="acciones seccion">
      <button class="btn" type="submit">Guardar resultados</button>
      <a class="btn sec" href="#/torneo/${t.id}/serie/${s.id}">Cancelar</a>
    </div>
  </form>`;
}

function leerSlot(form, t, slot) {
  const sets = leerSets(form, `${slot.id}-r`);
  const wo = form.elements[`${slot.id}-wo`].checked;
  let ganador = wo ? form.querySelector(`input[name="${slot.id}-g"]:checked`)?.value || null : (ganadorPorSets(sets) === 'A' ? 'L' : ganadorPorSets(sets) === 'B' ? 'V' : null);
  let setsFinal = sets;
  if (wo && ganador && !sets.length) setsFinal = ganador === 'L' ? [[6, 0], [6, 0]] : [[0, 6], [0, 6]];
  return {
    local: [leerSelector(form, `${slot.id}-L0`), leerSelector(form, `${slot.id}-L1`)].filter(Boolean),
    visitante: [leerSelector(form, `${slot.id}-V0`), leerSelector(form, `${slot.id}-V1`)].filter(Boolean),
    sets: setsFinal, ganador, wo,
  };
}

const serie = {
  ruta: '/torneo/:id/serie/:sid',
  titulo: ({ params, query }) => {
    const t = torneo(params.id);
    const s = t?.series.find((x) => x.id === params.sid);
    if (!s) return 'Serie';
    return `${query.get('editar') ? 'Cargar fecha' : 'Fecha'} ${s.fecha}`;
  },
  subtitulo: ({ params }) => {
    const t = torneo(params.id);
    const s = t?.series.find((x) => x.id === params.sid);
    return s ? `${nombreEquipo(t, s.localId)} contra ${nombreEquipo(t, s.visitanteId)}` : '';
  },
  volver: ({ params }) => ({ href: `#/torneo/${params.id}?tab=fixture`, texto: torneo(params.id)?.nombre || 'Torneo' }),
  formulario: true,
  render({ params, query }) {
    const t = torneo(params.id);
    const s = t?.series.find((x) => x.id === params.sid);
    if (!t || !s) return noEncontrado;
    if (query.get('editar')) return formSerie(t, s);
    const r = resultadoSerie(t, s);
    return html`<section class="seccion">${marcadorSerie(t, s)}</section>
      <div class="acciones seccion">
        <a class="btn" href="#/torneo/${t.id}/serie/${s.id}?editar=1">${icono('editar')}${r.empezada ? 'Editar resultados' : 'Cargar resultados'}</a>
        <a class="btn sec" href="#/torneo/${t.id}">Ver tabla</a>
      </div>`;
  },
  montar(raiz, ctx) {
    const form = raiz.querySelector('#form-serie');
    if (!form) return;
    const t = torneo(ctx.params.id);
    const s = t.series.find((x) => x.id === ctx.params.sid);
    activarSelectores(form);
    const actualizar = () => {
      for (const slot of t.formato) {
        const v = leerSlot(form, t, slot);
        form.querySelector(`[data-manual="${slot.id}"]`).classList.toggle('oculto', !v.wo);
        const fs = form.querySelector(`[data-slot="${slot.id}"]`);
        fs.querySelectorAll('.lado-partido').forEach((d) => d.classList.toggle('ganador', d.dataset.lado === v.ganador));
        const eq = v.ganador === 'L' ? nombreEquipo(t, s.localId) : v.ganador === 'V' ? nombreEquipo(t, s.visitanteId) : '';
        form.querySelector(`[data-ganador-de="${slot.id}"]`).innerHTML = eq ? String(html`Gana <strong>${eq}</strong>`) : 'Pendiente';
      }
    };
    form.addEventListener('input', () => { form.dataset.sucio = '1'; actualizar(); });
    form.addEventListener('change', () => { form.dataset.sucio = '1'; actualizar(); });
    actualizar();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const partidos = {};
      for (const slot of t.formato) {
        const v = leerSlot(form, t, slot);
        if (v.ganador || v.local.length || v.visitante.length || v.sets.length) {
          if (!v.ganador && v.sets.length) return avisar(`${slot.nombre}: con esos sets no queda claro quién ganó.`, 'error');
          partidos[slot.id] = v;
        }
      }
      try {
        await conBoton(form.querySelector('button[type=submit]'), () => api.guardarSerie(t.id, s.id, partidos, form.dia.value));
        delete form.dataset.sucio;
        avisar('Resultados guardados. La tabla ya está actualizada.');
        ctx.ir(`/torneo/${t.id}/serie/${s.id}`);
      } catch (ex) { avisar(ex.message, 'error'); }
    });
  },
};

export default [lista, detalle, serie];
