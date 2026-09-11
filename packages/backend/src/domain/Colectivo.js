import {DomainError} from './errors/DomainError.js';
import { Pais } from './Pais.js';
import { Provincia } from './Provincia.js';
import crypto from 'crypto'; //para que jest no rompa

export class Colectivo {
  constructor({ id, nombre, descripcion, tipo, pais = null, provincia = null, ciudad = null }) {
    if (!nombre) throw new DomainError('El colectivo debe tener un nombre');
    if (!descripcion) throw new DomainError('El colectivo debe tener una descripcion');
    if (!tipo) throw new DomainError('El colectivo debe tener un tipo');
    
    if (pais !== null && !(pais instanceof Pais))
      throw new DomainError("El pais debe ser una instancia de Pais");
    if (provincia !== null && !(provincia instanceof Provincia))
      throw new DomainError("La provincia debe ser una instancia de Provincia");

    this.id = id ?? crypto.randomUUID();
    this.nombre = nombre;
    this.descripcion = descripcion;
    this.tipo = tipo; 
    this.pais = pais; 
    this.provincia = provincia; 
    this.ciudad = ciudad; 
    this.proyectos = [];
  }

  agregarProyecto(proyecto) {
    this.proyectos.push(proyecto);
  }
}