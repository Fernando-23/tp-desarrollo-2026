# Código a Voluntad

Trabajo práctico de Desarrollo de Software, UTN FRBA. Monorepo JavaScript con npm workspaces: API Express/Mongoose en `packages/backend` y React/Create React App en `packages/frontend`.

## Arquitectura actual

- Backend: rutas y validación HTTP → servicios → dominio/repositorios → MongoDB. DTOs explícitos para separar respuestas públicas, bandejas privadas y contactos habilitados por aceptación.
- Autenticación: registro de usuario + actor, login/logout y sesión con JWT en cookie `cav_token` httpOnly. El backend verifica rol, actor y pertenencia de proyectos.
- Frontend: páginas/componentes → servicios por recurso → cliente Axios con cookies. Los flujos visibles conectados consumen la API; los módulos históricos `services/api.js` y `mockData.js` no sustituyen respuestas fallidas.
- Mongo: usuarios, colectivos, colaboradores, proyectos, postulaciones, notificaciones y catálogos. Perfiles/hitos están embebidos en proyectos; contactos/cuentas, en colaboradores.
- Notificaciones internas persistidas; réplicas externas opcionales por email (Brevo o Gmail, según `EMAIL_PROVEEDOR`) y Twilio. Un mensaje interno creado no acredita entrega externa.

## Preparación local

Se usa Node 24 en ambos Dockerfiles y en CI.

```bash
npm ci
cp .env.example .env
cp packages/frontend/.env.example packages/frontend/.env.local
```

Completá las plantillas antes de arrancar:

| Variable | Uso |
| --- | --- |
| `SERVER_PORT` | Puerto del backend, por ejemplo `8000`; distinto del puerto frontend. `PORT`, si existe, tiene prioridad. |
| `MONGO_URI` | Mongo local si se ejecuta fuera de Compose; por defecto `mongodb://localhost:27017/codigo-a-voluntad`. Compose usa su servicio `mongo`. |
| `JWT_SECRET` | Obligatorio, mínimo 32 caracteres; sin secreto válido el backend no arranca. |
| `ALLOWED_ORIGINS` | Orígenes frontend separados por coma. Por defecto `http://localhost:3000`. |
| `COOKIE_SECURE` | `false` para HTTP local; `true` cuando se sirve por HTTPS. |
| `NOTIFICACIONES_EXTERNAS_HABILITADAS` | `false` permite probar mensajes internos sin réplicas a proveedores. |
| `REACT_APP_API_URL` | En `packages/frontend/.env.local`, URL pública de API, por ejemplo `http://localhost:8000/api`. No usar el hostname interno de Compose en el navegador. |

Para generar un secreto, si todavía no tenés uno:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Desde la raíz, con Mongo disponible, en terminales separadas:

```bash
DOTENV_CONFIG_PATH=../../.env npm run dev:backend
```

```bash
npm run start:frontend
```

Los scripts workspace corren desde su paquete: `DOTENV_CONFIG_PATH=../../.env` hace que el backend lea el archivo raíz. Otra opción es configurar `packages/backend/.env` para ejecución local. Las variables de CRA se incorporan al iniciar/compilar el frontend; reinicialo si cambia la base de API.

## Compose

Con `.env` raíz completo:

```bash
docker compose up -d --build
```

Compose conserva Mongo en `mongo-data`. El frontend usa CRA en puerto `FRONTEND_PORT` o 3000; el backend publica `SERVER_PORT`. El arranque del backend precarga únicamente catálogos vacíos mediante `seedBasica.js`. El seed de demostración tiene su invocación comentada; no es necesario para arrancar.

## Deploy en Render

Un solo Web Service con runtime Docker y el `Dockerfile` de la raíz. La imagen compila el front con `REACT_APP_API_URL=/api` y Express lo sirve junto con la API (`middlewares/Frontend.js`): todo queda en el mismo origen, así la cookie de sesión `SameSite=Lax` funciona sin CORS entre sitios. En desarrollo, sin `packages/frontend/build`, ese middleware no hace nada.

Variables en Render:

| Variable | Valor |
| --- | --- |
| `MONGO_URI` | URI de Atlas (Network Access con `0.0.0.0/0`). |
| `JWT_SECRET` | Uno propio del deploy, mínimo 32 caracteres. |
| `COOKIE_SECURE` | `true`. |
| `ALLOWED_ORIGINS` | `https://<servicio>.onrender.com`. |
| `NOTIFICACIONES_EXTERNAS_HABILITADAS`, `EMAIL_PROVEEDOR`, `BREVO_*` | Réplicas por email; ver `.env.example`. |
| `WEBHOOK_*`, `LINKEDIN_*`, `TWILIO_*` | Opcionales; sin ellas esas integraciones quedan apagadas. |

No definir `PORT` ni `SERVER_PORT`: Render asigna `PORT`. Health check: `/api/health`.

## Rutas de la interfaz

| Ruta | Función |
| --- | --- |
| `/proyectos`, `/proyectos/:id`, `/proyectos/:id/avance` | Catálogo, detalle y avance públicos. |
| `/comunidad`, `/comunidad/:id` | Directorio y perfil públicos; contactos ajenos solo desde aceptadas del colectivo. |
| `/espacio`, `/registro` | Login y registro. |
| `/mi-perfil` | Edición propia con sesión. |
| `/mis-proyectos`, `/proyectos/nuevo` | Listado propio y alta para colectivos. |
| `/postulaciones`, `/mensajes` | Bandejas según actor autenticado. |

## Validación y CI

```bash
npm test --workspace=backend -- --runInBand
CI=true npm test --workspace=frontend -- --watchAll=false --runInBand
CI=true npm run build --workspace=frontend
```

[CI](.github/workflows/ci.yml) ejecuta backend completo y frontend completo + build en jobs separados. Los tests usan almacenamiento/HTTP/proveedores controlados; no necesitan Mongo ni credenciales reales. Swagger está en `/api-docs` con el backend iniciado.

La comprobación local del 12/11/2026 pasó con 753 pruebas backend y 264 frontend, además de build y lint del diff de integración. Esto no afirma que el nuevo workflow ya haya corrido en GitHub ni que se haya completado la regresión contra Mongo real.

## Alcance pendiente

El backend de postulaciones existe, pero falta el alta desde la UI. El filtro “Compatibles conmigo” y la edición de habilidades siguen pendientes. El avance se consulta; no hay CRUD HTTP de hitos. Las limitaciones de concurrencia y los pendientes específicos no se resuelven al conectar una vista.
