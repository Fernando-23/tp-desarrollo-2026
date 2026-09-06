export class ColaboradorRepository {
    constructor() {
        this.colaboradorDb = [];
        this.counter = 1;
    }

    siguienteId() {
        return this.counter++;
    }

    async save(colaborador) {
        if (!colaborador.id) {
            colaborador.id = this.siguienteId();
            this.colaboradorDb.push(colaborador);
        } else {
            const index = this.colaboradorDb.findIndex(p => p.id === parseInt(colaborador.id));
            if (index >= 0) {
                this.colaboradorDb[index] = colaborador;
            } else {
                this.colaboradorDb.push(colaborador);
            }
        }
        return colaborador;
    }

    async findById(id) {
        return this.colaboradorDb.find(p => p.id === parseInt(id));
    }

    async findAll() {
        return this.colaboradorDb;
    }

    async delete(id) {
        const index = this.colaboradorDb.findIndex(p => p.id === parseInt(id));
        if (index >= 0) {
            const eliminado = this.colaboradorDb.splice(index, 1);
            return eliminado[0];
        }
        return null;
    }
}