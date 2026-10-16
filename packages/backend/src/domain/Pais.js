import { UbicacionMissingFieldError } from './errors/ColectivoErrors.js';
import { randomUUID } from "node:crypto";

export class Pais {
  constructor({ nombre, id }) {
    if (!nombre) throw new UbicacionMissingFieldError('nombre', 'pais');
    this.id = id ?? randomUUID();
    this.nombre = nombre;
  }
}

