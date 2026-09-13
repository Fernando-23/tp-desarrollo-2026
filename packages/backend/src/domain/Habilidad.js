import {DomainError} from './errors/DomainError.js';

export class Habilidad {
  constructor({ id, titulo, codigo, descripcion }) {
    if (!titulo) throw new DomainError('La habilidad debe tener un titulo');
    if (!codigo) throw new DomainError('La habilidad debe tener un codigo');
    if (!descripcion) throw new DomainError('La habilidad debe tener una descripcion');
    this.id = id;
    this.titulo = titulo;
    this.codigo = codigo;
    this.descripcion = descripcion;
  }

  // Codigo = Titulo normalizado por enunciado (provisorio)
  static normalizarCodigo(titulo) {
    return titulo
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '-');
  }
}