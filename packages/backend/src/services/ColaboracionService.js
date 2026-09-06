import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { Colaboracion } from '../domain/Colaboracion.js';

export class ColaboracionService {
    constructor(colaboradorRepository, colaboracionRepository, proyectoRepository) {
        this.colaboradorRepository = colaboradorRepository;
        this.colaboracionRepository = colaboracionRepository;
        this.proyectoRepository = proyectoRepository;
    }

    async anotarAProyecto(colaboradorId, proyectoId) {
        // 1. Validar que la persona colaboradora exista
        const colaborador = await this.colaboradorRepository.findById(colaboradorId);
        if (!colaborador) {
            throw new NotFoundError(`Persona colaboradora con id ${colaboradorId} no encontrada`);
        }

        // 2. Validar que el proyecto exista
        const proyecto = await this.proyectoRepository.findById(proyectoId);
        if (!proyecto) {
            throw new NotFoundError(`Proyecto con id ${proyectoId} no encontrado`);
        }

        // 3. Validar que el proyecto no esté cerrado
        if (proyecto.estado === 'CERRADO') {
            throw new Error('El proyecto está cerrado y ya no acepta nuevas colaboraciones');
        }

        // 4. Validar que la persona cuente con al menos una de las habilidades requeridas
        const tieneHabilidad = colaborador.poseeAlgunaHabilidad(proyecto.habilidadesRequeridas);
        if (!tieneHabilidad) {
            throw new Error('La persona colaboradora no cuenta con ninguna de las habilidades requeridas para este proyecto');
        }

        // 5. Crear la colaboración y asociarla
        const nuevaColaboracion = new Colaboracion({
            personaColaboradora: colaborador,
            proyecto: proyecto,
            fechaInscripcion: new Date()
        });

        const colaboracionGuardada = await this.colaboracionRepository.save(nuevaColaboracion);

        // Si la entidad dominio tiene un método interno para reflejarlo, se invoca
        if (typeof colaborador._agregarColaboracion === 'function') {
            colaborador._agregarColaboracion(colaboracionGuardada);
        }

        return colaboracionGuardada;
    }

    async obtenerTodasLasColaboraciones() {
        return await this.colaboracionRepository.findAll();
    }

    async obtenerColaboracionesPorColaborador(colaboradorId) {
        const colaborador = await this.colaboradorRepository.findById(colaboradorId);
        if (!colaborador) {
            throw new NotFoundError(`Persona colaboradora con id ${colaboradorId} no encontrada`);
        }
        return await this.colaboracionRepository.findByColaboradorId(colaboradorId);
    }
}