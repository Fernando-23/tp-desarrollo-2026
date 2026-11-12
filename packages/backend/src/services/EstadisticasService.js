import { EstadisticasRepository } from "../repositories/EstadisticasRepository.js";
import { AccesoDenegadoError } from "../domain/errors/AuthErrors.js";

const sumar = (filas) => filas.reduce((acumulado, fila) => acumulado + fila.cantidad, 0);

export class EstadisticasService {
  constructor(repository = new EstadisticasRepository()) {
    this.repository = repository;
  }

  async obtenerGlobales() {
    // TODO(integracion): habilitar este método solo para un ADMIN real en las rutas.
    // En ENTREGA_3 todavía NO existe el rol ADMIN.
    const [totalProyectos, totalColectivos, totalColaboradores, totalPostulaciones,
      proyectosPorEstado, postulacionesPorEstado, proyectosPorColectivo, postulacionesPorProyecto] = await Promise.all([
      this.repository.resumenColeccion(this.repository.proyectos),
      this.repository.resumenColeccion(this.repository.colectivos),
      this.repository.resumenColeccion(this.repository.colaboradores),
      this.repository.resumenColeccion(this.repository.postulaciones),
      this.repository.distribucion(this.repository.proyectos, "estado"),
      this.repository.distribucion(this.repository.postulaciones, "estado"),
      this.repository.proyectosPorColectivo(),
      this.repository.postulacionesPorProyecto(),
    ]);
    return { totales: { proyectos: totalProyectos, colectivos: totalColectivos,
      colaboradores: totalColaboradores, postulaciones: totalPostulaciones },
      proyectosPorEstado, postulacionesPorEstado, proyectosPorColectivo, postulacionesPorProyecto };
  }

  async obtenerPorColectivo(colectivoId, usuario) {
    // Defensa adicional: no confiar únicamente en el middleware de rutas.
    if (!usuario || usuario.rol !== "COLECTIVO" || usuario.actorId !== colectivoId) {
      throw new AccesoDenegadoError("No autorizado para consultar este colectivo");
    }
    const [totalProyectos, proyectosPorEstado, postulacionesPorEstado, postulacionesPorProyecto] = await Promise.all([
      this.repository.resumenColeccion(this.repository.proyectos, { colectivoId }),
      this.repository.distribucion(this.repository.proyectos, "estado", { colectivoId }),
      this.repository.postulacionesDeColectivo(colectivoId),
      this.repository.postulacionesPorProyecto(colectivoId),
    ]);
    return { colectivoId, totales: { proyectos: totalProyectos, postulaciones: sumar(postulacionesPorEstado) },
      proyectosPorEstado, postulacionesPorEstado, postulacionesPorProyecto };
  }
}
