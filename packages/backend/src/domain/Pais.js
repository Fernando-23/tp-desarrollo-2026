import {DomainError} from './errors/DomainError.js';
import { randomUUID } from "node:crypto";

export class Pais {
  constructor({ nombre, id }) {
    if (!nombre) throw new DomainError('El pais debe tener un nombre');
    this.id = id ?? randomUUID();
    this.nombre = nombre;
  }
}

