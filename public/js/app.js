// Arranque, sesión, navegación y enrutador.
import secciones from './sections/index.js';
import { html, raw, icono, escudo, marcaChica, facetas, avisar } from './ui.js';
import { sesion, estado, detectarModo, ingresar, activar, cargarTodo, cerrarSesion, esCapitan, tieneCuenta, jugador, nombreJugador, ErrorApi, cargarFotos } from './datos.js';

const raiz = document.getElementById('app');
let rutaAnterior = '';
let ultimaCarga = 0;

// ── Rutas ──
function compilar(ruta) {
  const claves = [];
  const re = new RegExp('^' + ruta.replace(/\/:([A-Za-z]+)/g, (_, k) => { claves.push(k); return '/([^/]+)'; }) + '/?$');
  return { re, claves };
}
const tabla = secciones.map((s) => ({ ...s, _c: compilar(s.ruta) }));

function leerHash() {
  const h = location.hash.replace(/^#/, '') || '/';
  const [ruta, qs] = h.split('?');
  return { ruta: ruta || '/', query: new URLSearchParams(qs || '') };
}

function buscar(ruta) {
  for (const s of tabla) {
    const m = ruta.match(s._c.re);
    if (m) return { seccion: s, params: Object.fromEntries(s._c.claves.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
  }
  return null;
}

export const ir = (ruta) => { location.hash = ruta; };

// ── Pantallas sin menú ──
function pantallaCarga(texto = 'Cargando…') {
  raiz.innerHTML = String(html`<div class="cargando" role="status">${texto}</div>`);
}

function pantallaError(mensaje) {
  raiz.innerHTML = String(html`<div class="login">${facetas()}<div class="caja"><div class="escudo">${escudo()}</div>
    <form><h1>No pudimos abrir el sitio</h1><p class="muted">${mensaje}</p>
    <button class="btn" type="button" id="reintentar">Volver a intentar</button></form></div></div>`);
  document.getElementById('reintentar').onclick = () => location.reload();
}

// Pantalla de ingreso. Modos: 'dni' (DNI y contraseña), 'codigo' (primera vez)
// y 'clave' (llave del capitán o clave compartida del equipo).
let configuradoSitio = true;

function pantallaLogin({ configurado = configuradoSitio, mensaje = '', modo = 'dni' } = {}) {
  configuradoSitio = configurado;
  document.title = 'Ingresar · Antártida';
  const pest = (m, txt) => html`<button type="button" class="${modo === m ? 'activa' : ''}" data-modo="${m}" aria-pressed="${modo === m}">${txt}</button>`;
  const recordar = html`<label class="check" style="margin:4px 0 14px"><input type="checkbox" name="recordar" checked> Recordarme en este dispositivo</label>`;
  let cuerpo;
  if (!configurado) {
    cuerpo = html`<h1>Falta un paso</h1><p class="muted chico">En Netlify, cargá la variable de entorno <strong>CLAVE_CAPITAN</strong>
      y volvé a publicar el sitio. Está explicado en el README.</p>`;
  } else if (modo === 'codigo') {
    cuerpo = html`<h1>Activá tu cuenta</h1>
      <p class="muted chico">Usá el código que te mandó el capitán. Tu usuario va a ser tu DNI.</p>
      <div class="campo"><label for="codigo">Código</label><input type="text" id="codigo" name="codigo" autocomplete="one-time-code" autocapitalize="characters" placeholder="Ej.: K7MQ-4XPA" required></div>
      <div class="campo"><label for="dni">DNI</label><input type="text" id="dni" name="dni" inputmode="numeric" autocomplete="username" placeholder="Sin puntos" required></div>
      <div class="campo"><label for="clave">Elegí una contraseña</label><input type="password" id="clave" name="clave" autocomplete="new-password" minlength="6" required><span class="ayuda">Al menos 6 caracteres.</span></div>
      <div class="campo"><label for="clave2">Repetila</label><input type="password" id="clave2" name="clave2" autocomplete="new-password" required></div>
      ${recordar}
      <p class="error" id="error-login" role="alert">${mensaje}</p>
      <button class="btn" style="width:100%" type="submit">Activar y entrar</button>`;
  } else if (modo === 'clave') {
    cuerpo = html`<h1>Clave general</h1>
      <p class="muted chico">${sesion.claveEquipo ? 'La clave compartida del equipo o la llave del capitán.' : 'La llave del capitán. Los jugadores entran con su DNI.'}</p>
      <div class="campo"><label for="clave">Clave</label><input type="password" id="clave" name="clave" autocomplete="current-password" required></div>
      ${recordar}
      <p class="error" id="error-login" role="alert">${mensaje}</p>
      <button class="btn" style="width:100%" type="submit">Entrar</button>`;
  } else {
    cuerpo = html`<h1>Hola, equipo</h1>
      <div class="campo"><label for="dni">DNI</label><input type="text" id="dni" name="dni" inputmode="numeric" autocomplete="username" placeholder="Sin puntos" required></div>
      <div class="campo"><label for="clave">Contraseña</label><input type="password" id="clave" name="clave" autocomplete="current-password" required></div>
      ${recordar}
      <p class="error" id="error-login" role="alert">${mensaje}</p>
      <button class="btn" style="width:100%" type="submit">Entrar</button>
      <p class="muted chico" style="margin:12px 0 0">¿Te olvidaste la contraseña? Pedile al capitán un código nuevo.</p>`;
  }
  raiz.innerHTML = String(html`<div class="login">${facetas()}<div class="caja">
    <div class="escudo">${escudo()}</div>
    ${configurado ? html`<div class="modos-login" role="group" aria-label="Forma de entrar">${pest('dni', 'Entrar')}${pest('codigo', 'Tengo un código')}${pest('clave', 'Clave general')}</div>` : ''}
    <form id="form-login" novalidate>
      ${cuerpo}
      ${sesion.modo === 'demo' && configurado ? html`<p class="pista-demo">Demo: entrá con DNI <strong>12345678</strong> y contraseña <strong>antartida</strong>, activá una cuenta con el código <strong>DEMO-2027</strong> o usá la clave general <strong>capitan</strong>.</p>` : ''}
      <p class="chico" style="margin-top:16px"><a href="#/tabla">Ver la tabla del torneo sin entrar</a></p>
    </form></div></div>`);
  raiz.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => pantallaLogin({ configurado, modo: b.dataset.modo })));
  const form = document.getElementById('form-login');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = document.getElementById('error-login');
    const dato = (n) => (form.elements[n]?.value || '').trim();
    const recordarSesion = form.elements.recordar?.checked !== false;
    if (modo === 'dni' && (!dato('dni') || !dato('clave'))) { err.textContent = 'Completá tu DNI y tu contraseña.'; return; }
    if (modo === 'clave' && !dato('clave')) { err.textContent = 'Escribí la clave.'; return; }
    if (modo === 'codigo') {
      if (!dato('codigo') || !dato('dni') || !form.clave.value) { err.textContent = 'Completá el código, tu DNI y la contraseña.'; return; }
      if (form.clave.value.length < 6) { err.textContent = 'La contraseña tiene que tener al menos 6 caracteres.'; return; }
      if (form.clave.value !== form.clave2.value) { err.textContent = 'Las dos contraseñas no coinciden.'; return; }
    }
    const b = form.querySelector('button[type=submit]');
    b.disabled = true;
    try {
      if (modo === 'codigo') await activar({ codigo: dato('codigo'), dni: dato('dni'), clave: form.clave.value, recordar: recordarSesion });
      else if (modo === 'clave') await ingresar({ clave: dato('clave'), recordar: recordarSesion });
      else await ingresar({ dni: dato('dni'), clave: form.clave.value, recordar: recordarSesion });
      await cargar();
      rutaAnterior = '';
      // Al activar la cuenta se va directo a la ficha; si no, a donde estaba.
      const destino = modo === 'codigo' ? '/mi-ficha' : leerHash().ruta === '/activar' ? '/' : null;
      if (destino && leerHash().ruta !== destino) location.hash = '#' + destino;
      else rutear();
      if (modo === 'codigo') avisar('¡Listo! Ya tenés tu cuenta. Completá tu ficha cuando quieras.');
    } catch (ex) {
      err.textContent = ex.message;
      b.disabled = false;
    }
  });
  form?.querySelector('input')?.focus();
}

