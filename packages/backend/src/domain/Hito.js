import { DomainError } from "./errors/DomainError.js";
import { Proyecto } from "./Proyecto.js";
import { randomUUID } from "node:crypto";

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

  actualizarPorcentajeConcrecion(nuevoPorcentaje) {
    if (typeof nuevoPorcentaje !== "number" || Number.isNaN(nuevoPorcentaje)) {
      throw new DomainError("El porcentaje de concreción debe ser un número");
    }
    this.porcentajeConcrecion = nuevoPorcentaje;
  }
}
