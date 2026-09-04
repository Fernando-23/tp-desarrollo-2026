import {DomainError} from "./errors/DomainError.js";

export class TipoColectivo {
  constructor({ nombre }) {
    if (!nombre) throw new DomainError('El tipo de colectivo debe tener un nombre');
    this.nombre = nombre;
  }
}
