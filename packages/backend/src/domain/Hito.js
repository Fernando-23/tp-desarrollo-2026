import { DomainError } from "./errors/DomainError.js";
import { Proyecto } from "./Proyecto.js";
import { randomUUID } from "node:crypto";
import { types } from "node:util";

export class Hito {
  constructor({ id, fecha = new Date(), porcentajeConcrecion = 0, descripcion, proyecto }) {
    if (!descripcion) throw new DomainError("El hito debe tener una descripcion");
    if (!proyecto || !(proyecto instanceof Proyecto)) throw new DomainError("El proyecto debe ser una instancia de Proyecto");

    this.id = id ?? randomUUID();
    this.fecha = fecha;
    this.porcentajeConcrecion = porcentajeConcrecion;
    this.descripcion = descripcion;
    this.proyecto = proyecto;
  }

  // Las lecturas históricas conservan el constructor; las nuevas escrituras se validan completas.
  static crear(datos) {
    const hito = new Hito(datos);
    hito.actualizarDescripcion(datos.descripcion);
    hito.actualizarPorcentaje(datos.porcentajeConcrecion);
    hito.actualizarFecha(hito.fecha);
    return hito;
  }

  actualizarDescripcion(nuevaDescripcion) {
    if (typeof nuevaDescripcion !== "string" || nuevaDescripcion.trim().length < 3) {
      throw new DomainError("La descripción debe tener al menos 3 caracteres");
    }

    this.descripcion = nuevaDescripcion.trim();
  }

  actualizarPorcentaje(nuevoPorcentaje) {
    if (!Number.isInteger(nuevoPorcentaje) || nuevoPorcentaje < 1 || nuevoPorcentaje > 100) {
      throw new DomainError("Ingresá un número entero entre 1 y 100, sin decimales");
    }

    this.porcentajeConcrecion = nuevoPorcentaje;
  }

  actualizarFecha(nuevaFecha) {
    if (!types.isDate(nuevaFecha) || Number.isNaN(nuevaFecha.getTime())) {
      throw new DomainError("La fecha debe ser válida");
    }

    this.fecha = nuevaFecha;
  }
}
