
import express from "express";
import { crearProyectoRoutes } from "./ProyectoRoutes.js";
import { crearColaboradorRoutes } from "./ColaboradorRoutes.js";
import { crearColaboracionRoutes } from "./ColaboracionRoutes.js";
import { crearHealthRoutes } from "./HealthRoutes.js";
import { crearColectivoRoutes } from "./ColectivoRoutes.js";
import { crearHabilidadRoutes } from "./HabilidadRoutes.js";
import { crearLogroRoutes } from "./LogroRoutes.js";
import { crearNotificacionRoutes, crearNotificacionesRecibidasRoutes } from "./NotificacionRoutes.js";
import { crearPerfilRoutes } from "./PerfilRoutes.js";

// Resto de archivos Routes

export const crearRoutes = (services) => {
    const router = express.Router({ mergeParams: true });

    router.use("/proyectos", crearProyectoRoutes(services.proyectoService));
    router.use("/colaboradores", crearColaboradorRoutes(services));
    router.use("/colaboradores/:id/notificaciones", crearNotificacionesRecibidasRoutes(services.notificacionService));
    router.use("/colaboraciones", crearColaboracionRoutes(services));
    router.use("/health", crearHealthRoutes());
    router.use("/colectivos", crearColectivoRoutes(services.colectivoService));
    router.use("/colectivos/:colectivoId/notificaciones", crearNotificacionRoutes(services.notificacionService));
    router.use("/habilidades", crearHabilidadRoutes(services.habilidadService));
    router.use("/proyectos/:id/logros", crearLogroRoutes(services.logroService));
    router.use("/proyectos/:proyectoId/perfiles", crearPerfilRoutes(services.perfilService));

    return router;
};
