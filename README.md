# Antártida · sitio del equipo de tenis

Sitio para el equipo: fichas de jugadores (encuesta editable), partidos amistosos, torneos con tabla de posiciones en vivo y estadísticas. Se publica en **Netlify** y guarda los datos en **Netlify Blobs**, sin servicios externos ni costo extra.

## Qué tiene

| Sección | Para qué sirve |
|---|---|
| **Inicio** | Cuenta regresiva al próximo torneo, botón para escribirle al capitán por WhatsApp, último resultado del torneo, próxima fecha, tabla, cumpleaños del mes y últimos partidos. |
| **Partidos** | Cada jugador carga sus amistosos (pareja, rivales, sets, W.O.). Filtros por jugador, año, modalidad y tipo. |
| **Torneos** | Tabla de posiciones, fixture por fecha y la carga de cada serie (los 5 partidos: C1, C2, M1, M2 y Damas). Sirve también para torneos de años anteriores. |
| **Plantel** | Tarjetas de cada jugador. La ficha muestra sus respuestas de la encuesta y sus números: ganados y perdidos, racha, con qué compañero gana más, rendimiento por modalidad y rivales frecuentes. |
| **Estadísticas** | Ranking del equipo, parejas más ganadoras y más efectivas, con filtros. |
| **Mi ficha** | Datos básicos (foto, nombre, apodo, nacimiento, celular, DNI y Nº de socio GEBA) y la encuesta. Cada uno elige su nombre (o se suma como nuevo) y responde. |
| **Capitán** | Torneos (crear, generar el fixture todos contra todos, puntos), equipos de la categoría, editor de la encuesta, plantel (altas, activo/inactivo, planilla de inscripción), accesos (códigos, co-capitanes, clave del equipo), datos del equipo, links para compartir y respaldo. |
| **Mi cuenta** | Usuario (DNI) y cambio de contraseña. |
| **Tabla pública** (`/#/tabla`) | La tabla y los resultados, sin clave, para compartir con los otros equipos. |

## Acceso

Cada jugador tiene su propia cuenta: **el usuario es su DNI** y la contraseña la elige él.

1. En **Capitán → Accesos** tocás **Generar código** al lado de cada jugador. Aparece un código de un solo uso (vence en 14 días) y un mensaje listo para copiar y mandar por WhatsApp, con el link `/#/activar`.
2. El jugador entra a ese link, escribe el código, su DNI y elige una contraseña (mínimo 6 caracteres). Si el capitán ya había cargado su DNI, tiene que coincidir; si no, queda cargado en ese momento.
3. Después entra siempre con DNI y contraseña. Con “Recordarme” queda conectado en ese dispositivo por 6 meses.
4. **Se olvidó la contraseña**: le generás un código nuevo. **Dejó el equipo**: “Quitar acceso” cierra su sesión en todos sus dispositivos.
5. **Co-capitanes**: marcando “Capitán” en Accesos, esa persona entra con su DNI y tiene los permisos de capitán. Hacelo también con tu propia cuenta: generá tu código, activalo y marcate como capitán.

Desde **Mi cuenta** cada uno ve su usuario y cambia su contraseña (eso cierra su sesión en los otros dispositivos). Las contraseñas se guardan cifradas (PBKDF2) y después de 6 intentos fallidos con un mismo DNI el ingreso se bloquea 15 minutos.

Con cuenta propia, cada jugador edita solo su ficha (el capitán, todas) y los partidos quedan firmados por quien los cargó.

### Variables de entorno

- **`CLAVE_CAPITAN`** (obligatoria): la llave del capitán. Sirve para la primera vez y como llave de emergencia (por ejemplo, si te olvidás tu contraseña). Se usa desde **Clave general** en la pantalla de ingreso.
- **`CLAVE_EQUIPO`** (opcional): la clave compartida de antes. Mientras esté activa, quien la tenga entra sin cuenta propia y no ve datos privados de nadie. Sirve para la transición: cuando todos hayan activado su cuenta, apagala desde **Capitán → Accesos** (no hace falta tocar Netlify). Si borrás la variable, deja de existir.

Usá claves largas (una frase corta funciona bien). Si cambiás `CLAVE_CAPITAN` en Netlify y volvés a publicar, las sesiones abiertas con la llave anterior se cierran; las cuentas de los jugadores no se tocan.

