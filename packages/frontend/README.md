# Código a voluntad — frontend

Interfaz React con navegación para visitantes, colaboradores y organizaciones. El catálogo público `/proyectos`, el detalle `/proyectos/:id`, su pestaña `/proyectos/:id/avance`, Comunidad `/comunidad`, el detalle de persona `/comunidad/:id`, Mis proyectos `/mis-proyectos` y el alta `/proyectos/nuevo` consultan la API Express. El ingreso y los circuitos de gestión pendientes conservan sus mocks; las invitaciones de Comunidad están deshabilitadas.

## Ejecución

Desde la raíz del repositorio:

```bash
npm ci
npm run start:frontend
```

Abrir http://localhost:3000. La aplicación empieza como visitante. **Ingresar** inicia la cuenta configurada en el código; **Cerrar sesión** vuelve al recorrido público. No hay selector de cuentas en la interfaz.

Para ver proyectos reales, el backend debe estar disponible y conectado a MongoDB. El frontend consulta `http://localhost:8000/api` de forma predeterminada. Para cambiar esa base, copiar `packages/frontend/.env.example` a `packages/frontend/.env.local`, ajustar `REACT_APP_API_URL` y reiniciar CRA. Es una URL pública incorporada al build; no colocar credenciales en ella.

El catálogo usa `GET /api/proyectos`, conserva búsqueda textual y filtro de búsqueda abierta sobre la respuesta cargada, y muestra carga, lista vacía, errores y reintento. Un error de red/HTTP no se reemplaza por datos mock. No hace falta iniciar sesión ni ejecutar semillas para consultar el listado; una base sin proyectos produce un catálogo vacío.

## Ejecución con Docker Compose

Desde la raíz, para construir y levantar únicamente el frontend:

```bash
docker compose up -d --build --no-deps frontend
```

Abrir http://localhost:3000. Docker instala las dependencias dentro de la imagen; no hace falta ejecutar `npm ci` en la computadora. El servicio usa Node 24 y el servidor de desarrollo de CRA, y corre con el usuario `node`.

Las carpetas `src` y `public` se comparten con el contenedor en modo de solo lectura: editás desde tu computadora y CRA detecta los cambios mediante su mecanismo habitual, sin sondeo forzado. Las dependencias y la caché quedan dentro del contenedor, sin mezclarse con `node_modules` del host. Si cambian `package.json` o `package-lock.json`, reconstruir la imagen con el comando anterior.

El puerto publicado es local a la computadora y se puede cambiar sin editar Compose:

```bash
FRONTEND_PORT=3001 docker compose up -d --no-deps frontend
```

Para levantar frontend, backend y Mongo juntos, configurar previamente el `.env` raíz según `.env.example` (incluido un `SERVER_PORT` disponible y distinto del puerto frontend) y ejecutar:

```bash
docker compose up -d --build
```

El proceso frontend puede arrancar por separado, pero su catálogo necesita el backend para obtener datos. Compose pasa `REACT_APP_API_URL` al frontend: si no está definida en el entorno o `.env` raíz, utiliza `http://localhost:${SERVER_PORT:-8000}/api`. La URL debe ser accesible desde el navegador; el nombre interno `backend` de Docker no sirve como dirección pública. Al cambiar esta variable, recrear el servicio frontend. No se agrega proxy, polling ni dependencia de arranque entre frontend y backend.

Para consultar estado y logs, o detener únicamente el frontend:

```bash
docker compose ps frontend
docker compose logs -f frontend
docker compose stop frontend
```

Esta imagen es para desarrollo; no constituye una imagen de producción del frontend. El Dockerfile y la configuración de ejecución del backend permanecen sin cambios.

## Cambiar el tipo de la cuenta

Editar únicamente esta constante en `src/services/auth.js` y recargar el navegador:

```js
export const TIPO_CUENTA_MOCK = "colectivo";
```

Valores disponibles:

| Valor            | Cuenta utilizada | Navegación                                                                 |
| ---------------- | ---------------- | -------------------------------------------------------------------------- |
| `"colectivo"`    | Colectivo Sur    | Mis proyectos, solicitudes recibidas, mensajes enviados y mi colectivo. |
| `"colaboradora"` | Ada García       | Mis postulaciones, mensajes recibidos y mi perfil.                         |

