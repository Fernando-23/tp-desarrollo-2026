import {DomainError} from './errors/DomainError.js';

export class Pais {
  constructor({ id, nombre }) {
    if (!nombre) throw new DomainError('El pais debe tener un nombre');
    this.id = id;
    this.nombre = nombre;
  }
}

