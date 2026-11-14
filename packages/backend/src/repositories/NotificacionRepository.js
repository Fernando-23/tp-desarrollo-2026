import { NotificacionModel } from "../models/NotificacionModel.js";

export class NotificacionRepository {
    constructor(model = NotificacionModel) {
        this.model = model;
    }

    async existeParaPerfil(proyectoId, perfilId) {
        return !!await this.model.exists({ proyectoId, perfilId });
    }

    async save(notificacion) {
        const { _id, ...campos } = this._aDocumento(notificacion);
        await this.model.updateOne({ _id }, { $set: campos }, { upsert: true, runValidators: true });
        return notificacion;
    }

    async findByColectivoId(colectivoId) {
        const docs = await this.model.find({ colectivoId }).sort({ fecha: -1 }).lean();
        return docs.map(doc => this._aResumen(doc));
    }

    async findByPersonaId(personaId) {
        const docs = await this.model.find({ personaColaboradoraId: personaId }).sort({ fecha: -1 }).lean();
        return docs.map(doc => this._aResumen(doc));
    }

    _aDocumento(notificacion) {
        return {
            _id: notificacion.id,
            fecha: notificacion.fecha,
            contenido: notificacion.contenido,
            colectivoId: notificacion.colectivo.id,
            personaColaboradoraId: notificacion.personaColaboradora.id,
            proyectoId: notificacion.perfil.proyecto.id,
            perfilId: notificacion.perfil.id,
            mediosExternosUtilizados: notificacion.mediosExternosUtilizados.map(medio => ({
                _id: medio.id, tipo: medio.tipo, valor: medio.valor,
            })),
        };
    }

    _aResumen(doc) {
        return {
            id: doc._id,
            fecha: doc.fecha,
            contenido: doc.contenido,
            colectivoId: doc.colectivoId,
            personaColaboradoraId: doc.personaColaboradoraId,
            proyectoId: doc.proyectoId,
            perfilId: doc.perfilId,
            mediosExternosUtilizados: (doc.mediosExternosUtilizados ?? []).map(medio => ({
                id: medio._id, tipo: medio.tipo, valor: medio.valor,
            })),
        };
    }
}
