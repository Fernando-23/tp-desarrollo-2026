import { HabilidadService } from '../../services/HabilidadService.js';
import { ConflictError } from '../../domain/errors/ConflictError.js';
import { NotFoundError } from '../../domain/errors/NotFoundError.js';
import { describe, jest, test, expect } from '@jest/globals';

describe('HabilidadService', () => {

    describe('crearHabilidad', () => {
        test('crea una habilidad nueva cuando el código no existe', async () => {
            // ------------- arrange
            const mockHabilidadRepo = {
                buscarPorCodigo: jest.fn().mockResolvedValue(null),
                agregarHabilidad: jest.fn(async (hab) => hab),
            };

            const habilidadService = new HabilidadService(mockHabilidadRepo);

            const datos = {
                titulo: 'Desarrollo Web React',
                descripcion: 'Frontend con React'
            };

            // ------------- act
            const habilidad = await habilidadService.crearHabilidad(datos);

            // ------------- assert
            expect(mockHabilidadRepo.buscarPorCodigo).toHaveBeenCalledWith('desarrollo_web_react');
            expect(habilidad.titulo).toBe('Desarrollo Web React');
            expect(habilidad.codigo).toBe('desarrollo_web_react');
            expect(mockHabilidadRepo.agregarHabilidad).toHaveBeenCalledTimes(1);
        });

        test('normaliza correctamente títulos con tildes y mayúsculas', async () => {
            // ------------- arrange
            const mockHabilidadRepo = {
                buscarPorCodigo: jest.fn().mockResolvedValue(null),
                agregarHabilidad: jest.fn(async (h) => h),
            };

            const habilidadService = new HabilidadService(mockHabilidadRepo);

            const datos = {
                titulo: '  Programación Ágil  ',
                descripcion: 'Metodologías ágiles'
            };

            // ------------- act
            const habilidad = await habilidadService.crearHabilidad(datos);

            // ------------- assert
            expect(habilidad.codigo).toBe('programacion_agil');
        });

        test('lanza ConflictError si ya existe una habilidad con ese código', async () => {
            // ------------- arrange
            const habilidadExistente = { codigo: 'desarrollo_web_react' };
            const mockHabilidadRepo = {
                buscarPorCodigo: jest.fn().mockResolvedValue(habilidadExistente),
                agregarHabilidad: jest.fn(),
            };

            const habilidadService = new HabilidadService(mockHabilidadRepo);

            const datos = {
                titulo: 'Desarrollo Web React',
                descripcion: 'Frontend con React'
            };

            // ------------- act y assert
            await expect(
                habilidadService.crearHabilidad(datos)
            ).rejects.toThrow(ConflictError);

            expect(mockHabilidadRepo.agregarHabilidad).not.toHaveBeenCalled();
        });
    });

    describe('obtenerTodas', () => {
        test('devuelve la lista completa de habilidades', async () => {
            // ------------- arrange
            const habilidadesFalsas = [{ codigo: 'a' }, { codigo: 'b' }];
            const mockHabilidadRepo = {
                obtenerTodas: jest.fn().mockResolvedValue(habilidadesFalsas),
            };

            const habilidadService = new HabilidadService(mockHabilidadRepo);

            // ------------- act
            const resultado = await habilidadService.obtenerTodas();

            // ------------- assert
            expect(resultado).toEqual(habilidadesFalsas);
        });
    });

    describe('buscarPorCodigo', () => {
        test('devuelve la habilidad cuando existe', async () => {
            // ------------- arrange
            const habilidadFalsa = {
                codigo: 'react',
                titulo: 'React'
            };
            const mockHabilidadRepo = {
                buscarPorCodigo: jest.fn().mockResolvedValue(habilidadFalsa),
            };

            const habilidadService = new HabilidadService(mockHabilidadRepo);

            // ------------- act
            const resultado = await habilidadService.buscarPorCodigo('react');

            // ------------- assert
            expect(mockHabilidadRepo.buscarPorCodigo).toHaveBeenCalledWith('react');
            expect(resultado).toEqual(habilidadFalsa);
        });

        test('lanza NotFoundError si no existe', async () => {
            // ------------- arrange
            const mockHabilidadRepo = {
                buscarPorCodigo: jest.fn().mockResolvedValue(null),
            };

            const habilidadService = new HabilidadService(mockHabilidadRepo);

            // ------------- act & assert
            await expect(
                habilidadService.buscarPorCodigo('no-existe')
            ).rejects.toThrow(NotFoundError);
        });
    });

});