El servicio resuelve el ID y el nombre coherentes con el tipo elegido. Se trata de una sola respuesta de ingreso mockeada; las demás personas y organizaciones permanecen como datos del catálogo.

La sesión activa se recuerda en `sessionStorage` mediante `cav.session`. Al recargar se recupera la identidad configurada actualmente en el código. Los registros y operaciones se reinician al recargar, incluidos los perfiles creados desde Registro. El registro permite usar el perfil recién creado durante esa sesión; el botón de ingreso siempre vuelve a la cuenta configurada.

## Pantallas y datos

Los visitantes exploran proyectos y comunidad y pueden registrarse. Las cuentas iniciadas tienen su menú según el tipo. El detalle de proyectos es público. El colectivo propietario dispone de edición básica; visitantes, personas colaboradoras y otros colectivos conservan la lectura.

El catálogo, el detalle, Avance y resultados, Comunidad, el detalle de persona, Mis proyectos y el alta de proyectos con perfiles iniciales están conectados. Registro, edición del perfil/colectivo y contactos/cuentas, acciones de postulaciones, revisiones, bajas y mensajes todavía operan en memoria. Los mensajes no contactan proveedores externos. El detalle usa `GET /api/proyectos/:id`, sin fallback al mock ni consultas privadas. El propietario puede actualizar título, descripción y ambos enlaces mediante `PATCH /api/proyectos/:id`; el formulario envía únicamente los campos modificados y recarga el detalle al guardar. Las acciones de editar/agregar/eliminar perfiles, postularse, revisar solicitudes, cerrar y darse de baja no se ofrecen en esta vista. El filtro de proyectos compatibles de la colaboradora se indica como disponible próximamente para no mezclar el catálogo real con datos mock.

La consulta individual reutiliza el DTO base del catálogo y agrega `hitos` (id, fecha, descripción y porcentaje de concreción) y `porcentajeAvance`. Cada hito es una actualización histórica del porcentaje acumulado del proyecto. El avance actual corresponde al hito de fecha más reciente; a igual fecha prevalece el último incorporado. No se suman ni promedian porcentajes, pueden disminuir y cerrar no establece 100%. Sin hitos se muestra «Sin avances registrados» y se omite la barra; un cero registrado sí se muestra. El historial llega ordenado por fecha ascendente. No hay alta/edición de hitos por HTTP en este incremento.

Las participaciones aceptadas se muestran por rol. Las anónimas ocultan su identidad; las públicas muestran una referencia abreviada porque el DTO no incluye nombres. No se consulta información personal adicional ni se enlaza esa referencia a Comunidad. Esas referencias del proyecto conservan su presentación actual. El catálogo mantiene su contrato previo sin cargar el historial de cada proyecto. Los enlaces actuales al código fuente y sistema se muestran en ambas pestañas.

La respuesta backend conserva `colectivo` como nombre y agrega `colectivoId` como identificador del propietario. El contador de tarjetas suma participaciones aceptadas por rol, incluidas anónimas; no cuenta personas únicas.

La bandeja personal incluye todos los estados y las postulaciones anónimas propias. Las vistas públicas ocultan la identidad de participaciones anónimas. Para conectar la bandeja privada real habrá que ampliar el contrato actual del backend, que solo lista las aceptadas públicas.

## Organización e integración futura

- `src/App.js`: rutas y restricciones de navegación.
- `src/components/`: layout y controles compartidos.
- `src/pages/`: pantallas, formularios y acceso a la cuenta.
- `src/hooks/useActor.js`: identidad compartida, estado de sesión y comprobación de pertenencia.
- `src/hooks/useResource.js`: carga, errores, acciones y recarga.
- `src/services/auth.js`: respuesta de ingreso mockeada. Aquí se conectará el ingreso real cuando se acuerde su contrato.
- `src/services/mockData.js`: datos iniciales de proyectos, personas, organizaciones y bandejas.
- `src/services/api.js`: operaciones locales que se reemplazarán por llamadas HTTP.
- `src/services/http.js`: cliente compartido con Axios, base configurable, errores HTTP/JSON y cancelación mediante signal.
- `src/components/ProjectEditForm.js`: borrador, validación visual, cancelación y envío de edición básica del proyecto.
- `src/services/proyectos.js`: lecturas HTTP del catálogo/detalle, proyectos por colectivo, personas compatibles y actualización básica; separado del servicio mock de otras pantallas.
- `src/App.css` y `src/index.css`: estilos y adaptación a pantallas pequeñas.

