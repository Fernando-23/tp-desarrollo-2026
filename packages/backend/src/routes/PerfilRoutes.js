import { PerfilController } from "../controllers/PerfilController.js";
import { soloProyectoPropio } from "../middlewares/Autenticacion.js";
import express from "express";

export const crearPerfilRoutes = (perfilService, proyectoService, autenticar) => {
  const router = express.Router({ mergeParams: true });
  const propio = soloProyectoPropio(autenticar, proyectoService, "proyectoId");

  const perfilConstroller = new PerfilController(perfilService);

  router.get("/", perfilConstroller.obtenerTodos);
  router.post("/", propio, perfilConstroller.crear);
  router.get("/:perfilId", perfilConstroller.obtenerPorId);
  router.patch("/:perfilId", propio, perfilConstroller.actualizar);
  router.delete("/:perfilId", propio, perfilConstroller.eliminar);

  return router;
};
