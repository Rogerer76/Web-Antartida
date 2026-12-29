// Piezas de interfaz reutilizadas por varias secciones.
import { html, raw, icono, avatar, diaMes, fechaLarga, pct, esc } from './ui.js';
import { estado, jugadoresActivos, nombreRef, nombresLado, nombreJugador, equiposCategoria } from './datos.js';
import { MODALIDADES, textoSets, resultadoSerie, tablaPosiciones, ganadorPorSets } from './stats.js';

// ── Partidos ──

export function filaPartido(p, { jugadorId } = {}) {
  const { dia, mes } = diaMes(p.fecha);
  const ganaA = p.ganador === 'A';
  let primero = ganaA ? p.ladoA : p.ladoB;
  let segundo = ganaA ? p.ladoB : p.ladoA;
  let sets = textoSets(p.sets, !ganaA);
  let chip = '';
  let primeroGana = true;
  if (jugadorId) {
    const enA = p.ladoA.some((r) => r.id === jugadorId);
    const gano = (enA && ganaA) || (!enA && !ganaA);
    primero = enA ? p.ladoA : p.ladoB;
    segundo = enA ? p.ladoB : p.ladoA;
    sets = textoSets(p.sets, !enA);
    chip = html`<span class="gp ${gano ? 'g' : 'p'}" title="${gano ? 'Ganado' : 'Perdido'}">${gano ? 'G' : 'P'}</span>`;
    primeroGana = gano;
  }
  const href = p.origen === 'torneo' ? `#/torneo/${p.torneoId}/serie/${p.serieId}` : `#/partidos/${p.id}`;
  const meta =
    p.origen === 'torneo'
      ? `${p.torneoNombre}, fecha ${p.fechaNro} (${p.slot})`
      : `${MODALIDADES[p.modalidad] || ''}${p.lugar ? ' en ' + p.lugar : ''}${p.wo ? ', W.O.' : ''}`;
  return html`<li><a class="partido" href="${href}">
    <span class="cuando"><span class="dia">${dia}</span><span class="mes">${mes}</span></span>
    <span class="parejas"><span class="${primeroGana ? 'ganan' : 'pierden'}">${nombresLado(primero)}</span>
      <span class="muted"> vs </span><span class="${primeroGana ? 'pierden' : 'ganan'}">${nombresLado(segundo)}</span></span>
    <span class="marcador-mini">${chip}<span>${p.wo && !p.sets.length ? 'W.O.' : sets}</span></span>
    <span class="meta">${meta}</span>
  </a></li>`;
}

export function listaPartidos(partidos, opts = {}) {
  if (!partidos.length) return html`<div class="vacio"><p>${opts.vacio || 'Todavía no hay partidos cargados.'}</p></div>`;
  return html`<ul class="lista panel">${partidos.map((p) => filaPartido(p, opts))}</ul>`;
}

// ── Torneos ──

export const nombreEquipo = (t, id) => t.equipos.find((e) => e.id === id)?.nombre || '—';
export const equipoPropio = (t) => t.equipos.find((e) => e.propio);

export function marcadorSerie(t, s, { titulo } = {}) {
  const res = resultadoSerie(t, s);
  const L = t.equipos.find((e) => e.id === s.localId);
  const V = t.equipos.find((e) => e.id === s.visitanteId);
  return html`<div class="marcador">
    <div class="marcador-cab">
      <div class="eq ${L?.propio ? 'propio' : ''}">${L?.nombre || '—'}</div>
      <div class="total" aria-label="${res.l} a ${res.v}">${res.empezada ? res.l : '–'}<span>:</span>${res.empezada ? res.v : '–'}</div>
      <div class="eq der ${V?.propio ? 'propio' : ''}">${V?.nombre || '—'}</div>
    </div>
    <div class="marcador-info"><span>${titulo || `Fecha ${s.fecha}`}</span><span>${s.dia ? fechaLarga(s.dia) : ''}</span></div>
    <ol>${t.formato.map((slot) => {
      const m = s.partidos?.[slot.id];
      const g = m?.ganador;
      return html`<li>
        <span class="slot" title="${slot.nombre}">${slot.id}</span>
        <span class="pl ${g === 'L' ? 'gano' : ''}">${m?.local?.length ? nombresLado(m.local) : ''}</span>
        <span class="res ${g ? '' : 'pend'}">${g ? (m.wo && !m.sets.length ? 'W.O.' : textoSets(m.sets)) : 'pendiente'}</span>
        <span class="pl der ${g === 'V' ? 'gano' : ''}">${m?.visitante?.length ? nombresLado(m.visitante) : ''}</span>
      </li>`;
    })}</ol>
  </div>`;
}

