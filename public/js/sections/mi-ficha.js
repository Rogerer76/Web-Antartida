import { html, raw, icono, avatar, avisar, conBoton } from '../ui.js';
import { estado, sesion, api, jugador, jugadoresActivos, nombreJugador, definirYo, esCapitan, tieneCuenta } from '../datos.js';
import { idCorto } from '../stats.js';
import { IDS_RESERVADOS, visibilidad } from '../core.js';
import { campoPregunta, leerPregunta, primeraLinea, repetidosEnTabla, activarListasSinRepetir } from '../componentes.js';

// Preguntas de la encuesta (sin las que ahora son datos básicos, como "Celular").
export const preguntasEncuesta = () => (estado.config.encuesta || []).filter((q) => !IDS_RESERVADOS.includes(q.id));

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

// ¿Quien mira esta ficha ve sus datos privados? El capitán siempre; el dueño,
// si entró con su cuenta. Con la clave compartida, nadie.
const veTodo = (j) => esCapitan() || (tieneCuenta() && j?.id === sesion.yo);

// Campo privado: quien lo puede ver ve el valor; el resto solo si está cargado.
function campoPrivado(id, etiqueta, j, { placeholder, inputmode, ayuda = '' }) {
  const ve = veTodo(j);
  const cargado = !ve && j.privados?.[id];
  return html`<div class="campo"><label for="${id}">${etiqueta}</label>
    <input type="text" id="${id}" name="${id}" value="${ve ? j[id] || '' : ''}" ${inputmode ? raw(`inputmode="${inputmode}"`) : ''} autocomplete="off"
      placeholder="${cargado ? 'Ya está cargado. Escribí otro solo para cambiarlo.' : placeholder}">
    ${cargado ? html`<span class="ayuda">Ya está cargado.</span>` : ayuda ? html`<span class="ayuda">${ayuda}</span>` : ''}</div>`;
}

