import { Pais } from './Pais.js';
import { Provincia } from './Provincia.js';
import { randomUUID } from "node:crypto";
import { TipoColectivo } from './TipoColectivo.js';
import { ColectivoMissingFieldError,ColectivoParamInvalidoError } from './errors/ColectivoErrors.js';

export class Colectivo {
  constructor({ id, nombre, descripcion, tipo, pais = null, provincia = null, ciudad = null }) {
    if (!nombre) throw new ColectivoMissingFieldError('nombre');
    if (!descripcion) throw new ColectivoMissingFieldError('descripcion');
    if (!(tipo instanceof TipoColectivo)) throw new ColectivoParamInvalidoError('Tipo Colectivo');
    
    if (pais !== null && !(pais instanceof Pais))
      throw new ColectivoParamInvalidoError('Pais');
    if (provincia !== null && !(provincia instanceof Provincia))
      throw new ColectivoParamInvalidoError('Provincia');

    this.id = id ?? randomUUID();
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