export function tablaHTML(t, { compacta = false, hasta } = {}) {
  let filas = tablaPosiciones(t);
  if (hasta) filas = filas.slice(0, hasta);
  const signo = (n) => (n > 0 ? `+${n}` : String(n));
  return html`<div class="tabla-wrap panel"><table class="tabla">
    <thead><tr>
      <th class="izq" scope="col"><span class="sr">Posición</span></th>
      <th class="izq" scope="col">Equipo</th>
      <th scope="col" title="Series jugadas">SJ</th>
      ${compacta ? '' : html`<th scope="col" class="opt" title="Series ganadas">SG</th><th scope="col" class="opt" title="Series perdidas">SP</th>`}
      <th scope="col" title="Partidos ganados">PG</th>
      <th scope="col" title="Partidos perdidos">PP</th>
      ${compacta ? '' : html`<th scope="col" title="Diferencia de sets">Sets</th><th scope="col" class="opt" title="Diferencia de games">Games</th>`}
      <th scope="col" title="Puntos">Pts</th>
    </tr></thead>
    <tbody>${filas.map((f) => html`<tr class="${f.equipo.propio ? 'propio' : ''}">
      <td class="pos izq">${f.pos}</td>
      <td class="equipo izq">${f.equipo.nombre}</td>
      <td>${f.sj}</td>
      ${compacta ? '' : html`<td class="opt">${f.sg}</td><td class="opt">${f.sp}</td>`}
      <td>${f.pg}</td><td>${f.pp}</td>
      ${compacta ? '' : html`<td>${signo(f.difSets)}</td><td class="opt">${signo(f.difGames)}</td>`}
      <td class="pts">${f.pts}</td>
    </tr>`)}</tbody>
  </table></div>`;
}

export function textoPuntos(t) {
  const p = t.puntos || {};
  const partes = [];
  if (p.partidoGanado) partes.push(`${p.partidoGanado} por partido ganado`);
  if (p.serieGanada) partes.push(`${p.serieGanada} por serie ganada`);
  if (p.serieEmpatada) partes.push(`${p.serieEmpatada} por serie empatada`);
  if (p.seriePerdida) partes.push(`${p.seriePerdida} por serie perdida`);
  return partes.length ? `Puntos: ${partes.join(', ')}.` : 'Sin puntos configurados.';
}

export const ESTADOS_TORNEO = { proximo: 'Próximo', en_curso: 'En curso', finalizado: 'Finalizado' };

// ── Medidores ──

export function medidor({ nombre, href, valor, max = 1, figura }) {
  const ancho = max ? Math.max(0, Math.min(1, valor / max)) : 0;
  return html`<li>
    <span class="nom">${href ? html`<a href="${href}">${nombre}</a>` : nombre}</span>
    <span class="barra" role="img" aria-label="${nombre}: ${figura}"><i style="width:${(ancho * 100).toFixed(1)}%"></i></span>
    <span class="fig">${raw(figura)}</span>
  </li>`;
}

export const figuraGanados = (pg, pj) => `${pg}<small> de ${pj}</small>`;

