// Tabla del torneo visible sin clave (para compartir con los otros equipos).
import { html, raw, facetas, marcaChica, fechaLarga } from '../ui.js';
import { cargarPublico, sesion } from '../datos.js';
import { resultadoSerie } from '../stats.js';
import { tablaHTML, marcadorSerie, textoPuntos, ESTADOS_TORNEO } from '../componentes.js';

export default {
  ruta: '/tabla',
  titulo: 'Tabla del torneo',
  publica: true,
  async render({ query }) {
    const d = await cargarPublico();
    const orden = { en_curso: 0, proximo: 1, finalizado: 2 };
    const ts = [...d.torneos].sort((a, b) => orden[a.estado] - orden[b.estado] || b.anio - a.anio);
    const t = ts.find((x) => x.id === query.get('t')) || ts[0];
    document.title = `${t ? t.nombre : 'Tabla'} · ${d.equipo?.nombre || 'Antártida'}`;

    let cuerpo = html`<div class="vacio"><p>Todavía no hay torneos publicados.</p></div>`;
    if (t) {
      const porFecha = new Map();
      for (const s of [...t.series].sort((a, b) => a.fecha - b.fecha)) {
        if (!porFecha.has(s.fecha)) porFecha.set(s.fecha, []);
        porFecha.get(s.fecha).push(s);
      }
      cuerpo = html`
        ${ts.length > 1 ? html`<div class="filtros"><select aria-label="Torneo" onchange="location.hash=this.value">${ts.map(
          (x) => html`<option value="#/tabla?t=${x.id}" ${x.id === t.id ? raw('selected') : ''}>${x.nombre}</option>`
        )}</select></div>` : ''}
        <section class="seccion">${tablaHTML(t)}<p class="muted chico" style="margin-top:10px">${textoPuntos(t)}</p></section>
        <section class="seccion"><div class="seccion-cab"><h2>Resultados</h2></div>
          ${[...porFecha.entries()].map(([fecha, series]) => {
            const dia = series.find((s) => s.dia)?.dia;
            return html`<div class="fecha-grupo"><h3>Fecha ${fecha}${dia ? html` <small>${fechaLarga(dia)}</small>` : ''}</h3>
              ${series.map((s) => {
                const r = resultadoSerie(t, s);
                return r.empezada
                  ? html`<details style="margin-bottom:8px"><summary class="panel" style="padding:10px 14px;cursor:pointer;list-style-position:inside">
                      ${t.equipos.find((e) => e.id === s.localId)?.nombre} <strong class="num">${r.l} – ${r.v}</strong> ${t.equipos.find((e) => e.id === s.visitanteId)?.nombre}</summary>
                      <div style="margin-top:8px">${marcadorSerie(t, s)}</div></details>`
                  : html`<p class="panel" style="padding:10px 14px;margin:0 0 8px">${t.equipos.find((e) => e.id === s.localId)?.nombre} <span class="muted">vs</span> ${t.equipos.find((e) => e.id === s.visitanteId)?.nombre}</p>`;
              })}</div>`;
          })}
        </section>`;
    }

    return html`<div class="principal" style="padding-bottom:40px">
      ${sesion.modo === 'demo' ? html`<div class="aviso-demo"><strong>Modo demo.</strong> Datos de ejemplo.</div>` : ''}
      <header class="banda">${facetas()}<div class="banda-int">
        <a class="volver" href="#/"><span style="width:28px;height:28px;border-radius:6px;overflow:hidden;display:inline-block">${marcaChica()}</span>${d.equipo?.nombre || 'Antártida'}</a>
        <h1>${t ? t.nombre : 'Tabla del torneo'}</h1>
        ${t ? html`<p class="sub">${ESTADOS_TORNEO[t.estado]}</p>` : ''}
      </div></header>
      <main class="contenido">${cuerpo}</main>
    </div>`;
  },
};
