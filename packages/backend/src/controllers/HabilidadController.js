import { crearHabilidadSchema } from "../schemas/HabilidadSchema.js";
import { ConflictError } from "../domain/errors/ConflictError.js";
import { NotFoundError } from "../domain/errors/NotFoundError.js";
import { HabilidadMapper } from "../mappers/HabilidadMapper.js";

export class HabilidadController {
  constructor(habilidadService) {
    this.habilidadService = habilidadService;
  }

  async crearHabilidad(req, res) {
    const resultado = crearHabilidadSchema.safeParse(req.body);

    if (!resultado.success) {
      return res.status(400).json({
        error: "Datos inválidos",
        detalles: resultado.error.issues
      });
    }

    try {
      const habilidadCreada =
        await this.habilidadService.crearHabilidad(resultado.data);

      const habilidadDTO = HabilidadMapper.toDTO(habilidadCreada);

      return res.status(201).json(habilidadDTO);
    } catch (error) {
      if (error instanceof ConflictError) {
        return res.status(409).json({
          error: error.message
        });
      }
      console.error(error);
      return res.status(500).json({
        error: "Error interno del servidor"
      });
    }
  }

  async obtenerTodas(req, res) {
    try {
      const habilidades =
        await this.habilidadService.obtenerTodas();

      const habilidadesDTO =
        habilidades.map(habilidad => HabilidadMapper.toDTO(habilidad));

      return res.status(200).json(habilidadesDTO);
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        error: "Error interno del servidor"
      });
    }
  }

  async obtenerPorCodigo(req, res) {
    const { codigo } = req.params;

    try {
      const habilidad =
        await this.habilidadService.buscarPorCodigo(codigo);

      const habilidadDTO = HabilidadMapper.toDTO(habilidad);

      return res.status(200).json(habilidadDTO);
    } catch (error) {
      if (error instanceof NotFoundError) {
        return res.status(404).json({
          error: error.message
        });
      }
      console.error(error);
      return res.status(500).json({
        error: "Error interno del servidor"
      });
    }
  }
}