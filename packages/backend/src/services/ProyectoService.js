import { ColectivoNotFoundError } from '../domain/errors/ColectivoErrors.js';
import { ProyectoNotFoundError, ProyectoDeOtroColectivoError } from '../domain/errors/ProyectoErrors.js';
import { Proyecto } from '../domain/Proyecto.js';
import { Perfil } from '../domain/Perfil.js'
import { HabilidadNotFoundError } from '../domain/errors/HabilidadErrors.js';
import { ColaboradorNotFoundError } from '../domain/errors/ColaboradorErrors.js';


export class ProyectoService {
    constructor(proyectoRepository, colectivoService, habilidadService, colaboradorService, postulacionRepository) {
        this.proyectoRepository = proyectoRepository;
        this.colectivoService = colectivoService;
        this.habilidadService = habilidadService;
        this.colaboradorService = colaboradorService;
        this.postulacionRepository = postulacionRepository;
        this.webhookService = null;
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
        await this.postulacionRepository.cargarEnProyectos([proyecto]);
        const guardado = await this.proyectoRepository.save(proyecto);
        if (this.webhookService) {
            try {
                void this.webhookService
                    .notificarEvento(proyecto.colectivo.id, "proyecto.cerrado", { proyectoId: id })
                    .catch(error => console.error("No se pudo enviar webhook:", error));
            } catch (error) {
                console.error("No se pudo enviar webhook:", error);
            }
        }
        return guardado;
    }

