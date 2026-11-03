# Código a voluntad — frontend

Interfaz React con navegación para visitantes, colaboradores y organizaciones. Los datos y el ingreso están mockeados en el navegador; no requiere backend, MongoDB, Docker ni variables de entorno.

## Ejecución

Desde la raíz del repositorio:

```bash
npm ci
npm run start:frontend
```

Abrir http://localhost:3000. La aplicación empieza como visitante. **Ingresar** inicia la cuenta configurada en el código; **Cerrar sesión** vuelve al recorrido público. No hay selector de cuentas en la interfaz.

## Ejecución con Docker Compose

Desde la raíz, para construir y levantar únicamente el frontend:

```bash
docker compose up -d --build --no-deps frontend
```

Abrir http://localhost:3000. Docker instala las dependencias dentro de la imagen; no hace falta ejecutar `npm ci` en la computadora. El servicio usa Node 24 y el servidor de desarrollo de CRA, y corre con el usuario `node`.

Las carpetas `src` y `public` se montan en modo de solo lectura dentro del contenedor: al editar archivos locales, el frontend recompila y actualiza la página. El sondeo cada segundo ayuda a detectar cambios en Docker Desktop. Las dependencias y la caché permanecen dentro del contenedor, sin mezclarse con `node_modules` del host. Si cambian `package.json` o `package-lock.json`, volver a ejecutar el comando anterior para reconstruir la imagen.

El puerto publicado es local a la computadora y se puede cambiar sin editar Compose:

```bash
FRONTEND_PORT=3001 docker compose up -d --no-deps frontend
```

La conexión de recarga automática usa el puerto del navegador, también cuando se cambia `FRONTEND_PORT`. Un healthcheck comprueba que el servidor frontend responda HTTP.

Para levantar frontend, backend y Mongo juntos, configurar previamente el `.env` raíz según `.env.example` (incluido un `SERVER_PORT` disponible y distinto del puerto frontend) y ejecutar:

```bash
docker compose up -d --build
```

El frontend no depende del arranque del backend para mostrar el mock. Su servidor de desarrollo prepara un proxy `/api` hacia `http://backend:${SERVER_PORT}`, con 8000 como valor de destino si `SERVER_PORT` no está definido o está vacío. Ese valor predeterminado no cambia la configuración existente del backend: para levantar el conjunto hay que completar su puerto en `.env`.

Cuando el equipo reemplace las operaciones locales por llamadas HTTP, puede usar URLs relativas como `/api/proyectos`; el proxy conserva el prefijo `/api`. No se debe usar `http://backend:...` desde el código del navegador, ya que ese nombre pertenece a la red de Compose. El mock de datos y de ingreso sigue activo y no se conecta automáticamente al backend.

Fuera de Docker, el proxy queda deshabilitado salvo que se indique su destino, por ejemplo:

```bash
BACKEND_PROXY_TARGET=http://localhost:8000 npm run start:frontend
```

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

Los visitantes exploran proyectos y comunidad y pueden registrarse. Las cuentas iniciadas tienen su menú según el tipo. Una organización puede consultar cualquier proyecto, pero solo gestiona los propios e invita desde sus búsquedas abiertas.

Los formularios, contactos, cuentas, postulaciones, revisiones, bajas y mensajes operan en memoria. Los mensajes no contactan proveedores externos. La pestaña Avance y resultados usa porcentajes y logros mockeados, y los enlaces de proyectos apuntan a `example.org`.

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
- `src/App.css` y `src/index.css`: estilos y adaptación a pantallas pequeñas.

La autenticación real sigue pendiente. El contexto deberá recuperar una sesión verificada desde el servidor en lugar de confiar en la marca local. Las restricciones de interfaz deberán acompañarse con autorización en el backend.

Para compilar:

```bash
npm run build --workspace=frontend
```

No se agregaron ni adaptaron tests para estos cambios.
