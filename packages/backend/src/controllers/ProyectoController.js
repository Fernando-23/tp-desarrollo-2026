import { proyectoSchema, actualizarProyectoSchema, proyectosColectivoParamsSchema } from "../schemas/ProyectoSchema.js";
import { AccesoDenegadoError } from "../domain/errors/AuthErrors.js";
import { busquedaProyectoInputSchema, busquedaProyectoSchema, busquedaProyectosColectivoSchema, listadoProyectosSchema, separarPaginacion } from "../schemas/BusquedaProyectoSchema.js"
import { ProyectoMapper } from "../mappers/ProyectoMapper.js";
import { ColaboradorMapper } from "../mappers/ColaboradorMapper.js"
import { ValidationError } from "../domain/errors/ValidationError.js";

export class ProyectoController {
    constructor(proyectoService) {
        this.proyectoService = proyectoService;
    }

    crear = async (req, res) => {
        const validacion = proyectoSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        // El dueño es el colectivo logueado. Si el body trae otro colectivoId, se rechaza.
        const { actorId } = req.usuario;
        if (validacion.data.colectivoId !== undefined && validacion.data.colectivoId !== actorId) {
            throw new AccesoDenegadoError("Solo podés crear proyectos para tu colectivo.");
        }
        const proyecto = await this.proyectoService.crearProyecto({ ...validacion.data, colectivoId: actorId });
        res.status(201).json(ProyectoMapper.toDto(proyecto));
    };

    cerrar = async (req, res) => {
        const proyecto = await this.proyectoService.cerrarProyecto(req.params.id);
        res.status(200).json(ProyectoMapper.toDto(proyecto));
    };

    actualizar = async (req, res) => {
        const validacion = actualizarProyectoSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const proyecto = await this.proyectoService.actualizarProyecto(req.params.id, validacion.data, req.usuario.actorId);
        res.status(200).json(ProyectoMapper.toDetalleDto(proyecto));
    };

    obtenerTodos = async (req, res) => {
        const validacion = listadoProyectosSchema.safeParse(req.query ?? {});
        if (!validacion.success) throw new ValidationError(validacion.error.issues);
        const { paginacion, resto: { colaboradorId, ...filtros } } = separarPaginacion(validacion.data);
        if (paginacion) {
            const { proyectos, total } = await this.proyectoService.obtenerPaginaConPostulaciones(filtros, paginacion);
            const resultados = await this.proyectoService.prepararResultadosBusqueda(proyectos, { colaboradorId, filtros });
            return res.status(200).json(ProyectoMapper.toPaginaDto(ProyectoMapper.toResultadosBusquedaDtoList(resultados), total, paginacion));
        }
        const proyectos = await this.proyectoService.obtenerTodosConPostulaciones(filtros);
        const resultados = await this.proyectoService.prepararResultadosBusqueda(proyectos, { colaboradorId, filtros });
        res.status(200).json(ProyectoMapper.toResultadosBusquedaDtoList(resultados));
    };

    listarPorColectivo = async (req, res) => {
        const parametros = proyectosColectivoParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);
        const query = busquedaProyectosColectivoSchema.safeParse(req.query ?? {});
        if (!query.success) throw new ValidationError(query.error.issues);

        const proyectos = await this.proyectoService.obtenerPorColectivoConPostulaciones(parametros.data.colectivoId, query.data);
        res.status(200).json(ProyectoMapper.toDtoList(proyectos));
    };

    obtenerPorId = async (req, res) => {
        const proyecto = await this.proyectoService.obtenerProyectoConPostulaciones(req.params.id);
        res.status(200).json(ProyectoMapper.toDetalleDto(proyecto));
    };

    buscarPorHabilidadesDeColaborador = async (req, res) => {
        const validacion = busquedaProyectoSchema.safeParse(req.query);
        if (!validacion.success) 
            throw new ValidationError(validacion.error.issues);

        const { paginacion, resto: { colaboradorId, ...filtros } } = separarPaginacion(validacion.data);
        if (paginacion) {
            const { resultados, total } = await this.proyectoService.buscarPaginaPorHabilidadesDeColaborador(colaboradorId, filtros, paginacion);
            return res.status(200).json(ProyectoMapper.toPaginaDto(ProyectoMapper.toCompatiblesDtoList(resultados), total, paginacion));
        }
        const resultados = await this.proyectoService.buscarPorHabilidadesDeColaborador(colaboradorId, filtros);
        res.status(200).json(ProyectoMapper.toCompatiblesDtoList(resultados));
    };

    buscarPorPerfilDeProyecto = async (req,res)=>{
        const proyectoId = req.params.id;
        const perfilId = req.params.perfilId;

        const potencialesColaboradores = await this.proyectoService.buscarPorPerfilDeProyecto(proyectoId,perfilId);

        res.status(200).json(ColaboradorMapper.toCompatiblesDtoList(potencialesColaboradores));
    }

    buscarPorInput = async (req, res) => {
      const validacion = busquedaProyectoInputSchema.safeParse(req.query);
      if (!validacion.success) throw new ValidationError(validacion.error.issues);

      const { paginacion, resto: { q, colaboradorId, ...filtros } } = separarPaginacion(validacion.data);
      if (paginacion) {
        const { proyectos, total } = await this.proyectoService.buscarPaginaPorInput(q, filtros, paginacion);
        const resultados = await this.proyectoService.prepararResultadosBusqueda(proyectos, { colaboradorId, filtros });
        return res.status(200).json(ProyectoMapper.toPaginaDto(ProyectoMapper.toResultadosBusquedaDtoList(resultados), total, paginacion));
      }
      const proyectos = await this.proyectoService.buscarProyectoPorInput(q, filtros);
      const resultados = await this.proyectoService.prepararResultadosBusqueda(proyectos, { colaboradorId, filtros });
      res.status(200).json(ProyectoMapper.toResultadosBusquedaDtoList(resultados));
    }
}
