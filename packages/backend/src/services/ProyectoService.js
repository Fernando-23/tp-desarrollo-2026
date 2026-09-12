import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { Proyecto } from '../domain/Proyecto.js';

export class ProyectoService {
      constructor(proyectoRepository, colectivoRepository, habilidadRepository) {
        this.proyectoRepository = proyectoRepository;
        this.colectivoRepository = colectivoRepository;
        this.habilidadRepository = habilidadRepository;
    }

    async crearProyecto(datos) {
        const colectivo = await this.colectivoRepository.obtenerPorId(datos.colectivoId);
        if (!colectivo) {
            throw new NotFoundError(`El colectivo con ID ${datos.colectivoId} no existe.`);
        }

        // Suponiendo que las habilidades requeridas son un array de CODIGOS
        const habilidades = await Promise.all(
            datos.habilidadesRequeridas.map(async (codigo) => {
                const habilidad = await this.habilidadRepository.buscarPorCodigo(codigo);
                if (!habilidad) {
                    throw new Error(`La habilidad con codigo '${codigo}' no es valida o no esta precargada.`);
                }
                return habilidad;
            })
        );



        const nuevoProyecto = new Proyecto({
            id: Date.now().toString(),
            titulo: datos.titulo,
            descripcion: datos.descripcion,
            unidadCompromiso: datos.unidadCompromiso,
            cantidadHoras: datos.cantidadHoras,
            modalidadesColaboracion: datos.modalidadesColaboracion,
            colectivo: colectivo, 
            habilidadesRequeridas: habilidades 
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