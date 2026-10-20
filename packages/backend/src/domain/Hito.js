
import { DomainError } from "./errors/DomainError.js";
import { Proyecto } from "./Proyecto.js";
import { randomUUID } from "node:crypto";

export class Hito {
    constructor({
        id,
        fecha = new Date(),
        porcentajeConcrecion = 0,
        descripcion,
        proyecto
    }) {
        if (!descripcion) {
            throw new DomainError("El hito debe tener una descripcion");
        }

        if (!proyecto || !(proyecto instanceof Proyecto)) {
            throw new DomainError("El proyecto debe ser una instancia de Proyecto");
        }

        this.id = id ?? randomUUID();
        this.fecha = fecha;
        this.porcentajeConcrecion = porcentajeConcrecion;
        this.descripcion = descripcion;
        this.proyecto = proyecto;
    }

    actualizarDescripcion(nuevaDescripcion) {
        if (typeof nuevaDescripcion !== "string" ||
            nuevaDescripcion.trim().length < 3) {
            throw new DomainError("La descripción debe tener al menos 3 caracteres");
        }

        this.descripcion = nuevaDescripcion.trim();
    }

    actualizarPorcentaje(nuevoPorcentaje) {
        if (!Number.isInteger(nuevoPorcentaje) ||
            nuevoPorcentaje < 0 ||
            nuevoPorcentaje > 100) {
            throw new DomainError("El porcentaje debe ser un entero entre 0 y 100");
        }

        this.porcentajeConcrecion = nuevoPorcentaje;
    }

    actualizarFecha(nuevaFecha) {
        if (!(nuevaFecha instanceof Date) ||
            Number.isNaN(nuevaFecha.getTime())) {
            throw new DomainError("La fecha debe ser válida");
        }

        this.fecha = nuevaFecha;
    }
}
