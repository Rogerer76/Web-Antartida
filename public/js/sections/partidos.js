import { html, raw, icono, avisar, confirmar, conBoton, hoyISO } from '../ui.js';
import { estado, sesion, api, jugadoresActivos, nombreJugador, nombresLado } from '../datos.js';
import { partidosNormalizados, filtrar, MODALIDADES, idCorto, ganadorPorSets } from '../stats.js';
import { listaPartidos, selectorJugador, leerSelector, activarSelectores, editorSets, leerSets } from '../componentes.js';

const POR_PAGINA = 40;

function aniosDisponibles(ps) {
  return [...new Set(ps.map((p) => String(p.fecha || '').slice(0, 4)).filter(Boolean))].sort().reverse();
}

const lista = {
  ruta: '/partidos',
  titulo: 'Partidos',
  subtitulo: 'Amistosos y de torneo, de todo el equipo',
  nav: { etiqueta: 'Partidos', icono: 'partidos', orden: 20, movil: true },

  render({ query }) {
    const todos = partidosNormalizados(estado);
    const f = {
      origen: query.get('origen') || '',
      jugadorId: query.get('jugador') || '',
      anio: query.get('anio') || '',
      modalidad: query.get('modalidad') || '',
    };
    const filtrados = filtrar(todos, f);
    const n = parseInt(query.get('n'), 10) || POR_PAGINA;
    const q = (cambios) => {
      const p = new URLSearchParams({ ...Object.fromEntries(query), ...cambios });
      for (const [k, v] of [...p]) if (!v) p.delete(k);
      p.delete('n');
      const s = p.toString();
      return `#/partidos${s ? '?' + s : ''}`;
    };
    const chip = (valor, texto) => html`<a class="chip" href="${q({ origen: valor })}" aria-pressed="${f.origen === valor}">${texto}</a>`;

    return html`
      <div class="acciones seccion"><a class="btn" href="#/partidos/nuevo">${icono('mas_signo')}Cargar un partido</a></div>
      <div class="filtros seccion" role="group" aria-label="Filtros">
        ${chip('', 'Todos')}${chip('amistoso', 'Amistosos')}${chip('torneo', 'Torneo')}
        <select data-filtro="jugador" aria-label="Jugador">
          <option value="">Todo el equipo</option>
          ${jugadoresActivos().map((j) => html`<option value="${j.id}" ${f.jugadorId === j.id ? raw('selected') : ''}>${nombreJugador(j, true)}</option>`)}
        </select>
        <select data-filtro="anio" aria-label="Año">
          <option value="">Todos los años</option>
          ${aniosDisponibles(todos).map((a) => html`<option ${f.anio === a ? raw('selected') : ''}>${a}</option>`)}
        </select>
        <select data-filtro="modalidad" aria-label="Modalidad">
          <option value="">Todas las modalidades</option>
          ${Object.entries(MODALIDADES).map(([k, v]) => html`<option value="${k}" ${f.modalidad === k ? raw('selected') : ''}>${v}</option>`)}
        </select>
      </div>
      <p class="muted chico">${filtrados.length} ${filtrados.length === 1 ? 'partido' : 'partidos'}</p>
      ${listaPartidos(filtrados.slice(0, n), { jugadorId: f.jugadorId, vacio: 'No hay partidos con estos filtros.' })}
      ${filtrados.length > n ? html`<div class="acciones seccion"><a class="btn sec" href="${q({})}${q({}).includes('?') ? '&' : '?'}n=${n + POR_PAGINA}">Ver más</a></div>` : ''}`;
  },

  montar(raiz, { query, ir }) {
    raiz.querySelectorAll('select[data-filtro]').forEach((sel) =>
      sel.addEventListener('change', () => {
        const p = new URLSearchParams(query);
        p.delete('n');
        if (sel.value) p.set(sel.dataset.filtro, sel.value); else p.delete(sel.dataset.filtro);
        const s = p.toString();
        ir(`/partidos${s ? '?' + s : ''}`);
      })
    );
  },
};

