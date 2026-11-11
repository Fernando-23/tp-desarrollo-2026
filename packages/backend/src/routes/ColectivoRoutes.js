import express from "express";
import { ColectivoController } from "../controllers/ColectivoController.js";
import { soloColectivoPropio } from "../middlewares/Autenticacion.js";

export const crearColectivoRoutes = (colectivoService, autenticar) => {
    const router = express.Router();
    const controller = new ColectivoController(colectivoService);

    // No hay alta suelta: el colectivo se crea junto con su usuario en POST /api/auth/registro.
    router.get('/:colectivoId', controller.obtenerColectivoPorId.bind(controller));
    router.patch('/:colectivoId', soloColectivoPropio(autenticar), controller.actualizarColectivo.bind(controller));

    return router;
}
