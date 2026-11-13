import { ProyectoModel } from "../models/ProyectoModel.js";
import { ColectivoModel } from "../models/ColectivoModel.js";
import { ColaboradorModel } from "../models/ColaboradorModel.js";
import { PostulacionModel } from "../models/PostulacionModel.js";

// Todas las métricas se obtienen mediante MongoDB Aggregation Framework.
// Los IDs del TP son String, NO ObjectId.
export class EstadisticasRepository {
  constructor({ proyectos = ProyectoModel, colectivos = ColectivoModel,
    colaboradores = ColaboradorModel, postulaciones = PostulacionModel } = {}) {
    this.proyectos = proyectos;
    this.colectivos = colectivos;
    this.colaboradores = colaboradores;
    this.postulaciones = postulaciones;
  }

  async resumenColeccion(modelo, filtro = {}) {
    const [resultado] = await modelo.aggregate([
      { $match: filtro },
      { $group: { _id: null, total: { $sum: 1 } } },
    ]);
    return resultado?.total ?? 0;
  }

  async distribucion(modelo, campo, filtro = {}) {
    return modelo.aggregate([
      { $match: filtro },
      { $group: { _id: `$${campo}`, cantidad: { $sum: 1 } } },
      { $project: { _id: 0, estado: { $ifNull: ["$_id", "SIN_ESTADO"] }, cantidad: 1 } },
      { $sort: { cantidad: -1, estado: 1 } },
    ]);
  }

  async proyectosPorColectivo() {
    return this.proyectos.aggregate([
      { $group: { _id: "$colectivoId", cantidad: { $sum: 1 } } },
      { $lookup: { from: this.colectivos.collection.name, localField: "_id", foreignField: "_id", as: "colectivo" } },
      { $project: { _id: 0, colectivoId: "$_id", nombre: { $ifNull: [{ $arrayElemAt: ["$colectivo.nombre", 0] }, "Sin nombre"] }, cantidad: 1 } },
      { $sort: { cantidad: -1, colectivoId: 1 } },
    ]);
  }

  async postulacionesPorProyecto(colectivoId = null) {
    const pipeline = [
      { $group: { _id: "$proyectoId", cantidad: { $sum: 1 } } },
      { $lookup: { from: this.proyectos.collection.name, localField: "_id", foreignField: "_id", as: "proyecto" } },
      { $unwind: "$proyecto" },
    ];
    if (colectivoId !== null) pipeline.push({ $match: { "proyecto.colectivoId": colectivoId } });
    pipeline.push(
      { $project: { _id: 0, proyectoId: "$_id", titulo: "$proyecto.titulo", cantidad: 1 } },
      { $sort: { cantidad: -1, proyectoId: 1 } },
    );
    return this.postulaciones.aggregate(pipeline);
  }

  // Restringe postulaciones al colectivo mediante $lookup, sin cargar IDs en memoria.
  async postulacionesDeColectivo(colectivoId) {
    return this.postulaciones.aggregate([
      { $lookup: { from: this.proyectos.collection.name, localField: "proyectoId", foreignField: "_id", as: "proyecto" } },
      { $unwind: "$proyecto" },
      { $match: { "proyecto.colectivoId": colectivoId } },
      { $group: { _id: "$estado", cantidad: { $sum: 1 } } },
      { $project: { _id: 0, estado: { $ifNull: ["$_id", "SIN_ESTADO"] }, cantidad: 1 } },
      { $sort: { cantidad: -1, estado: 1 } },
    ]);
  }
}