// ── Formulario de amistoso ──

function formulario(p) {
  const nuevo = !p;
  p ||= { fecha: hoyISO(), modalidad: 'caballeros', ladoA: sesion.yo ? [{ id: sesion.yo }] : [], ladoB: [], sets: [], ganador: null, wo: false, lugar: '', notas: '' };
  const singles = p.modalidad === 'singles';
  return html`<form id="form-partido" class="panel pad" novalidate>
    <div class="fila-campos dos">
      <div class="campo"><label for="fecha">Fecha</label><input type="date" id="fecha" name="fecha" value="${p.fecha}" required></div>
      <div class="campo"><label for="lugar">Dónde</label><input type="text" id="lugar" name="lugar" value="${p.lugar}" placeholder="Club, cancha…"></div>
    </div>
    <fieldset class="campo"><legend class="etiqueta">Modalidad</legend>
      <div class="opciones">${Object.entries(MODALIDADES).map(
        ([k, v]) => html`<label><input type="radio" name="modalidad" value="${k}" ${p.modalidad === k ? raw('checked') : ''}>${v}</label>`
      )}</div>
    </fieldset>

    <div class="versus">
      <fieldset class="lado-partido" data-lado="A"><legend>Pareja 1</legend>
        ${selectorJugador('a1', p.ladoA[0], { etiqueta: 'Jugador' })}
        <div class="segundo ${singles ? 'oculto' : ''}" style="margin-top:8px">${selectorJugador('a2', p.ladoA[1], { etiqueta: 'Compañero/a' })}</div>
      </fieldset>
      <div class="vs" aria-hidden="true">vs</div>
      <fieldset class="lado-partido" data-lado="B"><legend>Pareja 2</legend>
        ${selectorJugador('b1', p.ladoB[0], { etiqueta: 'Rival' })}
        <div class="segundo ${singles ? 'oculto' : ''}" style="margin-top:8px">${selectorJugador('b2', p.ladoB[1], { etiqueta: 'Rival' })}</div>
      </fieldset>
    </div>
    <p class="ayuda muted chico" style="margin-top:8px">Si la otra persona no es del equipo, elegí “Otra persona” y escribí su nombre.</p>

    <fieldset class="campo" style="margin-top:20px"><legend class="etiqueta">Resultado (games de la pareja 1 – pareja 2)</legend>
      ${editorSets('r', p.sets)}
      <p class="estado-ganador" id="estado-ganador" aria-live="polite"></p>
      <label class="check"><input type="checkbox" name="wo" ${p.wo ? raw('checked') : ''}> Se definió por W.O. o abandono</label>
      <div class="opciones ${p.wo ? '' : 'oculto'}" id="ganador-manual" style="margin-top:10px">
        <label><input type="radio" name="ganador" value="A" ${p.wo && p.ganador === 'A' ? raw('checked') : ''}>Ganó la pareja 1</label>
        <label><input type="radio" name="ganador" value="B" ${p.wo && p.ganador === 'B' ? raw('checked') : ''}>Ganó la pareja 2</label>
      </div>
    </fieldset>

    <div class="campo"><label for="notas">Notas</label><textarea id="notas" name="notas" placeholder="Algo para recordar del partido">${p.notas}</textarea></div>

    <div class="acciones">
      <button class="btn" type="submit">${nuevo ? 'Guardar partido' : 'Guardar cambios'}</button>
      <a class="btn sec" href="#/partidos">Cancelar</a>
      ${nuevo ? '' : html`<button class="btn peligro" type="button" data-accion="borrar" style="margin-left:auto">${icono('borrar')}Borrar</button>`}
    </div>
  </form>`;
}

