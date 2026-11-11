import express from "express";
import { ProyectoController } from "../controllers/ProyectoController.js";

export const crearProyectoRoutes = (proyectoService) => {
    const router = express.Router();
    const controller = new ProyectoController(proyectoService);

    router.post("/", controller.crear);
    router.get("/", controller.obtenerTodos);
    router.get("/compatibles", controller.buscarPorHabilidadesDeColaborador);
    router.get("/buscador", controller.buscarPorInput);
    router.get("/:id", controller.obtenerPorId);
    router.patch("/:id", controller.actualizar);
    router.get("/:id/perfiles/:perfilId/colaboradores-compatibles",controller.buscarPorPerfilDeProyecto);
    router.patch("/:id/cierre", controller.cerrar);
    return router;
};

export const crearProyectosColectivoRoutes = (proyectoService) => {
    const router = express.Router({ mergeParams: true });
    const controller = new ProyectoController(proyectoService);
    router.get("/", controller.listarPorColectivo);
    return router;
};
