import { UsuarioModel } from "../models/UsuarioModel.js";
import { Usuario } from "../domain/Usuario.js";
import { ConflictError } from "../domain/errors/ConflictError.js";

export class UsuarioRepository {
    constructor(model = UsuarioModel) {
        this.model = model;
    }

    async save(usuario) {
        try {
            await this.model.create(this._aDocumento(usuario));
        } catch (error) {
            // Índice único de email o actorId: dos registros simultáneos con los mismos datos.
            if (error?.code === 11000) throw new ConflictError("Ya existe un usuario con esos datos.");
            throw error;
        }
        return usuario;
    }

    async findById(id) {
        const doc = await this.model.findById(id).lean();
        return doc ? this._aDominio(doc) : null;
    }

    async findByEmail(email) {
        const doc = await this.model.findOne({ email: Usuario.normalizarEmail(email) }).lean();
        return doc ? this._aDominio(doc) : null;
    }

    async actualizarPasswordHash(id, passwordHash) {
        await this.model.updateOne({ _id: id }, { $set: { passwordHash } });
    }

    _aDocumento(usuario) {
        return {
            _id: usuario.id,
            email: usuario.email,
            passwordHash: usuario.passwordHash,
            rol: usuario.rol,
            actorId: usuario.actorId,
        };
    }

    _aDominio(doc) {
        return new Usuario({
            id: doc._id,
            email: doc.email,
            passwordHash: doc.passwordHash,
            rol: doc.rol,
            actorId: doc.actorId,
        });
    }
}
