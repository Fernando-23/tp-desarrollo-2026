import express from "express";
import { crearWebhookRoutes } from "./WebhookRoutes.js";
import { crearEstadisticasRoutes } from "./EstadisticasRoutes.js";
import { crearLinkedInRoutes } from "./LinkedInRoutes.js";
import { crearProyectoRoutes, crearProyectosColectivoRoutes } from "./ProyectoRoutes.js";
import { crearColaboradorRoutes } from "./ColaboradorRoutes.js";
import { crearHealthRoutes } from "./HealthRoutes.js";
import { crearColectivoRoutes } from "./ColectivoRoutes.js";
import { crearHabilidadRoutes } from "./HabilidadRoutes.js";
import { crearNotificacionRoutes, crearNotificacionesRecibidasRoutes } from "./NotificacionRoutes.js";
import { crearPerfilRoutes } from "./PerfilRoutes.js";
import { crearHitoRoutes } from "./HitoRoutes.js";
import { crearPostulacionRoutes, crearPostulacionesColaboradorRoutes, crearParticipantesProyectoRoutes, crearParticipacionPersonaRoutes } from "./PostulacionRoutes.js";
import { soloColaboradoraPropia, soloColectivoPropio } from "../middlewares/Autenticacion.js";

// `autenticar` es obligatorio: sin él no se arma el router, así ninguna ruta privada queda abierta por olvido.
// Las bandejas y gestiones de un actor se protegen enteras acá; los routers mixtos
// (públicos para leer, privados para escribir) se protegen ruta por ruta en su archivo.
export const crearRoutes = (services, autenticar) => {
    if (typeof autenticar !== "function") throw new Error("crearRoutes necesita el middleware de autenticación.");
    const router = express.Router({ mergeParams: true });

    router.use("/colectivos", crearWebhookRoutes(services.webhookService, autenticar));
    router.use("/estadisticas", crearEstadisticasRoutes(services.estadisticasService, autenticar));
    router.use("/linkedin", crearLinkedInRoutes(services.linkedInService, autenticar));

    router.use("/proyectos", crearProyectoRoutes(services.proyectoService, autenticar));
    router.use("/colaboradores", crearColaboradorRoutes(services, autenticar));
    router.use("/colaboradores/:id/notificaciones", soloColaboradoraPropia(autenticar, "id"),
        crearNotificacionesRecibidasRoutes(services.notificacionService));
    router.use("/colaboradores/:personaId/postulaciones", soloColaboradoraPropia(autenticar, "personaId"),
        crearPostulacionesColaboradorRoutes(services.postulacionService));
    router.use("/colaboradores/:personaId/proyectos/:proyectoId/participacion", soloColaboradoraPropia(autenticar, "personaId"),
        crearParticipacionPersonaRoutes(services.postulacionService));
    router.use("/health", crearHealthRoutes());
    router.use("/colectivos", crearColectivoRoutes(services.colectivoService, autenticar));
    router.use("/colectivos/:colectivoId/proyectos", crearProyectosColectivoRoutes(services.proyectoService));
    router.use("/colectivos/:colectivoId/notificaciones", soloColectivoPropio(autenticar),
        crearNotificacionRoutes(services.notificacionService));
    router.use("/colectivos/:colectivoId/postulaciones", soloColectivoPropio(autenticar),
        crearPostulacionRoutes(services.postulacionService));
    router.use("/colectivos/:colectivoId/proyectos/:proyectoId/participantes", soloColectivoPropio(autenticar),
        crearParticipantesProyectoRoutes(services.postulacionService));
    router.use("/habilidades", crearHabilidadRoutes(services.habilidadService, autenticar));
    router.use("/proyectos/:proyectoId/perfiles", crearPerfilRoutes(services.perfilService, services.proyectoService, autenticar));
    router.use("/proyectos/:proyectoId/hitos", crearHitoRoutes(services.hitoService, services.proyectoService, autenticar));

    return router;
};