export function forma(ultimos) {
  if (!ultimos.length) return html`<span class="muted chico">Sin partidos</span>`;
  return html`<span class="forma" aria-label="Últimos resultados: ${ultimos.join(', ')}">${ultimos.map(
    (r) => html`<span class="gp ${r === 'G' ? 'g' : 'p'}">${r}</span>`
  )}</span>`;
}

// ── Formularios de partido ──

// Selector: jugador del equipo u "otra persona" (texto libre).
export function selectorJugador(nombre, ref, { genero, soloTexto = false, etiqueta = 'Jugador', placeholder = 'Nombre' } = {}) {
  if (soloTexto) {
    return html`<div class="selector-jugador"><label class="sr" for="${nombre}-nombre">${etiqueta}</label>
      <input type="text" id="${nombre}-nombre" name="${nombre}-nombre" value="${ref?.nombre || ''}" placeholder="${placeholder}" autocomplete="off"></div>`;
  }
  let lista = jugadoresActivos();
  if (genero) {
    const prefer = lista.filter((j) => j.genero === genero);
    const resto = lista.filter((j) => j.genero !== genero);
    lista = prefer;
    if (ref?.id && resto.some((j) => j.id === ref.id)) lista = [...prefer, ...resto.filter((j) => j.id === ref.id)];
  }
  if (ref?.id && !lista.some((j) => j.id === ref.id)) {
    const j = estado.jugadores.find((x) => x.id === ref.id);
    if (j) lista = [...lista, j];
  }
  const otro = ref && !ref.id && ref.nombre;
  return html`<div class="selector-jugador">
    <label class="sr" for="${nombre}-sel">${etiqueta}</label>
    <select id="${nombre}-sel" name="${nombre}-sel" data-selector="${nombre}">
      <option value="">${etiqueta}…</option>
      ${lista.map((j) => html`<option value="${j.id}" ${ref?.id === j.id ? raw('selected') : ''}>${nombreJugador(j, true)}${j.apodo ? ` (${j.apodo})` : ''}</option>`)}
      <option value="__otro" ${otro ? raw('selected') : ''}>Otra persona (no es del equipo)</option>
    </select>
    <input type="text" name="${nombre}-nombre" class="${otro ? '' : 'oculto'}" value="${otro ? ref.nombre : ''}" placeholder="Nombre de la otra persona" autocomplete="off" aria-label="Nombre de la otra persona">
  </div>`;
}

export function leerSelector(form, nombre) {
  const sel = form.elements[`${nombre}-sel`];
  const txt = form.elements[`${nombre}-nombre`];
  if (sel && sel.value && sel.value !== '__otro') return { id: sel.value };
  const n = (txt?.value || '').trim();
  return n ? { nombre: n } : null;
}

// Muestra el campo de texto cuando se elige "Otra persona".
export function activarSelectores(raiz) {
  raiz.addEventListener('change', (e) => {
    const sel = e.target.closest('select[data-selector]');
    if (!sel) return;
    const txt = sel.parentElement.querySelector('input[type=text]');
    if (!txt) return;
    const otro = sel.value === '__otro';
    txt.classList.toggle('oculto', !otro);
    if (otro) txt.focus();
  });
}

export function editorSets(nombre, sets = [], { etiquetas = ['1', '2', '3'] } = {}) {
  return html`<div class="sets" role="group" aria-label="Resultado por sets">${etiquetas.map((et, i) => {
    const s = sets[i] || ['', ''];
    return html`<div class="set"><span class="tit">${i === 2 ? 'Set 3 o súper TB' : `Set ${et}`}</span>
      <span class="par">
        <input type="number" inputmode="numeric" min="0" max="99" name="${nombre}-s${i}a" value="${s[0]}" aria-label="Set ${et}, primera pareja">
        <span class="guion">–</span>
        <input type="number" inputmode="numeric" min="0" max="99" name="${nombre}-s${i}b" value="${s[1]}" aria-label="Set ${et}, segunda pareja">
      </span></div>`;
  })}</div>`;
}

