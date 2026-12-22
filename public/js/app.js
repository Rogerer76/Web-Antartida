// Arranque, sesión, navegación y enrutador.
import secciones from './sections/index.js';
import { html, raw, icono, escudo, marcaChica, facetas, avisar } from './ui.js';
import { sesion, estado, detectarModo, ingresar, cargarTodo, cerrarSesion, esCapitan, ErrorApi, cargarFotos } from './datos.js';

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

function pantallaLogin({ configurado = true, mensaje = '' } = {}) {
  document.title = 'Ingresar · Antártida';
  raiz.innerHTML = String(html`<div class="login">${facetas()}<div class="caja">
    <div class="escudo">${escudo()}</div>
    <form id="form-login" novalidate>
      <h1>Hola, equipo</h1>
      ${configurado
        ? html`<p class="muted chico">Ingresá la clave que compartió el capitán. Si sos el capitán, usá la tuya.</p>
          <div class="campo"><label for="clave">Clave</label>
            <input type="password" id="clave" name="clave" autocomplete="current-password" required></div>
          <p class="error" id="error-login" role="alert">${mensaje}</p>
          <button class="btn" style="width:100%" type="submit">Entrar</button>`
        : html`<p class="muted chico">Falta un paso de configuración: en Netlify, cargá las variables de entorno
            <strong>CLAVE_EQUIPO</strong> y <strong>CLAVE_CAPITAN</strong> y volvé a publicar el sitio. Está explicado en el README.</p>`}
      <p class="chico" style="margin-top:16px"><a href="#/tabla">Ver la tabla del torneo sin clave</a></p>
    </form></div></div>`);
  const form = document.getElementById('form-login');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const clave = form.clave.value.trim();
    const err = document.getElementById('error-login');
    if (!clave) { err.textContent = 'Escribí la clave.'; return; }
    const b = form.querySelector('button[type=submit]');
    b.disabled = true;
    try {
      await ingresar(clave);
      await cargar();
      rutaAnterior = '';
      rutear();
    } catch (ex) {
      err.textContent = ex.message;
      b.disabled = false;
    }
  });
  form?.clave?.focus();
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
      <div class="pie">${esCapitan() ? 'Entraste como capitán.' : 'Entraste como jugador.'}<br><button type="button" data-accion="salir">Salir</button></div>
    </nav>
    <div class="principal">
      ${sesion.modo === 'demo'
        ? html`<div class="aviso-demo" role="note"><strong>Modo demo.</strong> Los datos son de ejemplo y se guardan solo en este navegador. Al publicar en Netlify se usa la base del equipo.</div>`
        : ''}
      <header class="banda ${seccion.bandaGrande ? 'grande' : ''}">${facetas()}
        <div class="banda-int">
          ${volver ? html`<a class="volver" href="${volver.href}">${icono('volver')}${volver.texto}</a>` : ''}
          <h1 tabindex="-1">${titulo}</h1>
          ${sub ? html`<p class="sub">${sub}</p>` : ''}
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
    b.addEventListener('click', () => {
      cerrarSesion();
      estado.cargado = false;
      if (sesion.modo === 'demo') location.reload(); else pantallaLogin();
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

  if (!sesion.clave) return pantallaLogin({ configurado: true });
  if (!estado.cargado) {
    pantallaCarga();
    try { await cargar(); } catch (e) {
      if (e instanceof ErrorApi && e.status === 401) return pantallaLogin({ mensaje: 'La clave cambió. Ingresala de nuevo.' });
      if (e instanceof ErrorApi && e.status === 503) return pantallaLogin({ configurado: false });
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
  pantallaLogin({ mensaje: 'Tu sesión venció o la clave cambió. Ingresala de nuevo.' });
});

window.addEventListener('hashchange', rutear);

(async function arrancar() {
  pantallaCarga();
  let info;
  try { info = await detectarModo(); } catch (e) { return pantallaError(e.message); }
  if (!info.configurado && !leerHash().ruta.startsWith('/tabla')) return pantallaLogin({ configurado: false });
  rutear();
})();

export { avisar };
