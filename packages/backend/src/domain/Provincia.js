import { UbicacionMissingFieldError } from './errors/ColectivoErrors.js';
import { randomUUID } from "node:crypto";

export class Provincia {
  constructor({ nombre,id}) {
    if (!nombre) throw new UbicacionMissingFieldError('nombre', 'provincia');
    this.id = id ?? randomUUID()
    this.nombre = nombre;
  }
}