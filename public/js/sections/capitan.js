import { html, raw, icono, avisar, confirmar, conBoton, descargarArchivo, hoyISO, formatoDni, fechaCorta } from '../ui.js';
import { estado, sesion, api, torneo, nombreJugador, cargarTodo, reiniciarDemo, tieneCuenta, equiposCategoria } from '../datos.js';
import { idCorto, generarFixture, resultadoSerie, MODALIDADES } from '../stats.js';
import { ESTADOS_TORNEO, campoPregunta, primeraLinea } from '../componentes.js';
import { FORMATO_SERIE_POR_DEFECTO, PUNTOS_POR_DEFECTO, IDS_RESERVADOS, visibilidad } from '../core.js';

const QUIEN_VE = {
  equipo: 'Todo el equipo',
  capitan: 'Solo vos (la responde el jugador)',
  notas: 'Solo vos (la completás vos: los jugadores no la ven)',
};
const QUIEN_VE_CORTO = { equipo: '', capitan: ', privada', notas: ', nota del capitán' };

const TIPOS = { texto: 'Texto corto', parrafo: 'Texto largo', numero: 'Número', fecha: 'Fecha', opcion: 'Una opción', multiple: 'Varias opciones', escala: 'Escala del 1 al 5', tabla: 'Tabla (columnas y renglones)', ranking: 'Ranking (ordenar del 1º en adelante)' };

// Escribe un valor en un objeto siguiendo una ruta tipo "equipos.2.nombre".
function asignar(obj, ruta, valor) {
  const partes = ruta.split('.');
  let o = obj;
  for (const p of partes.slice(0, -1)) o = o[p];
  o[partes[partes.length - 1]] = valor;
}
function valorDe(input) {
  if (input.type === 'checkbox') return input.checked;
  if (input.type === 'number') return input.value === '' ? 0 : Number(input.value);
  return input.value;
}
function enlazar(raiz, borrador, alCambiar) {
  raiz.addEventListener('input', (e) => {
    const el = e.target.closest('[data-ruta]');
    if (!el) return;
    asignar(borrador, el.dataset.ruta, valorDe(el));
    raiz.dataset.sucio = '1';
    alCambiar?.(el);
  });
  raiz.addEventListener('change', (e) => {
    const el = e.target.closest('[data-ruta]');
    if (!el) return;
    asignar(borrador, el.dataset.ruta, valorDe(el));
    raiz.dataset.sucio = '1';
    alCambiar?.(el, true);
  });
}

const enlaceSitio = (ruta) => `${location.origin}${location.pathname}#${ruta}`;

// ── Pestañas ──

function tabTorneos() {
  const ts = [...estado.torneos].sort((a, b) => b.anio - a.anio);
  return html`<div class="acciones seccion"><a class="btn" href="#/capitan/torneo/nuevo">${icono('mas_signo')}Nuevo torneo</a></div>
    <p class="muted chico">Para cargar torneos de años anteriores, creá el torneo con estado “Finalizado”, armá sus fechas y cargá los resultados que tengas. Alcanza con las series de nuestro equipo para las estadísticas de jugadores.</p>
    ${ts.length ? html`<ul class="lista panel">${ts.map((t) => html`<li><a class="serie-fila" href="#/capitan/torneo/${t.id}" style="grid-template-columns:1fr auto">
      <span><strong>${t.nombre}</strong><br><span class="muted chico">${ESTADOS_TORNEO[t.estado]}, ${t.equipos.length} equipos, ${t.series.length} series</span></span>
      <span class="muted">${icono('editar')}</span></a></li>`)}</ul>` : html`<div class="vacio"><p>Todavía no hay torneos.</p></div>`}`;
}

let borradorEncuesta = null;

const abiertas = new Set();

function preguntaEditor(q, i, total) {
  const conOpciones = q.tipo === 'opcion' || q.tipo === 'multiple';
  const esTabla = q.tipo === 'tabla';
  const lineas = Math.min(8, Math.max(2, String(q.etiqueta || '').split('\n').length + 1));
  return html`<details class="pregunta-edit" data-i="${i}" data-id="${q.id}" ${abiertas.has(q.id) ? raw('open') : ''}>
    <summary><span class="txt">${primeraLinea(q.etiqueta) || 'Pregunta nueva'}<small>${TIPOS[q.tipo]}${q.requerido && visibilidad(q) !== 'notas' ? ', obligatoria' : ''}${q.enFicha && visibilidad(q) === 'equipo' ? ', en la ficha técnica' : ''}${QUIEN_VE_CORTO[visibilidad(q)]}</small></span>${visibilidad(q) !== 'equipo' ? icono('candado') : ''}${icono('bajar')}</summary>
    <div class="campo"><label for="q${i}-et">Pregunta</label>
      <textarea id="q${i}-et" data-ruta="${i}.etiqueta" rows="${lineas}" placeholder="Ej.: ¿Cuál es tu mejor golpe?">${q.etiqueta}</textarea>
      <span class="ayuda">Podés usar varios renglones. El primero es el título; los que empiezan con 1., 2., 3. o con un guion se ven como lista.</span></div>
    <div class="fila-campos dos">
      <div class="campo"><label for="q${i}-tipo">Tipo de respuesta</label>
        <select id="q${i}-tipo" data-ruta="${i}.tipo" data-rerender="1">${Object.entries(TIPOS).map(([k, v]) => html`<option value="${k}" ${q.tipo === k ? raw('selected') : ''}>${v}</option>`)}</select></div>
      <div class="campo"><label for="q${i}-vis">¿Quién ve las respuestas?</label>
        <select id="q${i}-vis" data-ruta="${i}.visibilidad" data-rerender="1">${Object.entries(QUIEN_VE).map(([k, v]) => html`<option value="${k}" ${visibilidad(q) === k ? raw('selected') : ''}>${v}</option>`)}</select></div>
    </div>
    ${conOpciones ? html`<div class="campo"><label for="q${i}-op">Opciones (una por renglón)</label>
      <textarea id="q${i}-op" data-opciones="${i}" rows="4">${(q.opciones || []).join('\n')}</textarea></div>` : ''}
    ${esTabla ? html`<div class="fila-campos tres">
      <div class="campo"><label for="q${i}-cols">Columnas (una por renglón)</label>
        <textarea id="q${i}-cols" data-columnas="${i}" rows="4" placeholder="Raqueta 1 (R1)&#10;Raqueta 2 (R2)&#10;Raqueta 3 (R3)">${(q.columnas || []).join('\n')}</textarea></div>
      <div class="campo"><label for="q${i}-filas">Renglones</label>
        <input type="number" id="q${i}-filas" data-ruta="${i}.filas" min="1" max="20" value="${q.filas || 6}" inputmode="numeric"></div>
      <div class="campo"><label for="q${i}-celdas">En cada casilla</label>
        <select id="q${i}-celdas" data-ruta="${i}.celdas" data-rerender="1">
          <option value="texto" ${q.celdas !== 'jugador' ? raw('selected') : ''}>Texto libre</option>
          <option value="jugador" ${q.celdas === 'jugador' ? raw('selected') : ''}>Un jugador del equipo (de una lista)</option>
          <option value="equipo" ${q.celdas === 'equipo' ? raw('selected') : ''}>Un equipo de la categoría (de una lista)</option>
        </select>
        <span class="ayuda">${q.celdas === 'jugador' ? 'Cada casilla es una lista con los jugadores activos: sin errores de tipeo y sin repetir.'
          : q.celdas === 'equipo' ? 'Cada casilla es una lista con los equipos de Capitán → Equipos.' : 'Cada uno escribe lo que quiera en cada casilla.'}</span></div>
    </div>` : ''}
    ${q.tipo === 'ranking' ? html`<div class="fila-campos dos">
      <div class="campo"><label for="q${i}-fuente">¿Qué se ordena?</label>
        <select id="q${i}-fuente" data-ruta="${i}.fuente" data-rerender="1">
          <option value="equipos" ${q.fuente !== 'jugadores' ? raw('selected') : ''}>Los equipos de la categoría</option>
          <option value="jugadores" ${q.fuente === 'jugadores' ? raw('selected') : ''}>Los jugadores del equipo</option>
        </select>
        <span class="ayuda">${q.fuente === 'jugadores' ? 'Salen del plantel (jugadores activos).' : `Salen de Capitán → Equipos (hoy hay ${estado.equipos.length}).`}</span></div>
      <div class="campo"><label for="q${i}-pos">Posiciones</label>
        <input type="number" id="q${i}-pos" data-ruta="${i}.posiciones" min="0" max="40" value="${q.posiciones || ''}" placeholder="Todos" inputmode="numeric">
        <span class="ayuda">Vacío: una posición por cada ${q.fuente === 'jugadores' ? 'jugador' : 'equipo'}. Poné un número para pedir solo los primeros (por ejemplo, el top 3).</span></div>
    </div>` : ''}
    <div class="campo"><label for="q${i}-ay">Texto de ayuda (opcional)</label>
      <textarea id="q${i}-ay" data-ruta="${i}.ayuda" rows="${Math.min(6, Math.max(2, String(q.ayuda || '').split('\n').length + 1))}">${q.ayuda || ''}</textarea>
      <span class="ayuda">Se muestra más chico, debajo de la pregunta. También acepta renglones y listas.</span></div>
    <div class="acciones" style="justify-content:space-between">
      <span class="acciones">
        ${visibilidad(q) === 'notas' ? '' : html`<label class="check"><input type="checkbox" data-ruta="${i}.requerido" ${q.requerido ? raw('checked') : ''}> Obligatoria</label>`}
        ${visibilidad(q) === 'equipo' ? html`<label class="check"><input type="checkbox" data-ruta="${i}.enFicha" ${q.enFicha ? raw('checked') : ''}> Mostrar en la ficha técnica</label>` : ''}
      </span>
      <span class="barra-herr">
        <button type="button" class="icono-btn" data-mover="${i}" data-dir="-1" ${i === 0 ? raw('disabled') : ''} aria-label="Subir pregunta">${icono('subir')}</button>
        <button type="button" class="icono-btn" data-mover="${i}" data-dir="1" ${i === total - 1 ? raw('disabled') : ''} aria-label="Bajar pregunta">${icono('bajar')}</button>
        <button type="button" class="icono-btn peligro" data-quitar="${i}" aria-label="Borrar pregunta">${icono('borrar')}</button>
      </span>
    </div>
    <div class="vista-previa"><p class="tit">Así la ven los jugadores</p><div class="cuerpo" data-vista="${i}" inert>${vistaPrevia(q)}</div></div>
  </details>`;
}

