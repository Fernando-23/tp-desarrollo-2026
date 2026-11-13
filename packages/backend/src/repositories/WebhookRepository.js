// TODO(PRUEBAS): agregar pruebas de persistencia con MongoDB de prueba.
import { WebhookModel } from "../models/WebhookModel.js";

export class WebhookRepository {
  constructor(model = WebhookModel) { this.model = model; }
  async crear(datos) { return this.model.create(datos); }
  async buscarPorId(id, colectivoId) {
    return this.model.findOne({ _id: id, colectivoId }).lean();
  }
  async buscarPorIdParaEnvio(id, colectivoId) {
    return this.model.findOne({ _id: id, colectivoId, activo: true })
      .select("+secretoCifrado").lean();
  }
  async buscarPorColectivo(colectivoId) { return this.model.find({ colectivoId }).sort({ createdAt: -1 }).lean(); }
  async buscarSuscritos(colectivoId, evento) {
    return this.model.find({ colectivoId, activo: true, eventos: evento }).select("+secretoCifrado").lean();
  }
  async actualizar(id, colectivoId, cambios) {
    return this.model.findOneAndUpdate({ _id: id, colectivoId }, { $set: cambios }, { new: true, runValidators: true }).lean();
  }
  async eliminar(id, colectivoId) { return this.model.findOneAndDelete({ _id: id, colectivoId }).lean(); }
}
