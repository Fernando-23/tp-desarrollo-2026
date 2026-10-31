import { PerfilNotFoundError } from "../domain/errors/PerfilErrors.js";
import { ProyectoNotFoundError } from "../domain/errors/ProyectoErrors.js";
import { HabilidadNotFoundError } from "../domain/errors/HabilidadErrors.js";
import { Perfil } from "../domain/Perfil.js";
import { randomUUID } from "node:crypto";

export class PerfilService {
  constructor(perfilRepository, proyectoService, habilidadService) {
    this.perfilRepository = perfilRepository;
    this.proyectoService = proyectoService;
    this.habilidadService = habilidadService;
  }

  async obtenerPerfilPorId({ proyectoId, id }) {
    const proyecto = await this.proyectoService.obtenerProyectoConPostulaciones(proyectoId);
    return proyecto.obtenerPerfilPorId(id);
  }

  async obtenerTodosPorProyecto({ proyectoId }) {
    const proyecto = await this.proyectoService.obtenerProyectoConPostulaciones(proyectoId);
    return proyecto.perfiles;
  }

  async crearPerfil(datos) {
    const proyecto = await this.proyectoService.obtenerProyectoPorId(datos.proyectoId);
    if (!proyecto) {
      throw new ProyectoNotFoundError(datos.proyectoId);
    }

    const habilidadesRequeridas = await this.#resolverHabilidades(datos.habilidadesRequeridas);
    const habilidadesOpcionales = await this.#resolverHabilidades(datos.habilidadesOpcionales);

    const nuevoPerfil = new Perfil({
      id: randomUUID(),
      nombre: datos.nombre,
      descripcion: datos.descripcion,
      unidadCompromiso: datos.unidadCompromiso,
      cantidadHoras: datos.cantidadHoras,
      limiteColaboraciones: datos.limiteColaboraciones,
      modalidadesColaboracion: datos.modalidadesColaboracion,
      habilidadesRequeridas: habilidadesRequeridas,
      habilidadesOpcionales: habilidadesOpcionales,
      proyecto: proyecto,
    });

    return await this.perfilRepository.save(nuevoPerfil);
  }

  async actualizarPerfil({ proyectoId, id, datos }) {
    const perfil = await this.obtenerPerfilPorId({ proyectoId, id });

    const datosActualizados = { ...datos };

    if (datos.habilidadesRequeridas !== undefined) {
      datosActualizados.habilidadesRequeridas = await this.#resolverHabilidades(datos.habilidadesRequeridas);
    }
    if (datos.habilidadesOpcionales !== undefined) {
      datosActualizados.habilidadesOpcionales = await this.#resolverHabilidades(datos.habilidadesOpcionales);
    }

    perfil.actualizar(datosActualizados);
    return await this.perfilRepository.save(perfil);
  }

  async eliminarPerfil({ proyectoId, id }) {
    const eliminado = await this.perfilRepository.delete(proyectoId, id);
    if (!eliminado) throw new PerfilNotFoundError(id);
  }

  async #resolverHabilidades(codigos = []) {
    return await Promise.all(
      codigos.map(async codigo => {
        const habilidad = await this.habilidadService.buscarPorCodigo(codigo);
        if (!habilidad) {
          throw new HabilidadNotFoundError(codigo);
        }
        return habilidad;
      }),
    );
  }
}
