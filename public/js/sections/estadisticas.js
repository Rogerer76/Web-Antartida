import { html, raw, pct } from '../ui.js';
import { estado, nombreJugador, jugador } from '../datos.js';
import { partidosNormalizados, filtrar, ranking, parejas, MODALIDADES } from '../stats.js';
import { medidor, figuraGanados, forma } from '../componentes.js';

export default {
  ruta: '/estadisticas',
  titulo: 'Estadísticas',
  subtitulo: 'Quién gana más, con quién y en qué modalidad',
  nav: { etiqueta: 'Estadísticas', icono: 'estadisticas', orden: 50, movil: false },

  render({ query }) {
    const todos = partidosNormalizados(estado);
    const f = { anio: query.get('anio') || '', origen: query.get('origen') || '', modalidad: query.get('modalidad') || '' };
    const minimo = parseInt(query.get('min'), 10) || 3;
    const ps = filtrar(todos, f);
    const rk = ranking(estado.jugadores, ps);
    const prs = parejas(ps);
    const prsMin = prs.filter((p) => p.pj >= minimo).sort((a, b) => b.pct - a.pct || b.pj - a.pj).slice(0, 10);
    const anios = [...new Set(todos.map((p) => String(p.fecha).slice(0, 4)))].sort().reverse();

    // Partidos del equipo: un partido entre dos parejas del equipo cuenta una vez.
    const victoriasEquipo = ps.filter((p) => (p[p.ganador === 'A' ? 'ladoA' : 'ladoB'] || []).some((r) => r.id)).length;
    const masPartidos = [...rk].sort((a, b) => b.pj - a.pj)[0];
    const mejorRacha = [...rk].sort((a, b) => b.mejorRacha - a.mejorRacha)[0];
    const mejorPareja = prsMin[0];

    const href = (cambios) => {
      const p = new URLSearchParams({ ...f, min: query.get('min') || '', ...cambios });
      for (const [k, v] of [...p]) if (!v) p.delete(k);
      return `#/estadisticas${p.toString() ? '?' + p : ''}`;
    };
    const opt = (valor, actual, texto) => html`<option value="${href(valor)}" ${actual ? raw('selected') : ''}>${texto}</option>`;

    return html`
      <div class="filtros seccion" role="group" aria-label="Filtros">
        <select aria-label="Año" onchange="location.hash=this.value">
          ${opt({ anio: '' }, !f.anio, 'Todos los años')}
          ${anios.map((a) => opt({ anio: a }, f.anio === a, a))}
        </select>
        <select aria-label="Tipo de partido" onchange="location.hash=this.value">
          ${opt({ origen: '' }, !f.origen, 'Amistosos y torneo')}
          ${opt({ origen: 'amistoso' }, f.origen === 'amistoso', 'Solo amistosos')}
          ${opt({ origen: 'torneo' }, f.origen === 'torneo', 'Solo torneo')}
        </select>
        <select aria-label="Modalidad" onchange="location.hash=this.value">
          ${opt({ modalidad: '' }, !f.modalidad, 'Todas las modalidades')}
          ${Object.entries(MODALIDADES).map(([k, v]) => opt({ modalidad: k }, f.modalidad === k, v))}
        </select>
      </div>

      ${!ps.length ? html`<div class="vacio"><p>No hay partidos con estos filtros.</p></div>` : html`
      <section class="seccion cifras">
        <div class="cifra"><div class="lbl">Partidos</div><div class="val">${ps.length}</div><div class="det">${victoriasEquipo} ganados por gente del equipo</div></div>
        <div class="cifra"><div class="lbl">El que más jugó</div><div class="val" style="font-size:1.25rem;padding-top:8px">${masPartidos ? nombreJugador(masPartidos.jugador) : '—'}</div><div class="det">${masPartidos ? `${masPartidos.pj} partidos` : ''}</div></div>
        <div class="cifra"><div class="lbl">Mejor racha</div><div class="val" style="font-size:1.25rem;padding-top:8px">${mejorRacha?.mejorRacha ? nombreJugador(mejorRacha.jugador) : '—'}</div><div class="det">${mejorRacha?.mejorRacha ? `${mejorRacha.mejorRacha} ganados seguidos` : ''}</div></div>
        <div class="cifra"><div class="lbl">Pareja más efectiva</div><div class="val" style="font-size:1.25rem;padding-top:8px">${mejorPareja ? mejorPareja.ids.map((id) => nombreJugador(jugador(id))).join(' / ') : '—'}</div><div class="det">${mejorPareja ? `${pct(mejorPareja.pct)} en ${mejorPareja.pj} partidos` : ''}</div></div>
      </section>

      <section class="seccion">
        <div class="seccion-cab"><h2>Ranking del equipo</h2><span class="muted chico">Ordenado por partidos ganados</span></div>
        <div class="tabla-wrap panel"><table class="tabla ranking">
          <thead><tr><th class="izq"><span class="sr">Posición</span></th><th class="izq">Jugador</th><th>PJ</th><th>PG</th><th>PP</th><th class="izq barra-celda">Efectividad</th><th class="opt izq">Últimos</th></tr></thead>
          <tbody>${rk.map((r, i) => html`<tr>
            <td class="pos izq">${i + 1}</td>
            <td class="jug"><a href="#/jugador/${r.jugador.id}">${nombreJugador(r.jugador, true)}</a></td>
            <td>${r.pj}</td><td>${r.pg}</td><td>${r.pp}</td>
            <td class="izq barra-celda"><span style="display:flex;align-items:center;gap:8px"><span class="barra" style="flex:1"><i style="width:${(r.pct * 100).toFixed(1)}%"></i></span><span style="min-width:38px;text-align:right">${pct(r.pct)}</span></span></td>
            <td class="opt izq">${forma(r.ultimos)}</td>
          </tr>`)}</tbody>
        </table></div>
      </section>

      <div class="columnas dos seccion">
        <section>
          <div class="seccion-cab"><h2>Parejas que más ganaron</h2></div>
          <div class="panel pad"><ul class="medidores">${prs.slice(0, 10).map((p) => medidor({
            nombre: p.ids.map((id) => nombreJugador(jugador(id))).join(' / '), valor: p.pct, figura: figuraGanados(p.pg, p.pj),
          }))}</ul>${prs.length ? '' : html`<p class="muted chico" style="margin:0">Todavía no hay parejas formadas por dos jugadores del equipo.</p>`}</div>
        </section>
        <section>
          <div class="seccion-cab"><h2>Mejor efectividad</h2>
            <select aria-label="Mínimo de partidos" onchange="location.hash=this.value" style="width:auto;min-height:36px">
              ${[2, 3, 5, 8].map((n) => html`<option value="${href({ min: String(n) })}" ${minimo === n ? raw('selected') : ''}>Con ${n} o más partidos</option>`)}
            </select></div>
          <div class="panel pad"><ul class="medidores">${prsMin.map((p) => medidor({
            nombre: p.ids.map((id) => nombreJugador(jugador(id))).join(' / '), valor: p.pct, figura: `${pct(p.pct)}<small> en ${p.pj}</small>`,
          }))}</ul>${prsMin.length ? '' : html`<p class="muted chico" style="margin:0">Ninguna pareja llega a ese mínimo de partidos.</p>`}</div>
        </section>
      </div>`}`;
  },
};
