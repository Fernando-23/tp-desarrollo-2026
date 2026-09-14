export class ColaboradorRepository {
    constructor() {
        this.colaboradorDb = [];
    }

    async save(colaborador) {
        const index = this.colaboradorDb.findIndex(p => p.id === colaborador.id);
        if (index >= 0) {
            this.colaboradorDb[index] = colaborador;
        } else {
            this.colaboradorDb.push(colaborador);
        }
        return colaborador;
    }

    async findById(id) {
        return this.colaboradorDb.find(p => p.id === id);
    }

    async findAll() {
        return this.colaboradorDb;
    }

    async delete(id) {
        const index = this.colaboradorDb.findIndex(p => p.id === id);
        if (index >= 0) {
            const eliminado = this.colaboradorDb.splice(index, 1);
            return eliminado[0];
        }
        return null;
    }
}