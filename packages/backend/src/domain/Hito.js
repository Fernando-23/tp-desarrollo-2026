import { randomUUID } from "node:crypto";
import { DomainError } from "./errors/DomainError.js";

export class Hito {
    constructor({
        id = randomUUID(),
        descripcion,
        porcentajeConcrecion,
        fecha = new Date(),
        proyecto
    }) {
        if (!proyecto?.id) {
            throw new DomainError("El hito debe pertenecer a un proyecto");
        }

        this.id = id;
        this.proyecto = proyecto;

        this.actualizarDescripcion(descripcion);
        this.actualizarPorcentaje(porcentajeConcrecion);
        this.actualizarFecha(fecha);
    }

    actualizarDescripcion(nuevaDescripcion) {
        if (typeof nuevaDescripcion !== "string" ||
            nuevaDescripcion.trim().length < 3) {
            throw new DomainError(
                "La descripción debe tener al menos 3 caracteres"
            );
        }

        this.descripcion = nuevaDescripcion.trim();
    }

    actualizarPorcentaje(nuevoPorcentaje) {
        if (!Number.isInteger(nuevoPorcentaje) ||
            nuevoPorcentaje < 0 ||
            nuevoPorcentaje > 100) {
            throw new DomainError(
                "El porcentaje debe ser un entero entre 0 y 100"
            );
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