const vistaPrevia = (q) => campoPregunta({ ...q, id: `vista-${q.id}`, etiqueta: q.etiqueta || 'Pregunta nueva' }, undefined);

function tabEncuesta() {
  // Celular, DNI, socio GEBA, etc. ahora son datos básicos: se sacan de la encuesta.
  borradorEncuesta = structuredClone((estado.config.encuesta || []).filter((q) => !IDS_RESERVADOS.includes(q.id)));
  return html`<div class="panel pad seccion">
      <p style="margin:0 0 8px"><strong>Link para compartir con el equipo</strong></p>
      <div class="acciones"><input type="text" readonly value="${enlaceSitio('/mi-ficha')}" style="flex:1;min-width:220px" aria-label="Link de la encuesta">
        <button class="btn sec chico" type="button" data-copiar="${enlaceSitio('/mi-ficha')}">${icono('enlace')}Copiar</button></div>
      <p class="muted chico" style="margin:8px 0 0">Cada jugador entra con su DNI y su contraseña y completa su ficha. Los datos básicos se piden siempre y no hace falta agregarlos como preguntas: foto, nombre, apellido, apodo, fecha de nacimiento, celular, si juega en caballeros o damas, DNI y Nº de socio GEBA (estos dos últimos solo los ven vos y el propio jugador).</p>
    </div>
    <div id="editor-encuesta">${borradorEncuesta.map((q, i) => preguntaEditor(q, i, borradorEncuesta.length))}</div>
    <p class="muted chico" style="margin-top:8px">Tocá una pregunta para editarla. Las que tienen candado solo las ves vos, en la sección “Solo para vos” de la ficha de cada jugador: las privadas las responde el jugador (las ven vos y él) y las notas del capitán las completás vos (los jugadores no las ven).</p>
    <div class="acciones seccion">
      <button class="btn sec" type="button" data-accion="agregar-pregunta">${icono('mas_signo')}Agregar pregunta</button>
    </div>
    <div class="acciones seccion">
      <button class="btn" type="button" data-accion="guardar-encuesta">Guardar encuesta</button>
      <button class="btn sec" type="button" data-accion="descartar-encuesta">Descartar cambios</button>
    </div>
    <p class="muted chico">Si borrás una pregunta, las respuestas que ya estaban no se pierden: quedan guardadas pero dejan de mostrarse.</p>`;
}

function montarEncuesta(raiz, ctx) {
  const cont = raiz.querySelector('#editor-encuesta');
  const refrescarVista = (el) => {
    const d = el.closest('details[data-i]');
    const v = d?.querySelector('[data-vista]');
    if (v) v.innerHTML = String(vistaPrevia(borradorEncuesta[Number(d.dataset.i)]));
  };
  const repintar = () => { cont.innerHTML = String(html`${borradorEncuesta.map((q, i) => preguntaEditor(q, i, borradorEncuesta.length))}`); };
  enlazar(cont, borradorEncuesta, (el, esChange) => {
    if (esChange && el.dataset.rerender) return repintar();
    if (el.dataset.ruta.endsWith('.etiqueta')) {
      const txt = el.closest('details')?.querySelector('summary .txt');
      if (txt?.firstChild) txt.firstChild.textContent = primeraLinea(el.value) || 'Pregunta nueva';
    }
    refrescarVista(el);
  });
  cont.addEventListener('toggle', (e) => {
    const d = e.target.closest('details[data-id]');
    if (d) d.open ? abiertas.add(d.dataset.id) : abiertas.delete(d.dataset.id);
  }, true);
  cont.addEventListener('input', (e) => {
    const ta = e.target.closest('[data-opciones]');
    if (ta) borradorEncuesta[ta.dataset.opciones].opciones = ta.value.split('\n').map((s) => s.trim()).filter(Boolean);
    const tc = e.target.closest('[data-columnas]');
    if (tc) borradorEncuesta[tc.dataset.columnas].columnas = tc.value.split('\n').map((s) => s.trim()).filter(Boolean);
    if (ta || tc) refrescarVista(e.target);
  });
  cont.addEventListener('click', (e) => {
    const mover = e.target.closest('[data-mover]');
    const quitar = e.target.closest('[data-quitar]');
    if (mover) {
      const i = Number(mover.dataset.mover);
      const j = i + Number(mover.dataset.dir);
      [borradorEncuesta[i], borradorEncuesta[j]] = [borradorEncuesta[j], borradorEncuesta[i]];
      repintar();
    } else if (quitar) {
      borradorEncuesta.splice(Number(quitar.dataset.quitar), 1);
      repintar();
    }
  });
  raiz.querySelector('[data-accion=agregar-pregunta]').addEventListener('click', () => {
    const id = 'q' + idCorto();
    borradorEncuesta.push({ id, etiqueta: '', tipo: 'texto', opciones: [], columnas: [], filas: 6, celdas: 'texto', fuente: 'equipos', posiciones: 0, requerido: false, enFicha: false, visibilidad: 'equipo', ayuda: '' });
    abiertas.add(id);
    repintar();
    cont.querySelector('.pregunta-edit:last-child input')?.focus();
  });
  raiz.querySelector('[data-accion=descartar-encuesta]').addEventListener('click', () => { borradorEncuesta = null; ctx.refrescar(); });
  raiz.querySelector('[data-accion=guardar-encuesta]').addEventListener('click', async (e) => {
    const vacias = borradorEncuesta.filter((q) => !q.etiqueta.trim());
    if (vacias.length) return avisar('Hay preguntas sin texto. Completalas o borralas.', 'error');
    const sinOpciones = borradorEncuesta.find((q) => (q.tipo === 'opcion' || q.tipo === 'multiple') && !(q.opciones || []).length);
    if (sinOpciones) return avisar(`“${primeraLinea(sinOpciones.etiqueta)}” necesita al menos una opción.`, 'error');
    const sinColumnas = borradorEncuesta.find((q) => q.tipo === 'tabla' && !(q.columnas || []).length);
    if (sinColumnas) return avisar(`“${primeraLinea(sinColumnas.etiqueta)}” necesita al menos una columna.`, 'error');
    try {
      await conBoton(e.currentTarget, () => api.guardarConfig({ encuesta: borradorEncuesta }));
      borradorEncuesta = null;
      avisar('Encuesta guardada.');
      ctx.refrescar();
    } catch (ex) { avisar(ex.message, 'error'); }
  });
}

