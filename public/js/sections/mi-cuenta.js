// Mi cuenta: usuario (DNI), cambio de contraseña y cierre de sesión.
import { html, icono, avisar, conBoton, formatoDni } from '../ui.js';
import { sesion, jugador, tieneCuenta, esCapitan, cambiarClave } from '../datos.js';

export default {
  ruta: '/mi-cuenta',
  titulo: 'Mi cuenta',
  subtitulo: () => (tieneCuenta() ? 'Tu usuario y tu contraseña' : 'Cómo entraste al sitio'),
  nav: { etiqueta: 'Mi cuenta', icono: 'candado', orden: 75, movil: false },
  formulario: true,

  render() {
    if (!tieneCuenta()) {
      const llave = sesion.tipo === 'capitan';
      return html`<section class="panel pad seccion">
        <h2 style="margin-bottom:8px">${llave ? 'Entraste con la llave del capitán' : 'Entraste con la clave del equipo'}</h2>
        <p class="muted">${llave
          ? 'Sirve para administrar y como llave de emergencia. Si también jugás, generá tu código en Capitán → Accesos, activalo con tu DNI y marcate como capitán: vas a entrar con tu DNI y tener los mismos permisos.'
          : 'Con la clave compartida no tenés datos propios privados. Pedile al capitán tu código para activar tu cuenta: tu usuario va a ser tu DNI.'}</p>
        <div class="acciones">
          ${llave && esCapitan() ? html`<a class="btn" href="#/capitan?tab=accesos">${icono('candado')}Ir a Accesos</a>` : ''}
          <a class="btn ${llave ? 'sec' : ''}" href="#/activar">Tengo un código</a>
          <button class="btn sec" type="button" data-accion="salir">${icono('salir')}Salir</button>
        </div>
      </section>`;
    }
    const j = jugador(sesion.yo);
    return html`
      <section class="panel pad seccion">
        <dl class="ficha-datos ficha-contacto" style="margin-bottom:14px">
          <div><dt>Usuario (tu DNI)</dt><dd>${j?.dni ? formatoDni(j.dni) : '—'}</dd></div>
          <div><dt>Permisos</dt><dd>${esCapitan() ? 'Capitán' : 'Jugador'}</dd></div>
        </dl>
        <p class="muted chico" style="margin:0">Si cambiás el DNI en tu ficha, ese pasa a ser tu usuario.</p>
      </section>

      <form class="panel pad seccion" id="form-clave" novalidate>
        <h2 style="margin-bottom:14px">Cambiar contraseña</h2>
        <div class="campo"><label for="actual">Contraseña actual</label><input type="password" id="actual" name="actual" autocomplete="current-password" required></div>
        <div class="fila-campos dos">
          <div class="campo"><label for="nueva">Contraseña nueva</label><input type="password" id="nueva" name="nueva" autocomplete="new-password" minlength="6" required><span class="ayuda">Al menos 6 caracteres.</span></div>
          <div class="campo"><label for="nueva2">Repetila</label><input type="password" id="nueva2" name="nueva2" autocomplete="new-password" required></div>
        </div>
        <p class="muted chico">Al cambiarla se cierra tu sesión en los otros dispositivos.</p>
        <button class="btn" type="submit">Cambiar contraseña</button>
      </form>

      <section class="seccion acciones">
        <a class="btn sec" href="#/mi-ficha">${icono('ficha')}Mi ficha</a>
        <button class="btn sec" type="button" data-accion="salir">${icono('salir')}Salir de este dispositivo</button>
      </section>`;
  },

  montar(raiz) {
    const form = raiz.querySelector('#form-clave');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.actual.value || !form.nueva.value) return avisar('Completá la contraseña actual y la nueva.', 'error');
      if (form.nueva.value.length < 6) return avisar('La contraseña nueva tiene que tener al menos 6 caracteres.', 'error');
      if (form.nueva.value !== form.nueva2.value) return avisar('Las dos contraseñas nuevas no coinciden.', 'error');
      try {
        await conBoton(form.querySelector('button[type=submit]'), () => cambiarClave(form.actual.value, form.nueva.value));
        form.reset();
        avisar('Contraseña cambiada.');
      } catch (ex) { avisar(ex.message, 'error'); }
    });
  },
};