export function leerSets(form, nombre) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const a = form.elements[`${nombre}-s${i}a`]?.value;
    const b = form.elements[`${nombre}-s${i}b`]?.value;
    if (a === '' || b === '' || a == null || b == null) continue;
    out.push([parseInt(a, 10), parseInt(b, 10)]);
  }
  return out;
}

export { ganadorPorSets };

// ── Ficha ──

// ── Texto de las preguntas: varios renglones y listas ──
// El primer renglón es el título de la pregunta. El resto se muestra debajo:
// renglones que empiezan con "1." o "1)" forman una lista numerada, y los que
// empiezan con "-", "•" o "*", una lista con viñetas.

export const primeraLinea = (texto) => String(texto || '').split(/\r?\n/).find((l) => l.trim())?.trim() || '';
const restoLineas = (texto) => {
  const lineas = String(texto || '').split(/\r?\n/);
  const i = lineas.findIndex((l) => l.trim());
  return i < 0 ? '' : lineas.slice(i + 1).join('\n');
};

export function textoEnriquecido(texto) {
  const bloques = [];
  let lista = null;
  for (const linea of String(texto || '').split(/\r?\n/)) {
    const t = linea.trim();
    const num = t.match(/^(\d+)[.)]\s+(.+)$/);
    const vin = t.match(/^[-•*]\s+(.+)$/);
    if (num || vin) {
      const tipo = num ? 'ol' : 'ul';
      if (!lista || lista.tipo !== tipo) { lista = { tipo, items: [], desde: num ? Number(num[1]) : 1 }; bloques.push(lista); }
      lista.items.push(num ? num[2] : vin[1]);
      continue;
    }
    lista = null;
    if (t) bloques.push({ tipo: 'p', texto: t });
  }
  return html`${bloques.map((b) =>
    b.tipo === 'p' ? html`<p>${b.texto}</p>`
      : b.tipo === 'ol' ? html`<ol ${b.desde !== 1 ? raw(`start="${b.desde}"`) : ''}>${b.items.map((i) => html`<li>${i}</li>`)}</ol>`
      : html`<ul>${b.items.map((i) => html`<li>${i}</li>`)}</ul>`
  )}`;
}

// ── Respuestas tipo tabla ──
// La respuesta es una lista de filas; cada fila, una lista de casillas
// (texto libre o id de un jugador del equipo, según la pregunta).

export const columnasTabla = (q) => (q.columnas?.length ? q.columnas : ['Columna 1', 'Columna 2', 'Columna 3']);
export const filasTabla = (q) => Math.max(1, Math.min(20, parseInt(q.filas, 10) || 6));

// Opciones de una lista desplegable: jugadores activos o equipos de la categoría.
function opcionesLista(tipo) {
  if (tipo === 'equipo') return equiposCategoria().map((e) => ({ id: e.id, nombre: e.nombre }));
  return jugadoresActivos().map((j) => ({ id: j.id, nombre: nombreJugador(j, true) }));
}
function nombreDeLista(tipo, id) {
  if (!id) return '';
  if (tipo === 'equipo') return estado.equipos.find((e) => e.id === id)?.nombre || 'Equipo borrado';
  return nombreJugador(estado.jugadores.find((j) => j.id === id), true) || '';
}
function selectLista(tipo, nombre, actual, etiqueta) {
  const ops = opcionesLista(tipo);
  // Si la respuesta guardada apunta a algo que ya no está en la lista, se conserva igual.
  const falta = actual && !ops.some((o) => o.id === actual) ? [{ id: actual, nombre: nombreDeLista(tipo, actual) }] : [];
  return html`<select name="${nombre}" aria-label="${etiqueta}"><option value=""></option>${[...ops, ...falta].map(
    (o) => html`<option value="${o.id}" ${actual === o.id ? raw('selected') : ''}>${o.nombre}</option>`
  )}</select>`;
}
const listaVacia = (tipo) => (tipo === 'equipo' ? !estado.equipos.length : !jugadoresActivos().length);

