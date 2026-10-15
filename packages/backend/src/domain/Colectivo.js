import { DomainError } from "./errors/DomainError.js";
import { Pais } from "./Pais.js";
import { Provincia } from "./Provincia.js";
import { randomUUID } from "node:crypto";
import { TipoColectivo } from "./TipoColectivo.js";
import { Notificacion } from "./Notificacion.js";
import { ConflictError } from "./errors/ConflictError.js";
import { ColectivoMissingFieldError, ColectivoParamInvalidoError } from './errors/ColectivoErrors.js';

export class Colectivo {
  constructor({ id, nombre, descripcion, tipo, pais = null, provincia = null, ciudad = null }) {
    if (!nombre) throw new ColectivoMissingFieldError("nombre");
    if (!descripcion) throw new ColectivoMissingFieldError("descripcion");
    if (!(tipo instanceof TipoColectivo)) throw new ColectivoParamInvalidoError("tipo");

    if (pais !== null && !(pais instanceof Pais)) throw new ColectivoParamInvalidoError("pais");
    if (provincia !== null && !(provincia instanceof Provincia)) throw new ColectivoParamInvalidoError("provincia");

    this.id = id ?? randomUUID();
    this.nombre = nombre;
    this.descripcion = descripcion;
    this.tipo = tipo;
    this.pais = pais;
    this.provincia = provincia;
    this.ciudad = ciudad;
    this.proyectos = [];
    this.notificacionesEnviadas = [];
  }

  agregarProyecto (proyecto) {
    if (this.proyectos.some(p => p.id === proyecto.id)) {
      throw new ConflictError("El proyecto ya pertenece al colectivo");
    }
    this.proyectos.push(proyecto);
  }

  agregarNotificacion(notificacion) {
    if (!(notificacion instanceof Notificacion)) {
      throw new DomainError("La notificación debe ser una instancia de Notificación");
    }
    this.notificacionesEnviadas.push(notificacion);
  }
}
