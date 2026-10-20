import express from "express";
import { LogroController } from "../controllers/LogroController.js";

export const crearLogroRoutes = (logroService) => {
    const router = express.Router({ mergeParams: true });

    const logroController = new LogroController(logroService);

    router.post(
        "/",
        logroController.crearLogro.bind(logroController)
    );

    router.get(
        "/",
        logroController.obtenerLogros.bind(logroController)
    );

    router.get(
        "/:logroId",
        logroController.obtenerLogroPorId.bind(logroController)
    );

    router.patch(
        "/:logroId",
        logroController.actualizarLogro.bind(logroController)
    );

    router.delete(
        "/:logroId",
        logroController.eliminarLogro.bind(logroController)
    );

    return router;
};