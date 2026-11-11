import express from "express";
import { ProyectoController } from "../controllers/ProyectoController.js";
import { requerirRol, soloProyectoPropio } from "../middlewares/Autenticacion.js";
import { RolUsuario } from "../domain/enums/RolUsuario.js";

export const crearProyectoRoutes = (proyectoService, autenticar) => {
    const router = express.Router();
    const controller = new ProyectoController(proyectoService);
    const soloColectivo = [autenticar, requerirRol(RolUsuario.COLECTIVO)];
    const propio = soloProyectoPropio(autenticar, proyectoService, "id");

    // El colectivo dueño sale de la sesión, no del body.
    router.post("/", soloColectivo, controller.crear);
    router.get("/", controller.obtenerTodos);
    router.get("/compatibles", controller.buscarPorHabilidadesDeColaborador);
    router.get("/buscador", controller.buscarPorInput);
    router.get("/:id", controller.obtenerPorId);
    // ProyectoService.actualizarProyecto vuelve a comprobar la pertenencia con el actor de la sesión.
    router.patch("/:id", propio, controller.actualizar);
    router.get("/:id/perfiles/:perfilId/colaboradores-compatibles", propio, controller.buscarPorPerfilDeProyecto);
    router.patch("/:id/cierre", propio, controller.cerrar);
    return router;
};

export const crearProyectosColectivoRoutes = (proyectoService) => {
    const router = express.Router({ mergeParams: true });
    const controller = new ProyectoController(proyectoService);
    router.get("/", controller.listarPorColectivo);
    return router;
};
