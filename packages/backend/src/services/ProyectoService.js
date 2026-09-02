import Proyecto from '../domain/Proyecto.js';
import * as proyectoRepository from '../repositories/proyectoRepository.js';

export const crearProyecto = (datos) => {
  const nuevoProyecto = new Proyecto({
    id: Date.now().toString(), 
    ...datos
  });
  
  return proyectoRepository.guardar(nuevoProyecto);
};