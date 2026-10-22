import { ColectivoNotFoundError } from '../domain/errors/ColectivoErrors.js';
import { ProyectoNotFoundError } from '../domain/errors/ProyectoErrors.js';
import { Proyecto } from '../domain/Proyecto.js';
import { Perfil } from '../domain/Perfil.js'
import { HabilidadNotFoundError } from '../domain/errors/HabilidadErrors.js';
import { ColaboradorNotFoundError } from '../domain/errors/ColaboradorErrors.js';


export class ProyectoService {
    constructor(proyectoRepository, colectivoService, habilidadService, colaboradorService, colaboracionRepository) {
        this.proyectoRepository = proyectoRepository;
        this.colectivoService = colectivoService;
        this.habilidadService = habilidadService;
        this.colaboradorService = colaboradorService;
        this.colaboracionRepository = colaboracionRepository
    }

    async crearProyecto(datos) {
        const colectivo = await this.colectivoService.obtenerColectivoPorId(datos.colectivoId);
        if (!colectivo) {
            throw new ColectivoNotFoundError(datos.colectivoId);
        }


        const nuevoProyecto = new Proyecto({
            titulo: datos.titulo,
            descripcion: datos.descripcion,
            colectivo: colectivo,
            fechaLimite: datos.fechaLimite,
            busquedaAbierta: datos.busquedaAbierta,
            busquedaAbiertaHasta: datos.busquedaAbiertaHasta,
            enlaceSistemaEnFuncionamiento: datos.enlaceSistemaEnFuncionamiento,
            enlaceCodigoFuente: datos.enlaceCodigoFuente,
        });

        for (const datosPerfil of datos.perfiles ?? []) {
            const habilidadesRequeridas = await this._resolverHabilidades(datosPerfil.habilidadesRequeridas ?? []);
            const habilidadesOpcionales = await this._resolverHabilidades(datosPerfil.habilidadesOpcionales ?? []);

            nuevoProyecto.agregarPerfil(new Perfil({
                ...datosPerfil,
                habilidadesRequeridas,
                habilidadesOpcionales,
                proyecto: nuevoProyecto,
            }));
        }


    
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

    async _resolverHabilidades(codigos) {
        return Promise.all(codigos.map(async (codigo) => {
            const habilidad = await this.habilidadService.buscarPorCodigo(codigo);
            if (!habilidad) throw new HabilidadNotFoundError(codigo);
            return habilidad;
        }));
    }

    async buscarPorHabilidadesDeColaborador(colaboradorId) {
        const colaborador = await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        if (!colaborador) throw new ColaboradorNotFoundError(colaboradorId);

        const codigos = colaborador.habilidades.map(h => h.codigo);

        return await this.proyectoRepository.findAbiertosParaHabilidades(codigos);
    }
    
    async buscarPorPerfilDeProyecto(proyectoId,perfilId){
        const proyecto = await this.obtenerProyectoPorId(proyectoId);

        const perfil = proyecto.obtenerPerfilPorId(perfilId);

        const codigos = perfil.habilidadesRequeridas.map(h => h.codigo);
        
        return await this.colaboradorService.buscarConTodasLasHabilidades(codigos);
    }

    async obtenerProyectoConColaboraciones(id) {
    const proyecto = await this.obtenerProyectoPorId(id);
    proyecto.colaboraciones = await this.colaboracionRepository.findResumenByProyectoIds([id]);
    return proyecto;
    }

    async obtenerTodosConColaboraciones() {
        const proyectos = await this.proyectoRepository.findAll();
        const resumenes = await this.colaboracionRepository.findResumenByProyectoIds(proyectos.map(p => p.id));
        
        const porProyecto = new Map();
        for (const r of resumenes) {
            porProyecto.set(r.proyecto, [...(porProyecto.get(r.proyecto) ?? []), r]);
        }
        for (const p of proyectos) p.colaboraciones = porProyecto.get(p.id) ?? [];
        return proyectos;
    }
    
}
