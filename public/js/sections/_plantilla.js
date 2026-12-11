// Plantilla para una sección nueva. Copiá este archivo, cambiale el nombre y
// registralo en sections/index.js.
import { html } from '../ui.js';
import { estado } from '../datos.js';

export default {
  ruta: '/mi-seccion',                 // dirección: #/mi-seccion  (acepta parámetros: '/cosa/:id')
  titulo: 'Mi sección',                // texto (o función ctx => texto) de la banda superior
  subtitulo: 'Una línea que explica para qué sirve',
  // nav: aparece en el menú. Sacalo si es una pantalla interna.
  nav: { etiqueta: 'Mi sección', icono: 'ficha', orden: 60, movil: false },
  // soloCapitan: true,                // visible solo con la clave del capitán
  // formulario: true,                 // no refrescar datos solos mientras se edita

  // Devuelve el HTML. Usá html`` para que todo lo interpolado se escape.
  render(ctx) {
    return html`<section class="seccion">
      <p>Hay ${estado.jugadores.length} jugadores en el plantel.</p>
    </section>`;
  },

  // Opcional: engancha eventos una vez que el HTML está en pantalla.
  montar(raiz, ctx) {},
};
