import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { Proyecto } from '../domain/Proyecto.js';
import { randomUUID } from "node:crypto";

export class ProyectoService {
    constructor(proyectoRepository, colectivoService, habilidadService) {
        this.proyectoRepository = proyectoRepository;
        this.colectivoService = colectivoService;
        this.habilidadService = habilidadService;
    }

    async crearProyecto(datos) {
        const colectivo = await this.colectivoService.obtenerColectivoPorId(datos.colectivoId);
        if (!colectivo) {
            throw new NotFoundError(`El colectivo con ID ${datos.colectivoId} no existe.`);
        }

        const habilidades = await Promise.all(
            datos.habilidadesRequeridas.map(async (codigo) => {
                const habilidad = await this.habilidadService.buscarPorCodigo(codigo);
                if (!habilidad) {
                    throw new NotFoundError(`La habilidad con código '${codigo}' no es válida o no está precargada.`);
                }
                return habilidad;
            })
        );

        const nuevoProyecto = new Proyecto({
            id: randomUUID(),
            titulo: datos.titulo,
            descripcion: datos.descripcion,
            unidadCompromiso: datos.unidadCompromiso,
            cantidadHoras: datos.cantidadHoras,
            modalidadesColaboracion: datos.modalidadesColaboracion,
            colectivo: colectivo, 
            habilidadesRequeridas: habilidades,
            fechaLimite: datos.fechaLimite,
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