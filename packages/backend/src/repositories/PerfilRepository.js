import { ProyectoNotFoundError } from "../domain/errors/ProyectoErrors.js";

export class PerfilRepository {
  constructor(proyectoRepository) {
    this.proyectoRepository = proyectoRepository;
  }

  async save(perfil) {
    const proyecto = perfil.proyecto;
    const index = proyecto.perfiles.findIndex(p => p.id === perfil.id);
    if (index >= 0) {
      proyecto.perfiles[index] = perfil;
    } else {
      proyecto.agregarPerfil(perfil);
    }
    await this.proyectoRepository.save(proyecto);
    return perfil;
  }

  async findById(proyectoId, id) {
    const proyecto = await this.#obtenerProyecto(proyectoId);
    return proyecto.perfiles.find(p => p.id === id) ?? null;
  }

  async findAllByProyectoId(proyectoId) {
    const proyecto = await this.#obtenerProyecto(proyectoId);
    return proyecto.perfiles;
  }

  async delete(proyectoId, id) {
    const proyecto = await this.#obtenerProyecto(proyectoId);
    const index = proyecto.perfiles.findIndex(p => p.id === id);
    if (index === -1) {
      return false;
    }
    proyecto.perfiles.splice(index, 1);
    await this.proyectoRepository.save(proyecto);
    return true;
  }

  async #obtenerProyecto(proyectoId) {
    const proyecto = await this.proyectoRepository.findById(proyectoId);
    if (!proyecto) throw new ProyectoNotFoundError(proyectoId);
    return proyecto;
  }
}
