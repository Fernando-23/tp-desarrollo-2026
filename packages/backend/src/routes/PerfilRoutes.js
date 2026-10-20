import { PerfilController } from "../controllers/PerfilController.js";
import express from "express";

export const crearPerfilRoutes = perfilService => {
  const router = express.Router({ mergeParams: true });

  const perfilConstroller = new PerfilController(perfilService);

  router.get("/", perfilConstroller.obtenerTodos);
  router.post("/", perfilConstroller.crear);
  router.get("/:perfilId", perfilConstroller.obtenerPorId);
  router.patch("/:perfilId", perfilConstroller.actualizar);
  router.delete("/:perfilId", perfilConstroller.eliminar);

  return router;
};