const casillasLlenas = (v) => (Array.isArray(v) ? v.flat().filter((x) => String(x ?? '').trim()) : []);

function textoCasilla(q, valor) {
  if (!valor) return '';
  if (q.celdas === 'jugador' || q.celdas === 'equipo') return nombreDeLista(q.celdas, valor);
  return String(valor);
}

// ── Respuestas tipo ranking: posiciones 1º, 2º, 3º… con una lista en cada una ──
const tipoRanking = (q) => (q.fuente === 'jugadores' ? 'jugador' : 'equipo');
export const posicionesRanking = (q) => q.posiciones || Math.max(1, opcionesLista(tipoRanking(q)).length);

export function textoRespuesta(q, v) {
  if (q?.tipo === 'ranking') {
    const n = (Array.isArray(v) ? v : []).filter(Boolean).length;
    return n ? `${n} ${n === 1 ? 'posición' : 'posiciones'}` : '';
  }
  if (q?.tipo === 'tabla') {
    const n = casillasLlenas(v).length;
    return n ? `${n} ${n === 1 ? 'casilla completa' : 'casillas completas'}` : '';
  }
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '';
  if (Array.isArray(v)) return v.join(', ');
  if (q?.tipo === 'escala') return `${v} de 5`;
  return String(v);
}

// Respuesta lista para mostrar en la ficha (la tabla se ve como tabla).
export function respuestaHTML(q, v) {
  if (q?.tipo === 'ranking') {
    const lista = Array.isArray(v) ? v : [];
    if (!lista.some(Boolean)) return '';
    return html`<ol class="ranking-respuesta">${lista.map((id) => html`<li>${id ? nombreDeLista(tipoRanking(q), id) : html`<span class="muted">—</span>`}</li>`)}</ol>`;
  }
  if (q?.tipo !== 'tabla') return html`${textoRespuesta(q, v)}`;
  if (!casillasLlenas(v).length) return '';
  const cols = columnasTabla(q);
  const filas = (Array.isArray(v) ? v : []).filter((f) => Array.isArray(f) && f.some((x) => String(x ?? '').trim()));
  return html`<div class="tabla-wrap"><table class="tabla-respuesta solo-lectura">
    <thead><tr>${cols.map((c) => html`<th scope="col">${c}</th>`)}</tr></thead>
    <tbody>${filas.map((f) => html`<tr>${cols.map((_, i) => html`<td>${textoCasilla(q, f[i])}</td>`)}</tr>`)}</tbody>
  </table></div>`;
}

function avisoListaVacia(tipo) {
  return html`<p class="vacio" style="padding:14px;margin:0">${tipo === 'equipo'
    ? 'Todavía no hay equipos cargados. El capitán los suma en Capitán → Equipos.'
    : 'Todavía no hay jugadores en el plantel.'}</p>`;
}

function campoRanking(q, valor, id) {
  const tipo = tipoRanking(q);
  if (listaVacia(tipo)) return avisoListaVacia(tipo);
  const v = Array.isArray(valor) ? valor : [];
  return html`<ol class="ranking-campo" data-sin-repetir>${Array.from({ length: posicionesRanking(q) }, (_, i) => html`
    <li><span class="pos" aria-hidden="true">${i + 1}º</span>${selectLista(tipo, `${id}-p${i}`, v[i] || '', `Puesto ${i + 1}`)}</li>`)}</ol>`;
}

