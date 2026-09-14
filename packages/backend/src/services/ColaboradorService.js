import { NotFoundError } from '../domain/errors/NotFoundError.js';
import { PersonaColaboradora } from '../domain/PersonaColaboradora.js';


export class ColaboradorService {
    constructor(colaboradorRepository, colaboracionRepository, proyectoRepository,habilidadService) {
        this.colaboradorRepository = colaboradorRepository;
        this.colaboracionRepository = colaboracionRepository;
        this.proyectoRepository = proyectoRepository;
        this.habilidadService = habilidadService;
    }

    async crearColaborador(datos) {
        const { habilidades: codigosHabilidades = [], ...resto } = datos;

        const habilidades = await Promise.all(
            codigosHabilidades.map((codigo) => this.habilidadService.buscarPorCodigo(codigo))
        );

        const nuevoColaborador = new PersonaColaboradora({ ...resto, habilidades });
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