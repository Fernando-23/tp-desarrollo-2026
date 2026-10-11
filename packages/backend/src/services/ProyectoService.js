import { ColectivoNotFoundError } from '../domain/errors/ColectivoErrors.js';
import { ProyectoNotFoundError } from '../domain/errors/ProyectoErrors.js';
import { Proyecto } from '../domain/Proyecto.js';
import { randomUUID } from "node:crypto";
import { HabilidadNotFoundError } from '../domain/errors/HabilidadErrors.js';
import { ColaboradorNotFoundError } from '../domain/errors/ColaboradorErrors.js';

export class ProyectoService {
    constructor(proyectoRepository, colectivoService, habilidadService, colaboradorService) {
        this.proyectoRepository = proyectoRepository;
        this.colectivoService = colectivoService;
        this.habilidadService = habilidadService;
        this.colaboradorService = colaboradorService;
    }

    async crearProyecto(datos) {
        const colectivo = await this.colectivoService.obtenerColectivoPorId(datos.colectivoId);
        if (!colectivo) {
            throw new ColectivoNotFoundError(datos.colectivoId);
        }

        const habilidades = await Promise.all(
            datos.habilidadesRequeridas.map(async (codigo) => {
                const habilidad = await this.habilidadService.buscarPorCodigo(codigo);
                if (!habilidad) {
                    throw new HabilidadNotFoundError(codigo);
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
        if (!proyecto) throw new ProyectoNotFoundError(id);
        
        proyecto.cerrar(); 
        return await this.proyectoRepository.save(proyecto);
    }

    async obtenerProyectoPorId(id) {
        const proyecto = await this.proyectoRepository.findById(id);
        if (!proyecto) throw new ProyectoNotFoundError(id);
        return proyecto;
    }

    async obtenerTodosLosProyectos() {
        return await this.proyectoRepository.findAll();
    }

    async buscarPorHabilidadesDeColaborador(colaboradorId) {
        const colaborador = await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        if (!colaborador) throw new ColaboradorNotFoundError(colaboradorId);

        
        const proyectos = await this.proyectoRepository.findAll(); //este findall cuando metamos mongo vuela

        return proyectos.filter((proyecto) =>
            !proyecto.estaCerrado() &&
            proyecto.perfiles.some((perfil) => this._encajaConPerfil(colaborador, perfil))
        );
    }

    _encajaConPerfil(colaborador, perfil) { //perfil lo deje aca pq todavia no tengo el nuevo dominio, pero pinta para moverlo
        const habilidadesColaborador = colaborador.habilidades.map((h) => h.codigo);
        return perfil.habilidadesRequeridas.every((requerida) =>
            habilidadesColaborador.includes(requerida.codigo)
        );
    }

}