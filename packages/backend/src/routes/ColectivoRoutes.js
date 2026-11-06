import express from "express";
import { ColectivoController } from "../controllers/ColectivoController.js";

export const crearColectivoRoutes = (colectivoService) => {
    const router = express.Router();
    const controller = new ColectivoController(colectivoService);

    router.post('/', controller.cargarColectivo.bind(controller));
    router.get('/:colectivoId', controller.obtenerColectivoPorId.bind(controller));
    router.patch('/:colectivoId', controller.actualizarColectivo.bind(controller));

    return router;
}