function tabPlantel() {
  const js = [...estado.jugadores].sort((a, b) => nombreJugador(a, true).localeCompare(nombreJugador(b, true), 'es'));
  const preguntas = (estado.config.encuesta || []).filter((q) => !IDS_RESERVADOS.includes(q.id) && visibilidad(q) !== 'notas');
  const activos = js.filter((j) => j.activo !== false);
  const sinDni = activos.filter((j) => !j.dni).length;
  const sinSocio = activos.filter((j) => !j.socioGeba).length;
  return html`<form class="panel pad seccion" id="form-alta">
      <h3 style="margin-bottom:12px">Sumar jugador</h3>
      <div class="fila-campos tres">
        <div class="campo"><label for="alta-nombre">Nombre</label><input type="text" id="alta-nombre" name="nombre" required></div>
        <div class="campo"><label for="alta-apellido">Apellido</label><input type="text" id="alta-apellido" name="apellido"></div>
        <div class="campo"><label for="alta-genero">Juega en</label><select id="alta-genero" name="genero"><option value="M">Caballeros</option><option value="F">Damas</option></select></div>
      </div>
      <button class="btn" type="submit">Sumar al plantel</button>
      <p class="muted chico" style="margin:10px 0 0">Después cada uno completa su ficha desde la encuesta.</p>
    </form>
    <div class="panel pad seccion">
      <h3 style="margin-bottom:6px">Planilla para la inscripción</h3>
      <p class="muted chico">Apellido, nombre, DNI, Nº de socio GEBA, celular, fecha de nacimiento y categoría de los ${activos.length} jugadores activos, en un archivo que abre Excel o Google Sheets.
        ${sinDni || sinSocio ? html`Faltan cargar ${[sinDni && `${sinDni} DNI`, sinSocio && `${sinSocio} números de socio`].filter(Boolean).join(' y ')}.` : 'Están todos los datos cargados.'}</p>
      <button class="btn sec" type="button" data-accion="planilla">${icono('descargar')}Descargar planilla</button>
    </div>
    <div class="tabla-wrap panel"><table class="tabla">
      <thead><tr><th class="izq">Jugador</th><th class="izq">Juega en</th><th class="izq opt">DNI</th><th class="izq opt">Socio GEBA</th><th>Encuesta</th><th>Activo</th><th><span class="sr">Acciones</span></th></tr></thead>
      <tbody>${js.map((j) => {
        const resp = preguntas.filter((q) => { const v = j.ficha?.[q.id]; return v !== undefined && v !== '' && !(Array.isArray(v) && !v.length); }).length;
        return html`<tr data-jugador="${j.id}">
          <td class="izq equipo"><a href="#/jugador/${j.id}" style="color:inherit">${nombreJugador(j, true)}</a></td>
          <td class="izq"><select data-campo="genero" aria-label="Juega en" style="min-height:36px;padding:4px 30px 4px 10px"><option value="M" ${j.genero === 'M' ? raw('selected') : ''}>Caballeros</option><option value="F" ${j.genero === 'F' ? raw('selected') : ''}>Damas</option></select></td>
          <td class="izq opt">${j.dni ? formatoDni(j.dni) : html`<span class="muted">—</span>`}</td>
          <td class="izq opt">${j.socioGeba || html`<span class="muted">—</span>`}</td>
          <td>${resp}/${preguntas.length}</td>
          <td><input type="checkbox" data-campo="activo" ${j.activo !== false ? raw('checked') : ''} aria-label="Activo" style="width:18px;height:18px;accent-color:var(--abismo)"></td>
          <td><span class="acciones" style="justify-content:flex-end;flex-wrap:nowrap">
            <a class="icono-btn" href="#/mi-ficha/${j.id}" aria-label="Editar ficha de ${nombreJugador(j, true)}">${icono('editar')}</a>
            <button type="button" class="icono-btn peligro" data-borrar-jugador="${j.id}" aria-label="Borrar a ${nombreJugador(j, true)}">${icono('borrar')}</button></span></td>
        </tr>`;
      })}</tbody></table></div>
    <p class="muted chico" style="margin-top:10px">Para alguien que dejó el equipo conviene desmarcar “Activo” en vez de borrarlo: así sus partidos siguen contando en el historial.</p>`;
}

// CSV con punto y coma y BOM: Excel en español lo abre con acentos y columnas bien.
function planillaCSV() {
  const celda = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const filas = estado.jugadores
    .filter((j) => j.activo !== false)
    .sort((a, b) => (a.apellido || a.nombre).localeCompare(b.apellido || b.nombre, 'es'))
    .map((j) => [j.apellido, j.nombre, j.dni ? formatoDni(j.dni) : '', j.socioGeba, j.celular || j.ficha?.celular || '', j.nacimiento ? j.nacimiento.split('-').reverse().join('/') : '', j.genero === 'F' ? 'Damas' : 'Caballeros']);
  const cab = ['Apellido', 'Nombre', 'DNI', 'Nº socio GEBA', 'Celular', 'Fecha de nacimiento', 'Juega en'];
  return '\ufeff' + [cab, ...filas].map((f) => f.map(celda).join(';')).join('\r\n');
}

function montarPlantel(raiz, ctx) {
  raiz.querySelector('[data-accion=planilla]').addEventListener('click', () => {
    descargarArchivo(`antartida-plantel-${hoyISO()}.csv`, planillaCSV(), 'text/csv;charset=utf-8');
  });
  const form = raiz.querySelector('#form-alta');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nombre = form.nombre.value.trim();
    if (!nombre) return avisar('Escribí el nombre.', 'error');
    try {
      await conBoton(form.querySelector('button'), () => api.guardarJugador({ id: idCorto(), nombre, apellido: form.apellido.value.trim(), genero: form.genero.value, activo: true, ficha: {} }));
      avisar(`${nombre} ya está en el plantel.`);
      ctx.refrescar();
    } catch (ex) { avisar(ex.message, 'error'); }
  });
  raiz.querySelectorAll('tr[data-jugador]').forEach((tr) => {
    const j = estado.jugadores.find((x) => x.id === tr.dataset.jugador);
    tr.querySelectorAll('[data-campo]').forEach((el) =>
      el.addEventListener('change', async () => {
        const cambio = el.type === 'checkbox' ? el.checked : el.value;
        try {
          await api.guardarJugador({ ...j, [el.dataset.campo]: cambio });
          avisar('Guardado.');
        } catch (ex) { avisar(ex.message, 'error'); }
      })
    );
    tr.querySelector('[data-borrar-jugador]')?.addEventListener('click', async () => {
      const ok = await confirmar({ titulo: `¿Borrar a ${nombreJugador(j, true)}?`, texto: 'Se borra su ficha. En los partidos ya cargados va a aparecer sin nombre. Si dejó el equipo, mejor desmarcá “Activo”.', aceptar: 'Borrar', peligro: true });
      if (!ok) return;
      try { await api.borrarJugador(j.id); avisar('Jugador borrado.'); ctx.refrescar(); } catch (ex) { avisar(ex.message, 'error'); }
    });
  });
}

