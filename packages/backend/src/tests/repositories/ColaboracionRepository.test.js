import { describe, test, expect, jest } from '@jest/globals';
import { ColaboracionRepository } from '../../repositories/ColaboracionRepository.js';
import { Colaboracion } from '../../domain/Colaboracion.js';
import { PersonaColaboradora } from '../../domain/PersonaColaboradora.js';
import { Proyecto } from '../../domain/Proyecto.js';
import { Colectivo } from '../../domain/Colectivo.js';
import { TipoColectivo } from '../../domain/TipoColectivo.js';
import { ColaboradorNotFoundError } from '../../domain/errors/ColaboradorErrors.js';
import { ProyectoNotFoundError } from '../../domain/errors/ProyectoErrors.js';

const persona = new PersonaColaboradora({ id: 'persona-1', nombreFantasia: 'Ana' });
const proyecto = new Proyecto({
    id: 'proyecto-1', titulo: 'Proyecto', descripcion: 'Prueba',
    colectivo: new Colectivo({ nombre: 'Colectivo', descripcion: 'Prueba', tipo: new TipoColectivo({ nombre: 'ong' }) }),
    fechaLimite: new Date(Date.now() + 86400000),
    enlaceSistemaEnFuncionamiento: 'https://example.com',
    enlaceCodigoFuente: 'https://github.com/example/proyecto',
});
const documento = {
    _id: 'colaboracion-1', personaColaboradoraId: persona.id, proyectoId: proyecto.id,
    fechaInscripcion: new Date('2026-01-15'), esAnonima: false,
};

function preparar(doc = documento, personaReferenciada = persona, proyectoReferenciado = proyecto) {
    const colaboradores = { findById: jest.fn().mockResolvedValue(personaReferenciada) };
    const proyectos = { findById: jest.fn().mockResolvedValue(proyectoReferenciado) };
    const model = {
        updateOne: jest.fn().mockResolvedValue({}),
        findById: jest.fn(() => ({ lean: async () => doc })),
        find: jest.fn(() => ({ lean: async () => [doc] })),
    };
    return { repo: new ColaboracionRepository(colaboradores, proyectos, model), model, colaboradores, proyectos };
}

describe('ColaboracionRepository: integración de las dos persistencias', () => {
    test('guarda referencias con el nombre anterior sin embeber personas ni proyectos', async () => {
        const { repo, model } = preparar();
        const colaboracion = new Colaboracion({ id: documento._id, personaColaboradora: persona, proyecto,
            fechaInscripcion: documento.fechaInscripcion });
        await repo.save(colaboracion);
        expect(model.updateOne).toHaveBeenCalledWith(
            { _id: documento._id },
            { $set: { personaColaboradoraId: persona.id, proyectoId: proyecto.id,
                fechaInscripcion: documento.fechaInscripcion, esAnonima: false } },
            { upsert: true }
        );
    });

    test.each([
        ['ENTREGA_2', documento],
        ['rama de colaboradores', { ...documento, personaColaboradoraId: undefined, personaId: persona.id }],
    ])('recupera los documentos de %s conservando id, fecha y referencias', async (_nombre, doc) => {
        const { repo, colaboradores } = preparar(doc);
        const recuperada = await repo.findById(documento._id);
        expect(recuperada).toBeInstanceOf(Colaboracion);
        expect(recuperada.id).toBe(documento._id);
        expect(recuperada.fechaInscripcion).toEqual(documento.fechaInscripcion);
        expect(recuperada.personaColaboradora).toBe(persona);
        expect(recuperada.proyecto).toBe(proyecto);
        expect(colaboradores.findById).toHaveBeenCalledWith(persona.id);
    });

    test('las consultas de resumen funcionan sin cargar las entidades referenciadas', async () => {
        const { repo, colaboradores, proyectos } = preparar();
        const resumen = await repo.findResumenById(documento._id);
        expect(resumen.personaColaboradora).toBe(persona.id);
        expect(resumen.proyecto).toBe(proyecto.id);
        expect(colaboradores.findById).not.toHaveBeenCalled();
        expect(proyectos.findById).not.toHaveBeenCalled();
    });

    test('la consulta por persona contempla ambos formatos de documentos', async () => {
        const { repo, model } = preparar();
        await repo.findResumenByColaboradorId(persona.id);
        expect(model.find).toHaveBeenCalledWith({ $or: [
            { personaColaboradoraId: persona.id },
            { personaColaboradoraId: { $exists: false }, personaId: persona.id },
        ] });
    });

    test('informa la referencia faltante al reconstruir una colaboración completa', async () => {
        await expect(preparar(documento, null).repo.findById(documento._id))
            .rejects.toThrow(ColaboradorNotFoundError);
        await expect(preparar(documento, persona, null).repo.findById(documento._id))
            .rejects.toThrow(ProyectoNotFoundError);
    });
});