function campoTabla(q, valor, id) {
  if ((q.celdas === 'jugador' || q.celdas === 'equipo') && listaVacia(q.celdas)) return avisoListaVacia(q.celdas);
  const cols = columnasTabla(q);
  const n = filasTabla(q);
  const v = Array.isArray(valor) ? valor : [];
  const casilla = (r, c) => {
    const actual = v[r]?.[c] ?? '';
    const nombre = `${id}-r${r}c${c}`;
    const etiqueta = `${cols[c]}, renglón ${r + 1}`;
    if (q.celdas === 'jugador' || q.celdas === 'equipo') return selectLista(q.celdas, nombre, actual, etiqueta);
    return html`<input type="text" name="${nombre}" value="${actual}" aria-label="${etiqueta}" autocomplete="off">`;
  };
  // Una columna por bloque: en la compu se ven lado a lado, como una planilla;
  // en el celular quedan una debajo de la otra.
  const sinRepetir = q.celdas === 'jugador' || q.celdas === 'equipo';
  return html`<div class="tabla-columnas" style="--cols:${cols.length}" ${sinRepetir ? raw('data-sin-repetir') : ''}>${cols.map((col, c) => html`
    <div class="col" role="group" aria-label="${col}">
      <div class="cab">${col}</div>
      <div class="casillas">${Array.from({ length: n }, (_, r) => casilla(r, c))}</div>
    </div>`)}</div>`;
}

export function campoPregunta(q, valor, { aviso = '' } = {}) {
  const id = `q-${q.id}`;
  const req = q.requerido ? html` <span class="req" aria-hidden="true">*</span>` : '';
  const titulo = primeraLinea(q.etiqueta);
  const resto = restoLineas(q.etiqueta);
  const idDetalle = `${id}-detalle`;
  const hayDetalle = resto.trim() || q.ayuda || aviso;
  const detalle = hayDetalle
    ? html`<div class="pregunta-detalle" id="${idDetalle}">${resto.trim() ? textoEnriquecido(resto) : ''}${q.ayuda ? html`<div class="ayuda">${textoEnriquecido(q.ayuda)}</div>` : ''}${aviso}</div>`
    : '';
  const describe = hayDetalle ? raw(`aria-describedby="${idDetalle}"`) : '';
  if (q.tipo === 'opcion' || q.tipo === 'multiple' || q.tipo === 'escala') {
    const ops = q.tipo === 'escala' ? ['1', '2', '3', '4', '5'] : q.opciones || [];
    const tipo = q.tipo === 'multiple' ? 'checkbox' : 'radio';
    const sel = (o) => (Array.isArray(valor) ? valor.includes(o) : String(valor ?? '') === o);
    return html`<fieldset class="campo" data-pregunta="${q.id}" ${describe}>
      <legend class="etiqueta">${titulo}${req}</legend>${detalle}
      <div class="opciones ${q.tipo === 'escala' ? 'escala' : ''}">${ops.map(
        (o) => html`<label><input type="${tipo}" name="${id}" value="${o}" ${sel(o) ? raw('checked') : ''} ${q.requerido && tipo === 'radio' ? raw('required') : ''}>${o}</label>`
      )}</div></fieldset>`;
  }
  if (q.tipo === 'tabla' || q.tipo === 'ranking') {
    return html`<fieldset class="campo" data-pregunta="${q.id}" ${describe}>
      <legend class="etiqueta">${titulo}${req}</legend>${detalle}
      ${q.tipo === 'tabla' ? campoTabla(q, valor, id) : campoRanking(q, valor, id)}</fieldset>`;
  }
  if (q.tipo === 'parrafo') {
    return html`<div class="campo"><label for="${id}">${titulo}${req}</label>${detalle}
      <textarea id="${id}" name="${id}" ${describe} ${q.requerido ? raw('required') : ''}>${valor || ''}</textarea></div>`;
  }
  const tipoInput = q.tipo === 'numero' ? 'number' : q.tipo === 'fecha' ? 'date' : 'text';
  return html`<div class="campo"><label for="${id}">${titulo}${req}</label>${detalle}
    <input type="${tipoInput}" id="${id}" name="${id}" value="${valor ?? ''}" ${describe} ${q.tipo === 'numero' ? raw('inputmode="numeric"') : ''} ${q.requerido ? raw('required') : ''}></div>`;
}

