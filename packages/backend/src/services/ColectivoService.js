import { Colectivo } from '../domain/Colectivo.js';
import { DomainError } from '../domain/errors/DomainError.js';
import { ColectivoNotFoundError, TipoColectivoNotFoundError, UbicacionNotFoundError, ColectivoMissingFieldError } from '../domain/errors/ColectivoErrors.js';



export class ColectivoService {

    constructor(colectivoRepository,tipoColectivoRepository,paisRepository,provinciaRepository) {
        this.colectivoRepository = colectivoRepository;
        this.tipoColectivoRepository = tipoColectivoRepository;
        this.paisRepository = paisRepository
        this.provinciaRepository = provinciaRepository
    }

    async cargarColectivo(datosColectivo) {
        const {pais,provincia,tipo,...resto} = datosColectivo;
        
        const tipoInstancia = await this._chequearTipo(tipo);
        const paisInstancia = await this._chequearPais(pais)
        const provinciaInstancia = await this._chequearProvincia(provincia)

        const colectivo = new Colectivo({
            ...resto,
            pais: paisInstancia,
            provincia: provinciaInstancia,
            tipo: tipoInstancia,
        })

        return await this.colectivoRepository.save(colectivo);
    }

    // Solo para deshacer un registro que no pudo crear el usuario.
    async eliminarColectivo(id) {
        await this.colectivoRepository.delete(id);
    }

    async obtenerColectivoPorId(id) {
        const colectivo = await this.colectivoRepository.findById(id);
        if (!colectivo) 
            throw new ColectivoNotFoundError(id);
        
        return colectivo;
    }

    async actualizarColectivo(id, datos, actorId) {
        if (id !== actorId) throw new DomainError("Solo podés actualizar los datos de tu colectivo.", 403);
        const colectivo = await this.obtenerColectivoPorId(id);
        const cambios = colectivo.actualizarDatosGenerales(datos);
        const actualizado = await this.colectivoRepository.actualizarDatosGenerales(id, cambios);
        if (!actualizado) throw new ColectivoNotFoundError(id);
        return colectivo;
    }

    async _chequearTipo(nombreTipo) {
        if (!nombreTipo) 
            throw new ColectivoMissingFieldError("tipo");
        
        const nombreNormalizado = this._normalizar(nombreTipo)
        const tipo = await this.tipoColectivoRepository.findByNombre(nombreNormalizado);
        if (!tipo) 
            throw new TipoColectivoNotFoundError(nombreTipo);
        return tipo;
    }

    async _chequearPais(nombrePais){
        if (!nombrePais) 
            return null;
        
        const nombreNormalizado = this._normalizar(nombrePais)
    
        const pais = await this.paisRepository.findByNombre(nombreNormalizado);
        if (!pais) 
            throw new UbicacionNotFoundError(nombrePais,'pais');

        return pais;
    }


    async _chequearProvincia(nombreProvincia){
        if (!nombreProvincia) 
            return null;

        const nombreNormalizado = this._normalizar(nombreProvincia)

        const provincia = await this.provinciaRepository.findByNombre(nombreNormalizado);
        if (!provincia) 
            throw new UbicacionNotFoundError(nombreProvincia,'provincia');

        return provincia;
    }

    _normalizar(string){
        return string
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, '_');
    }

}
