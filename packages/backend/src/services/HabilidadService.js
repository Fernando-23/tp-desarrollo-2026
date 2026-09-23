import { Habilidad } from "../domain/Habilidad.js";
import { ConflictError } from "../domain/errors/ConflictError.js";
import { NotFoundError } from "../domain/errors/NotFoundError.js";

export class HabilidadService {
  constructor(habilidadRepository) {
    this.habilidadRepository = habilidadRepository;
  }

  async crearHabilidad({ titulo, descripcion }) {

    const codigo = Habilidad.normalizarCodigo(titulo);

    const habilidadExistente =
      await this.habilidadRepository.buscarPorCodigo(codigo);

    if (habilidadExistente) {

      throw new ConflictError(
        "Ya existe una habilidad con ese código"
      );

    }

    const nuevaHabilidad = new Habilidad({

      titulo,
      codigo,
      descripcion

    });

    return await this.habilidadRepository.agregarHabilidad(nuevaHabilidad);

  }

  async obtenerTodas() {

    return await this.habilidadRepository.obtenerTodas();

  }

  async buscarPorCodigo(codigo) {

    const habilidad =
      await this.habilidadRepository.buscarPorCodigo(codigo);

    if (!habilidad) {
      throw new NotFoundError(
        "Habilidad no encontrada"
      );
    }

    return habilidad;

  }
}