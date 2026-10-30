# Código a voluntad — demo frontend

Diseño de la rama local `feat/Frontend-Conexion`, adaptado a visitantes, colaboradores y organizaciones, con datos ficticios y servicios en memoria. No requiere backend, MongoDB, Docker ni variables de entorno.

## Levantar la demo

Desde la raíz del repositorio:

```bash
npm run start:frontend
```

Abrir http://localhost:3000. Si faltan dependencias:

```bash
npm install --workspace=frontend --package-lock=false
npm run start:frontend
```

Se conserva el lockfile raíz para limitar los cambios a `packages/frontend`; el comando de instalación anterior instala las dependencias declaradas por esta demo sin actualizarlo.

## Recorrido para presentar

La demo empieza con **Ada García** seleccionada. Usá **Cambiar perfil demo** para elegir otra cuenta o **Cerrar sesión** para recorrer el sitio como visitante:

- **Ada García:** perfil con habilidades, cuentas y contacto, dos participaciones aceptadas, una solicitud pendiente, otra rechazada y mensajes recibidos.
- **Colectivo Sur:** organización con proyectos, postulaciones pendientes, aceptadas, rechazadas y bajas, contactos habilitados y mensajes enviados.
- **Fundación Semilla:** otra organización con proyectos y postulaciones propias.
- **Bruno, Camila y Diego:** otros perfiles de ejemplo para explorar la comunidad y simular acciones.

La navegación cambia según el perfil:

| Perfil       | Pantallas y acciones                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------- |
| Visitante    | Explorar proyectos y comunidad, ingresar con una cuenta de demo o registrarse.                    |
| Colaborador  | Mis postulaciones, mensajes recibidos, mi perfil y postulación a proyectos.                       |
| Organización | Mis proyectos, solicitudes recibidas, mensajes enviados, mi organización y creación de proyectos. |

Los carteles de registro solo aparecen como visitante. La organización puede consultar cualquier proyecto, pero solo gestiona sus propios proyectos y envía invitaciones desde sus búsquedas abiertas. Las rutas privadas llevan al selector de cuenta cuando no hay sesión, y un colaborador no accede a creación ni a Mis proyectos.

Para presentar la demo, entrá con Ada y recorré **Mis postulaciones**, **Mensajes recibidos** y **Mi perfil**. Cambiá a **Colectivo Sur** para ver **Mis proyectos** y revisar solicitudes. Visitá un proyecto de **Fundación Semilla** para comprobar que no aparecen controles de gestión ajena. Cerrá sesión para ver el recorrido público y el registro. La pestaña **Avance y resultados** sigue disponible en los detalles de cada proyecto.

La bandeja personal del mock incluye todos los estados y las postulaciones anónimas propias. Las vistas públicas siguen ocultando la identidad de participaciones anónimas. **Esta bandeja privada representa el diseño previsto:** el backend actual solo lista las aceptadas públicas; al integrar auth habrá que acordar el contrato privado para el historial completo.

Los filtros, formularios, contactos, cuentas, postulaciones, revisiones, bajas y mensajes funcionan sobre los datos de la demo en memoria. El envío de mensajes no contacta proveedores externos. Los enlaces de repositorio y sistema son ejemplos en `example.org`.

**Al recargar se reinician todos los cambios.** Solo se recuerda qué perfil de demostración elegiste o si cerraste sesión; si era un perfil creado durante la sesión, se vuelve a Ada.

## Organización del frontend

- `src/App.js`: rutas de la aplicación.
- `src/components/`: diseño compartido y controles de los formularios.
- `src/pages/`: pantallas de proyectos, comunidad, perfiles, postulaciones y mensajes.
- `src/hooks/`: sesión de demo, tipo de perfil, comprobación de pertenencia de proyectos y estado de las operaciones. La UI consume este contexto; la integración futura con auth debe suministrar allí la identidad verificada. No se implementan tokens ni autenticación real.
- `src/services/mockData.js`: datos ficticios iniciales; podés editar los textos acá.
- `src/services/api.js`: operaciones locales que reemplazan las llamadas HTTP.
- `src/App.css` y `src/index.css`: diseño visual y estilos adaptables.

Para generar la versión de producción:

```bash
npm run build --workspace=frontend
```

No se agregaron ni adaptaron tests para esta demo.