function tabEquipo() {
  const e = estado.config.equipo || {};
  return html`<form class="panel pad seccion" id="form-equipo">
      <div class="fila-campos dos">
        <div class="campo"><label for="eq-nombre">Nombre del equipo</label><input type="text" id="eq-nombre" name="nombre" value="${e.nombre || ''}"></div>
        <div class="campo"><label for="eq-lema">Frase de la portada</label><input type="text" id="eq-lema" name="lema" value="${e.lema || ''}"></div>
      </div>
      <button class="btn" type="submit">Guardar</button>
    </form>
    <form class="panel pad seccion" id="form-proximo">
      <h3 style="margin-bottom:6px">Cuenta regresiva del Inicio</h3>
      <p class="muted chico">Muestra cuántas semanas faltan para el próximo torneo. Dejá la fecha vacía para ocultarla.</p>
      <div class="fila-campos dos">
        <div class="campo"><label for="pt-nombre">Torneo</label><input type="text" id="pt-nombre" name="nombre" value="${estado.config.proximoTorneo?.nombre || ''}" placeholder="Torneo interno 2027"></div>
        <div class="campo"><label for="pt-inicio">Fecha de inicio</label><input type="date" id="pt-inicio" name="inicio" value="${estado.config.proximoTorneo?.inicio || ''}"></div>
      </div>
      <button class="btn" type="submit">Guardar</button>
    </form>
    <form class="panel pad seccion" id="form-contacto">
      <h3 style="margin-bottom:6px">Botón “Escribile al capitán”</h3>
      <p class="muted chico">Aparece en el Inicio y abre WhatsApp con un saludo ya escrito. El número solo lo ve quien entra al sitio.</p>
      <div class="fila-campos dos">
        <div class="campo"><label for="ct-wa">Número de WhatsApp</label><input type="tel" id="ct-wa" name="whatsapp" value="${estado.config.contacto?.whatsapp ? '+' + estado.config.contacto.whatsapp : ''}" placeholder="+54 11 5578-1151" autocomplete="off">
          <span class="ayuda">Con código de país y de área, sin 0 ni 15. Dejalo vacío para ocultar el botón.</span></div>
        <div class="campo"><label for="ct-nombre">Nombre en el botón (opcional)</label><input type="text" id="ct-nombre" name="nombre" value="${estado.config.contacto?.nombre || ''}" placeholder="Ej.: Fabri">
          <span class="ayuda">Si lo dejás vacío, dice “Escribile al capitán”.</span></div>
      </div>
      <div class="acciones">
        <button class="btn" type="submit">Guardar</button>
        ${estado.config.contacto?.whatsapp ? html`<a class="btn sec" href="https://wa.me/${estado.config.contacto.whatsapp}" target="_blank" rel="noopener">${icono('chat')}Probar el link</a>` : ''}
      </div>
    </form>
    <div class="panel pad seccion">
      <p style="margin:0 0 8px"><strong>Tabla pública del torneo</strong></p>
      <p class="muted chico">Se puede ver sin clave. Sirve para compartir con los otros equipos.</p>
      <div class="acciones"><input type="text" readonly value="${enlaceSitio('/tabla')}" style="flex:1;min-width:220px" aria-label="Link de la tabla pública">
        <button class="btn sec chico" type="button" data-copiar="${enlaceSitio('/tabla')}">${icono('enlace')}Copiar</button></div>
    </div>`;
}

function montarEquipo(raiz, ctx) {
  const fp = raiz.querySelector('#form-proximo');
  fp.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await conBoton(fp.querySelector('button'), () => api.guardarConfig({ proximoTorneo: { nombre: fp.nombre.value.trim(), inicio: fp.inicio.value } }));
      avisar(fp.inicio.value ? 'Cuenta regresiva guardada.' : 'Cuenta regresiva oculta.');
      ctx.refrescar();
    } catch (ex) { avisar(ex.message, 'error'); }
  });
  const fc = raiz.querySelector('#form-contacto');
  fc.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await conBoton(fc.querySelector('button'), () => api.guardarConfig({ contacto: { whatsapp: fc.whatsapp.value, nombre: fc.nombre.value.trim() } }));
      const n = estado.config.contacto?.whatsapp;
      avisar(n ? `Guardado como +${n}. Probá el link para confirmar.` : 'Botón de WhatsApp oculto.');
      ctx.refrescar();
    } catch (ex) { avisar(ex.message, 'error'); }
  });
  const form = raiz.querySelector('#form-equipo');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await conBoton(form.querySelector('button'), () => api.guardarConfig({ equipo: { nombre: form.nombre.value.trim() || 'Antártida', lema: form.lema.value.trim() } }));
      avisar('Datos del equipo guardados.');
      ctx.refrescar();
    } catch (ex) { avisar(ex.message, 'error'); }
  });
}

function tabRespaldo() {
  return html`<div class="panel pad seccion">
      <h3 style="margin-bottom:8px">Descargar respaldo</h3>
      <p class="muted chico">Un archivo con todo: jugadores, fichas, partidos, torneos y la encuesta. Conviene bajarlo al terminar cada torneo. Las fotos no van en el respaldo.</p>
      <button class="btn" type="button" data-accion="exportar">${icono('descargar')}Descargar respaldo</button>
    </div>
    <div class="panel pad seccion">
      <h3 style="margin-bottom:8px">Restaurar desde un respaldo</h3>
      <p class="muted chico">Reemplaza todos los datos actuales por los del archivo.</p>
      <input type="file" accept="application/json,.json" id="archivo-respaldo" aria-label="Archivo de respaldo">
    </div>
    ${sesion.modo === 'demo' ? html`<div class="panel pad seccion">
      <h3 style="margin-bottom:8px">Datos de ejemplo</h3>
      <p class="muted chico">Volver a los datos de ejemplo del modo demo.</p>
      <button class="btn sec" type="button" data-accion="reiniciar-demo">Reiniciar demo</button></div>` : ''}`;
}

function montarRespaldo(raiz, ctx) {
  raiz.querySelector('[data-accion=exportar]').addEventListener('click', () => {
    const { jugadores, partidos, torneos, equipos, config } = estado;
    const datos = { exportado: new Date().toISOString(), version: 1, jugadores, partidos, torneos, equipos, config };
    descargarArchivo(`antartida-respaldo-${hoyISO()}.json`, JSON.stringify(datos, null, 2));
  });
  raiz.querySelector('#archivo-respaldo').addEventListener('change', async (e) => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    let datos;
    try { datos = JSON.parse(await archivo.text()); } catch { return avisar('Ese archivo no es un respaldo válido.', 'error'); }
    const ok = await confirmar({
      titulo: '¿Restaurar este respaldo?',
      texto: `Tiene ${datos.jugadores?.length ?? 0} jugadores, ${datos.partidos?.length ?? 0} partidos y ${datos.torneos?.length ?? 0} torneos. Reemplaza todo lo que hay ahora.`,
      aceptar: 'Restaurar', peligro: true,
    });
    if (!ok) { e.target.value = ''; return; }
    try {
      await api.importar(datos);
      await cargarTodo();
      avisar('Respaldo restaurado.');
      ctx.refrescar();
    } catch (ex) { avisar(ex.message, 'error'); }
  });
  raiz.querySelector('[data-accion=reiniciar-demo]')?.addEventListener('click', () => { reiniciarDemo(); location.reload(); });
}