function montarFormulario(raiz, ctx, existente) {
  const form = raiz.querySelector('#form-partido');
  activarSelectores(form);
  const estadoG = form.querySelector('#estado-ganador');

  function actualizar() {
    form.dataset.sucio = '1';
    const singles = form.modalidad.value === 'singles';
    form.querySelectorAll('.segundo').forEach((d) => d.classList.toggle('oculto', singles));
    const wo = form.wo.checked;
    form.querySelector('#ganador-manual').classList.toggle('oculto', !wo);
    let g = ganadorPorSets(leerSets(form, 'r'));
    if (wo) g = form.querySelector('input[name=ganador]:checked')?.value || null;
    form.querySelectorAll('.lado-partido').forEach((f) => f.classList.toggle('ganador', f.dataset.lado === g));
    const lado = (l) => nombresLado([leerSelector(form, l + '1'), singles ? null : leerSelector(form, l + '2')].filter(Boolean));
    estadoG.innerHTML = g ? String(html`Ganan: <strong>${lado(g === 'A' ? 'a' : 'b')}</strong>`) : '';
  }
  form.addEventListener('input', actualizar);
  form.addEventListener('change', actualizar);
  actualizar();
  delete form.dataset.sucio;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const singles = form.modalidad.value === 'singles';
    const ladoA = [leerSelector(form, 'a1'), singles ? null : leerSelector(form, 'a2')].filter(Boolean);
    const ladoB = [leerSelector(form, 'b1'), singles ? null : leerSelector(form, 'b2')].filter(Boolean);
    const sets = leerSets(form, 'r');
    const wo = form.wo.checked;
    const ganador = wo ? form.querySelector('input[name=ganador]:checked')?.value : ganadorPorSets(sets);
    if (!form.fecha.value) return avisar('Poné la fecha del partido.', 'error');
    if (!ladoA.length || !ladoB.length) return avisar('Falta elegir quién jugó en cada pareja.', 'error');
    if (!ganador) return avisar(wo ? 'Elegí qué pareja ganó.' : 'Cargá el resultado: con los sets tiene que quedar claro quién ganó.', 'error');
    const partido = {
      ...(existente || {}),
      id: existente?.id || idCorto(),
      fecha: form.fecha.value,
      lugar: form.lugar.value.trim(),
      modalidad: form.modalidad.value,
      ladoA, ladoB, sets, ganador, wo,
      notas: form.notas.value.trim(),
      cargadoPor: existente?.cargadoPor || sesion.yo || '',
    };
    try {
      await conBoton(form.querySelector('button[type=submit]'), () => api.guardarPartido(partido));
      delete form.dataset.sucio;
      avisar(existente ? 'Cambios guardados.' : 'Partido guardado.');
      ctx.ir('/partidos');
    } catch (ex) { avisar(ex.message, 'error'); }
  });

  form.querySelector('[data-accion=borrar]')?.addEventListener('click', async () => {
    const ok = await confirmar({ titulo: '¿Borrar este partido?', texto: 'Se va a quitar de las estadísticas de todos los que jugaron.', aceptar: 'Borrar', peligro: true });
    if (!ok) return;
    try {
      await api.borrarPartido(existente.id);
      avisar('Partido borrado.');
      ctx.ir('/partidos');
    } catch (ex) { avisar(ex.message, 'error'); }
  });
}

const nuevo = {
  ruta: '/partidos/nuevo',
  titulo: 'Cargar un partido',
  subtitulo: 'Amistoso, práctica o cualquier partido fuera del torneo',
  volver: { href: '#/partidos', texto: 'Partidos' },
  formulario: true,
  render: () => formulario(null),
  montar: (raiz, ctx) => montarFormulario(raiz, ctx, null),
};

const editar = {
  ruta: '/partidos/:id',
  titulo: 'Editar partido',
  volver: { href: '#/partidos', texto: 'Partidos' },
  formulario: true,
  render({ params }) {
    const p = estado.partidos.find((x) => x.id === params.id);
    if (!p) return html`<div class="vacio"><p>No encontramos ese partido. Quizás lo borraron.</p><a class="btn sec" href="#/partidos">Ver partidos</a></div>`;
    return formulario(p);
  },
  montar(raiz, ctx) {
    const p = estado.partidos.find((x) => x.id === ctx.params.id);
    if (p) montarFormulario(raiz, ctx, p);
  },
};

export default [lista, nuevo, editar];
