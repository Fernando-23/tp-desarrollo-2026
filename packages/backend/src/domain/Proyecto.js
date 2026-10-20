
import { DomainError } from './errors/DomainError.js';
import { ProyectoCerradoError, ProyectoFechaLimiteInvalidaError, ProyectoMissingFieldError } from './errors/ProyectoErrors.js';
import { EstadoProyecto } from './enums/EstadoProyecto.js';
import { randomUUID } from "node:crypto";
import { Colectivo } from './Colectivo.js';
import { Perfil } from './Perfil.js';
import { Hito } from './Hito.js';
import { Colaboracion } from './Colaboracion.js';
import { HabilidadNoCumpleError } from './errors/HabilidadNoCumpleError.js';
import { PerfilNotFoundError } from '../domain/errors/PerfilErrors.js';

export class Proyecto {
    constructor({
        id,
        titulo,
        descripcion,
        colectivo,
        fechaLimite,
        enlaceSistemaEnFuncionamiento,
        enlaceCodigoFuente,
        perfiles = [],
    }) {
        if (!titulo) throw new ProyectoMissingFieldError('título');
        if (!descripcion) throw new ProyectoMissingFieldError('descripción');
        if (!colectivo || !(colectivo instanceof Colectivo)) throw new ProyectoMissingFieldError('colectivo');
        if (!enlaceSistemaEnFuncionamiento) throw new ProyectoMissingFieldError('enlace del sistema en funcionamiento');
        if (!enlaceCodigoFuente) throw new ProyectoMissingFieldError('enlace del código fuente');

        const fechaLimiteInstancia = fechaLimite instanceof Date ? fechaLimite : new Date(fechaLimite);

        if (!fechaLimite || isNaN(fechaLimiteInstancia.getTime())) {
            throw new ProyectoMissingFieldError('fecha límite');
        }

        if (fechaLimiteInstancia <= new Date()) {
            throw new ProyectoFechaLimiteInvalidaError();
        }

        this.id = id ?? randomUUID();
        this.titulo = titulo;
        this.descripcion = descripcion;
        this.estado = EstadoProyecto.PUBLICADO;
        this.fechaAlta = new Date();
        this.fechaLimite = fechaLimiteInstancia;
        this.fechaCierre = null;
        this.enlaceSistemaEnFuncionamiento = enlaceSistemaEnFuncionamiento;
        this.enlaceCodigoFuente = enlaceCodigoFuente;
        this.colectivo = colectivo;
        this.perfiles = perfiles.map(p => (p instanceof Perfil ? p : new Perfil(p)));
        this.colaboraciones = [];
        this.hitos = [];
    }

    estaCerrado() {
        return this.estado === EstadoProyecto.CERRADO;
    }

    anotarColaborador(personaColaboradora, { esAnonima = false } = {}) {
        if (this.estaCerrado()) {
            throw new ProyectoCerradoError(this.id);
        }

        if (!this.admiteA(personaColaboradora)) {
            throw new HabilidadNoCumpleError();
        }

        const colaboracion = new Colaboracion({
            personaColaboradora,
            proyecto: this,
            esAnonima,
        });

        this._agregarColaboracion(colaboracion);
        personaColaboradora._agregarColaboracion(colaboracion);

        return colaboracion;
    }

    // Cumple al menos un perfil. Si el proyecto no definió perfiles, no hay requisitos.
    admiteA(personaColaboradora) {
        if (this.perfiles.length === 0) return true;

        return this.perfiles.some(perfil =>
            perfil.cumpleRequisitos(personaColaboradora)
        );
    }

    _agregarColaboracion(colaboracion) {
        this.colaboraciones.push(colaboracion);
    }

    agregarPerfil(nuevoPerfil) {
        if (!(nuevoPerfil instanceof Perfil)) {
            throw new DomainError("El perfil debe ser una instancia de Perfil");
        }

        this.perfiles.push(nuevoPerfil);
    }

    agregarHito(nuevoHito) {
        if (!(nuevoHito instanceof Hito)) {
            throw new DomainError("El hito debe ser una instancia de Hito");
        }

        if (nuevoHito.proyecto.id !== this.id) {
            throw new DomainError(
                "El hito no pertenece a este proyecto"
            );
        }

        const existe = this.hitos.some(
            hito => hito.id === nuevoHito.id
        );

        if (existe) {
            throw new DomainError(
                "El hito ya está agregado al proyecto"
            );
        }

        this.hitos.push(nuevoHito);
    }

    eliminarHito(hitoId) {
        const hito = this.hitos.find(
            hito => hito.id === hitoId
        );

        if (!hito) {
            throw new DomainError(
                "El hito no pertenece a este proyecto"
            );
        }

        this.hitos = this.hitos.filter(
            hito => hito.id !== hitoId
        );
    }

    cerrar() {
        if (this.estaCerrado()) {
            throw new ProyectoCerradoError(this.id);
        }

        this.estado = EstadoProyecto.CERRADO;
        this.fechaCierre = new Date();
    }

    obtenerPerfilPorId(perfilId) {
        const perfil = this.perfiles.find(
            perfil => perfil.id === perfilId
        );

        if (!perfil) {
            throw new PerfilNotFoundError(perfilId);
        }

        return perfil;
    }

    static reconstruir({
        id,
        titulo,
        descripcion,
        colectivo,
        estado,
        fechaAlta,
        fechaLimite,
        fechaCierre,
        enlaceSistemaEnFuncionamiento,
        enlaceCodigoFuente
    }) {
        const proyecto = Object.create(Proyecto.prototype);

        Object.assign(proyecto, {
            id,
            titulo,
            descripcion,
            colectivo,
            estado,
            fechaAlta,
            fechaLimite,
            fechaCierre,
            enlaceSistemaEnFuncionamiento,
            enlaceCodigoFuente,
            perfiles: [],
            colaboraciones: [],
            hitos: [],
        });

        return proyecto;
    }
}
