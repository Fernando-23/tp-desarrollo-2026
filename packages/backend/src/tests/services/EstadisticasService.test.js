import { jest, describe, test, expect } from "@jest/globals";
import { EstadisticasService } from "../../services/EstadisticasService.js";

const crearRepository = () => ({
  proyectos: {}, colectivos: {}, colaboradores: {}, postulaciones: {},
  resumenColeccion: jest.fn(), distribucion: jest.fn(),
  proyectosPorColectivo: jest.fn(), postulacionesPorProyecto: jest.fn(),
  postulacionesDeColectivo: jest.fn(),
});

describe("EstadisticasService", () => {
  test("reúne estadísticas globales", async () => {
    const repo = crearRepository();
    repo.resumenColeccion.mockResolvedValueOnce(8).mockResolvedValueOnce(2)
      .mockResolvedValueOnce(10).mockResolvedValueOnce(15);
    repo.distribucion.mockResolvedValueOnce([{ estado: "ACTIVO", cantidad: 8 }])
      .mockResolvedValueOnce([{ estado: "PENDIENTE", cantidad: 15 }]);
    repo.proyectosPorColectivo.mockResolvedValue([{ colectivoId: "c1", cantidad: 8 }]);
    repo.postulacionesPorProyecto.mockResolvedValue([{ proyectoId: "p1", cantidad: 15 }]);
    const resultado = await new EstadisticasService(repo).obtenerGlobales();
    expect(resultado.totales).toEqual({ proyectos: 8, colectivos: 2, colaboradores: 10, postulaciones: 15 });
    expect(resultado.proyectosPorEstado).toHaveLength(1);
    expect(repo.proyectosPorColectivo).toHaveBeenCalledTimes(1);
  });

  test("solo entrega estadísticas del colectivo autenticado", async () => {
    const repo = crearRepository();
    repo.resumenColeccion.mockResolvedValue(3);
    repo.distribucion.mockResolvedValue([{ estado: "ACTIVO", cantidad: 3 }]);
    repo.postulacionesDeColectivo.mockResolvedValue([
      { estado: "ACEPTADA", cantidad: 2 }, { estado: "PENDIENTE", cantidad: 4 },
    ]);
    repo.postulacionesPorProyecto.mockResolvedValue([]);
    const resultado = await new EstadisticasService(repo).obtenerPorColectivo("c1", { rol: "COLECTIVO", actorId: "c1" });
    expect(resultado.totales).toEqual({ proyectos: 3, postulaciones: 6 });
    expect(repo.postulacionesDeColectivo).toHaveBeenCalledWith("c1");
  });

  test("rechaza a otro colectivo sin consultar MongoDB", async () => {
    const repo = crearRepository();
    await expect(new EstadisticasService(repo).obtenerPorColectivo("c2", { rol: "COLECTIVO", actorId: "c1" }))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(repo.resumenColeccion).not.toHaveBeenCalled();
  });

  test("rechaza a colaboradores sin consultar MongoDB", async () => {
    const repo = crearRepository();
    await expect(new EstadisticasService(repo).obtenerPorColectivo("c1", { rol: "COLABORADORA", actorId: "c1" }))
      .rejects.toThrow("No autorizado");
    expect(repo.postulacionesDeColectivo).not.toHaveBeenCalled();
  });
});
