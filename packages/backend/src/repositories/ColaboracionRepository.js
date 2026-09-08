export class ColaboracionRepository {
    constructor() {
        this.colaboracionesDb = [];
        this.counter = 1;
    }

    siguienteId() {
        return this.counter++;
    }

    async save(colaboracion) {
        if (!colaboracion.id) {
            colaboracion.id = this.siguienteId();
            this.colaboracionesDb.push(colaboracion);
        } else {
            const index = this.colaboracionesDb.findIndex(c => c.id === parseInt(colaboracion.id));
            if (index >= 0) {
                this.colaboracionesDb[index] = colaboracion;
            } else {
                this.colaboracionesDb.push(colaboracion);
            }
        }
        return colaboracion;
    }

    async findById(id) {
        return this.colaboracionesDb.find(c => c.id === parseInt(id));
    }

    async findAll() {
        return this.colaboracionesDb;
    }

    async findByColaboradorId(colaboradorId) {
        return this.colaboracionesDb.filter(c => c.personaColaboradora.id === parseInt(colaboradorId));
    }

    async delete(id) {
        const index = this.colaboracionesDb.findIndex(c => c.id === parseInt(id));
        if (index >= 0) {
            const eliminada = this.colaboracionesDb.splice(index, 1);
            return eliminada[0];
        }
        return null;
    }
}