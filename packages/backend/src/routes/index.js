import express from "express";
import { crearProyectoRoutes, crearProyectosColectivoRoutes } from "./ProyectoRoutes.js";
import { crearColaboradorRoutes } from "./ColaboradorRoutes.js";
import { crearHealthRoutes } from "./HealthRoutes.js";
import { crearColectivoRoutes } from "./ColectivoRoutes.js";
import { crearHabilidadRoutes } from "./HabilidadRoutes.js";
import { crearNotificacionRoutes, crearNotificacionesRecibidasRoutes } from "./NotificacionRoutes.js";
import { crearPerfilRoutes } from "./PerfilRoutes.js";
import { crearPostulacionRoutes, crearPostulacionesColaboradorRoutes, crearParticipantesProyectoRoutes, crearParticipacionPersonaRoutes } from "./PostulacionRoutes.js";

// Resto de archivos Routes 

export const crearRoutes = (services) => {
    const router = express.Router({ mergeParams: true });

    router.use("/proyectos", crearProyectoRoutes(services.proyectoService));
    router.use("/colaboradores", crearColaboradorRoutes(services));
    router.use("/colaboradores/:id/notificaciones", crearNotificacionesRecibidasRoutes(services.notificacionService));
    router.use("/colaboradores/:personaId/postulaciones", crearPostulacionesColaboradorRoutes(services.postulacionService));
    router.use("/colaboradores/:personaId/proyectos/:proyectoId/participacion", crearParticipacionPersonaRoutes(services.postulacionService));
    router.use("/health", crearHealthRoutes());
    router.use("/colectivos", crearColectivoRoutes(services.colectivoService));
    router.use("/colectivos/:colectivoId/proyectos", crearProyectosColectivoRoutes(services.proyectoService));
    router.use("/colectivos/:colectivoId/notificaciones", crearNotificacionRoutes(services.notificacionService));
    router.use("/colectivos/:colectivoId/postulaciones", crearPostulacionRoutes(services.postulacionService));
    router.use("/colectivos/:colectivoId/proyectos/:proyectoId/participantes", crearParticipantesProyectoRoutes(services.postulacionService));
    router.use("/habilidades", crearHabilidadRoutes(services.habilidadService));
    router.use("/proyectos/:proyectoId/perfiles", crearPerfilRoutes(services.perfilService));
    
    return router;
};
