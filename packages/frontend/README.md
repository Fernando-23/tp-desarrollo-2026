# Código a voluntad — frontend

Interfaz React con navegación para visitantes, colaboradores y organizaciones. Los datos y el ingreso están mockeados en el navegador; no requiere backend, MongoDB, Docker ni variables de entorno.

## Ejecución

Desde la raíz del repositorio:

```bash
npm ci
npm run start:frontend
```

Abrir http://localhost:3000. La aplicación empieza como visitante. **Ingresar** inicia la cuenta configurada en el código; **Cerrar sesión** vuelve al recorrido público. No hay selector de cuentas en la interfaz.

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
