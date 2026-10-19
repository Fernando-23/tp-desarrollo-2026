import {
    crearLogroSchema,
    actualizarLogroSchema,
    logroParamsSchema
} from "../schemas/LogroSchema.js";

import { NotFoundError } from "../domain/errors/NotFoundError.js";
import { DomainError } from "../domain/errors/DomainError.js";
import { LogroMapper } from "../mappers/LogroMapper.js";

export class LogroController {
    constructor(logroService) {
        this.logroService = logroService;
    }

    async crearLogro(req, res) {
        const params = logroParamsSchema.safeParse(req.params);
        const resultado = crearLogroSchema.safeParse(req.body);

        if (!params.success || !resultado.success) {
            return res.status(400).json({
                error: "Datos inválidos",
                detalles: [
                    ...(!params.success ? params.error.issues : []),
                    ...(!resultado.success ? resultado.error.issues : [])
                ]
            });
        }

        try {
            const logroCreado = await this.logroService.crearLogro(
                params.data.id,
                resultado.data
            );

            return res.status(201).json(LogroMapper.toDTO(logroCreado));

        } catch (error) {
            return this.manejarError(error, res);
        }
    }

    async obtenerLogros(req, res) {
        const params = logroParamsSchema.safeParse(req.params);

        if (!params.success) {
            return res.status(400).json({
                error: "ID inválido",
                detalles: params.error.issues
            });
        }

        try {
            const logros = await this.logroService.obtenerLogros(
                params.data.id
            );

            const logrosDTO = logros.map(logro =>
                LogroMapper.toDTO(logro)
            );

            return res.status(200).json(logrosDTO);

        } catch (error) {
            return this.manejarError(error, res);
        }
    }

    async obtenerLogroPorId(req, res) {
        const params = logroParamsSchema.safeParse(req.params);

        if (!params.success) {
            return res.status(400).json({
                error: "ID inválido",
                detalles: params.error.issues
            });
        }

        try {
            const logro = await this.logroService.obtenerLogroPorId(
                params.data.id,
                params.data.logroId
            );

            return res.status(200).json(LogroMapper.toDTO(logro));

        } catch (error) {
            return this.manejarError(error, res);
        }
    }

    async actualizarLogro(req, res) {
        const params = logroParamsSchema.safeParse(req.params);
        const resultado = actualizarLogroSchema.safeParse(req.body);

        if (!params.success || !resultado.success) {
            return res.status(400).json({
                error: "Datos inválidos",
                detalles: [
                    ...(!params.success ? params.error.issues : []),
                    ...(!resultado.success ? resultado.error.issues : [])
                ]
            });
        }

        try {
            const logroActualizado = await this.logroService.actualizarLogro(
                params.data.id,
                params.data.logroId,
                resultado.data
            );

            return res.status(200).json(LogroMapper.toDTO(logroActualizado));

        } catch (error) {
            return this.manejarError(error, res);
        }
    }

    async eliminarLogro(req, res) {
        const params = logroParamsSchema.safeParse(req.params);

        if (!params.success) {
            return res.status(400).json({
                error: "ID inválido",
                detalles: params.error.issues
            });
        }

        try {
            await this.logroService.eliminarLogro(
                params.data.id,
                params.data.logroId
            );

            return res.status(204).send();

        } catch (error) {
            return this.manejarError(error, res);
        }
    }

    manejarError(error, res) {
        if (error instanceof NotFoundError) {
            return res.status(404).json({
                error: error.message
            });
        }

        if (error instanceof DomainError) {
            return res.status(400).json({
                error: error.message
            });
        }

        console.error(error);

        return res.status(500).json({
            error: "Error interno del servidor"
        });
    }
}