async function cargar() {
  await cargarTodo();
  ultimaCarga = Date.now();
}

// ── Menú ──
function itemsNav() {
  return tabla
    .filter((s) => s.nav && (!s.soloCapitan || esCapitan()))
    .sort((a, b) => a.nav.orden - b.nav.orden);
}

function activo(s, ruta) {
  const base = s.ruta === '/' ? '/' : s.ruta.split('/')[1];
  if (s.ruta === '/') return ruta === '/';
  const primera = ruta.split('/')[1];
  return primera === base || (s.nav?.tambien || []).includes(primera);
}

function quienEntro() {
  if (tieneCuenta()) {
    const frase = `Entraste como ${nombreJugador(jugador(sesion.yo))}${esCapitan() ? ', con permisos de capitán' : ''}`;
    return frase.endsWith('.') ? frase : frase + '.';
  }
  if (sesion.tipo === 'capitan') return 'Entraste con la llave del capitán.';
  return 'Entraste con la clave del equipo.';
}

function shell({ seccion, ctx, cuerpo }) {
  const { ruta } = leerHash();
  const items = itemsNav();
  const movil = items.filter((i) => i.nav.movil).slice(0, 4);
  const resto = items.filter((i) => !movil.includes(i));
  const titulo = typeof seccion.titulo === 'function' ? seccion.titulo(ctx) : seccion.titulo;
  const sub = typeof seccion.subtitulo === 'function' ? seccion.subtitulo(ctx) : seccion.subtitulo;
  const volver = typeof seccion.volver === 'function' ? seccion.volver(ctx) : seccion.volver;
  document.title = `${titulo} · ${estado.config.equipo?.nombre || 'Antártida'}`;
  const restoActivo = resto.some((s) => activo(s, ruta));

  return html`<div class="app">
    <nav class="lateral" aria-label="Secciones">
      <a class="marca" href="#/">${marcaChica()}<strong>${(estado.config.equipo?.nombre || 'Antártida').toUpperCase()}</strong></a>
      ${items.map((s) => html`<a class="nav" href="#${s.ruta}" ${activo(s, ruta) ? raw('aria-current="page"') : ''}>${icono(s.nav.icono)}${s.nav.etiqueta}</a>`)}
      <div class="pie">${quienEntro()}<br><button type="button" data-accion="salir">Salir</button></div>
    </nav>
    <div class="principal">
      ${sesion.modo === 'demo'
        ? html`<div class="aviso-demo" role="note"><strong>Modo demo.</strong> Los datos son de ejemplo y se guardan solo en este navegador. Al publicar en Netlify se usa la base del equipo.</div>`
        : ''}
      <header class="banda ${seccion.bandaGrande ? 'grande' : ''}">${facetas()}
        <div class="banda-int">
          <div class="banda-titulos">
            ${volver ? html`<a class="volver" href="${volver.href}">${icono('volver')}${volver.texto}</a>` : ''}
            <h1 tabindex="-1">${titulo}</h1>
            ${sub ? html`<p class="sub">${sub}</p>` : ''}
          </div>
          ${seccion.bandaExtra ? seccion.bandaExtra(ctx) : ''}
        </div>
      </header>
      <main class="contenido" id="contenido">${cuerpo}</main>
    </div>
    <nav class="barra-movil" aria-label="Secciones">
      ${movil.map((s) => html`<a href="#${s.ruta}" ${activo(s, ruta) ? raw('aria-current="page"') : ''}>${icono(s.nav.icono)}${s.nav.corta || s.nav.etiqueta}</a>`)}
      <button type="button" data-accion="mas" aria-expanded="false" ${restoActivo ? raw('aria-current="page"') : ''}>${icono('mas')}Más</button>
    </nav>
    <div class="hoja-mas oculto" id="hoja-mas">
      ${resto.map((s) => html`<a href="#${s.ruta}">${icono(s.nav.icono)}${s.nav.etiqueta}</a>`)}
      <button type="button" data-accion="salir">${icono('salir')}Salir</button>
    </div>
  </div>`;
}

