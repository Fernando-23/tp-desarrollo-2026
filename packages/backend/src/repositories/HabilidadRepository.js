export class HabilidadRepository {
  constructor() {
    this.habilidades = []
    this.proximoId = 1
  }

  async agregarHabilidad(habilidad) {
    habilidad.id = this.proximoId
    this.habilidades.push(habilidad)
    this.proximoId++
    return habilidad
  }

  async obtenerTodas() {
    return this.habilidades
  }

  async buscarPorCodigo(codigo) {
    return this.habilidades.find(habilidad => habilidad.codigo === codigo)
  }
}