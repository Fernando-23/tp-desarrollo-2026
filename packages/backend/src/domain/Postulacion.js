import { randomUUID } from "node:crypto";
import { types } from "node:util";
import { DomainError } from "./errors/DomainError.js";
import { ConflictError } from "./errors/ConflictError.js";
import { EstadoPostulacion } from "./enums/EstadoPostulacion.js";
import { OrigenBaja } from "./enums/OrigenBaja.js";
import { PersonaColaboradora } from "./PersonaColaboradora.js";
import { Perfil } from "./Perfil.js";

const esFechaValida = fecha => types.isDate(fecha) && !Number.isNaN(fecha.getTime());

export class Postulacion {
  constructor({
    id,
    fechaPostulacion = new Date(),
    fechaRevision = null,
    estado = EstadoPostulacion.PENDIENTE,
    esAnonima = false,
    fechaBaja = null,
    origenBaja = null,
    personaColaboradora,
    perfil,
  }) {
    if (!(personaColaboradora instanceof PersonaColaboradora)) throw new DomainError("La personaColaboradora debe ser una instancia de PersonaColaboradora");
    if (!(perfil instanceof Perfil)) throw new DomainError("El perfil debe ser una instancia de Perfil");
    if (!Object.values(EstadoPostulacion).includes(estado)) throw new DomainError("El estado de la postulación debe ser válido");
    if (typeof esAnonima !== "boolean") throw new DomainError("El argumento esAnonima debe ser un boolean");
    if (!esFechaValida(fechaPostulacion)) throw new DomainError("La fecha de postulación debe ser válida");
    if (fechaRevision !== null && !esFechaValida(fechaRevision)) throw new DomainError("La fecha de revisión debe ser válida");
    if (fechaBaja !== null && !esFechaValida(fechaBaja)) throw new DomainError("La fecha de baja debe ser válida");
    if (origenBaja !== null && !Object.values(OrigenBaja).includes(origenBaja)) throw new DomainError("El origen de baja debe ser válido");

    this.id = id ?? randomUUID();
    this.fechaPostulacion = fechaPostulacion;
    this.fechaRevision = fechaRevision;
    this.estado = estado;
    this.esAnonima = esAnonima;
    this.fechaBaja = fechaBaja;
    this.origenBaja = origenBaja;
    this.personaColaboradora = personaColaboradora;
    this.perfil = perfil;
  }

  habilitaCompartirDatos() {
    return this.estado === EstadoPostulacion.ACEPTADA;
  }

  aceptar() {
    if (this.estado !== EstadoPostulacion.PENDIENTE) throw new ConflictError("Solo se puede aceptar una postulación pendiente");
    if (!this.perfil.tieneCupoDisponible()) throw new ConflictError("Se alcanzó el límite de colaboraciones del perfil");

    this.estado = EstadoPostulacion.ACEPTADA;
    this.fechaRevision = new Date();
    return this;
  }

  rechazar() {
    if (this.estado !== EstadoPostulacion.PENDIENTE) throw new ConflictError("Solo se puede rechazar una postulación pendiente");

    this.estado = EstadoPostulacion.RECHAZADA;
    this.fechaRevision = new Date();
    return this;
  }

  darDeBaja(origen, fecha = new Date()) {
    if (this.estado !== EstadoPostulacion.ACEPTADA) throw new ConflictError("Solo se puede dar de baja una postulación aceptada");
    if (!Object.values(OrigenBaja).includes(origen)) throw new DomainError("El origen de baja debe ser válido");
    if (!esFechaValida(fecha)) throw new DomainError("La fecha de baja debe ser válida");

    this.estado = EstadoPostulacion.BAJA;
    this.fechaBaja = fecha;
    this.origenBaja = origen;
    return this;
  }
}
