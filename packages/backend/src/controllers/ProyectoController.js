import { proyectoSchema, actualizarProyectoSchema, edicionProyectoHeadersSchema, proyectosColectivoParamsSchema } from "../schemas/ProyectoSchema.js";
import { busquedaProyectoInputSchema, busquedaProyectoSchema } from "../schemas/BusquedaProyectoSchema.js"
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

        const proyecto = await this.proyectoService.crearProyecto(validacion.data);
        res.status(201).json(ProyectoMapper.toDto(proyecto));
    };

    cerrar = async (req, res) => {
        const proyecto = await this.proyectoService.cerrarProyecto(req.params.id);
        res.status(200).json(ProyectoMapper.toDto(proyecto));
    };

    actualizar = async (req, res) => {
        const headers = edicionProyectoHeadersSchema.safeParse({ "x-colectivo-id": req.headers?.["x-colectivo-id"] });
        if (!headers.success) throw new ValidationError(headers.error.issues);
        const validacion = actualizarProyectoSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const proyecto = await this.proyectoService.actualizarProyecto(req.params.id, validacion.data, headers.data["x-colectivo-id"]);
        res.status(200).json(ProyectoMapper.toDetalleDto(proyecto));
    };

    obtenerTodos = async (req, res) => {
        const proyectos = await this.proyectoService.obtenerTodosConPostulaciones();
        res.status(200).json(ProyectoMapper.toDtoList(proyectos));
    };

    listarPorColectivo = async (req, res) => {
        const parametros = proyectosColectivoParamsSchema.safeParse(req.params);
        if (!parametros.success) throw new ValidationError(parametros.error.issues);

        const proyectos = await this.proyectoService.obtenerPorColectivoConPostulaciones(parametros.data.colectivoId);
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

        const proyectos = await this.proyectoService.buscarPorHabilidadesDeColaborador(validacion.data.colaboradorId);
        res.status(200).json(ProyectoMapper.toDtoList(proyectos));
    };

    buscarPorPerfilDeProyecto = async (req,res)=>{
        const proyectoId = req.params.id;
        const perfilId = req.params.perfilId;

        const potencialesColaboradores = await this.proyectoService.buscarPorPerfilDeProyecto(proyectoId,perfilId);

        res.status(200).json(ColaboradorMapper.toDtoList(potencialesColaboradores));
    }

    buscarPorInput = async (req, res) => {
      const validacion = busquedaProyectoInputSchema.safeParse(req.query);
      if (!validacion.success) throw new ValidationError(validacion.error.issues);

      const proyectos = await this.proyectoService.buscarProyectoPorInput(validacion.data.q);
      res.status(200).json(ProyectoMapper.toDtoList(proyectos));
    }
}
