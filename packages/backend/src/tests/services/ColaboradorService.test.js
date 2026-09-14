// tests/services/ColaboradorService.test.js
import { ColaboradorService } from '../../services/ColaboradorService.js';
import { NotFoundError } from '../../domain/errors/NotFoundError.js';
import { DatosIdentificacionRequeridosError } from '../../domain/errors/DatosIdentificacionRequeridosError.js';
import { describe, jest, test, expect } from '@jest/globals';

describe('ColaboradorService', () => {

    describe('crearColaborador', () => {
        test('Se crea un colaborador valido con nombre de fantasia', async () => {
            // ------------- arrange
            const mockColaboradorRepo = {
                save: jest.fn(async (colaborador) => colaborador),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {}, {});

            const datos = { 
                nombreFantasia: 'dds'
            };

            // ------------- act
            const colaborador = await colaboradorService.crearColaborador(datos);

            // ------------- assert
            expect(colaborador.nombreFantasia).toBe('dds');
            expect(mockColaboradorRepo.save).toHaveBeenCalledTimes(1);
        });

        test('Se crea un colaborador valido con nombre y apellido completos', async () => {
            // ------------- arrange
            const mockColaboradorRepo = {
                save: jest.fn(async (colaborador) => colaborador),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {}, {});

            const datos = { 
                nombre: 'Juan', 
                apellido: 'Perez' };

            // ------------- act
            const colaborador = await colaboradorService.crearColaborador(datos);

            // ------------- assert
            expect(colaborador.nombre).toBe('Juan');
            expect(colaborador.apellido).toBe('Perez');
            expect(mockColaboradorRepo.save).toHaveBeenCalledTimes(1);
        });

        test('Se lanza DatosIdentificacionRequeridosError si no hay forma de identificarlo', async () => {
            // ------------- arrange
            const mockColaboradorRepo = { 
                save: jest.fn() 
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {}, {});

            const datosSinIdentificacion = {
                presentacion: 'Alguien sin nombre ni cuenta',
            };

            // ------------- act y assert
            await expect(
                colaboradorService.crearColaborador(datosSinIdentificacion)
            ).rejects.toThrow(DatosIdentificacionRequeridosError);

            expect(mockColaboradorRepo.save).not.toHaveBeenCalled();
        });

        test('Se crea un colaborador con habilidades, resolviendo cada codigo', async () => {
            // ------------- arrange
            const habilidadFalsa = { codigo: 'desarrollador', titulo: 'Desarrollador' };

            const mockColaboradorRepo = {
                save: jest.fn(async (colaborador) => colaborador),
            };
            const mockHabilidadService = {
                buscarPorCodigo: jest.fn().mockResolvedValue(habilidadFalsa),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {}, {}, mockHabilidadService);

            const datos = {
                nombreFantasia: 'DevCoder',
                habilidades: ['desarrollador'],
            };

            // ------------- act
            const colaborador = await colaboradorService.crearColaborador(datos);

            // ------------- assert
            expect(mockHabilidadService.buscarPorCodigo).toHaveBeenCalledWith('desarrollador');
            expect(colaborador.habilidades).toEqual([habilidadFalsa]);
            expect(mockColaboradorRepo.save).toHaveBeenCalledTimes(1);
        });

        test('propaga NotFoundError si una habilidad no existe', async () => {
            // ------------- arrange
            const mockColaboradorRepo = { save: jest.fn() };
            const mockHabilidadService = {
                buscarPorCodigo: jest.fn().mockRejectedValue(new NotFoundError('Habilidad no encontrada')),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {}, {}, mockHabilidadService);

            const datos = {
                nombreFantasia: 'DevCoder',
                habilidades: ['codigo-inexistente'],
            };

            // ------------- act & assert
            await expect(
                colaboradorService.crearColaborador(datos)
            ).rejects.toThrow(NotFoundError);

            expect(mockColaboradorRepo.save).not.toHaveBeenCalled();
        });



    });

    describe('obtenerColaboradorPorId', () => {
        test('Se devuelve el colaborador cuando existe', async () => {
            // ------------- arrange
            const colaboradorFalso = { 
                id: 1, 
                nombreFantasia: 'dds' 
            };

            const mockColaboradorRepo = {
                findById: jest.fn().mockResolvedValue(colaboradorFalso),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {}, {});

            // ------------- act
            const resultado = await colaboradorService.obtenerColaboradorPorId(1);

            // ------------- assert
            expect(mockColaboradorRepo.findById).toHaveBeenCalledWith(1);
            expect(resultado).toEqual(colaboradorFalso);
        });

        test('Se lanza NotFoundError si no existe', async () => {
            // ------------- arrange
            const mockColaboradorRepo = {
                findById: jest.fn().mockResolvedValue(undefined),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {}, {});

            // ------------- act y assert
            await expect(
                colaboradorService.obtenerColaboradorPorId(1)
            ).rejects.toThrow(NotFoundError);
        });
    });

    describe('obtenerTodosLosColaboradores', () => {
        test('Se devuelve la lista completa', async () => {
            // ------------- arrange
            const colaboradoresFalsos = [{ id: 1 }, { id: 2 }];
            const mockColaboradorRepo = {
                findAll: jest.fn().mockResolvedValue(colaboradoresFalsos),
            };

            const colaboradorService = new ColaboradorService(mockColaboradorRepo, {}, {});

            // ------------- act
            const resultado = await colaboradorService.obtenerTodosLosColaboradores();

            // ------------- assert
            expect(resultado).toEqual(colaboradoresFalsos);
        });
    });

});