// ── Accesos: cuenta de cada jugador (usuario = DNI) ──

function estadoAcceso(c) {
  if (c?.activa) return html`<span class="estado-acceso activa">Activa</span>${c.ultimoIngreso ? html`<br><span class="muted chico">Último ingreso: ${fechaCorta(c.ultimoIngreso.slice(0, 10))}</span>` : ''}`;
  if (c?.codigoVence) return html`<span class="estado-acceso pendiente">Código pendiente</span><br><span class="muted chico">Vence el ${fechaCorta(c.codigoVence.slice(0, 10))}</span>`;
  return html`<span class="estado-acceso sin">Sin cuenta</span>`;
}

function tabAccesos() {
  const js = [...estado.jugadores].sort((a, b) => (b.activo !== false) - (a.activo !== false) || nombreJugador(a, true).localeCompare(nombreJugador(b, true), 'es'));
  const activos = js.filter((j) => j.activo !== false);
  const conCuenta = activos.filter((j) => estado.cuentas[j.id]?.activa).length;
  const ac = estado.acceso || {};
  return html`<div class="panel pad seccion">
      <h3 style="margin-bottom:6px">Cuentas del equipo</h3>
      <p class="muted chico">${conCuenta} de ${activos.length} jugadores activos ya tienen su cuenta. Cada uno entra con su DNI y su contraseña.
        Generá un código y mandáselo por WhatsApp: con eso activa la cuenta y elige su contraseña. Si alguien se la olvida, le generás un código nuevo.</p>
      <div class="barra" style="max-width:420px" role="img" aria-label="${conCuenta} de ${activos.length} con cuenta"><i style="width:${activos.length ? (conCuenta / activos.length) * 100 : 0}%"></i></div>
    </div>

    <div class="panel pad seccion">
      <h3 style="margin-bottom:6px">Clave compartida del equipo</h3>
      ${ac.claveEquipoDisponible
        ? html`<p class="muted chico">${ac.claveEquipoActiva
            ? 'Está activa: quien la tenga entra sin cuenta propia y no ve datos privados de nadie. Conviene desactivarla cuando todos hayan activado su cuenta.'
            : 'Está desactivada: todos entran con su DNI. La podés volver a activar cuando quieras.'}</p>
          <button class="btn ${ac.claveEquipoActiva ? 'peligro' : 'sec'}" type="button" data-accion="clave-equipo">${ac.claveEquipoActiva ? 'Desactivar clave del equipo' : 'Activar clave del equipo'}</button>`
        : html`<p class="muted chico" style="margin:0">No hay clave del equipo configurada en Netlify (CLAVE_EQUIPO): todos entran con su DNI.</p>`}
    </div>

    <ul class="lista panel">${js.map((j) => {
      const c = estado.cuentas[j.id];
      const soyYo = tieneCuenta() && sesion.yo === j.id;
      return html`<li class="acceso-fila ${j.activo === false ? 'inactivo' : ''}" data-cuenta="${j.id}">
        <div class="quien"><strong>${nombreJugador(j, true)}</strong>${soyYo ? html` <span class="muted chico">(vos)</span>` : ''}${j.activo === false ? html` <span class="muted chico">(inactivo)</span>` : ''}
          <div class="muted chico">${j.dni ? `Usuario: ${formatoDni(j.dni)}` : 'El DNI lo carga al activar'}</div></div>
        <div class="estado">${estadoAcceso(c)}</div>
        <label class="check cap"><input type="checkbox" data-capitan ${c?.esCapitan ? raw('checked') : ''}> Capitán</label>
        <div class="acciones">
          <button type="button" class="btn sec chico" data-codigo>${c?.activa || c?.codigoVence ? 'Código nuevo' : 'Generar código'}</button>
          ${c?.activa || c?.codigoVence ? html`<button type="button" class="icono-btn peligro" data-quitar aria-label="Quitar acceso a ${nombreJugador(j, true)}">${icono('borrar')}</button>` : ''}
        </div>
      </li>`;
    })}</ul>
    <p class="muted chico" style="margin-top:10px">Con “Capitán” marcado, esa persona entra con su DNI y tiene tus mismos permisos (sirve para un co-capitán o para vos). La llave del capitán de Netlify sigue sirviendo como llave de emergencia.</p>`;
}

function mensajeCodigo(j, codigo, vence) {
  const fecha = new Date(vence).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });
  const sitio = `${location.origin}${location.pathname}#/activar`;
  return `¡Hola ${j.nombre}! Ya podés entrar a la página del equipo Antártida con tu propia cuenta.\n\n1. Entrá a ${sitio}\n2. Escribí este código: ${codigo}\n3. Poné tu DNI y elegí una contraseña.\n\nDespués entrás siempre con tu DNI y esa contraseña. El código vence el ${fecha}.`;
}

function mostrarCodigo(j, { codigo, vence }) {
  const texto = mensajeCodigo(j, codigo, vence);
  const d = document.createElement('dialog');
  d.className = 'dialogo';
  d.innerHTML = String(html`<h3>Código para ${j.nombre}</h3>
    <div class="codigo-grande" aria-label="Código">${codigo}</div>
    <p class="muted chico">Vence el ${new Date(vence).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })}. Se puede usar una sola vez.</p>
    <div class="campo"><label for="msj-codigo">Mensaje para mandarle</label><textarea id="msj-codigo" readonly rows="8">${texto}</textarea></div>
    <div class="acciones fin"><button class="btn sec" type="button" data-copiar-msj>${icono('enlace')}Copiar mensaje</button><button class="btn" type="button" data-cerrar>Listo</button></div>`);
  document.body.appendChild(d);
  d.querySelector('[data-copiar-msj]').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(texto); avisar('Mensaje copiado. Pegalo en WhatsApp.'); }
    catch { d.querySelector('textarea').select(); avisar('Seleccioná el texto y copialo a mano.', 'error'); }
  });
  d.querySelector('[data-cerrar]').addEventListener('click', () => d.close());
  d.addEventListener('close', () => d.remove());
  d.showModal();
}

