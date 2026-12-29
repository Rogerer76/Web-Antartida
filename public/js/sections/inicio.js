import { html, icono, avatar, aFecha, nombreMes, fechaLarga, edad, hoyISO } from '../ui.js';
import { estado, sesion, jugador, torneoActual, nombreJugador, tieneCuenta } from '../datos.js';
import { partidosNormalizados, resultadoSerie } from '../stats.js';
import { marcadorSerie, tablaHTML, listaPartidos, equipoPropio, nombreEquipo } from '../componentes.js';

function seriesPropias(t) {
  const propio = equipoPropio(t);
  if (!propio) return [];
  return (t.series || [])
    .filter((s) => s.localId === propio.id || s.visitanteId === propio.id)
    .sort((a, b) => a.fecha - b.fecha);
}

function cumpleanos() {
  const hoy = new Date();
  const mes = hoy.getMonth();
  const conFecha = estado.jugadores.filter((j) => j.activo !== false && j.nacimiento);
  const delMes = conFecha
    .filter((j) => aFecha(j.nacimiento).getMonth() === mes)
    .sort((a, b) => aFecha(a.nacimiento).getDate() - aFecha(b.nacimiento).getDate());
  return { mes, delMes, total: conFecha.length };
}

// Cuenta regresiva al próximo torneo (fecha en Capitán → Ajustes y links).
function cuentaRegresiva() {
  const p = estado.config.proximoTorneo;
  if (!p?.inicio) return '';
  const dias = Math.round((aFecha(p.inicio) - aFecha(hoyISO())) / 86_400_000);
  if (dias < 0) return '';
  const nombre = !p.nombre ? 'el torneo' : /^(el|la|los|las)\s/i.test(p.nombre) ? p.nombre : `el ${p.nombre}`;
  const cuando = `Arranca el ${fechaLarga(p.inicio)}.`;
  let num, unidad, resto = '', faltan = 'Faltan';
  if (dias === 0) return html`<div class="cuenta-regresiva"><span class="faltan">Hoy arranca</span><span class="linea"><span class="unidad">${nombre}</span></span><span class="para">¡Mucha suerte a todos!</span></div>`;
  if (dias >= 14) {
    num = Math.floor(dias / 7);
    unidad = 'semanas';
    const d = dias % 7;
    if (d) resto = ` y ${d} ${d === 1 ? 'día' : 'días'}`;
  } else {
    num = dias;
    unidad = dias === 1 ? 'día' : 'días';
    if (dias === 1) faltan = 'Falta';
  }
  return html`<div class="cuenta-regresiva" role="note" aria-label="${faltan} ${num} ${unidad}${resto} para ${nombre}. ${cuando}">
    <span class="faltan" aria-hidden="true">${faltan}</span>
    <span class="linea" aria-hidden="true"><span class="num">${num}</span><span class="unidad">${unidad}<small>${resto}</small></span></span>
    <span class="para" aria-hidden="true">para ${nombre}. ${cuando}</span>
  </div>`;
}

// Link de WhatsApp al capitán, con un saludo ya escrito.
function botonWhatsapp() {
  const c = estado.config.contacto;
  if (!c?.whatsapp) return '';
  const yo = tieneCuenta() || sesion.yo ? jugador(sesion.yo) : null;
  const saludo = yo ? `¡Hola! Soy ${yo.apodo || yo.nombre}. Te escribo desde la página del equipo.` : '¡Hola! Te escribo desde la página del equipo.';
  const href = `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(saludo)}`;
  return html`<a class="btn sec" href="${href}" target="_blank" rel="noopener">${icono('chat')}Escribile ${c.nombre ? `a ${c.nombre}` : 'al capitán'}</a>`;
}