function formulario(j, { nuevo }) {
  j ||= { nombre: '', apellido: '', apodo: '', genero: '', nacimiento: '', celular: '', dni: '', socioGeba: '', ficha: {} };
  const celular = j.celular || j.ficha?.celular || '';
  const preguntas = preguntasEncuesta();
  const delJugador = preguntas.filter((q) => visibilidad(q) !== 'notas');
  const notas = esCapitan() ? preguntas.filter((q) => visibilidad(q) === 'notas') : [];
  const campo = (q) => {
    if (visibilidad(q) !== 'capitan') return campoPregunta(q, j.ficha?.[q.id]);
    const respondida = !veTodo(j) && j.privados?.ficha?.[q.id];
    return campoPregunta({ ...q, requerido: q.requerido && !respondida }, j.ficha?.[q.id], {
      aviso: html`<span class="ayuda aviso-privado">${icono('candado')}${veTodo(j) && !esCapitan() ? 'Solo la ven vos y el capitán.' : 'Solo la ve el capitán.'}${respondida ? ' Ya la respondiste: contestá de nuevo solo si querés cambiar tu respuesta.' : ''}</span>`,
    });
  };
  return html`<form id="form-ficha" novalidate>
    <section class="panel pad seccion">
      <h2 style="margin-bottom:16px">Datos básicos</h2>

      <div class="foto-edit">
        <span id="foto-vista">${avatar(j, true)}</span>
        <div>
          <div class="acciones">
            <button type="button" class="btn sec chico" data-accion="elegir-foto">${icono('camara')}${j.foto ? 'Cambiar foto' : 'Subir foto'}</button>
            <button type="button" class="enlace-btn chico ${j.foto ? '' : 'oculto'}" data-accion="quitar-foto">Quitar foto</button>
          </div>
          <p class="ayuda">Una foto de tu cara, de frente y con buena luz. Se recorta cuadrada y se achica sola.</p>
          <input type="file" id="foto-archivo" accept="image/*" class="oculto" aria-label="Foto de la cara">
        </div>
      </div>

      <div class="fila-campos dos">
        <div class="campo"><label for="nombre">Nombre <span class="req" aria-hidden="true">*</span></label><input type="text" id="nombre" name="nombre" value="${j.nombre}" required autocomplete="given-name"></div>
        <div class="campo"><label for="apellido">Apellido</label><input type="text" id="apellido" name="apellido" value="${j.apellido}" autocomplete="family-name"></div>
      </div>
      <div class="fila-campos dos">
        <div class="campo"><label for="apodo">Apodo en la cancha</label><input type="text" id="apodo" name="apodo" value="${j.apodo}"></div>
        <div class="campo"><label for="nacimiento">Fecha de nacimiento</label><input type="date" id="nacimiento" name="nacimiento" value="${j.nacimiento}"><span class="ayuda">Para saludarte en tu cumpleaños.</span></div>
      </div>
      <div class="fila-campos dos">
        <div class="campo"><label for="celular">Celular</label><input type="tel" id="celular" name="celular" value="${celular}" autocomplete="tel" placeholder="Ej.: 11 5555-1234"><span class="ayuda">Lo ve todo el equipo, para coordinar partidos.</span></div>
        <fieldset class="campo"><legend class="etiqueta">Juega en <span class="req" aria-hidden="true">*</span></legend>
          <div class="opciones">
            <label><input type="radio" name="genero" value="M" ${j.genero === 'M' ? raw('checked') : ''} required>Caballeros</label>
            <label><input type="radio" name="genero" value="F" ${j.genero === 'F' ? raw('checked') : ''}>Damas</label>
          </div>
          <span class="ayuda">Para armar las parejas de caballeros, damas y mixto.</span>
        </fieldset>
      </div>

      <div class="bloque-privado">
        <p class="tit">${icono('candado')}Para la inscripción al torneo</p>
        <p>${veTodo(j) && !esCapitan() ? 'Estos datos solo los ven vos y el capitán.' : 'Estos datos solo los ve el capitán.'}</p>
        <div class="fila-campos dos">
          ${campoPrivado('dni', 'DNI', j, { placeholder: 'Sin puntos, ej.: 30123456', inputmode: 'numeric', ayuda: tieneCuenta() && j.id === sesion.yo ? 'Es tu usuario para entrar al sitio.' : '' })}
          ${campoPrivado('socioGeba', 'Nº de socio GEBA', j, { placeholder: 'Como figura en el carnet' })}
        </div>
      </div>
    </section>
    ${delJugador.length ? html`<section class="panel pad seccion">
      <h2 style="margin-bottom:16px">Tu juego</h2>
      ${delJugador.map(campo)}
    </section>` : ''}
    ${notas.length ? html`<section class="panel pad seccion bloque-privado" style="padding-bottom:4px">
      <h2 style="margin-bottom:4px">Notas del capitán</h2>
      <p class="muted chico">Solo las ves vos. Los jugadores no ven estas preguntas.</p>
      ${notas.map((q) => campoPregunta({ ...q, requerido: false }, j.ficha?.[q.id]))}
    </section>` : ''}
    <div class="acciones seccion">
      <button class="btn" type="submit">${nuevo ? 'Guardar mi ficha' : 'Guardar ficha'}</button>
      ${!nuevo && sesion.yo === j.id && !tieneCuenta() ? html`<button class="btn sec" type="button" data-accion="no-soy">No soy ${j.nombre}</button>` : ''}
    </div>
  </form>`;
}

