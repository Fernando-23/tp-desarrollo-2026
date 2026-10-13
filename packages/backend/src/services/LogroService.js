
import { Hito } from "../domain/Hito.js";
import { NotFoundError } from "../domain/errors/NotFoundError.js";

export class LogroService {
    constructor(proyectoRepository) {
        this.proyectoRepository = proyectoRepository;

        // TODO: Incorporar LogroRepository cuando se defina
        // la estrategia de persistencia de los hitos.
    }

    async crearLogro(proyectoId, datos) {
        const proyecto = await this.proyectoRepository.findById(proyectoId);

        if (!proyecto) {
            throw new NotFoundError(
                `Proyecto con id ${proyectoId} no encontrado`
            );
        }

        const hito = new Hito({
            ...datos,
            proyecto
        });

        proyecto.agregarLogro(hito);

        // TODO: Adaptar la persistencia cuando se defina
        // si los hitos se guardan embebidos o independientes.
        await this.proyectoRepository.save(proyecto);

        return hito;
    }

    async obtenerLogros(proyectoId) {
        const proyecto = await this.proyectoRepository.findById(proyectoId);

        if (!proyecto) {
            throw new NotFoundError(
                `Proyecto con id ${proyectoId} no encontrado`
            );
        }

        // TODO: Adaptar la consulta según la persistencia.
        return proyecto.logros;
    }

    async obtenerLogroPorId(proyectoId, logroId) {
        const proyecto = await this.proyectoRepository.findById(proyectoId);

        if (!proyecto) {
            throw new NotFoundError(
                `Proyecto con id ${proyectoId} no encontrado`
            );
        }

        // TODO: Adaptar la búsqueda según la persistencia.
        const hito = proyecto.logros.find(
            hito => hito.id === logroId
        );

        if (!hito) {
            throw new NotFoundError(
                `Logro con id ${logroId} no encontrado en el proyecto ${proyectoId}`
            );
        }

        return hito;
    }

    async actualizarLogro(proyectoId, logroId, datos) {
        const hito = await this.obtenerLogroPorId(
            proyectoId,
            logroId
        );

        if (datos.descripcion !== undefined) {
            hito.actualizarDescripcion(datos.descripcion);
        }

        if (datos.porcentajeConcrecion !== undefined) {
            hito.actualizarPorcentaje(datos.porcentajeConcrecion);
        }

        if (datos.fecha !== undefined) {
            hito.actualizarFecha(datos.fecha);
        }

        // TODO: Adaptar la persistencia de la actualización.
        await this.proyectoRepository.save(hito.proyecto);

        return hito;
    }

    async eliminarLogro(proyectoId, logroId) {
        const hito = await this.obtenerLogroPorId(
            proyectoId,
            logroId
        );

        const proyecto = hito.proyecto;

        proyecto.eliminarLogro(logroId);

        // TODO: Adaptar la persistencia de la eliminación.
        await this.proyectoRepository.save(proyecto);
    }
}
