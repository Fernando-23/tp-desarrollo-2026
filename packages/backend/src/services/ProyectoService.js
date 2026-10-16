import { ColectivoNotFoundError } from '../domain/errors/ColectivoErrors.js';
import { ProyectoNotFoundError } from '../domain/errors/ProyectoErrors.js';
import { Proyecto } from '../domain/Proyecto.js';
import { Perfil } from '../domain/Perfil.js'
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


        const nuevoProyecto = new Proyecto({
            titulo: datos.titulo,
            descripcion: datos.descripcion,
            colectivo: colectivo,
            fechaLimite: datos.fechaLimite,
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

        
        const proyectos = await this.proyectoRepository.findAll(); //este findall cuando metamos mongo vuela

        return proyectos.filter((proyecto) =>
            !proyecto.estaCerrado() &&
            proyecto.perfiles.some((perfil) => colaborador.encajaConPerfil(perfil))
        );
    }
    
    async buscarPorPerfilDeProyecto(proyectoId,perfilId){
        const proyecto = await this.obtenerProyectoPorId(proyectoId);

        const perfil = proyecto.obtenerPerfilPorId(perfilId);

        const colaboradores = await this.colaboradorService.obtenerTodosLosColaboradores(); //la misma idea que el anterior, cuando metamos mongo esto vuela
        
        return colaboradores.filter((colaborador) => colaborador.encajaConPerfil(perfil));
    }

}