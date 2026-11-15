import { describe, test, expect, jest } from '@jest/globals';
import { ColaboradorRepository } from '../../repositories/ColaboradorRepository.js';
import { ColaboradorModel } from '../../models/ColaboradorModel.js';
import { PersonaColaboradora } from '../../domain/PersonaColaboradora.js';
import { Habilidad } from '../../domain/Habilidad.js';
import { HabilidadNotFoundError } from '../../domain/errors/HabilidadErrors.js';

describe('ColaboradorRepository: contactos embebidos y habilidades referenciadas', () => {
    test('consulta por alguna requerida sin duplicar códigos y reconstruye las personas', async () => {
        const react = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' });
        const doc = new ColaboradorModel({ _id: 'persona-parcial', nombreFantasia: 'Parcial', habilidades: ['react'] }).toObject();
        const model = { find: jest.fn(() => ({ lean: async () => [doc] })) };
        const repo = new ColaboradorRepository({ buscarPorCodigo: async () => react }, model);
        const personas = await repo.findConAlgunaHabilidad(['react', 'javascript', 'react']);
        expect(model.find).toHaveBeenCalledWith({ habilidades: { $in: ['react', 'javascript'] } });
        expect(personas).toHaveLength(1);
        expect(personas[0]).toBeInstanceOf(PersonaColaboradora);
        expect(personas[0].habilidades).toEqual([react]);
    });

    test('recupera identidad, consentimiento, cuentas y contactos después de reconstruir el repositorio', async () => {
        const habilidad = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' });
        const persona = new PersonaColaboradora({
            nombreFantasia: 'Ana', aceptaMensajeriaInterna: true, habilidades: [habilidad],
            cuentas: [{ nombreUsuario: 'ana-dev', tipo: 'GITHUB' }],
            mediosDeContacto: [{ id: 'medio-1', tipo: 'EMAIL', valor: 'ana@example.com' }],
        });
        let documento;
        const model = {
            updateOne: jest.fn(async ({ _id }, { $set }) => {
                documento = new ColaboradorModel({ _id, ...$set }).toObject();
            }),
            findById: jest.fn(() => ({ lean: async () => documento })),
        };
        const habilidades = { buscarPorCodigo: jest.fn().mockResolvedValue(habilidad) };
        await new ColaboradorRepository(habilidades, model).save(persona);
        const recuperada = await new ColaboradorRepository(habilidades, model).findById(persona.id);
        expect(recuperada.id).toBe(persona.id);
        expect(recuperada.aceptaMensajeriaInterna).toBe(true);
        expect(recuperada.cuentas[0].nombreUsuario).toBe('ana-dev');
        expect(recuperada.mediosDeContacto[0]).toMatchObject({ id: 'medio-1', tipo: 'EMAIL', valor: 'ana@example.com' });
        expect(documento.habilidades).toEqual(['react']);
        expect(recuperada.habilidades[0]).toBe(habilidad);
        expect(documento).not.toHaveProperty('colaboraciones');
    });

    test('no reconstruye silenciosamente una habilidad que ya no existe', async () => {
        const doc = new ColaboradorModel({ _id: 'persona-1', nombreFantasia: 'Ana', habilidades: ['react'] }).toObject();
        const repo = new ColaboradorRepository(
            { buscarPorCodigo: async () => null },
            { findById: () => ({ lean: async () => doc }) }
        );
        await expect(repo.findById(doc._id)).rejects.toThrow(HabilidadNotFoundError);
    });
});
