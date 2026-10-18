import { HabilidadMissingFieldError } from './errors/HabilidadErrors.js';

export class Habilidad {
  constructor({ id, titulo, codigo, descripcion }) {
    if (!titulo) throw new HabilidadMissingFieldError('titulo');
    if (!codigo) throw new HabilidadMissingFieldError('codigo');
    if (!descripcion) throw new HabilidadMissingFieldError('descripcion');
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
      .replace(/\s+/g, '_');
  }
}