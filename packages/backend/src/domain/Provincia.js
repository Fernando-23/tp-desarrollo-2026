import {DomainError} from './errors/DomainError.js';
import { randomUUID } from "node:crypto";

export class Provincia {
  constructor({ nombre,id}) {
    if (!nombre) throw new DomainError('La provincia debe tener un nombre');
    this.id = id ?? randomUUID()
    this.nombre = nombre;
  }
}