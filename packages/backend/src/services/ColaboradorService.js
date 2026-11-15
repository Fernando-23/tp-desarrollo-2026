import { ColaboradorNotFoundError } from '../domain/errors/ColaboradorErrors.js';
import { PersonaColaboradora } from '../domain/PersonaColaboradora.js';


export class ColaboradorService {
    constructor(colaboradorRepository, habilidadService) {
        this.colaboradorRepository = colaboradorRepository;
        this.habilidadService = habilidadService;
    }

    async crearColaborador(datos) {
        const { habilidades: codigosHabilidades = [], ...resto } = datos;
        //evito duplicados
        const codigosUnicos = [...new Set(codigosHabilidades)];

        const habilidades = await Promise.all(
            codigosUnicos.map((codigo) => this.habilidadService.buscarPorCodigo(codigo))
        );

        const nuevoColaborador = new PersonaColaboradora({ ...resto, habilidades });
        return await this.colaboradorRepository.save(nuevoColaborador);
    }

    // Solo para deshacer un registro que no pudo crear el usuario.
    async eliminarColaborador(id) {
        await this.colaboradorRepository.delete(id);
    }

    async obtenerColaboradorPorId(id) {
        const colaborador = await this.colaboradorRepository.findById(id);
        if (!colaborador) {
            throw new ColaboradorNotFoundError(id);
        }
        return colaborador;
    }

    async obtenerTodosLosColaboradores() {
        return await this.colaboradorRepository.findAll();
    }

    async actualizarColaborador(id, datosActualizacion) {
        const colaborador = await this.obtenerColaboradorPorId(id);
        const { habilidades: codigosHabilidades, ...resto } = datosActualizacion;
        const habilidades = codigosHabilidades === undefined ? colaborador.habilidades : await Promise.all(
            [...new Set(codigosHabilidades)].map(codigo => this.habilidadService.buscarPorCodigo(codigo))
        );
        colaborador.actualizarDatos({ ...resto, habilidades });
        return await this.colaboradorRepository.save(colaborador);
    }

    async agregarCuenta(id, cuentaData) {
        const colaborador = await this.obtenerColaboradorPorId(id);
        colaborador.agregarCuenta(cuentaData);
        return await this.colaboradorRepository.save(colaborador);
    }

    async eliminarCuenta(id, nombreUsuario, tipo) {
        const colaborador = await this.obtenerColaboradorPorId(id);
        colaborador.eliminarCuenta(nombreUsuario, tipo);
        return await this.colaboradorRepository.save(colaborador);
    }

    async buscarConAlgunaHabilidad(codigos) {
        return await this.colaboradorRepository.findConAlgunaHabilidad(codigos);
    }

    async buscarConTodasLasHabilidades(codigos) {
        return await this.colaboradorRepository.findConTodasLasHabilidades(codigos);
    }
   
    async buscarColaboradorPorInput ({ query, habilidad }) {
      return await this.colaboradorRepository.findByInput(query, habilidad);
    }
}
