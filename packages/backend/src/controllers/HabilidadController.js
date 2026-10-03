import { crearHabilidadSchema } from "../schemas/HabilidadSchema.js";
import { HabilidadMapper } from "../mappers/HabilidadMapper.js";
import { ValidationError } from "../domain/errors/ValidationError.js";

export class HabilidadController {
  constructor(habilidadService) {
    this.habilidadService = habilidadService;
  }

  async crearHabilidad(req, res) {
    const resultado = crearHabilidadSchema.safeParse(req.body);

    if (!resultado.success) throw new ValidationError(resultado.error.issues);

    const habilidadCreada =
      await this.habilidadService.crearHabilidad(resultado.data);

    return res.status(201).json(HabilidadMapper.toDTO(habilidadCreada));
  }

  async obtenerTodas(req, res) {
    const habilidades =
      await this.habilidadService.obtenerTodas();

    const habilidadesDTO =
      habilidades.map(habilidad => HabilidadMapper.toDTO(habilidad));

    return res.status(200).json(habilidadesDTO);
  }

  async obtenerPorCodigo(req, res) {
    const { codigo } = req.params;

    const habilidad =
      await this.habilidadService.buscarPorCodigo(codigo);

    return res.status(200).json(HabilidadMapper.toDTO(habilidad));
  }
}
