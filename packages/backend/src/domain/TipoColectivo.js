import {DomainError} from './errors/DomainError.js';

export class TipoColectivo {
  constructor({ id, nombre }) {
    if (!nombre) throw new DomainError('El tipo de colectivo debe tener un nombre');
    this.id = id;
    this.nombre = nombre;
  }
}
