import { RestablecimientoContrasenaModel } from "../models/RestablecimientoContrasenaModel.js";

export class RestablecimientoContrasenaRepository {
    constructor(model = RestablecimientoContrasenaModel) {
        this.model = model;
    }

    async buscarPorUsuario(usuarioId) {
        const doc = await this.model.findOne({ usuarioId }).lean();
        return doc ? this._aDominio(doc) : null;
    }

    async reemplazar({ tokenHash, usuarioId, creadoEn, venceEn }) {
        await this.model.deleteMany({ usuarioId });
        await this.model.create({ _id: tokenHash, usuarioId, creadoEn, venceEn });
    }

    // lo toca y lo borra para que no se pueda volver a usar
    async consumir(tokenHash) {
        const doc = await this.model.findOneAndDelete({ _id: tokenHash }).lean();
        return doc ? this._aDominio(doc) : null;
    }

    _aDominio(doc) {
        return { tokenHash: doc._id, usuarioId: doc.usuarioId, creadoEn: doc.creadoEn, venceEn: doc.venceEn };
    }
}
