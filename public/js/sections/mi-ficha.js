import { html, raw, icono, avatar, avisar, conBoton } from '../ui.js';
import { estado, sesion, api, jugador, jugadoresActivos, nombreJugador, definirYo, esCapitan } from '../datos.js';
import { idCorto } from '../stats.js';
import { campoPregunta, leerPregunta } from '../componentes.js';

function elegirQuienSos() {
  const js = jugadoresActivos();
  return html`<section class="seccion panel pad">
    <h2 style="margin-bottom:6px">¿Quién sos?</h2>
    <p class="muted">Elegí tu nombre para completar tu ficha. Este dispositivo te va a recordar.</p>
    ${js.length ? html`<div class="grilla-jugadores" style="margin:16px 0">${js.map((j) => html`
      <button type="button" class="tarjeta-jugador" data-soy="${j.id}" style="text-align:left;cursor:pointer;font:inherit">
        ${avatar(j)}<span><span class="nombre">${nombreJugador(j, true)}</span><span class="detalle">${j.apodo ? `“${j.apodo}”` : ''}</span></span><span></span>
      </button>`)}</div>` : ''}
    <a class="btn" href="#/mi-ficha/nuevo">${icono('mas_signo')}Soy nuevo o nueva en el equipo</a>
  </section>`;
}

function formulario(j, { nuevo }) {
  j ||= { nombre: '', apellido: '', apodo: '', genero: '', nacimiento: '', ficha: {} };
  const preguntas = estado.config.encuesta || [];
  return html`<form id="form-ficha" novalidate>
    <section class="panel pad seccion">
      <h2 style="margin-bottom:16px">Datos básicos</h2>
      <div class="fila-campos dos">
        <div class="campo"><label for="nombre">Nombre <span class="req" aria-hidden="true">*</span></label><input type="text" id="nombre" name="nombre" value="${j.nombre}" required autocomplete="given-name"></div>
        <div class="campo"><label for="apellido">Apellido</label><input type="text" id="apellido" name="apellido" value="${j.apellido}" autocomplete="family-name"></div>
      </div>
      <div class="fila-campos dos">
        <div class="campo"><label for="apodo">Apodo en la cancha</label><input type="text" id="apodo" name="apodo" value="${j.apodo}"></div>
        <div class="campo"><label for="nacimiento">Fecha de nacimiento</label><input type="date" id="nacimiento" name="nacimiento" value="${j.nacimiento}"><span class="ayuda">Para saludarte en tu cumpleaños.</span></div>
      </div>
      <fieldset class="campo"><legend class="etiqueta">Juega en <span class="req" aria-hidden="true">*</span></legend>
        <span class="ayuda" style="margin-top:-6px;margin-bottom:6px">Sirve para armar las parejas de caballeros, damas y mixto.</span>
        <div class="opciones">
          <label><input type="radio" name="genero" value="M" ${j.genero === 'M' ? raw('checked') : ''} required>Caballeros</label>
          <label><input type="radio" name="genero" value="F" ${j.genero === 'F' ? raw('checked') : ''}>Damas</label>
        </div>
      </fieldset>
    </section>
    ${preguntas.length ? html`<section class="panel pad seccion">
      <h2 style="margin-bottom:16px">Tu juego</h2>
      ${preguntas.map((q) => campoPregunta(q, j.ficha?.[q.id]))}
    </section>` : ''}
    <div class="acciones seccion">
      <button class="btn" type="submit">${nuevo ? 'Guardar mi ficha' : 'Guardar ficha'}</button>
      ${!nuevo && sesion.yo === j.id ? html`<button class="btn sec" type="button" data-accion="no-soy">No soy ${j.nombre}</button>` : ''}
    </div>
  </form>`;
}