export default {
  ruta: '/',
  titulo: () => estado.config.equipo?.nombre || 'Antártida',
  subtitulo: () => estado.config.equipo?.lema || '',
  bandaGrande: true,
  bandaExtra: () => cuentaRegresiva(),
  nav: { etiqueta: 'Inicio', icono: 'inicio', orden: 10, movil: true },

  render() {
    const t = torneoActual();
    const yo = jugador(sesion.yo);
    const fichaIncompleta = !yo || estado.config.encuesta.some((q) => q.requerido && !yo.ficha?.[q.id]);
    const ultimos = partidosNormalizados(estado).slice(0, 6);

    let hero = '';
    let proxima = '';
    if (t) {
      const propias = seriesPropias(t);
      const jugadas = propias.filter((s) => resultadoSerie(t, s).empezada);
      const ultima = jugadas[jugadas.length - 1];
      const siguiente = propias.find((s) => !resultadoSerie(t, s).completa && s !== ultima);
      if (ultima) {
        hero = html`<a href="#/torneo/${t.id}/serie/${ultima.id}" style="text-decoration:none;display:block" aria-label="Ver la serie de la fecha ${ultima.fecha}">
          ${marcadorSerie(t, ultima, { titulo: `${t.nombre}, fecha ${ultima.fecha}` })}</a>`;
      } else if (siguiente) {
        hero = marcadorSerie(t, siguiente, { titulo: `${t.nombre}, fecha ${siguiente.fecha}` });
      }
      if (siguiente && ultima) {
        const propio = equipoPropio(t);
        const rival = siguiente.localId === propio.id ? siguiente.visitanteId : siguiente.localId;
        proxima = html`<p class="chico" style="margin-top:10px">Próxima: <strong>fecha ${siguiente.fecha} contra ${nombreEquipo(t, rival)}</strong>${siguiente.dia ? `, ${fechaLarga(siguiente.dia)}` : ''}.
          <a href="#/torneo/${t.id}/serie/${siguiente.id}">Ver serie</a></p>`;
      }
    }

    const c = cumpleanos();

    return html`
      ${hero ? html`<section class="seccion">${hero}${proxima}</section>` : ''}

      <section class="seccion acciones">
        <a class="btn" href="#/partidos/nuevo">${icono('mas_signo')}Cargar un partido</a>
        ${fichaIncompleta
          ? html`<a class="btn sec" href="#/mi-ficha">${icono('ficha')}${yo ? 'Completar mi ficha' : 'Hacer mi ficha'}</a>`
          : html`<a class="btn sec" href="#/jugador/${yo.id}">${icono('ficha')}Mis números</a>`}
        ${botonWhatsapp()}
      </section>

      <div class="columnas dos-uno seccion">
        <section>
          <div class="seccion-cab"><h2>${t ? 'Tabla' : 'Torneo'}</h2>${t ? html`<a href="#/torneo/${t.id}">Ver ${t.nombre}</a>` : ''}</div>
          ${t
            ? tablaHTML(t, { compacta: true })
            : html`<div class="vacio"><p>Todavía no hay torneos cargados.</p><a class="btn sec" href="#/torneos">Ir a torneos</a></div>`}
        </section>
        <section>
          <div class="seccion-cab"><h2>Cumpleaños de ${nombreMes(c.mes)}</h2></div>
          <div class="panel pad">
            ${c.delMes.length
              ? c.delMes.map((j) => {
                  const d = aFecha(j.nacimiento);
                  const esHoy = d.getDate() === new Date().getDate();
                  return html`<div class="cumple ${esHoy ? 'hoy' : ''}">${avatar(j)}
                    <a href="#/jugador/${j.id}" style="color:inherit">${nombreJugador(j, true)}</a>
                    <span class="fecha-cumple">${esHoy ? `¡Hoy! Cumple ${edad(j.nacimiento)}` : `${d.getDate()} de ${nombreMes(d.getMonth())}`}</span></div>`;
                })
              : html`<p class="muted chico" style="margin:0">${c.total ? 'Nadie cumple este mes.' : 'Cuando el equipo complete sus fichas, acá aparecen los cumpleaños.'}</p>`}
          </div>
        </section>
      </div>

      <section class="seccion">
        <div class="seccion-cab"><h2>Últimos partidos</h2><a href="#/partidos">Ver todos</a></div>
        ${listaPartidos(ultimos, { vacio: 'Todavía no hay partidos. Cargá el primero.' })}
      </section>`;
  },
};