    async actualizarProyecto(id, datos, colectivoId) {
        const proyecto = await this.obtenerProyectoPorId(id);
        if (proyecto.colectivo.id !== colectivoId) throw new ProyectoDeOtroColectivoError();

        const cambios = proyecto.actualizarDatosGenerales(datos);
        const actualizado = await this.proyectoRepository.actualizarDatosGenerales(id, cambios);
        if (!actualizado) throw new ProyectoNotFoundError(id);

        await this.postulacionRepository.cargarEnProyectos([proyecto]);
        return proyecto;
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

    async buscarPorHabilidadesDeColaborador(colaboradorId, { q, ...filtros } = {}) {
        
        const colaborador = await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        if (!colaborador) throw new ColaboradorNotFoundError(colaboradorId);

        const codigos = colaborador.habilidades.map(h => h.codigo);

        if (filtros.habilidades?.length) await this._resolverHabilidades(filtros.habilidades);

        const proyectos = await this.proyectoRepository.findAbiertosParaHabilidades(codigos, { q, ...filtros });
        await this.postulacionRepository.cargarEnProyectos(proyectos);
        return this._armarResultadosBusqueda(proyectos, { colaborador, filtros, soloCompatibles: true });
    }

    async prepararResultadosBusqueda(proyectos, { colaboradorId, filtros = {} } = {}) {
        const colaborador = colaboradorId
            ? await this.colaboradorService.obtenerColaboradorPorId(colaboradorId)
            : null;
        if (colaboradorId && !colaborador) throw new ColaboradorNotFoundError(colaboradorId);
        return this._armarResultadosBusqueda(proyectos, { colaborador, filtros });
    }

    _armarResultadosBusqueda(proyectos, { colaborador, filtros, soloCompatibles = false }) {
        const codigos = new Set(colaborador?.habilidades.map(h => h.codigo));
        return proyectos.map(proyecto => ({
            proyecto,
            ...(colaborador ? { coincidencias: proyecto.perfiles.map(perfil => ({
                perfilId: perfil.id,
                coincidencia: perfil.calcularCoincidencia(colaborador),
            })) } : {}),
            ...(filtros.habilidades?.length || filtros.modalidad || filtros.abiertos ? {
                perfilesCoincidentes: proyecto.perfiles.filter(perfil =>
                    (!filtros.abiertos || perfil.estaBusquedaAbierta()) &&
                    (!soloCompatibles || perfil.habilidadesRequeridas.some(h => codigos.has(h.codigo))) &&
                    (!filtros.habilidades?.length || perfil.habilidadesRequeridas.some(h => filtros.habilidades.includes(h.codigo))) &&
                    (!filtros.modalidad || perfil.modalidadesColaboracion.includes(filtros.modalidad))
                ).map(perfil => perfil.id),
            } : {}),
        }));
    }
    
    async buscarPorPerfilDeProyecto(proyectoId,perfilId){
        const proyecto = await this.obtenerProyectoPorId(proyectoId);

        const perfil = proyecto.obtenerPerfilPorId(perfilId);

        const codigos = perfil.habilidadesRequeridas.map(h => h.codigo);
        
        const personas = await this.colaboradorService.buscarConAlgunaHabilidad(codigos);
        return personas.map(persona => ({ persona, coincidencia: perfil.evaluarCompatibilidad(persona) }))
            .filter(resultado => resultado.coincidencia !== null)
            .sort((a, b) => {
                const porNivel = Number(b.coincidencia.nivel === 'TOTAL') - Number(a.coincidencia.nivel === 'TOTAL');
                const porOpcionales = b.coincidencia.cantidadOpcionalesCoincidentes - a.coincidencia.cantidadOpcionalesCoincidentes;
                const nombreA = a.persona.nombreFantasia?.trim() || a.persona.id;
                const nombreB = b.persona.nombreFantasia?.trim() || b.persona.id;
                return porNivel || porOpcionales || nombreA.localeCompare(nombreB, 'es', { sensitivity: 'base' })
                    || a.persona.id.localeCompare(b.persona.id);
            });
    }

    async obtenerProyectoConPostulaciones(id) {
        const proyecto = await this.obtenerProyectoPorId(id);
        await this.postulacionRepository.cargarEnProyectos([proyecto]);
        return proyecto;
    }

    async obtenerTodosConPostulaciones(filtros = {}) {
        if (filtros.habilidades?.length) await this._resolverHabilidades(filtros.habilidades);
        const proyectos = Object.keys(filtros).length
            ? await this.proyectoRepository.findFiltrados(filtros)
            : await this.proyectoRepository.findAll();
        await this.postulacionRepository.cargarEnProyectos(proyectos);
        return proyectos;
    }

    // Variantes paginadas: mismos filtros que las de arriba, pero devuelven { proyectos, total } ordenados.
    async obtenerPaginaConPostulaciones(filtros = {}, paginacion) {
        if (filtros.habilidades?.length) await this._resolverHabilidades(filtros.habilidades);
        return this._cargarPagina(await this.proyectoRepository.findFiltradosPaginados(filtros, undefined, paginacion));
    }

    async buscarPaginaPorInput(query, filtros = {}, paginacion) {
        if (filtros.habilidades?.length) await this._resolverHabilidades(filtros.habilidades);
        if (!String(query ?? "").trim()) return { proyectos: [], total: 0 };
        return this._cargarPagina(await this.proyectoRepository.findFiltradosPaginados({ ...filtros, q: query }, undefined, paginacion));
    }

    async buscarPaginaPorHabilidadesDeColaborador(colaboradorId, { q, ...filtros } = {}, paginacion) {
        const colaborador = await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        if (!colaborador) throw new ColaboradorNotFoundError(colaboradorId);
        if (filtros.habilidades?.length) await this._resolverHabilidades(filtros.habilidades);

        const codigos = colaborador.habilidades.map(h => h.codigo);
        const { proyectos, total } = await this._cargarPagina(
            await this.proyectoRepository.findFiltradosPaginados({ q, ...filtros }, codigos, paginacion));
        return { resultados: this._armarResultadosBusqueda(proyectos, { colaborador, filtros, soloCompatibles: true }), total };
    }

    async _cargarPagina(pagina) {
        await this.postulacionRepository.cargarEnProyectos(pagina.proyectos);
        return pagina;
    }

    async obtenerPorColectivoConPostulaciones(colectivoId, { q } = {}) {
        await this.colectivoService.obtenerColectivoPorId(colectivoId);
        const proyectos = q
            ? await this.proyectoRepository.findByInput(q, { colectivoId })
            : await this.proyectoRepository.findByColectivoId(colectivoId);
        await this.postulacionRepository.cargarEnProyectos(proyectos);
        return proyectos;
    }
    
    async buscarProyectoPorInput (query, filtros = {}) {
       if (filtros.habilidades?.length) await this._resolverHabilidades(filtros.habilidades);
       const proyectos = Object.keys(filtros).length && String(query ?? "").trim()
           ? await this.proyectoRepository.findFiltrados({ ...filtros, q: query })
           : await this.proyectoRepository.findByInput(query);
       await this.postulacionRepository.cargarEnProyectos(proyectos);
       return proyectos;
    }
}
