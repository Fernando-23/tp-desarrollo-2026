import { personaColaboradoraSchema, actualizarColaboradorSchema} from "../schemas/ColaboradorSchema.js";
import { cuentaRequestSchema} from "../schemas/CuentaSchema.js";
import { ColaboradorMapper } from "../mappers/ColaboradorMapper.js";
import { ValidationError } from "../domain/errors/ValidationError.js";
import { busquedaColaboradorInputSchema } from "../schemas/BusquedaColaboradorSchema.js";

export class ColaboradorController {
    constructor(colaboradorService) {
        this.colaboradorService = colaboradorService;
    }

    // Colaborador
    crear = async (req, res) => {
        const validacion = personaColaboradoraSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const colaborador = await this.colaboradorService.crearColaborador(validacion.data);
        res.status(201).json(ColaboradorMapper.toDto(colaborador));
    };

    obtenerPorId = async (req, res) => {
        const colaborador = await this.colaboradorService.obtenerColaboradorPorId(req.params.id);
        res.status(200).json(ColaboradorMapper.toDto(colaborador));
    };

    listarTodos = async (req, res) => {
        const colaboradores = await this.colaboradorService.obtenerTodosLosColaboradores();
        res.status(200).json(ColaboradorMapper.toDtoList(colaboradores));
    };

    actualizar = async (req, res) => {
        const validacion = actualizarColaboradorSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const colaborador = await this.colaboradorService.actualizarColaborador(req.params.id, validacion.data);
        res.status(200).json(ColaboradorMapper.toDto(colaborador));
    };

    // Gestion Cuentas de Colaborador
    agregarCuenta = async (req, res) => {
        const validacion = cuentaRequestSchema.safeParse(req.body);
        if (!validacion.success) throw new ValidationError(validacion.error.issues);

        const colaborador = await this.colaboradorService.agregarCuenta(req.params.id, validacion.data);
        res.status(200).json(ColaboradorMapper.toDto(colaborador));
    };

    eliminarCuenta = async (req, res) => {
        const { id, tipo, nombreUsuario } = req.params;
        const colaborador = await this.colaboradorService.eliminarCuenta(id, nombreUsuario, tipo);
        res.status(200).json(ColaboradorMapper.toDto(colaborador));
    };
    buscarPorInput = async (req, res) => {
      const validacion = busquedaColaboradorInputSchema.safeParse(req.query);
      if (!validacion.success) throw new ValidationError(validacion.error.issues);

      const colaboradores = await this.colaboradorService.buscarColaboradorPorInput({ query: validacion.data.q, habilidad: validacion.data.h });
      res.status(200).json(ColaboradorMapper.toDtoList(colaboradores));
    }
}