## Cuenta regresiva y WhatsApp del capitán

En **Capitán → Ajustes y links**:

- **Cuenta regresiva del Inicio**: nombre y fecha de inicio del próximo torneo. Viene cargada con el Torneo interno 2027 (sábado 7 de agosto). Muestra semanas y días; en las últimas dos semanas, días. Con la fecha vacía se oculta.
- **Botón “Escribile al capitán”**: tu número de WhatsApp con código de país y de área (por ejemplo +54 11 5578-1151; el sitio le agrega el 9 de los celulares argentinos). Abre WhatsApp con un saludo ya escrito y el nombre de quien escribe. El número se guarda en la base del sitio, no en el código: no queda a la vista en GitHub, y solo lo ve quien entra al sitio (no aparece en la tabla pública).

## Datos personales y fotos

- **Celular**: lo ve todo el equipo.
- **DNI y Nº de socio GEBA**: los ven el capitán y el propio jugador (con su cuenta). El resto del equipo solo sabe si están cargados. El servidor no se los manda a nadie más.
- **Planilla de inscripción**: en **Capitán → Plantel → Descargar planilla** sale un archivo (CSV, abre en Excel o Google Sheets) con apellido, nombre, DNI, Nº de socio, celular, fecha de nacimiento y categoría de los jugadores activos.
- **Tipos de respuesta especiales**: *Tabla* (columnas y renglones; en cada casilla, texto libre, un jugador del plantel o un equipo de la categoría) y *Ranking* (posiciones 1º, 2º, 3º… para ordenar los equipos de la categoría o los jugadores del plantel). Los equipos se cargan en **Capitán → Equipos**. En un ranking, y en las tablas con jugadores o equipos, lo que ya se eligió en una casilla deja de ofrecerse en las demás, así nadie repite un nombre por error. El texto de cada pregunta acepta varios renglones: el primero es el título y los que empiezan con “1.” o “-” se ven como lista.
- **Preguntas de la encuesta**: al crear o editar una pregunta elegís quién ve las respuestas:
  - *Todo el equipo*.
  - *Solo vos, la responde el jugador*: la ven el capitán y el propio jugador. Aparece en la sección **“Solo para vos”** de la ficha (para el capitán) y en **“Tus respuestas privadas”** (para el jugador).
  - *Solo vos, la completás vos*: notas del capitán sobre cada jugador. Los jugadores no ven ni la pregunta.
- **Clave compartida**: quien entra con ella no tiene identidad propia, así que no ve nada privado (ni lo suyo). Por eso conviene que todos activen su cuenta.
- **Fotos**: el navegador las recorta cuadradas y las achica antes de subirlas (quedan en unos 40 a 80 KB). Se guardan en Netlify Blobs, aparte de las fichas, y solo se ven entrando al sitio. No van en el respaldo.

## Publicarlo en Netlify (una sola vez)

### Opción recomendada: GitHub + Netlify

Así, cada cambio que subas al repositorio se publica solo. Es la mejor forma de ir sumando secciones.

1. Creá un repositorio en GitHub (puede ser privado) y subí esta carpeta tal cual.
2. En Netlify: **Add new project → Import an existing project → GitHub** y elegí el repositorio. Netlify lee `netlify.toml` y completa la configuración solo (carpeta `public`, funciones en `netlify/functions`). Tocá **Deploy**.
3. En **Project configuration → Environment variables**, agregá `CLAVE_CAPITAN` (y, si querés una clave compartida para la transición, `CLAVE_EQUIPO`).
4. Volvé a publicar para que tome las claves: en **Deploys**, **Trigger deploy**.
5. Entrá al sitio con **Clave general** y tu `CLAVE_CAPITAN`. Después, en **Capitán → Accesos**, generá tu propio código y los de cada jugador.

### Opción sin GitHub: Netlify CLI

Necesitás Node 20 o más nuevo.

```bash
npm install
npx netlify login
npx netlify deploy --prod       # la primera vez te pregunta si crear un proyecto nuevo
npx netlify env:set CLAVE_EQUIPO "la-clave-del-equipo"
npx netlify env:set CLAVE_CAPITAN "tu-clave-de-capitan"
npx netlify deploy --prod       # otra vez, para que tome las claves
```