La autenticación real sigue pendiente. El contexto deberá recuperar una sesión verificada desde el servidor en lugar de confiar en la marca local. Las restricciones de interfaz deberán acompañarse con autorización en el backend.

Para compilar:

```bash
npm run build --workspace=frontend
```

Para ejecutar las pruebas sin watch:

```bash
CI=true npm test --workspace=frontend -- --watchAll=false --runInBand
```

Las pruebas del cliente HTTP y catálogo controlan las respuestas de Axios y verifican errores, cancelación, tarjetas, filtros, detalle, historial y reintentos; no requieren MongoDB ni envían a proveedores. Las otras suites conservan sus recorridos mock. App.test.js verifica la redirección inicial y navegación actuales.

El cliente conserva la interfaz `request(path, { body, headers, signal, ...options })`: Axios serializa el body y recibe la señal de AbortController. Las cancelaciones se normalizan como AbortError. No incorpora autenticación, timeout ni reintentos automáticos. La vista de avance consume los objetos `hitos` del backend. Los datos mock de otras pantallas conservan ejemplos en memoria y no se usan como respaldo del detalle.


## Edición básica del proyecto

El botón **Editar proyecto** aparece cuando el actor es colectivo y su ID coincide con `project.colectivoId`, independientemente de entrar desde Explorar o Mis proyectos. Se editan título (mínimo 3 caracteres), descripción (mínimo 10) y enlaces HTTP(S) al código y sistema. Los valores se recortan y los campos omitidos conservan su valor. El servidor rechaza body vacío o campos fuera de alcance, como propietario, estado, fechas, búsqueda, perfiles e hitos. La escritura Mongo usa $set solo sobre los campos suministrados, sin upsert ni reemplazo del agregado. Los proyectos cerrados admiten estas correcciones de texto/enlaces sin reabrirse.

Para pruebas, el servicio envía `X-Colectivo-Id` con el UUID del actor mock; el backend valida el formato y la pertenencia (400 si falta/es inválido, 403 si es ajeno, 404 si no existe el proyecto). **Este header es declarativo y no autentica al solicitante**: al incorporar AUTH, la identidad deberá obtenerse de la sesión/token verificados en el servidor. No se implementaron credenciales ni un mecanismo de autenticación adicional.

El formulario permite cancelar sin guardar, conserva el borrador ante errores, muestra mensajes por campo y bloquea envíos simultáneos. El éxito recarga el detalle real. Mis proyectos obtiene el listado del colectivo desde Mongo mediante el GET existente; al abrir una tarjeta se consulta el detalle real y al regresar se vuelve a leer el listado. El catálogo público se obtiene nuevamente desde la API al volver a esa vista. Hitos y edición de perfiles quedan fuera de este incremento.

Si el backend corre en Docker, reconstruir y recrear ese servicio para cargar el nuevo PATCH; el código del frontend se comparte por volumen. No se requieren cambios de dependencias ni migración de datos.


## Comunidad y detalle de persona

`/comunidad` consulta `GET /api/colaboradores` para visitantes, colectivos y personas colaboradoras. Nombre/presentación y habilidad se filtran localmente. Las tarjetas incluyen identidad pública, presentación, pronombres, habilidades y aceptación de mensajería; no incluyen contactos. No hay fallback a personas de ejemplo ante fallos del servidor.

Solo el colectivo dispone de selección de proyecto propio y perfil. El selector usa `GET /api/colectivos/:colectivoId/proyectos`; después se consulta `GET /api/proyectos/:id/perfiles/:perfilId/colaboradores-compatibles`. El servidor exige todas las habilidades requeridas, sin puntuación ni condición de mensajería o búsqueda abierta. Los parámetros de URL se verifican contra proyectos propios y sus perfiles antes de consultar. Las selecciones inválidas pueden limpiarse; se muestran vacíos, carga, errores y reintento. Las lecturas propagan cancelación y descartan respuestas anteriores.