function enlazarShell() {
  raiz.querySelectorAll('[data-accion="salir"]').forEach((b) =>
    b.addEventListener('click', async () => {
      await cerrarSesion();
      pantallaLogin();
    })
  );
  const mas = raiz.querySelector('[data-accion="mas"]');
  const hoja = document.getElementById('hoja-mas');
  mas?.addEventListener('click', (e) => {
    e.stopPropagation();
    const abierta = hoja.classList.toggle('oculto') === false;
    mas.setAttribute('aria-expanded', String(abierta));
  });
  document.addEventListener('click', (e) => {
    if (hoja && !hoja.contains(e.target)) { hoja.classList.add('oculto'); mas?.setAttribute('aria-expanded', 'false'); }
  }, { once: true });
}

// ── Enrutador ──
async function rutear() {
  const { ruta, query } = leerHash();
  const encontrado = buscar(ruta) || buscar('/');
  const { seccion, params } = encontrado;
  const ctx = { params, query, ruta, ir, refrescar: () => rutear() };

  if (seccion.publica) {
    raiz.innerHTML = String(html`<div class="cargando">Cargando…</div>`);
    try {
      raiz.innerHTML = String(await seccion.render(ctx));
      seccion.montar?.(raiz, ctx);
    } catch (e) { pantallaError(e.message); }
    return;
  }

  if (ruta === '/activar') return pantallaLogin({ modo: 'codigo' });
  if (!sesion.token) return pantallaLogin();
  if (!estado.cargado) {
    pantallaCarga();
    try { await cargar(); } catch (e) {
      if (e instanceof ErrorApi && e.status === 503) return pantallaLogin({ configurado: false });
      if (e instanceof ErrorApi && e.status === 401) return pantallaLogin({ mensaje: 'Tu sesión venció. Volvé a entrar.' });
      return pantallaError(e.message);
    }
  }

  let cuerpo;
  if (seccion.soloCapitan && !esCapitan()) {
    cuerpo = html`<div class="vacio"><p>Esta parte es solo para el capitán.</p><a class="btn sec" href="#/">Ir al inicio</a></div>`;
  } else {
    try { cuerpo = await seccion.render(ctx); } catch (e) {
      console.error(e);
      cuerpo = html`<div class="vacio"><p>Algo falló al mostrar esta sección: ${e.message}</p></div>`;
    }
  }
  raiz.innerHTML = String(shell({ seccion, ctx, cuerpo }));
  enlazarShell();
  if (!(seccion.soloCapitan && !esCapitan())) seccion.montar?.(document.getElementById('contenido'), ctx);
  cargarFotos(document.getElementById('contenido'));
  if (ruta !== rutaAnterior) {
    window.scrollTo(0, 0);
    if (rutaAnterior) document.querySelector('.banda h1')?.focus?.();
  }
  rutaAnterior = ruta;
}

// Al volver a la pestaña, refresca datos (útil durante una fecha del torneo).
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !estado.cargado) return;
  if (Date.now() - ultimaCarga < 60_000) return;
  const { ruta } = leerHash();
  const s = buscar(ruta)?.seccion;
  if (s?.formulario || document.querySelector('form[data-sucio="1"]')) return;
  try { await cargar(); rutear(); } catch { /* sin red: se reintenta luego */ }
});

window.addEventListener('antartida:sesion-vencida', () => {
  estado.cargado = false;
  pantallaLogin({ mensaje: 'Tu sesión venció o se cerró. Volvé a entrar.' });
});

window.addEventListener('hashchange', rutear);

(async function arrancar() {
  pantallaCarga();
  let info;
  try { info = await detectarModo(); } catch (e) { return pantallaError(e.message); }
  configuradoSitio = info.configurado;
  if (!info.configurado && !leerHash().ruta.startsWith('/tabla')) return pantallaLogin({ configurado: false });
  rutear();
})();

export { avisar };