export function leerPregunta(form, q) {
  const n = `q-${q.id}`;
  if (q.tipo === 'multiple') return [...form.querySelectorAll(`input[name="${CSS.escape(n)}"]:checked`)].map((i) => i.value);
  if (q.tipo === 'opcion' || q.tipo === 'escala') return form.querySelector(`input[name="${CSS.escape(n)}"]:checked`)?.value || '';
  if (q.tipo === 'ranking') {
    const lista = Array.from({ length: posicionesRanking(q) }, (_, i) => form.elements[`${n}-p${i}`]?.value || '');
    while (lista.length && !lista[lista.length - 1]) lista.pop();
    return lista;
  }
  if (q.tipo === 'tabla') {
    const cols = columnasTabla(q).length;
    const filas = Array.from({ length: filasTabla(q) }, (_, r) =>
      Array.from({ length: cols }, (_, c) => (form.elements[`${n}-r${r}c${c}`]?.value || '').trim())
    );
    while (filas.length && filas[filas.length - 1].every((x) => !x)) filas.pop(); // sin renglones vacíos al final
    return filas;
  }
  const v = form.elements[n]?.value ?? '';
  return q.tipo === 'numero' && v !== '' ? Number(v) : v.trim();
}

// En un ranking o en una tabla con listas, lo que ya se eligió en una casilla
// deja de ofrecerse en las demás. Si se cambia o se borra, vuelve a aparecer.
export function activarListasSinRepetir(raiz) {
  raiz.querySelectorAll('[data-sin-repetir]').forEach((grupo) => {
    const selects = [...grupo.querySelectorAll('select')];
    const todas = new Map();
    for (const s of selects) for (const o of s.options) if (o.value && !todas.has(o.value)) todas.set(o.value, o.textContent);
    const actualizar = () => {
      const elegidos = selects.map((s) => s.value);
      selects.forEach((s, i) => {
        const propio = s.value;
        const usados = new Set(elegidos.filter((v, j) => v && j !== i));
        const opciones = [new Option('', '')];
        // La opción propia se conserva siempre (si ya venía repetida, avisa al guardar).
        for (const [v, t] of todas) if (!usados.has(v) || v === propio) opciones.push(new Option(t, v, false, v === propio));
        s.replaceChildren(...opciones);
        s.value = propio;
      });
    };
    grupo.addEventListener('change', (e) => { if (e.target.tagName === 'SELECT') actualizar(); });
    actualizar();
  });
}

// Jugadores o equipos repetidos en una tabla o un ranking (para avisar antes de guardar).
export function repetidosEnTabla(q, v) {
  const tipo = q.tipo === 'ranking' ? tipoRanking(q) : q.tipo === 'tabla' ? q.celdas : null;
  if (tipo !== 'jugador' && tipo !== 'equipo') return [];
  const ids = q.tipo === 'ranking' ? (Array.isArray(v) ? v : []).filter(Boolean) : casillasLlenas(v);
  const vistos = new Set();
  const rep = new Set();
  for (const id of ids) { if (vistos.has(id)) rep.add(id); vistos.add(id); }
  return [...rep].map((id) => nombreDeLista(tipo, id));
}

export function tarjetaJugador(j, s) {
  const ficha = j.ficha || {};
  const detalle = [ficha.mano, ficha.mejor_golpe ? `mejor golpe: ${String(ficha.mejor_golpe).toLowerCase()}` : ''].filter(Boolean).join(', ');
  return html`<a class="tarjeta-jugador" href="#/jugador/${j.id}">
    ${avatar(j)}
    <span><span class="nombre">${nombreJugador(j, true)}</span>
      <span class="detalle">${j.apodo ? `“${j.apodo}”` : ''}${j.apodo && detalle ? ', ' : ''}${detalle || (j.apodo ? '' : 'Ficha sin completar')}</span></span>
    <span class="record num">${s.pj ? `${s.pg}–${s.pp}` : '—'}<small>${s.pj ? pct(s.pct) : 'sin partidos'}</small></span>
  </a>`;
}

export { icono, esc };
