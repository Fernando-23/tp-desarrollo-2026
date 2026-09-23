import {ConflictError} from './ConflictError.js';

export class ProyectoCerradoError extends ConflictError {
  constructor(proyectoId) {
    super(`No se puede anotar al colaborador: el proyecto con id ${proyectoId} se encuentra cerrado.`);
  }
}