> Arrastrar la carpeta a Netlify Drop publica las páginas, pero puede no publicar la función `/api`. Si lo probás así, revisá en el panel del proyecto, en la parte de funciones, que aparezca `api`. Si no aparece, usá una de las dos opciones de arriba.

### Cómo saber si quedó bien

- Si al abrir el sitio ves la franja **“Modo demo”**, la función `/api` no se publicó: los datos se guardan solo en ese navegador.
- Si te pide configurar `CLAVE_CAPITAN`, falta la variable o falta volver a publicar.

## Primeros pasos con el equipo

1. **Capitán → Plantel**: podés cargar a todos de una vez con nombre y si juegan en caballeros o damas, o dejar que se sumen solos desde la encuesta.
2. **Capitán → Encuesta**: ajustá las preguntas. Se pueden agregar, sacar, reordenar, marcar como obligatorias y elegir cuáles se ven en la ficha técnica.
3. **Capitán → Accesos**: generá el código de cada jugador y mandáselo. Al activar su cuenta entra directo a completar su ficha.
4. **Capitán → Torneos → Nuevo torneo**: cargá los equipos (pegando uno por renglón), marcá cuál es el nuestro, definí los puntos y generá el fixture.
5. Para **torneos anteriores**: creá el torneo con estado “Finalizado”, armá las series y cargá los resultados que tengas. Con las series de Antártida alcanza para las estadísticas de los jugadores.

## Cómo se calcula la tabla

- Puntos configurables por torneo: por partido ganado (1 por defecto), por serie ganada, empatada o perdida.
- Desempate: puntos, series ganadas, diferencia de partidos, de sets y de games.
- Una serie cuenta como jugada cuando están cargados todos sus partidos. Los partidos sueltos suman desde que se cargan, así la tabla se mueve en vivo durante la fecha.
- Un tercer set de 10 o más puntos se toma como súper tie-break: vale un set y un game.
- W.O. sin sets cargados se registra como 6-0 6-0.

## Respaldo

Netlify Blobs es durable, pero conviene bajar un respaldo al terminar cada torneo: **Capitán → Respaldo → Descargar respaldo**. Desde ahí también se restaura. El respaldo incluye DNI y números de socio (guardalo en un lugar seguro) y no incluye las fotos.

## Cómo sumar una sección nueva

El sitio no necesita compilación: es HTML, CSS y JavaScript.

1. Copiá `public/js/sections/_plantilla.js` con un nombre nuevo (por ejemplo `public/js/sections/fotos.js`).
2. Cambiale la `ruta`, el `titulo` y lo que devuelve `render()`.
3. Registralo en `public/js/sections/index.js`.
4. Si querés que aparezca en el menú, dejá la propiedad `nav` (con `movil: true` va en la barra de abajo del celular, que admite 4).

Si la sección necesita guardar datos nuevos, el lugar es `public/js/core.js` (la API). Esa misma lógica corre en Netlify y en el modo demo.

## Estructura

```
netlify.toml                    Configuración de Netlify
netlify/functions/api.mjs       Función que atiende /api/* (usa Netlify Blobs)
public/
  index.html
  css/styles.css                Estilos (paleta tomada del escudo)
  assets/                       Escudo en SVG, ícono, foto original y tipografía Saira
  js/core.js                   API: validaciones, claves y guardado con control de concurrencia
  js/datos.js                   Sesión, llamadas a la API y modo demo
  js/stats.js                   Estadísticas, tabla de posiciones y fixture
  js/componentes.js             Piezas compartidas (marcador, tabla, selectores, sets…)
  js/sections/                  Una sección por archivo
tests/                          Pruebas de la API y de los cálculos (npm test)
```

## Probarlo en tu computadora

- **Rápido, sin nada instalado**: abrí `public/index.html` con un servidor local (por ejemplo `npx serve public`). Arranca en modo demo con datos de ejemplo.
- **Con la API real**: `npm install` y después `npx netlify dev`, con un archivo `.env` que tenga `CLAVE_CAPITAN=...` (y opcionalmente `CLAVE_EQUIPO=...`).
- **Pruebas**: `npm test`.

## Ideas para más adelante

Fotos de cada jugador, disponibilidad semanal para armar la lista de cada fecha, convocatoria con confirmación, cruces entre jugadores del equipo (head to head), exportar la tabla como imagen para WhatsApp.
