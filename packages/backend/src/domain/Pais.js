import {DomainError} from './errors/DomainError';

export class Pais {
  constructor({ nombre }) {
    if (!nombre) throw new DomainError('El pais debe tener un nombre');
    this.nombre = nombre;
  }
}

