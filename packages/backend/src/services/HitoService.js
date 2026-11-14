import { ConflictError } from "../domain/errors/ConflictError.js";
import { AccesoDenegadoError } from "../domain/errors/AuthErrors.js";

export class HitoService {
    constructor(proyectoRepository, proyectoService) {
        this.proyectoRepository = proyectoRepository;
        this.proyectoService = proyectoService;
    }

    async actualizar(proyectoId, datos, colectivoId) {
        const proyecto = await this.proyectoService.obtenerProyectoConPostulaciones(proyectoId);
        if (proyecto.colectivo.id !== colectivoId) throw new AccesoDenegadoError("Solo el colectivo dueño puede editar los hitos");
        if (proyecto.versionHitos !== datos.versionHitos) throw new ConflictError("Los hitos cambiaron mientras editabas. Recargá el historial antes de guardar");

        const hitos = proyecto.prepararHitos(datos.hitos);
        const guardado = await this.proyectoRepository.actualizarHitos(proyectoId, datos.versionHitos, hitos);
        if (!guardado) throw new ConflictError("Los hitos cambiaron mientras editabas. Recargá el historial antes de guardar");

        proyecto.hitos = hitos;
        proyecto.versionHitos++;
        return proyecto;
    }
}
