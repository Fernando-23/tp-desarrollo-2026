import { ColaboradorModel } from "../models/ColaboradorModel.js";
import { PersonaColaboradora } from "../domain/PersonaColaboradora.js";
import { HabilidadNotFoundError } from "../domain/errors/HabilidadErrors.js";

export class ColaboradorRepository {
    constructor(habilidadRepository, model = ColaboradorModel) {
        this.habilidadRepository = habilidadRepository;
        this.model = model;
    }

    async save(colaborador) {
        const { _id, ...campos } = this._aDocumento(colaborador);
        await this.model.updateOne({ _id }, { $set: campos }, { upsert: true });
        return colaborador;
    }

    async findById(id) {
        const doc = await this.model.findById(id).lean();
        return doc ? this._aDominio(doc) : null;
    }

    async findAll() {
        const docs = await this.model.find().lean();
        return Promise.all(docs.map(doc => this._aDominio(doc)));
    }

    async delete(id) {
        const doc = await this.model.findByIdAndDelete(id).lean();
        return doc ? this._aDominio(doc) : null;
    }

    async findConAlgunaHabilidad(codigos) {
        const docs = await this.model.find({ habilidades: { $in: [...new Set(codigos)] } }).lean();
        return Promise.all(docs.map(doc => this._aDominio(doc)));
    }

    async findConTodasLasHabilidades(codigos) {
        const docs = await this.model.find({ habilidades: { $all: codigos } }).lean();
        return Promise.all(docs.map(doc => this._aDominio(doc)));
    }
    
    async findByInput(query, habilidad) {
        const texto = String(query ?? "").trim();
        const skill = String(habilidad ?? "").trim();

        const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const filtro = {};

        if (texto) {
            const regex = new RegExp(escapar(texto), "i");
            filtro.$or = [
                { nombreFantasia: regex },
                { nombre: regex },
                { apellido: regex },
                { $expr: { $regexMatch: {
                    input: { $concat: [{ $ifNull: ["$nombre", ""] }, " ", { $ifNull: ["$apellido", ""] }] },
                    regex,
                } } },
                { presentacion: regex },
                { "cuentas.nombreUsuario": regex }
            ];
        }

        const sinFiltroHabilidad = !skill || skill.toLowerCase() === "todas las habilidades";

        if (!sinFiltroHabilidad) {
            filtro.habilidades = new RegExp(`^${escapar(skill)}$`, "i");
        }

        const docs = await this.model.find(filtro).lean();

        return Promise.all(docs.map(doc => this._aDominio(doc)));
    }

    _aDocumento(c) {
        return {
            _id: c.id,
            nombreFantasia: c.nombreFantasia,
            nombre: c.nombre,
            apellido: c.apellido,
            pronombres: c.pronombres,
            presentacion: c.presentacion,
            aceptaMensajeriaInterna: c.aceptaMensajeriaInterna,
            cuentas: c.cuentas.map(x => ({ nombreUsuario: x.nombreUsuario, tipo: x.tipo })),
            mediosDeContacto: c.mediosDeContacto.map(m => ({ _id: m.id, tipo: m.tipo, valor: m.valor })),
            habilidades: c.habilidades.map(h => h.codigo),
        };
    }

    async _aDominio(doc) {
        const habilidades = await Promise.all(doc.habilidades.map(async (codigo) => {
            const h = await this.habilidadRepository.buscarPorCodigo(codigo);
            if (!h) throw new HabilidadNotFoundError(codigo);
            return h;
        }));

        return new PersonaColaboradora({
            id: doc._id,
            nombreFantasia: doc.nombreFantasia,
            nombre: doc.nombre,
            apellido: doc.apellido,
            pronombres: doc.pronombres,
            presentacion: doc.presentacion,
            aceptaMensajeriaInterna: doc.aceptaMensajeriaInterna,
            cuentas: doc.cuentas,
            mediosDeContacto: doc.mediosDeContacto.map(m => ({ id: m._id, tipo: m.tipo, valor: m.valor })),
            habilidades,
        });
    }
}
