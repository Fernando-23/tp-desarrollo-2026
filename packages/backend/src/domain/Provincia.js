import {DomainError} from './errors/DomainError.js';

export class Provincia {
  constructor({ nombre }) {
    if (!nombre) throw new DomainError('La provincia debe tener un nombre');
    this.nombre = nombre;
  }
}