function montarFormulario(raiz, ctx, existente, { esPropia }) {
  const form = raiz.querySelector('#form-ficha');
  if (!form) return;
  form.addEventListener('input', () => (form.dataset.sucio = '1'));
  form.querySelector('[data-accion=no-soy]')?.addEventListener('click', () => {
    definirYo('');
    ctx.ir('/mi-ficha');
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nombre = form.nombre.value.trim();
    const genero = form.querySelector('input[name=genero]:checked')?.value;
    if (!nombre) { form.nombre.focus(); return avisar('Falta el nombre.', 'error'); }
    if (!genero) return avisar('Elegí si jugás en caballeros o damas.', 'error');
    const fichaNueva = { ...(existente?.ficha || {}) };
    for (const q of estado.config.encuesta || []) {
      const v = leerPregunta(form, q);
      if (q.requerido && (v === '' || (Array.isArray(v) && !v.length))) return avisar(`Falta responder: ${q.etiqueta}`, 'error');
      fichaNueva[q.id] = v;
    }
    const j = {
      ...(existente || {}),
      id: existente?.id || idCorto(),
      nombre,
      apellido: form.apellido.value.trim(),
      apodo: form.apodo.value.trim(),
      nacimiento: form.nacimiento.value,
      genero,
      activo: existente?.activo !== false,
      ficha: fichaNueva,
    };
    try {
      const guardado = await conBoton(form.querySelector('button[type=submit]'), () => api.guardarJugador(j));
      delete form.dataset.sucio;
      if (esPropia) definirYo(guardado.id);
      avisar(esPropia ? '¡Listo! Tu ficha quedó guardada.' : 'Ficha guardada.');
      ctx.ir(`/jugador/${guardado.id}`);
    } catch (ex) { avisar(ex.message, 'error'); }
  });
}

const miFicha = {
  ruta: '/mi-ficha',
  titulo: () => (jugador(sesion.yo) ? 'Mi ficha' : 'Encuesta del equipo'),
  subtitulo: 'Contanos cómo jugás. Toma un par de minutos.',
  nav: { etiqueta: 'Mi ficha', icono: 'ficha', orden: 60, movil: false },
  formulario: true,
  render() {
    const yo = jugador(sesion.yo);
    return yo ? formulario(yo, { nuevo: false }) : elegirQuienSos();
  },
  montar(raiz, ctx) {
    raiz.querySelectorAll('[data-soy]').forEach((b) =>
      b.addEventListener('click', () => {
        definirYo(b.dataset.soy);
        ctx.refrescar();
      })
    );
    const yo = jugador(sesion.yo);
    if (yo) montarFormulario(raiz, ctx, yo, { esPropia: true });
  },
};

const nueva = {
  ruta: '/mi-ficha/nuevo',
  titulo: 'Ficha nueva',
  subtitulo: 'Para quien se suma al equipo',
  volver: { href: '#/plantel', texto: 'Plantel' },
  formulario: true,
  render: () => formulario(null, { nuevo: true }),
  // Si la carga otro (por ej. el capitán), no se marca este dispositivo como suyo.
  montar: (raiz, ctx) => montarFormulario(raiz, ctx, null, { esPropia: !sesion.yo }),
};

const editar = {
  ruta: '/mi-ficha/:id',
  titulo: ({ params }) => (params.id === sesion.yo ? 'Mi ficha' : `Ficha de ${nombreJugador(jugador(params.id), true)}`),
  volver: ({ params }) => ({ href: `#/jugador/${params.id}`, texto: 'Volver a la ficha' }),
  formulario: true,
  render({ params }) {
    const j = jugador(params.id);
    if (!j) return html`<div class="vacio"><p>No encontramos esa ficha.</p></div>`;
    if (j.id !== sesion.yo && !esCapitan()) {
      return html`<div class="vacio"><p>Cada uno completa su propia ficha. Si sos ${nombreJugador(j, true)}, marcá que sos vos.</p>
        <button class="btn" type="button" data-soy="${j.id}">Soy ${j.nombre}</button></div>`;
    }
    return formulario(j, { nuevo: false });
  },
  montar(raiz, ctx) {
    raiz.querySelector('[data-soy]')?.addEventListener('click', (e) => {
      definirYo(e.currentTarget.dataset.soy);
      ctx.refrescar();
    });
    const j = jugador(ctx.params.id);
    if (j) montarFormulario(raiz, ctx, j, { esPropia: j.id === sesion.yo });
  },
};

export default [miFicha, nueva, editar];
