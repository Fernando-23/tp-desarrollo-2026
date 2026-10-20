
import { Hito } from "../domain/Hito.js";
import { NotFoundError } from "../domain/errors/NotFoundError.js";

export class LogroService {
    constructor(proyectoRepository) {
        this.proyectoRepository = proyectoRepository;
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

        proyecto.agregarHito(hito);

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

        return proyecto.hitos;
    }

    async obtenerLogroPorId(proyectoId, logroId) {
        const proyecto = await this.proyectoRepository.findById(proyectoId);

        if (!proyecto) {
            throw new NotFoundError(
                `Proyecto con id ${proyectoId} no encontrado`
            );
        }

        const hito = proyecto.hitos.find(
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

        await this.proyectoRepository.save(hito.proyecto);

        return hito;
    }

    async eliminarLogro(proyectoId, logroId) {
        const hito = await this.obtenerLogroPorId(
            proyectoId,
            logroId
        );

        const proyecto = hito.proyecto;

        proyecto.eliminarHito(logroId);

        await this.proyectoRepository.save(proyecto);
    }
}
