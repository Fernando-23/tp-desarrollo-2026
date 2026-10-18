import { NotFoundError } from "../domain/errors/NotFoundError.js";
import { Perfil } from "../domain/Perfil.js";
import { randomUUID } from "node:crypto";

export class PerfilService {
  constructor(perfilRepository, proyectoService, habilidadService) {
    this.perfilRepository = perfilRepository;
    this.proyectoService = proyectoService;
    this.habilidadService = habilidadService;
  }

  async obtenerPerfilPorId({ id }) {
    const perfil = await this.perfilRepository.findById(id);
    if (!perfil) throw new NotFoundError(`El perfil con id ${id} no encontrado`);
    return perfil;
  }

  async obtenerTodosPorProyecto({ proyectoId }) {
    return await this.perfilRepository.findAllByProyectoId(proyectoId);
  }

  async crearPerfil(datos) {
    const proyecto = await this.proyectoService.obtenerProyectoPorId(datos.proyectoId);
    if (!proyecto) {
      throw new NotFoundError(`El proyecto con ID ${datos.proyectoId} no existe.`);
    }

    const habilidadesRequeridas = await this.#resolverHabilidades(datos.habilidadesRequeridas, "requerida");
    const habilidadesOpcionales = await this.#resolverHabilidades(datos.habilidadesOpcionales, "opcional");

    const nuevoPerfil = new Perfil({
      id: randomUUID(),
      nombre: datos.nombre,
      descripcion: datos.descripcion,
      unidadCompromiso: datos.unidadCompromiso,
      cantidadHoras: datos.cantidadHoras,
      modalidadesColaboracion: datos.modalidadesColaboracion,
      habilidadesRequeridas: habilidadesRequeridas,
      habilidadesOpcionales: habilidadesOpcionales,
      proyecto: proyecto,
    });

    return await this.perfilRepository.save(nuevoPerfil);
  }

  async actualizarPerfil({ id, datos }) {
    const perfil = await this.obtenerPerfilPorId({ id });

    const datosActualizados = { ...datos };

    if (datos.habilidadesRequeridas !== undefined) {
      datosActualizados.habilidadesRequeridas = await this.#resolverHabilidades(datos.habilidadesRequeridas, "requerida");
    }
    if (datos.habilidadesOpcionales !== undefined) {
      datosActualizados.habilidadesOpcionales = await this.#resolverHabilidades(datos.habilidadesOpcionales, "opcional");
    }

    perfil.actualizar(datosActualizados);
    return await this.perfilRepository.save(perfil);
  }

  async eliminarPerfil({ id }) {
    await this.obtenerPerfilPorId({ id });
    await this.perfilRepository.delete(id);
  }

  async #resolverHabilidades(codigos = [], tipo) {
    return await Promise.all(
      codigos.map(async codigo => {
        const habilidad = await this.habilidadService.buscarPorCodigo(codigo);
        if (!habilidad) {
          throw new NotFoundError(`La habilidad ${tipo} con código '${codigo}' no es válida o no está precargada.`);
        }
        return habilidad;
      }),
    );
  }
}
