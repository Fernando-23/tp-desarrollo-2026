export class ColectivoRepository {
    constructor() {
        this.colectivos = new Map();
    }

    async save(colectivo) {
        this.colectivos.set(colectivo.id, colectivo);
        return colectivo;
    }

    async findById(id) {
        return this.colectivos.get(id) || null;
    }

}
