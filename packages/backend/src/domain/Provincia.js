import {DomainError} from './errors/DomainError';

export class Provincia {
  constructor({ nombre }) {
    if (!nombre) throw new DomainError('La provincia debe tener un nombre');
    this.nombre = nombre;
  }
}