function montarAccesos(raiz, ctx) {
  raiz.querySelector('[data-accion=clave-equipo]')?.addEventListener('click', async (e) => {
    const activa = estado.acceso?.claveEquipoActiva;
    if (activa) {
      const sinCuenta = estado.jugadores.filter((j) => j.activo !== false && !estado.cuentas[j.id]?.activa).length;
      const ok = await confirmar({
        titulo: '¿Desactivar la clave del equipo?',
        texto: `Quienes la estén usando van a tener que entrar con su DNI.${sinCuenta ? ` Todavía ${sinCuenta === 1 ? 'hay 1 jugador activo' : `hay ${sinCuenta} jugadores activos`} sin cuenta.` : ''}`,
        aceptar: 'Desactivar', peligro: true,
      });
      if (!ok) return;
    }
    try {
      await conBoton(e.currentTarget, () => api.claveEquipo(!activa));
      avisar(activa ? 'Clave del equipo desactivada.' : 'Clave del equipo activada.');
      ctx.refrescar();
    } catch (ex) { avisar(ex.message, 'error'); }
  });

  raiz.querySelectorAll('li[data-cuenta]').forEach((tr) => {
    const j = estado.jugadores.find((x) => x.id === tr.dataset.cuenta);
    const c = () => estado.cuentas[j.id];
    tr.querySelector('[data-codigo]').addEventListener('click', async (e) => {
      if (c()?.activa) {
        const ok = await confirmar({
          titulo: `¿Código nuevo para ${j.nombre}?`,
          texto: 'Ya tiene cuenta. Con el código nuevo elige otra contraseña (sirve si se la olvidó). La actual sigue andando hasta que lo use.',
          aceptar: 'Generar código',
        });
        if (!ok) return;
      }
      try {
        const r = await conBoton(e.currentTarget, () => api.generarCodigo(j.id));
        mostrarCodigo(j, r);
        ctx.refrescar();
      } catch (ex) { avisar(ex.message, 'error'); }
    });
    tr.querySelector('[data-quitar]')?.addEventListener('click', async () => {
      const ok = await confirmar({
        titulo: `¿Quitarle el acceso a ${j.nombre}?`,
        texto: 'Se cierra su sesión en todos sus dispositivos y no va a poder entrar hasta que le generes un código nuevo. Su ficha y sus partidos no se tocan.',
        aceptar: 'Quitar acceso', peligro: true,
      });
      if (!ok) return;
      try { await api.quitarAcceso(j.id); avisar('Acceso quitado.'); ctx.refrescar(); } catch (ex) { avisar(ex.message, 'error'); }
    });
    tr.querySelector('[data-capitan]').addEventListener('change', async (e) => {
      const marcar = e.target.checked;
      if (!marcar && tieneCuenta() && sesion.yo === j.id) {
        const ok = await confirmar({ titulo: '¿Sacarte los permisos de capitán?', texto: 'Vas a dejar de ver esta sección. Para recuperarlos tenés que entrar con la llave del capitán.', aceptar: 'Sacarme los permisos', peligro: true });
        if (!ok) { e.target.checked = true; return; }
      }
      try {
        await api.cuentaCapitan(j.id, marcar);
        avisar(marcar ? `${j.nombre} ahora tiene permisos de capitán.` : `${j.nombre} ya no tiene permisos de capitán.`);
        if (!marcar && tieneCuenta() && sesion.yo === j.id) { await cargarTodo(); ctx.ir('/'); }
      } catch (ex) { e.target.checked = !marcar; avisar(ex.message, 'error'); }
    });
  });
}

// ── Equipos de la categoría ──

function tabEquipos() {
  const es = equiposCategoria();
  const conEquipos = [...estado.torneos].sort((a, b) => b.anio - a.anio).find((t) => t.equipos.length);
  const nuevos = conEquipos ? conEquipos.equipos.filter((e) => !es.some((x) => x.nombre.toLowerCase() === e.nombre.toLowerCase())) : [];
  return html`<form class="panel pad seccion" id="form-equipos">
      <h3 style="margin-bottom:6px">Sumar equipos</h3>
      <p class="muted chico">Los equipos de la categoría, incluido el nuestro. Se usan en las preguntas de la encuesta de tipo Ranking y en las tablas con “Un equipo de la categoría”.</p>
      <div class="campo"><label for="eq-nuevos">Nombres (uno por renglón)</label>
        <textarea id="eq-nuevos" name="nombres" rows="3" placeholder="Los Teros&#10;Las Lengas&#10;Cumbre Azul"></textarea></div>
      <div class="acciones">
        <button class="btn" type="submit">${icono('mas_signo')}Agregar</button>
        ${nuevos.length ? html`<button class="btn sec" type="button" data-accion="copiar-torneo">Copiar ${nuevos.length === 1 ? 'el equipo' : `los ${nuevos.length} equipos`} de ${conEquipos.nombre}</button>` : ''}
      </div>
    </form>
    ${es.length ? html`<ul class="lista panel seccion">${es.map((e) => html`<li class="equipo-fila" data-equipo="${e.id}">
        <input type="text" value="${e.nombre}" data-campo="nombre" aria-label="Nombre del equipo">
        <label class="check" title="Es el nuestro"><input type="radio" name="propio" data-campo="propio" aria-label="${e.nombre} es el nuestro" ${e.propio ? raw('checked') : ''}> Nuestro</label>
        <button type="button" class="icono-btn peligro" data-borrar aria-label="Borrar ${e.nombre}">${icono('borrar')}</button>
      </li>`)}</ul>
      <p class="muted chico" style="margin-top:10px">${es.length} ${es.length === 1 ? 'equipo' : 'equipos'}. Para cambiar un nombre, editalo y salí del campo: se guarda solo.</p>`
      : html`<div class="vacio"><p>Todavía no hay equipos cargados.</p></div>`}`;
}

function montarEquipos(raiz, ctx) {
  const form = raiz.querySelector('#form-equipos');
  const agregar = async (nombres, boton) => {
    const existentes = new Set(estado.equipos.map((e) => e.nombre.toLowerCase()));
    const unicos = [...new Map(nombres.map((n) => [n.toLowerCase(), n])).values()].filter((n) => !existentes.has(n.toLowerCase()));
    if (!unicos.length) return avisar('Esos equipos ya están en la lista.', 'error');
    try {
      await conBoton(boton, async () => {
        for (const n of unicos) {
          const propio = n.toLowerCase() === (estado.config.equipo?.nombre || 'Antártida').toLowerCase() && !estado.equipos.some((e) => e.propio);
          await api.guardarEquipo({ id: 'c' + idCorto(), nombre: n, propio });
        }
      });
      avisar(unicos.length === 1 ? `${unicos[0]} agregado.` : `${unicos.length} equipos agregados.`);
      ctx.refrescar();
    } catch (ex) { avisar(ex.message, 'error'); ctx.refrescar(); }
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nombres = form.nombres.value.split('\n').map((s) => s.trim()).filter(Boolean);
    if (!nombres.length) return avisar('Escribí al menos un nombre.', 'error');
    agregar(nombres, form.querySelector('button[type=submit]'));
  });
  raiz.querySelector('[data-accion=copiar-torneo]')?.addEventListener('click', (e) => {
    const t = [...estado.torneos].sort((a, b) => b.anio - a.anio).find((x) => x.equipos.length);
    agregar(t.equipos.map((x) => x.nombre), e.currentTarget);
  });
  raiz.querySelectorAll('li[data-equipo]').forEach((li) => {
    const eq = () => estado.equipos.find((x) => x.id === li.dataset.equipo);
    const nombre = li.querySelector('[data-campo=nombre]');
    nombre.addEventListener('change', async () => {
      const valor = nombre.value.trim();
      if (!valor) { nombre.value = eq().nombre; return avisar('El equipo necesita un nombre.', 'error'); }
      try { await api.guardarEquipo({ ...eq(), nombre: valor }); avisar('Nombre guardado.'); }
      catch (ex) { nombre.value = eq().nombre; avisar(ex.message, 'error'); }
    });
    li.querySelector('[data-campo=propio]').addEventListener('change', async () => {
      try { await api.guardarEquipo({ ...eq(), propio: true }); avisar(`${eq().nombre} quedó marcado como el nuestro.`); ctx.refrescar(); }
      catch (ex) { avisar(ex.message, 'error'); }
    });
    li.querySelector('[data-borrar]').addEventListener('click', async () => {
      const ok = await confirmar({
        titulo: `¿Borrar ${eq().nombre}?`,
        texto: 'Si alguien ya lo eligió en una respuesta de la encuesta, ahí va a aparecer como “Equipo borrado”. Los torneos no se tocan.',
        aceptar: 'Borrar', peligro: true,
      });
      if (!ok) return;
      try { await api.borrarEquipo(li.dataset.equipo); avisar('Equipo borrado.'); ctx.refrescar(); } catch (ex) { avisar(ex.message, 'error'); }
    });
  });
}

const PESTANAS = {
  torneos: { txt: 'Torneos', render: tabTorneos },
  equipos: { txt: 'Equipos', render: tabEquipos, montar: montarEquipos },
  encuesta: { txt: 'Encuesta', render: tabEncuesta, montar: montarEncuesta },
  plantel: { txt: 'Plantel', render: tabPlantel, montar: montarPlantel },
  accesos: { txt: 'Accesos', render: tabAccesos, montar: montarAccesos },
  equipo: { txt: 'Ajustes y links', render: tabEquipo, montar: montarEquipo },
  respaldo: { txt: 'Respaldo', render: tabRespaldo, montar: montarRespaldo },
};

