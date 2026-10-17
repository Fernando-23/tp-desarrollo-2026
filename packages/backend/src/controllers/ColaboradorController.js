import { personaColaboradoraSchema, actualizarColaboradorSchema, mensajeriaInternaSchema} from "../schemas/ColaboradorSchema.js";
import { cuentaRequestSchema} from "../schemas/CuentaSchema.js";
import { NotFoundError } from "../domain/errors/NotFoundError.js";
import { ConflictError } from "../domain/errors/ConflictError.js";
import { ColaboradorMapper } from "../mappers/ColaboradorMapper.js";


export class ColaboradorController {
    constructor(colaboradorService) {
        this.colaboradorService = colaboradorService;

    }

    #manejarError(error, res) {
        let statusCode = 400;
        if (error instanceof NotFoundError) {
            statusCode = 404;
        } else if (error instanceof ConflictError) {
            statusCode = 409;
        }
        return res.status(statusCode).json({ error: error.message });
    }

    // Colaborador 
    crear = async (req, res) => {
        const validacion = personaColaboradoraSchema.safeParse(req.body);
        if (!validacion.success) {
            return res.status(400).json({ errores: validacion.error.issues });
        }
        
        try {
            const colaborador = await this.colaboradorService.crearColaborador(validacion.data);
            res.status(201).json(ColaboradorMapper.toDto(colaborador));
        } catch (error) {
            this.#manejarError(error, res);
        }
    };

    obtenerPorId = async (req, res) => {
        try {
            const colaborador = await this.colaboradorService.obtenerColaboradorPorId(req.params.id);
            res.status(200).json(ColaboradorMapper.toDto(colaborador));
        } catch (error) {
            this.#manejarError(error, res);
        }
    };

    listarTodos = async (req, res) => {
        try {
            const colaboradores = await this.colaboradorService.obtenerTodosLosColaboradores();
            res.status(200).json(ColaboradorMapper.toDtoList(colaboradores));
        } catch (error) {
            this.#manejarError(error, res);
        }
    };

    actualizar = async (req, res) => {
        const validacion = actualizarColaboradorSchema.safeParse(req.body);
        if (!validacion.success) {
            return res.status(400).json({ errores: validacion.error.issues });
        }

        try {
            const colaborador = await this.colaboradorService.actualizarColaborador(req.params.id, validacion.data);
            res.status(200).json(ColaboradorMapper.toDto(colaborador));
        } catch (error) {
            this.#manejarError(error, res);
        }
    };

    actualizarMensajeriaInterna = async (req, res) => {
    const validacion = mensajeriaInternaSchema.safeParse(req.body);
    if (!validacion.success) {
        return res.status(400).json({ errores: validacion.error.issues });
    }
    try {
        const colaborador = await this.colaboradorService.actualizarMensajeriaInterna(
            req.params.id, validacion.data.aceptaMensajeriaInterna);
        res.status(200).json(ColaboradorMapper.toDto(colaborador));
    } catch (error) {
        this.#manejarError(error, res);
    }
};

    // Gestion Cuentas de Colaborador 
    agregarCuenta = async (req, res) => {
        const validacion = cuentaRequestSchema.safeParse(req.body);
        if (!validacion.success) {
            return res.status(400).json({ errores: validacion.error.issues });
        }

        try {
            const colaborador = await this.colaboradorService.agregarCuenta(req.params.id, validacion.data);
            res.status(200).json(ColaboradorMapper.toDto(colaborador));
        } catch (error) {
            this.#manejarError(error, res);
        }
    };

    eliminarCuenta = async (req, res) => {
        try {
            const { id, tipo, nombreUsuario } = req.params;
            const colaborador = await this.colaboradorService.eliminarCuenta(id, nombreUsuario, tipo);
            res.status(200).json(ColaboradorMapper.toDto(colaborador));
        } catch (error) {
            this.#manejarError(error, res);
        }
    };
}