import { DomainError } from "./errors/DomainError.js";
import { Pais } from "./Pais.js";
import { Provincia } from "./Provincia.js";
import { randomUUID } from "node:crypto";
import { TipoColectivo } from "./TipoColectivo.js";
import { Notificacion } from "./Notificacion.js";
import { ConflictError } from "./errors/ConflictError.js";
import { ColectivoMissingFieldError, ColectivoParamInvalidoError } from './errors/ColectivoErrors.js';

export class Colectivo {
  constructor({ id, nombre, descripcion, tipo, pais = null, provincia = null, ciudad = null, redesSociales = [] }) {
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
    this.redesSociales = redesSociales;
    this.proyectos = [];
    this.notificacionesEnviadas = [];
  }

  actualizarDatosGenerales(datos) {
    if (!datos || typeof datos !== "object" || Array.isArray(datos) ||
        Object.keys(datos).some(campo => !["nombre", "descripcion", "ciudad", "redesSociales"].includes(campo))) {
      throw new DomainError("Solo se pueden editar nombre, descripción y ciudad.");
    }
    const cambios = {};
    for (const [campo, minimo] of [["nombre", 3], ["descripcion", 10]]) {
      if (datos[campo] === undefined) continue;
      if (typeof datos[campo] !== "string" || datos[campo].trim().length < minimo) {
        throw new DomainError(`El campo ${campo} debe tener al menos ${minimo} caracteres`);
      }
      cambios[campo] = datos[campo].trim();
    }
    if (datos.ciudad !== undefined) {
      if (datos.ciudad !== null && typeof datos.ciudad !== "string") {
        throw new DomainError("La ciudad debe ser texto o null.");
      }
      const ciudad = datos.ciudad?.trim() || null;
      if (ciudad !== null && ciudad.length < 3) {
        throw new DomainError("La ciudad debe tener al menos 3 caracteres o quedar vacía.");
      }
      cambios.ciudad = ciudad;
    }
    if (datos.redesSociales !== undefined) {
      if (!Array.isArray(datos.redesSociales)) throw new DomainError("Las redes sociales deben ser una lista.");
      cambios.redesSociales = datos.redesSociales;
    }
    if (!Object.keys(cambios).length) throw new DomainError("Debe indicar al menos un dato del colectivo.");
    Object.assign(this, cambios);
    return cambios;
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