Las tarjetas abren `/comunidad/:id` con `GET /api/colaboradores/:id`. El colectivo consulta además `GET /api/colectivos/:colectivoId/postulaciones`; solo una ACEPTADA vigente de esa persona habilita sus contactos, incluso si es anónima. Otra aceptación mantiene acceso. Un error no provoca consultas alternativas a medios ajenos. La persona ve el acceso a administrar sus propios contactos en Mi perfil, que sigue mock.

Se separó PersonDetailPage y se agregaron servicios por recurso reutilizando http.js y useResource. Las invitaciones están deshabilitadas y se informa su disponibilidad futura; Comunidad no envía notificaciones ni contacta proveedores. AUTH sigue pendiente: el ID del colectivo viene del actor mock y no acredita identidad. Mensajes sigue usando su fuente local. Mis proyectos también consume la consulta por colectivo incorporada para Comunidad. Para servir la nueva ruta con backend Docker se necesita reconstruir ese servicio; este incremento no inicia ni recrea infraestructura.


## Mis proyectos

`/mis-proyectos` usa `proyectosService.listarPorColectivo(actor.id, signal)` y `GET /api/colectivos/:colectivoId/proyectos`. Reutiliza la operación implementada para Comunidad y ProyectoDTO, sin endpoints, DTOs ni cambios backend nuevos. El catálogo `/proyectos` conserva GET /api/proyectos.

Las tarjetas muestran datos persistidos del colectivo, incluidos proyectos cerrados. La búsqueda por texto/habilidad y el filtro de búsqueda abierta se aplican localmente sin nuevas peticiones. Se mantienen las participaciones aceptadas por rol, incluidas anónimas, la navegación al detalle real y los accesos de creación tal como estaban, sin avisos ni bloqueos adicionales. Este incremento conecta únicamente el listado; no cambia el formulario de alta.

useResource conserva carga/error/reintento, propaga signal y descarta respuestas anteriores al cambiar de colectivo. No se usa el catálogo general ni se recurre a ejemplos ante errores. El ID proviene del actor mock mientras se integra AUTH. La ruta de UI mantiene su restricción para colectivos, que no sustituye autorización por identidad verificada en servidor.


## Crear proyecto

`/proyectos/nuevo` envía `POST /api/proyectos` mediante el servicio de proyectos y el cliente Axios compartido. El propietario se toma de `actor.id` para un actor colectivo y el backend verifica que ese colectivo exista. La respuesta 201 incluye el ID real y navega a su detalle; el proyecto aparece después en los listados reales. AUTH continúa pendiente y el ID declarado no acredita identidad.

Título, descripción y fecha límite siguen siendo obligatorios. Código fuente y sistema son opcionales al crear: inputs vacíos se envían como null y se persisten así. Si se completan, deben ser URLs HTTP(S). Se permite publicar sin perfiles. Si se agregan, cada uno requiere nombre, descripción, horas positivas enteras, frecuencia, al menos una modalidad y habilidades requeridas. Cupo vacío se transforma en null y habilidades opcionales vacías en []. Las fechas locales se convierten a ISO; búsqueda y fecha límite conservan sus reglas independientes.

La página carga una sola vez GET /api/habilidades y pasa el catálogo a los formularios de roles; no ofrece opciones del mock. Una falla permite reintentar y no impide crear un proyecto sin perfiles. Se mantiene el borrador ante errores y se muestran los errores por campo/rol del servidor. Durante el envío se bloquean campos, cambios de perfiles y Cancelar; una respuesta tardía tras navegar no redirige a otra vista. No se hacen reintentos automáticos del POST.

Un proyecto sin enlaces puede editar título/descripción sin completarlos; también se pueden agregar enlaces después. El PATCH conserva su contrato: no se agregó la eliminación de un enlace existente mediante null o string vacío. El detalle muestra los enlaces ausentes como no disponibles.

Se cargaron Node.js (código node.js) y Accesibilidad (accesibilidad) mediante POST /api/habilidades con autorización del usuario. No se cambiaron los seeds: una instalación nueva refleja las habilidades que tenga realmente en su base. El catálogo básico automático conserva sus cuatro habilidades originales.
