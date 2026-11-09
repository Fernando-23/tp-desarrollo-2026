import express from "express";
import { ColectivoController } from "../controllers/ColectivoController.js";
import { soloColectivoPropio } from "../middlewares/Autenticacion.js";

export const crearColectivoRoutes = (colectivoService, autenticar) => {
    const router = express.Router();
    const controller = new ColectivoController(colectivoService);

    // Alta pública por ahora: el registro todavía crea el actor y después el usuario por separado.
    router.post('/', controller.cargarColectivo.bind(controller));
    router.get('/:colectivoId', controller.obtenerColectivoPorId.bind(controller));
    router.patch('/:colectivoId', soloColectivoPropio(autenticar), controller.actualizarColectivo.bind(controller));

    return router;
}
