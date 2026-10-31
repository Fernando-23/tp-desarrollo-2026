import { PostulacionModel } from "../models/PostulacionModel.js";
import { Postulacion } from "../domain/Postulacion.js";
import { ColaboradorNotFoundError } from "../domain/errors/ColaboradorErrors.js";
import { ProyectoNotFoundError } from "../domain/errors/ProyectoErrors.js";
import { EstadoPostulacion } from "../domain/enums/EstadoPostulacion.js";
import { ConflictError } from "../domain/errors/ConflictError.js";

export class PostulacionRepository {
    constructor(colaboradorRepository, proyectoRepository, model = PostulacionModel) {
        this.colaboradorRepository = colaboradorRepository;
        this.proyectoRepository = proyectoRepository;
        this.model = model;
    }

    async save(postulacion) {
        const { _id, ...campos } = this._aDocumento(postulacion);
        await this.model.updateOne({ _id }, { $set: campos }, { upsert: true, runValidators: true });
        return postulacion;
    }

    async findById(id) {
        const doc = await this.model.findById(id).lean();
        if (!doc) return null;
        const postulaciones = await this.findByPerfil(doc.proyectoId, doc.perfilId);
        return postulaciones.find(postulacion => postulacion.id === id) ?? null;
    }

    async findByPersonaId(personaId) {
        const docs = await this.model.find({ personaColaboradoraId: personaId }).lean();
        const contexto = await this._documentosConContexto(docs);
        const postulaciones = await this._aDominio(contexto);
        return postulaciones.filter(postulacion => postulacion.personaColaboradora.id === personaId);
    }

    async findAceptadasPorPersonaYProyecto(personaId, proyectoId) {
        const docs = await this.model.find({ personaColaboradoraId: personaId, proyectoId, estado: EstadoPostulacion.ACEPTADA }).lean();
        return this._aDominio(docs);
    }

    async guardarBajas(postulaciones) {
        if (postulaciones.length === 0) return [];
        const primera = postulaciones[0];
        const resultado = await this.model.updateMany({
            _id: { $in: postulaciones.map(postulacion => postulacion.id) },
            personaColaboradoraId: primera.personaColaboradora.id,
            proyectoId: primera.perfil.proyecto.id,
            estado: EstadoPostulacion.ACEPTADA,
        }, { $set: {
            estado: EstadoPostulacion.BAJA,
            fechaBaja: primera.fechaBaja,
            origenBaja: primera.origenBaja,
        } }, { runValidators: true });

        if (resultado.matchedCount !== postulaciones.length) {
            throw new ConflictError("Las participaciones cambiaron durante la baja; volvé a consultar el proyecto");
        }
        return postulaciones;
    }

    async _documentosConContexto(docs) {
        if (docs.length === 0) return [];

        // Cargar también las postulaciones de otras personas a los mismos perfiles
        // permite contar todas las aceptadas al revisar cualquiera de las recuperadas.
        const perfiles = new Map();
        for (const doc of docs) {
            perfiles.set(`${doc.proyectoId}:${doc.perfilId}`, { proyectoId: doc.proyectoId, perfilId: doc.perfilId });
        }
        return this.model.find({ $or: [...perfiles.values()] }).lean();
    }

    async findByPerfil(proyectoId, perfilId) {
        const docs = await this.model.find({ proyectoId, perfilId }).lean();
        return this._aDominio(docs);
    }

    async findByProyectoIds(proyectoIds) {
        const docs = await this.model.find({ proyectoId: { $in: proyectoIds } }).lean();
        return this._aDominio(docs);
    }

    async cargarEnProyectos(proyectos) {
        if (proyectos.length === 0) return;
        const docs = await this.model.find({ proyectoId: { $in: proyectos.map(proyecto => proyecto.id) } }).lean();
        const proyectosPorId = new Map(proyectos.map(proyecto => [proyecto.id, proyecto]));
        for (const proyecto of proyectos) {
            for (const perfil of proyecto.perfiles) perfil.postulaciones = [];
        }
        // La proyección del proyecto incluye únicamente sus perfiles vigentes.
        const vigentes = docs.filter(doc => proyectosPorId.get(doc.proyectoId).perfiles.some(perfil => perfil.id === doc.perfilId));
        await this._aDominio(vigentes, { proyectos: proyectosPorId });
    }

    async cargarEnPersonas(personas) {
        if (personas.length === 0) return;
        const docs = await this.model.find({ personaColaboradoraId: { $in: personas.map(persona => persona.id) } }).lean();
        const contexto = await this._documentosConContexto(docs);
        for (const persona of personas) persona.postulaciones = [];
        await this._aDominio(contexto, { personas: new Map(personas.map(persona => [persona.id, persona])) });
    }

    _aDocumento(postulacion) {
        return {
            _id: postulacion.id,
            personaColaboradoraId: postulacion.personaColaboradora.id,
            proyectoId: postulacion.perfil.proyecto.id,
            perfilId: postulacion.perfil.id,
            fechaPostulacion: postulacion.fechaPostulacion,
            fechaRevision: postulacion.fechaRevision,
            estado: postulacion.estado,
            esAnonima: postulacion.esAnonima,
            fechaBaja: postulacion.fechaBaja,
            origenBaja: postulacion.origenBaja,
        };
    }

    async _aDominio(docs, { proyectos = new Map(), personas = new Map() } = {}) {
        const postulaciones = [];

        for (const doc of docs) {
            if (!proyectos.has(doc.proyectoId)) {
                const proyecto = await this.proyectoRepository.findById(doc.proyectoId);
                if (!proyecto) throw new ProyectoNotFoundError(doc.proyectoId);
                proyectos.set(doc.proyectoId, proyecto);
            }
            if (!personas.has(doc.personaColaboradoraId)) {
                const persona = await this.colaboradorRepository.findById(doc.personaColaboradoraId);
                if (!persona) throw new ColaboradorNotFoundError(doc.personaColaboradoraId);
                personas.set(doc.personaColaboradoraId, persona);
            }

            const perfil = proyectos.get(doc.proyectoId).obtenerPerfilPorId(doc.perfilId);
            const personaColaboradora = personas.get(doc.personaColaboradoraId);
            const postulacion = new Postulacion({
                id: doc._id,
                fechaPostulacion: doc.fechaPostulacion,
                fechaRevision: doc.fechaRevision,
                estado: doc.estado,
                esAnonima: doc.esAnonima,
                fechaBaja: doc.fechaBaja,
                origenBaja: doc.origenBaja,
                personaColaboradora,
                perfil,
            });
            perfil.postulaciones.push(postulacion);
            personaColaboradora._agregarPostulacion(postulacion);
            postulaciones.push(postulacion);
        }
        return postulaciones;
    }
}