// Recorta al centro en cuadrado y achica a 480 px en JPG (~40–80 KB).
async function prepararFoto(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise((ok, mal) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => mal(new Error('No pudimos leer esa imagen. Probá con una foto JPG o PNG.'));
      i.src = url;
    });
    const lado = Math.min(img.naturalWidth, img.naturalHeight);
    if (lado < 80) throw new Error('La foto es muy chica. Probá con otra.');
    const salida = Math.min(480, lado);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = salida;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado, 0, 0, salida, salida);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    return { tipo: 'image/jpeg', datos: dataUrl.split(',')[1], dataUrl };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function montarFormulario(raiz, ctx, existente, { esPropia }) {
  const form = raiz.querySelector('#form-ficha');
  if (!form) return;
  activarListasSinRepetir(form);
  let fotoNueva = null;
  let quitarFoto = false;
  const archivo = form.querySelector('#foto-archivo');
  const vista = form.querySelector('#foto-vista');
  const btnQuitar = form.querySelector('[data-accion=quitar-foto]');
  const btnElegir = form.querySelector('[data-accion=elegir-foto]');

  form.addEventListener('input', () => (form.dataset.sucio = '1'));
  btnElegir.addEventListener('click', () => archivo.click());
  archivo.addEventListener('change', async () => {
    const f = archivo.files[0];
    archivo.value = '';
    if (!f) return;
    try {
      fotoNueva = await prepararFoto(f);
      quitarFoto = false;
      vista.innerHTML = String(html`<span class="avatar grande con-foto" aria-hidden="true"><img class="foto" src="${fotoNueva.dataUrl}" alt=""></span>`);
      btnQuitar.classList.remove('oculto');
      btnElegir.lastChild.textContent = 'Cambiar foto';
      form.dataset.sucio = '1';
      avisar('Foto lista. Se sube al guardar la ficha.');
    } catch (ex) { avisar(ex.message, 'error'); }
  });
  btnQuitar.addEventListener('click', () => {
    fotoNueva = null;
    quitarFoto = Boolean(existente?.foto);
    vista.innerHTML = String(avatar({ ...(existente || {}), foto: '' }, true));
    btnQuitar.classList.add('oculto');
    btnElegir.lastChild.textContent = 'Subir foto';
    form.dataset.sucio = '1';
  });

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
    const dni = form.dni.value.replace(/\D/g, '');
    if (dni && (dni.length < 6 || dni.length > 9)) { form.dni.focus(); return avisar('Revisá el DNI: escribilo sin puntos, por ejemplo 30123456.', 'error'); }
    if (!dni && tieneCuenta() && existente?.id === sesion.yo) { form.dni.focus(); return avisar('El DNI es tu usuario para entrar: no lo dejes vacío.', 'error'); }
    const fichaNueva = { ...(existente?.ficha || {}) };
    for (const q of preguntasEncuesta()) {
      const vis = visibilidad(q);
      if (vis === 'notas' && !esCapitan()) continue;
      const v = leerPregunta(form, q);
      const sinRespuesta = v === '' || (Array.isArray(v) && !v.length);
      const yaRespondida = vis === 'capitan' && !veTodo(existente) && existente?.privados?.ficha?.[q.id];
      if (q.requerido && vis !== 'notas' && sinRespuesta && !yaRespondida) return avisar(`Falta responder: ${primeraLinea(q.etiqueta)}`, 'error');
      const repetidos = repetidosEnTabla(q, v);
      if (repetidos.length) return avisar(`En “${primeraLinea(q.etiqueta)}” aparece más de una vez: ${repetidos.join(', ')}.`, 'error');
      fichaNueva[q.id] = v;
    }
    const celular = form.celular.value.trim();
    if (celular) delete fichaNueva.celular; // ya no vive en la encuesta
    const { privados, ...base } = existente || {};
    const j = {
      ...base,
      id: existente?.id || idCorto(),
      nombre,
      apellido: form.apellido.value.trim(),
      apodo: form.apodo.value.trim(),
      nacimiento: form.nacimiento.value,
      celular,
      dni,
      socioGeba: form.socioGeba.value.trim(),
      genero,
      activo: existente?.activo !== false,
      ficha: fichaNueva,
    };
    const boton = form.querySelector('button[type=submit]');
    try {
      let guardado = await conBoton(boton, () => api.guardarJugador(j));
      if (fotoNueva) guardado = await conBoton(boton, () => api.subirFoto(guardado.id, { tipo: fotoNueva.tipo, datos: fotoNueva.datos }));
      else if (quitarFoto) guardado = await conBoton(boton, () => api.borrarFoto(guardado.id));
      delete form.dataset.sucio;
      if (esPropia && !tieneCuenta()) definirYo(guardado.id);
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
    if (tieneCuenta() && !yo) return html`<div class="vacio"><p>No encontramos tu ficha. Avisale al capitán.</p></div>`;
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
  render: () => (tieneCuenta() && !esCapitan()
    ? html`<div class="vacio"><p>Las fichas de jugadores nuevos las suma el capitán. Pasale el nombre y te manda el código para entrar.</p></div>`
    : formulario(null, { nuevo: true })),
  // Si la carga otro (por ej. el capitán), no se marca este dispositivo como suyo.
  montar: (raiz, ctx) => montarFormulario(raiz, ctx, null, { esPropia: !sesion.yo && !tieneCuenta() }),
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
      if (tieneCuenta()) return html`<div class="vacio"><p>Solo podés editar tu propia ficha.</p><a class="btn sec" href="#/mi-ficha">Ir a mi ficha</a></div>`;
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
