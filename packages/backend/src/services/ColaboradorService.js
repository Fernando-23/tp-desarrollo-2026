import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { PersonaColaboradora } from '../domain/PersonaColaboradora.js';


export class ColaboradorService {
    constructor(colaboradorRepository, colaboracionRepository, proyectoRepository) {
        this.colaboradorRepository = colaboradorRepository;
        this.colaboracionRepository = colaboracionRepository;
        this.proyectoRepository = proyectoRepository;
    }

    async crearColaborador(datos) {
        const nuevoColaborador = new PersonaColaboradora(datos);
        return await this.colaboradorRepository.save(nuevoColaborador);
    }

    async obtenerColaboradorPorId(id) {
        const colaborador = await this.colaboradorRepository.findById(id);
        if (!colaborador) {
            throw new NotFoundError(`Persona colaboradora con id ${id} no encontrada`);
        }
        return colaborador;
    }

    async obtenerTodosLosColaboradores() {
        return await this.colaboradorRepository.findAll();
    }


}