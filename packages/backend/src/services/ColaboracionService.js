//import { Colaboracion } from '../domain/Colaboracion.js';
import { ColaboracionNotFoundError } from "../domain/errors/ColaboracionErrors.js";

export class ColaboracionService {
    constructor(colaboracionRepository, colaboradorService, proyectoService) {
        this.colaboracionRepository = colaboracionRepository;
        this.colaboradorService = colaboradorService;
        this.proyectoService = proyectoService;
    }

    async anotarAProyecto(colaboradorId, proyectoId, { esAnonima = false } = {}) {
        // 1. Validar que la persona colaboradora exista: se encarga el service de colaborador
        const colaborador = await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        // 2. Validar que el proyecto exista
        const proyecto = await this.proyectoService.obtenerProyectoPorId(proyectoId);
         // 3. Validar que el proyecto no esté cerrado
        const nuevaColaboracion = proyecto.anotarColaborador(colaborador, { esAnonima });
        // 4. Persistimos
        const colaboracionGuardada = await this.colaboracionRepository.save(nuevaColaboracion);

        return colaboracionGuardada;
    }

    async obtenerTodasLasColaboraciones() {
        return await this.colaboracionRepository.findResumenAll();
    }

    async obtenerColaboracionPorId(id) {
        const colaboracion = await this.colaboracionRepository.findResumenById(id);
        if (!colaboracion) throw new ColaboracionNotFoundError(id);
        return colaboracion;
    }

    // Sin login nadie es "el dueño": por defecto no se incluyen las anónimas
    async obtenerColaboracionesPorColaborador(colaboradorId, { incluirAnonimas = false } = {}) {
        await this.colaboradorService.obtenerColaboradorPorId(colaboradorId);
        const colaboraciones = await this.colaboracionRepository.findResumenByColaboradorId(colaboradorId);
        return incluirAnonimas ? colaboraciones : colaboraciones.filter(c => !c.esAnonima);
    }

    async obtenerColaboracionesPorProyectos(proyectoIds) {
        return await this.colaboracionRepository.findResumenByProyectoIds(proyectoIds);
    }
}