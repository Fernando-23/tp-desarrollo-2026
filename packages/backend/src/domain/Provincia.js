import {DomainError} from './errors/DomainError.js';

export class Provincia {
  constructor({ id, nombre, pais }) {
    if (!nombre) throw new DomainError('La provincia debe tener un nombre');
    this.id = id;
    this.nombre = nombre;
    this.pais = pais || null; // Referencia opcional a pais
  }
}