import { EstadisticasService } from "../services/EstadisticasService.js";

export class EstadisticasController {
  constructor(service = new EstadisticasService()) {
    this.service = service;
  }

  async obtenerGlobales(req, res) {
    const resultado = await this.service.obtenerGlobales();
    res.status(200).json(resultado);
  }

  async obtenerPorColectivo(req, res) {
    const resultado = await this.service.obtenerPorColectivo(req.params.colectivoId, req.usuario);
    res.status(200).json(resultado);
  }
}
