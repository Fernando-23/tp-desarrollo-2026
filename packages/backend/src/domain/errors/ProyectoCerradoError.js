import {DomainError} from './DomainError.js';

export class ProyectoCerradoError extends DomainError {
  constructor(proyectoId) {
    super(`El proyecto ${proyectoId} está cerrado y no admite nuevas colaboraciones`);
  }
}