const panel = {
  ruta: '/capitan',
  titulo: 'Capitán',
  subtitulo: 'Torneos, equipos, encuesta, plantel, accesos y respaldo',
  nav: { etiqueta: 'Capitán', icono: 'capitan', orden: 70, movil: false },
  soloCapitan: true,
  formulario: true,
  render({ query }) {
    const tab = PESTANAS[query.get('tab')] ? query.get('tab') : 'torneos';
    return html`<nav class="pestanas" aria-label="Secciones del capitán">${Object.entries(PESTANAS).map(
      ([k, p]) => html`<a href="#/capitan?tab=${k}" ${tab === k ? raw('aria-current="page"') : ''}>${p.txt}</a>`
    )}</nav>${PESTANAS[tab].render()}`;
  },
  montar(raiz, ctx) {
    const tab = PESTANAS[ctx.query.get('tab')] ? ctx.query.get('tab') : 'torneos';
    PESTANAS[tab].montar?.(raiz, ctx);
    raiz.querySelectorAll('[data-copiar]').forEach((b) =>
      b.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(b.dataset.copiar); avisar('Link copiado.'); } catch { avisar('No se pudo copiar. Seleccioná el texto y copialo a mano.', 'error'); }
      })
    );
  },
};

// ── Editor de torneo ──

let borradorTorneo = null;

function nuevoTorneo() {
  const anio = new Date().getFullYear() + (new Date().getMonth() >= 10 ? 1 : 0);
  return {
    id: 't' + idCorto(), nombre: `Torneo de Dobles ${anio}`, anio, estado: 'proximo',
    equipos: [{ id: 'e' + idCorto(), nombre: estado.config.equipo?.nombre || 'Antártida', propio: true }],
    formato: structuredClone(FORMATO_SERIE_POR_DEFECTO), puntos: { ...PUNTOS_POR_DEFECTO }, series: [], notas: '', _nuevo: true,
  };
}

