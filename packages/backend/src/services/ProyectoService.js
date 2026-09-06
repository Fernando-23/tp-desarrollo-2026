import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { Proyecto } from '../domain/Proyecto.js';

export class ProyectoService {
    constructor(proyectoRepository) {
        this.proyectoRepository = proyectoRepository;
    }

    async crearProyecto(datos) {
        const nuevoProyecto = new Proyecto({
            id: Date.now().toString(),
            ...datos
        });
        return await this.proyectoRepository.save(nuevoProyecto);
    }

    async cerrarProyecto(id) {
        const proyecto = await this.proyectoRepository.findById(id);
        if (!proyecto) throw new NotFoundError(`Proyecto con id ${id} no encontrado`);
        
        proyecto.cerrar(); 
        return await this.proyectoRepository.save(proyecto);
    }

    async obtenerProyectoPorId(id) {
        const proyecto = await this.proyectoRepository.findById(id);
        if (!proyecto) throw new NotFoundError(`Proyecto con id ${id} no encontrado`);
        return proyecto;
    }

    async obtenerTodosLosProyectos() {
        return await this.proyectoRepository.findAll();
    }
}