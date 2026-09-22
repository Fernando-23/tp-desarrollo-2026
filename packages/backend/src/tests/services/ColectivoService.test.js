import { ColectivoService } from '../../services/ColectivoService';
import { NotFoundError } from '../../domain/errors/NotFoundError';
//import {DomainError} from '../domain/errors/DomainError';
import {describe,jest,test,expect} from '@jest/globals';
import { DomainError } from '../../domain/errors/DomainError';
import { TipoColectivo } from '../../domain/TipoColectivo';


describe('ColectivoService', () => {

    describe('cargarColectivos', () => {
        test('Se carga un colectivo sin ubicacion', async () => {
            
            // ------------- arrange
            const nuevoColectivo = {
                nombre: 'Colectivo de prueba sin ubicacion',
                descripcion: 'Descripcion de colectivo sin ubicacion',
                tipo: 'FUNDACION',
            };

            const mockTipoColectivoRepo = {
                findByNombre: jest.fn().mockResolvedValue(new TipoColectivo({nombre:'FUNDACION'}))
            }

            const mockColectivoRepo = {
                save: jest.fn(async (colectivo) => colectivo)
            }

            const colectivoService = new ColectivoService(mockColectivoRepo,mockTipoColectivoRepo)

            // ------------- act
            const colectivo = await colectivoService.cargarColectivo(nuevoColectivo)

            // ------------- assert
            expect(mockTipoColectivoRepo.findByNombre).toHaveBeenCalledWith('fundacion');
            expect(colectivo.nombre).toBe('Colectivo de prueba sin ubicacion');
            expect(colectivo.pais).toBeNull();
            expect(colectivo.provincia).toBeNull();
            expect(mockColectivoRepo.save).toHaveBeenCalledTimes(1);
        })

        test('Se lanza NotFoundError si el tipo de colectivo no existe en el repo', async () => {
        // ------------- arrange
        const mockColectivoRepo = { 
            save: jest.fn() 
        };

        const mockTipoColectivoRepo = {
            findByNombre: jest.fn().mockResolvedValue(null),
        };

        const colectivoService = new ColectivoService(mockColectivoRepo, mockTipoColectivoRepo);

        const datos = {
            nombre: 'Test',
            descripcion: 'Test',
            tipo: 'TIPO_INEXISTENTE',
        };

        // ------------- act y assert
        await expect(colectivoService.cargarColectivo(datos))
            .rejects.toThrow(NotFoundError);

        expect(mockColectivoRepo.save).not.toHaveBeenCalled();

        });

        test('Se lanza DomainError si el colectivo viene sin tipo', async () => {
            // ------------- arrange
            const mockColectivoRepo = { 
                save: jest.fn() 
            };
            
            const mockTipoColectivoRepo = { 
                findByNombre: jest.fn() 
            };

            const colectivoService = new ColectivoService(mockColectivoRepo,mockTipoColectivoRepo)
            const colectivoSinTipo = {
                nombre: 'Test',
                descripcion: 'Test',
            };

            // ------------- act y assert
            await expect(colectivoService.cargarColectivo(colectivoSinTipo)).
                rejects.toThrow(DomainError)

        })

    })
    
    
    describe('obtenerColectivoPorId', () => {
        test('Se devuelve el colectivo cuando existe', async () => {
            // ------------- arrange
            const colectivoTest = {
                id: '1',
                nombre: 'Colectivo de prueba',
                descripcion: 'Descripción del colectivo de prueba',
                tipo: { nombre: 'FUNDACION' },
            };

            const mockColectivoRepo = {
                findById: jest.fn().mockResolvedValue(colectivoTest),
            };

            const colectivoService = new ColectivoService(mockColectivoRepo, {});

            // ------------- act
            const resultado = await colectivoService.obtenerColectivoPorId('1');

            // ------------- assert
            expect(mockColectivoRepo.findById).toHaveBeenCalledWith('1');
            expect(resultado).toEqual(colectivoTest);
        });

        test('Se lanza un error cuando el colectivo no existe', async () => {
            // ------------- arrange
            const mockColectivoRepo = {
                findById: jest.fn().mockResolvedValue(null),
            };

            const colectivoService = new ColectivoService(mockColectivoRepo, {});

            // ------------- act y assert
            await expect(
                colectivoService.obtenerColectivoPorId('1')
            ).rejects.toThrow(NotFoundError);
        })
    })
});