function editorTorneo(t) {
  const opcEq = (sel) => html`<option value="">Elegí…</option>${t.equipos.map((e) => html`<option value="${e.id}" ${sel === e.id ? raw('selected') : ''}>${e.nombre || 'Sin nombre'}</option>`)}`;
  const series = t.series.map((s, i) => ({ s, i })).sort((a, b) => a.s.fecha - b.s.fecha);
  return html`
    <section class="panel pad seccion">
      <h2 style="margin-bottom:14px">Datos</h2>
      <div class="fila-campos tres">
        <div class="campo"><label for="t-nombre">Nombre</label><input type="text" id="t-nombre" data-ruta="nombre" value="${t.nombre}"></div>
        <div class="campo"><label for="t-anio">Año</label><input type="number" id="t-anio" data-ruta="anio" value="${t.anio}"></div>
        <div class="campo"><label for="t-estado">Estado</label><select id="t-estado" data-ruta="estado">${Object.entries(ESTADOS_TORNEO).map(([k, v]) => html`<option value="${k}" ${t.estado === k ? raw('selected') : ''}>${v}</option>`)}</select></div>
      </div>
    </section>

    <section class="panel pad seccion">
      <h2 style="margin-bottom:6px">Equipos</h2>
      <p class="muted chico">Marcá cuál es el nuestro: así se resalta en la tabla y se eligen nuestros jugadores al cargar resultados.</p>
      ${t.equipos.map((e, i) => html`<div class="acciones" style="margin-bottom:8px;flex-wrap:nowrap">
        <input type="text" data-ruta="equipos.${i}.nombre" value="${e.nombre}" aria-label="Nombre del equipo ${i + 1}" placeholder="Nombre del equipo">
        <label class="check" style="white-space:nowrap"><input type="radio" name="propio" data-propio="${i}" ${e.propio ? raw('checked') : ''}> Es el nuestro</label>
        <button type="button" class="icono-btn peligro" data-quitar-equipo="${i}" aria-label="Quitar equipo">${icono('borrar')}</button>
      </div>`)}
      <div class="campo" style="margin-top:14px"><label for="t-varios">Agregar equipos (uno por renglón)</label><textarea id="t-varios" rows="3" placeholder="Los Teros&#10;Las Lengas"></textarea></div>
      <button type="button" class="btn sec chico" data-accion="agregar-equipos">${icono('mas_signo')}Agregar</button>
    </section>

    <section class="panel pad seccion">
      <h2 style="margin-bottom:6px">Partidos de cada serie</h2>
      <p class="muted chico">Lo que se juega en cada fecha entre dos equipos.</p>
      ${t.formato.map((f, i) => html`<div class="acciones" style="margin-bottom:8px;flex-wrap:nowrap">
        <input type="text" data-ruta="formato.${i}.nombre" value="${f.nombre}" aria-label="Nombre del partido ${i + 1}">
        <select data-ruta="formato.${i}.modalidad" aria-label="Modalidad" style="max-width:160px">${Object.entries(MODALIDADES).map(([k, v]) => html`<option value="${k}" ${f.modalidad === k ? raw('selected') : ''}>${v}</option>`)}</select>
        <button type="button" class="icono-btn peligro" data-quitar-formato="${i}" aria-label="Quitar partido">${icono('borrar')}</button>
      </div>`)}
      <button type="button" class="btn sec chico" data-accion="agregar-formato">${icono('mas_signo')}Agregar partido</button>
    </section>

    <section class="panel pad seccion">
      <h2 style="margin-bottom:6px">Puntos</h2>
      <div class="fila-campos dos">
        <div class="campo"><label for="p-pg">Por partido ganado</label><input type="number" id="p-pg" data-ruta="puntos.partidoGanado" value="${t.puntos.partidoGanado}" step="0.5"></div>
        <div class="campo"><label for="p-sg">Por serie ganada</label><input type="number" id="p-sg" data-ruta="puntos.serieGanada" value="${t.puntos.serieGanada}" step="0.5"></div>
        <div class="campo"><label for="p-se">Por serie empatada</label><input type="number" id="p-se" data-ruta="puntos.serieEmpatada" value="${t.puntos.serieEmpatada}" step="0.5"><span class="ayuda">Solo si hay series con cantidad par de partidos o suspendidas.</span></div>
        <div class="campo"><label for="p-sp">Por serie perdida</label><input type="number" id="p-sp" data-ruta="puntos.seriePerdida" value="${t.puntos.seriePerdida}" step="0.5"></div>
      </div>
    </section>

    <section class="panel pad seccion">
      <h2 style="margin-bottom:6px">Fixture</h2>
      <p class="muted chico">Generalo automático (todos contra todos) o cargá las series a mano.</p>
      <div class="fila-campos tres" style="align-items:end">
        <div class="campo"><label for="fx-inicio">Primera fecha</label><input type="date" id="fx-inicio" value="${t.series[0]?.dia || ''}"></div>
        <div class="campo"><label for="fx-dias">Días entre fechas</label><input type="number" id="fx-dias" value="7" min="1"></div>
        <div class="campo"><label class="check"><input type="checkbox" id="fx-vuelta"> Ida y vuelta</label></div>
      </div>
      <button type="button" class="btn sec" data-accion="generar-fixture">Generar fixture</button>

      <div style="margin-top:18px">
        <div class="serie-edit-cab"><span>Fecha</span><span>Día</span><span>Local</span><span>Visitante</span><span></span></div>
        ${series.map(({ s, i }) => {
          const r = resultadoSerie(t, s);
          return html`<div class="serie-edit">
            <input class="f" type="number" min="1" data-ruta="series.${i}.fecha" value="${s.fecha}" aria-label="Número de fecha">
            <input class="d" type="date" data-ruta="series.${i}.dia" value="${s.dia}" aria-label="Día">
            <select class="l" data-ruta="series.${i}.localId" aria-label="Local">${opcEq(s.localId)}</select>
            <select class="v" data-ruta="series.${i}.visitanteId" aria-label="Visitante">${opcEq(s.visitanteId)}</select>
            <span class="x"><button type="button" class="icono-btn peligro" data-quitar-serie="${i}" aria-label="Quitar serie">${icono('borrar')}</button>
              ${r.empezada ? html`<span class="muted chico num">${r.l}–${r.v}</span>` : ''}</span>
          </div>`;
        })}
      </div>
      <button type="button" class="btn sec chico" data-accion="agregar-serie" style="margin-top:10px">${icono('mas_signo')}Agregar serie</button>
    </section>

    <div class="acciones seccion">
      <button class="btn" type="button" data-accion="guardar-torneo">Guardar torneo</button>
      <a class="btn sec" href="${t._nuevo ? '#/capitan' : `#/torneo/${t.id}`}">Cancelar</a>
      ${t._nuevo ? '' : html`<button class="btn peligro" type="button" data-accion="borrar-torneo" style="margin-left:auto">${icono('borrar')}Borrar torneo</button>`}
    </div>`;
}

const editorRuta = {
  ruta: '/capitan/torneo/:id',
  titulo: ({ params }) => (params.id === 'nuevo' ? 'Nuevo torneo' : `Editar ${torneo(params.id)?.nombre || 'torneo'}`),
  volver: { href: '#/capitan', texto: 'Capitán' },
  soloCapitan: true,
  formulario: true,
  render({ params }) {
    // Cada vez que se entra al editor se parte de lo guardado.
    if (params.id === 'nuevo') borradorTorneo = nuevoTorneo();
    else {
      const t = torneo(params.id);
      if (!t) return html`<div class="vacio"><p>No encontramos ese torneo.</p></div>`;
      borradorTorneo = structuredClone(t);
    }
    return html`<div id="editor-torneo">${editorTorneo(borradorTorneo)}</div>`;
  },
  montar(raiz, ctx) {
    const cont = raiz.querySelector('#editor-torneo');
    if (!cont) return;
    const t = () => borradorTorneo;
    const repintar = () => { cont.innerHTML = String(editorTorneo(t())); };
    // Al renombrar un equipo, se actualizan las opciones del fixture sin repintar
    // (repintar en el blur se "comería" el clic en otro botón).
    enlazar(cont, borradorTorneo, (el) => {
      const m = el.dataset.ruta?.match(/^equipos\.(\d+)\.nombre$/);
      if (!m) return;
      const eq = t().equipos[Number(m[1])];
      cont.querySelectorAll(`option[value="${CSS.escape(eq.id)}"]`).forEach((o) => (o.textContent = eq.nombre || 'Sin nombre'));
    });

    cont.addEventListener('change', (e) => {
      const r = e.target.closest('[data-propio]');
      if (r) t().equipos.forEach((eq, i) => (eq.propio = i === Number(r.dataset.propio)));
    });

    cont.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const tt = t();
      if (b.dataset.quitarEquipo != null) {
        const eq = tt.equipos[Number(b.dataset.quitarEquipo)];
        if (tt.series.some((s) => s.localId === eq.id || s.visitanteId === eq.id)) {
          const ok = await confirmar({ titulo: `¿Quitar ${eq.nombre || 'este equipo'}?`, texto: 'Tiene series en el fixture. También se van a quitar esas series y sus resultados.', aceptar: 'Quitar', peligro: true });
          if (!ok) return;
          tt.series = tt.series.filter((s) => s.localId !== eq.id && s.visitanteId !== eq.id);
        }
        tt.equipos.splice(Number(b.dataset.quitarEquipo), 1);
        repintar();
      } else if (b.dataset.quitarFormato != null) {
        tt.formato.splice(Number(b.dataset.quitarFormato), 1);
        repintar();
      } else if (b.dataset.quitarSerie != null) {
        const s = tt.series[Number(b.dataset.quitarSerie)];
        if (resultadoSerie(tt, s).empezada) {
          const ok = await confirmar({ titulo: '¿Quitar esta serie?', texto: 'Ya tiene resultados cargados y se van a perder.', aceptar: 'Quitar', peligro: true });
          if (!ok) return;
        }
        tt.series.splice(Number(b.dataset.quitarSerie), 1);
        repintar();
      } else if (b.dataset.accion === 'agregar-equipos') {
        const nombres = cont.querySelector('#t-varios').value.split('\n').map((s) => s.trim()).filter(Boolean);
        if (!nombres.length) return avisar('Escribí al menos un nombre.', 'error');
        nombres.forEach((nombre) => tt.equipos.push({ id: 'e' + idCorto() + Math.random().toString(36).slice(2, 4), nombre, propio: false }));
        repintar();
      } else if (b.dataset.accion === 'agregar-formato') {
        tt.formato.push({ id: 'P' + (tt.formato.length + 1) + idCorto().slice(-3), nombre: `Partido ${tt.formato.length + 1}`, modalidad: 'caballeros' });
        repintar();
      } else if (b.dataset.accion === 'agregar-serie') {
        const ult = Math.max(0, ...tt.series.map((s) => s.fecha));
        tt.series.push({ id: idCorto(), fecha: ult || 1, dia: '', localId: '', visitanteId: '', partidos: {} });
        repintar();
      } else if (b.dataset.accion === 'generar-fixture') {
        const validos = tt.equipos.filter((x) => x.nombre.trim());
        if (validos.length < 2) return avisar('Hacen falta al menos dos equipos.', 'error');
        if (tt.series.length) {
          const conRes = tt.series.filter((s) => resultadoSerie(tt, s).empezada).length;
          const ok = await confirmar({
            titulo: '¿Reemplazar el fixture?',
            texto: conRes ? `Hay ${conRes} series con resultados y se van a perder.` : `Se reemplazan las ${tt.series.length} series actuales.`,
            aceptar: 'Reemplazar', peligro: conRes > 0,
          });
          if (!ok) return;
        }
        tt.series = generarFixture(validos, {
          idaYVuelta: cont.querySelector('#fx-vuelta').checked,
          inicio: cont.querySelector('#fx-inicio').value,
          diasEntreFechas: Number(cont.querySelector('#fx-dias').value) || 7,
        });
        repintar();
        avisar(`Fixture listo: ${new Set(tt.series.map((s) => s.fecha)).size} fechas. Falta guardar.`);
      } else if (b.dataset.accion === 'guardar-torneo') {
        if (!tt.nombre.trim()) return avisar('Poné un nombre al torneo.', 'error');
        if (tt.equipos.some((x) => !x.nombre.trim())) return avisar('Hay equipos sin nombre.', 'error');
        if (tt.series.some((s) => !s.localId || !s.visitanteId || s.localId === s.visitanteId)) return avisar('Revisá el fixture: cada serie necesita dos equipos distintos.', 'error');
        if (!tt.formato.length) return avisar('Agregá al menos un partido por serie.', 'error');
        try {
          const { _nuevo, ...limpio } = tt;
          const guardado = await conBoton(b, () => api.guardarTorneo(limpio));
          borradorTorneo = null;
          delete cont.dataset.sucio;
          avisar('Torneo guardado.');
          ctx.ir(`/torneo/${guardado.id}`);
        } catch (ex) { avisar(ex.message, 'error'); }
      } else if (b.dataset.accion === 'borrar-torneo') {
        const ok = await confirmar({ titulo: `¿Borrar ${tt.nombre}?`, texto: 'Se borran el fixture y todos sus resultados. No se puede deshacer (salvo con un respaldo).', aceptar: 'Borrar torneo', peligro: true });
        if (!ok) return;
        try { await api.borrarTorneo(tt.id); borradorTorneo = null; avisar('Torneo borrado.'); ctx.ir('/torneos'); } catch (ex) { avisar(ex.message, 'error'); }
      }
    });
  },
};

export default [panel, editorRuta];
