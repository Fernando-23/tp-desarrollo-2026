import { ProyectoService } from '../../services/ProyectoService'
import { Proyecto } from '../../domain/Proyecto.js'
import { DomainError } from '../../domain/errors/DomainError'
import { Colectivo } from '../../domain/Colectivo'
import { TipoColectivo } from '../../domain/TipoColectivo'
import { NotFoundError } from '../../domain/errors/NotFoundError'
import { PerfilNotFoundError } from '../../domain/errors/PerfilErrors'
import { describe, jest, test, expect } from '@jest/globals'

import { Habilidad } from '../../domain/Habilidad'
import { Perfil } from '../../domain/Perfil.js'

const fechaLimiteValida = () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 días a futuro

const crearColectivo = (id) => new Colectivo({
    id,
    nombre: 'Colectivo de prueba',
    descripcion: 'Una descripción',
    tipo: new TipoColectivo({ nombre: 'FUNDACION' }),
});

const datosValidos = (colectivoId, overrides = {}) => ({
    titulo: 'Proyecto prueba',
    descripcion: 'Una descripción',
    colectivoId,
    fechaLimite: fechaLimiteValida(),
    enlaceSistemaEnFuncionamiento: 'https://app-prueba.org',
    enlaceCodigoFuente: 'https://github.com/org/app-prueba',
    perfiles: [{
        nombre: 'Tester',
        descripcion: 'Tests end-to-end',
        unidadCompromiso: 'HORAS_MENSUALES',
        cantidadHoras: 5,
        modalidadesColaboracion: ['GRATUITA'],
        habilidadesRequeridas: ['react'],
    }],
    ...overrides,
});

describe('ProyectoService', () => {

    describe('actualizarProyecto', () => {
        const preparar = () => {
            const colectivo = crearColectivo('col-1');
            const proyecto = new Proyecto({ ...datosValidos(colectivo.id), colectivo, perfiles: [] });
            const repo = {
                findById: jest.fn().mockResolvedValue(proyecto),
                actualizarDatosGenerales: jest.fn().mockResolvedValue(true),
                save: jest.fn(),
            };
            const postulaciones = { cargarEnProyectos: jest.fn().mockResolvedValue(undefined) };
            return { proyecto, repo, postulaciones, service: new ProyectoService(repo, null, null, null, postulaciones) };
        };

        test('el propietario actualiza campos concretos y carga participaciones para la respuesta', async () => {
            const { proyecto, repo, postulaciones, service } = preparar();
            await expect(service.actualizarProyecto(proyecto.id, { titulo: '  Otro título  ' }, 'col-1')).resolves.toBe(proyecto);
            expect(repo.actualizarDatosGenerales).toHaveBeenCalledWith(proyecto.id, { titulo: 'Otro título' });
            expect(repo.save).not.toHaveBeenCalled();
            expect(postulaciones.cargarEnProyectos).toHaveBeenCalledWith([proyecto]);
        });

        test('rechaza otro colectivo sin mutar ni guardar el proyecto', async () => {
            const { proyecto, repo, service } = preparar();
            const titulo = proyecto.titulo;
            await expect(service.actualizarProyecto(proyecto.id, { titulo: 'Otro título' }, 'otro')).rejects.toMatchObject({ statusCode: 403 });
            expect(proyecto.titulo).toBe(titulo);
            expect(repo.actualizarDatosGenerales).not.toHaveBeenCalled();
        });

        test('rechaza datos inválidos sin persistir', async () => {
            const { proyecto, repo, service } = preparar();
            await expect(service.actualizarProyecto(proyecto.id, { titulo: '' }, 'col-1')).rejects.toThrow(DomainError);
            expect(repo.actualizarDatosGenerales).not.toHaveBeenCalled();
        });

        test('responde inexistencia si desaparece antes o durante el guardado, sin recrearlo', async () => {
            const { proyecto, repo, service } = preparar();
            repo.findById.mockResolvedValueOnce(null);
            await expect(service.actualizarProyecto(proyecto.id, { titulo: 'Otro título' }, 'col-1')).rejects.toMatchObject({ statusCode: 404 });
            expect(repo.actualizarDatosGenerales).not.toHaveBeenCalled();
            repo.actualizarDatosGenerales.mockResolvedValueOnce(false);
            await expect(service.actualizarProyecto(proyecto.id, { titulo: 'Otro título' }, 'col-1')).rejects.toMatchObject({ statusCode: 404 });
            expect(repo.save).not.toHaveBeenCalled();
        });
    });

    describe('crearProyecto', () => {
        test('Se carga un proyecto con sus perfiles correctamente', async () => {
            // ------------- arrange
            const colectivoFalso = crearColectivo('col-1');
            const habilidadReact = new Habilidad({ codigo: 'react', titulo: 'Desarrollo Web React',descripcion: 'Desarrollo de interfaces con React', });

            const mockProyectoRepo = { save: jest.fn(async (proyecto) => proyecto) };
            const mockColectivoService = { obtenerColectivoPorId: jest.fn().mockResolvedValue(colectivoFalso) };
            const mockHabilidadService = { buscarPorCodigo: jest.fn().mockResolvedValue(habilidadReact) };

            const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);
            const datos = datosValidos('col-1');

            // ------------- act
            const proyecto = await proyectoService.crearProyecto(datos);

            // ------------- assert
            expect(mockColectivoService.obtenerColectivoPorId).toHaveBeenCalledWith('col-1');
            expect(mockHabilidadService.buscarPorCodigo).toHaveBeenCalledWith('react');
            expect(proyecto.titulo).toBe('Proyecto prueba');
            expect(proyecto.estado).toBe('PUBLICADO');
            expect(proyecto.colectivo).toBe(colectivoFalso);
            expect(proyecto.fechaLimite).toEqual(datos.fechaLimite);

            expect(proyecto.perfiles).toHaveLength(1);
            const [perfil] = proyecto.perfiles;
            expect(perfil.nombre).toBe('Tester');
            expect(perfil.habilidadesRequeridas).toEqual([habilidadReact]);
            expect(perfil.habilidadesOpcionales).toEqual([]);
            expect(perfil.proyecto).toBe(proyecto);

            expect(mockProyectoRepo.save).toHaveBeenCalledTimes(1);
        });

        test('Se lanza NotFoundError si el colectivo no existe', async () => {
            // ------------- arrange
            const mockProyectoRepo = { save: jest.fn() };
            const mockColectivoService = { obtenerColectivoPorId: jest.fn().mockResolvedValue(null) };
            const mockHabilidadService = { buscarPorCodigo: jest.fn() };

            const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);

            // ------------- act y assert
            await expect(
                proyectoService.crearProyecto(datosValidos('no-existe'))
            ).rejects.toThrow(NotFoundError);

            expect(mockProyectoRepo.save).not.toHaveBeenCalled();
        });

        test('Se lanza NotFoundError si una habilidad de un perfil no existe', async () => {
            // ------------- arrange
            const mockProyectoRepo = { save: jest.fn() };
            const mockColectivoService = { obtenerColectivoPorId: jest.fn().mockResolvedValue(crearColectivo('aaaa')) };
            const mockHabilidadService = { buscarPorCodigo: jest.fn().mockResolvedValue(null) };

            const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);

            const datos = datosValidos('aaaa');
            datos.perfiles[0].habilidadesRequeridas = ['codigo-inexistente'];

            // ------------- act y assert
            await expect(
                proyectoService.crearProyecto(datos)
            ).rejects.toThrow('Habilidad de codigo codigo-inexistente no encontrada');

            expect(mockProyectoRepo.save).not.toHaveBeenCalled();
        });

        test('Se lanza DomainError si falta el título', async () => {
            // ------------- arrange
            const mockProyectoRepo = { save: jest.fn() };
            const mockColectivoService = { obtenerColectivoPorId: jest.fn().mockResolvedValue(crearColectivo('jeje')) };
            const mockHabilidadService = { buscarPorCodigo: jest.fn() };

            const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);

            // ------------- act y assert
            await expect(
                proyectoService.crearProyecto(datosValidos('jeje', { titulo: undefined }))
            ).rejects.toThrow(DomainError);

            expect(mockProyectoRepo.save).not.toHaveBeenCalled();
        });

        test('Se lanza DomainError si falta la fecha límite', async () => {
            // ------------- arrange
            const mockProyectoRepo = { save: jest.fn() };
            const mockColectivoService = { obtenerColectivoPorId: jest.fn().mockResolvedValue(crearColectivo('col-1')) };
            const mockHabilidadService = { buscarPorCodigo: jest.fn() };

            const proyectoService = new ProyectoService(mockProyectoRepo, mockColectivoService, mockHabilidadService);

            // ------------- act y assert
            await expect(
                proyectoService.crearProyecto(datosValidos('col-1', { fechaLimite: undefined }))
            ).rejects.toThrow(DomainError);

            expect(mockProyectoRepo.save).not.toHaveBeenCalled();
        });
    })

    describe('cerrarProyecto', () => {
        test('Se cierra un proyecto existente', async () => {
            // ------------- arrange
            const proyectoTest = {
                id: '1',
                estado: 'PUBLICADO',
                cerrar: jest.fn(function () {
                    this.estado = 'CERRADO';
                }),
            };

            const mockProyectoRepo = {
                findById: jest.fn().mockResolvedValue(proyectoTest),
                save: jest.fn(async (proyecto) => proyecto),
            };

            const proyectoService = new ProyectoService(mockProyectoRepo, null, null, null, { cargarEnProyectos: jest.fn() });

            // ------------- act
            const resultado = await proyectoService.cerrarProyecto('1');

            // ------------- assert
            expect(proyectoTest.cerrar).toHaveBeenCalledTimes(1);
            expect(mockProyectoRepo.save).toHaveBeenCalledWith(proyectoTest);
            expect(resultado.estado).toBe('CERRADO');
        });

        test('Se lanza NotFoundError si el proyecto no existe', async () => {
            // ------------- arrange
            const mockProyectoRepo = {
                findById: jest.fn().mockResolvedValue(undefined),
            };

            const proyectoService = new ProyectoService(mockProyectoRepo);

            // ------------- act y assert
            await expect(
                proyectoService.cerrarProyecto('1')
            ).rejects.toThrow(NotFoundError);
        });
    })

    describe('obtenerProyectoPorId', () => {
        test('Se devuelve el proyecto cuando existe', async () => {
            // ------------- arrange
            const proyectoTest = {
                id: '1',
                titulo: 'Proyecto de prueba'
            };
            const mockProyectoRepo = {
                findById: jest.fn().mockResolvedValue(proyectoTest),
            };

            const proyectoService = new ProyectoService(mockProyectoRepo);

            // ------------- act
            const resultado = await proyectoService.obtenerProyectoPorId('1');

            // ------------- assert
            expect(resultado).toEqual(proyectoTest);
        });

        test('Se lanza NotFoundError si no existe', async () => {
            // ------------- arrange
            const mockProyectoRepo = {
                findById: jest.fn().mockResolvedValue(undefined),
            };

            const proyectoService = new ProyectoService(mockProyectoRepo);

            // ------------- act y assert
            await expect(
                proyectoService.obtenerProyectoPorId('1')
            ).rejects.toThrow(NotFoundError);
        });
    })

    describe('obtenerTodosLosProyectos', () => {
        test('Se devuelve la lista completa de proyectos', async () => {
            // ------------- arrange
            const proyectosFalsos = [{ id: '1' }, { id: '2' }];
            const mockProyectoRepo = {
                findAll: jest.fn().mockResolvedValue(proyectosFalsos),
            };

            const proyectoService = new ProyectoService(mockProyectoRepo);

            // ------------- act
            const resultado = await proyectoService.obtenerTodosLosProyectos();

            // ------------- assert
            expect(resultado).toEqual(proyectosFalsos);
            expect(mockProyectoRepo.findAll).toHaveBeenCalledTimes(1);
        });
    })
    describe('búsquedas', () => {
        let mockProyectoRepo;
        let mockColaboradorService;
        let proyectoService;

        beforeEach(() => {
            mockProyectoRepo = {
                findAll: jest.fn(),
                findById: jest.fn(),
                findAbiertosParaHabilidades: jest.fn(),
            };
            mockColaboradorService = {
                obtenerColaboradorPorId: jest.fn(),
                obtenerTodosLosColaboradores: jest.fn(),
                buscarConAlgunaHabilidad: jest.fn(),
            };
            proyectoService = new ProyectoService(mockProyectoRepo, null, null, mockColaboradorService,
                { cargarEnProyectos: jest.fn() });
        });

        describe('buscarPorHabilidadesDeColaborador', () => {
        test('Busca en el repo los proyectos abiertos compatibles con los códigos de habilidad del colaborador', async () => {
            // ------------- arrange
            const colaborador = {
                habilidades: [{ codigo: 'react' }, { codigo: 'javascript' }],
            };
            const proyectosCompatibles = [{ id: '1', perfiles: [] }, { id: '2', perfiles: [] }];

            mockColaboradorService.obtenerColaboradorPorId.mockResolvedValue(colaborador);
            mockProyectoRepo.findAbiertosParaHabilidades.mockResolvedValue(proyectosCompatibles);

            // ------------- act
            const resultado = await proyectoService.buscarPorHabilidadesDeColaborador('colab-1');

            // ------------- assert
            expect(mockColaboradorService.obtenerColaboradorPorId).toHaveBeenCalledWith('colab-1');
            expect(mockProyectoRepo.findAbiertosParaHabilidades).toHaveBeenCalledWith(['react', 'javascript'], { q: undefined });
            expect(resultado).toEqual(proyectosCompatibles.map(proyecto => ({ proyecto, coincidencias: [] })));
        });

        test('evalúa cada perfil por separado con habilidades vigentes sin guardar la coincidencia', async () => {
            const react = new Habilidad({ codigo: 'react', titulo: 'React', descripcion: 'Interfaces' });
            const node = new Habilidad({ codigo: 'node.js', titulo: 'Node.js', descripcion: 'Backend' });
            const colaborador = { habilidades: [react] };
            const proyecto = new Proyecto({ ...datosValidos('col-1'), colectivo: crearColectivo('col-1'), perfiles: [] });
            for (const habilidadesRequeridas of [[react], [react, node], [node]]) proyecto.agregarPerfil(new Perfil({
                ...datosValidos('col-1').perfiles[0], habilidadesRequeridas, proyecto,
            }));
            mockColaboradorService.obtenerColaboradorPorId.mockResolvedValue(colaborador);
            mockProyectoRepo.findAbiertosParaHabilidades.mockResolvedValue([proyecto]);

            const [resultado] = await proyectoService.buscarPorHabilidadesDeColaborador('colab-1');
            expect(resultado.proyecto).toBe(proyecto);
            expect(resultado.coincidencias).toEqual([
                { perfilId: proyecto.perfiles[0].id, coincidencia: { nivel: 'TOTAL', cantidadRequeridas: 1, cantidadCoincidentes: 1, habilidadesFaltantes: [] } },
                { perfilId: proyecto.perfiles[1].id, coincidencia: { nivel: 'PARCIAL', cantidadRequeridas: 2, cantidadCoincidentes: 1, habilidadesFaltantes: [node] } },
                { perfilId: proyecto.perfiles[2].id, coincidencia: null },
            ]);
            expect(proyecto.perfiles.every(perfil => !Object.hasOwn(perfil, 'coincidencia'))).toBe(true);

            colaborador.habilidades = [react, node];
            const [actualizado] = await proyectoService.buscarPorHabilidadesDeColaborador('colab-1');
            expect(actualizado.coincidencias.map(({ coincidencia }) => coincidencia.nivel)).toEqual(['TOTAL', 'TOTAL', 'TOTAL']);
        });

        test('combina el texto con las habilidades vigentes del colaborador', async () => {
            mockColaboradorService.obtenerColaboradorPorId.mockResolvedValue({ habilidades: [{ codigo: 'react' }] });
            mockProyectoRepo.findAbiertosParaHabilidades.mockResolvedValue([]);
            expect(await proyectoService.buscarPorHabilidadesDeColaborador('colab-1', { q: 'Mapa' })).toEqual([]);
            expect(mockProyectoRepo.findAbiertosParaHabilidades).toHaveBeenCalledWith(['react'], { q: 'Mapa' });
        });

        test('Se lanza NotFoundError si el colaborador no existe', async () => {
            // ------------- arrange
            mockColaboradorService.obtenerColaboradorPorId.mockResolvedValue(null);

            // ------------- act y assert
            await expect(
                proyectoService.buscarPorHabilidadesDeColaborador('no-existe')
            ).rejects.toThrow(NotFoundError);

            expect(mockProyectoRepo.findAbiertosParaHabilidades).not.toHaveBeenCalled();
        });
    })

        describe('buscarPorPerfilDeProyecto', () => {
            test('ordena por nivel, opcionales, alias e ID sin depender del orden del repositorio', async () => {
                const datos = [
                    ['parcial-muchas', 'Ana', 'PARCIAL', 5],
                    ['zeta', 'Zeta', 'TOTAL', 0],
                    ['ana-2', 'ana', 'TOTAL', 0],
                    ['sin-alias-2', null, 'TOTAL', 0],
                    ['total-opcionales', 'Zeta', 'TOTAL', 2],
                    ['ana-1', ' Ana ', 'TOTAL', 0],
                    ['sin-alias-1', '   ', 'TOTAL', 0],
                    ['parcial-cero', 'Ana', 'PARCIAL', 0],
                ];
                const personas = datos.map(([id, nombreFantasia]) => ({ id, nombreFantasia }));
                const evaluaciones = new Map(datos.map(([id, , nivel, cantidadOpcionalesCoincidentes]) => [id, { nivel, cantidadOpcionalesCoincidentes }]));
                const perfil = { habilidadesRequeridas: [{ codigo: 'react' }], evaluarCompatibilidad: p => evaluaciones.get(p.id) };
                mockProyectoRepo.findById.mockResolvedValue({ obtenerPerfilPorId: () => perfil });
                const esperado = ['total-opcionales', 'ana-1', 'ana-2', 'sin-alias-1', 'sin-alias-2', 'zeta', 'parcial-muchas', 'parcial-cero'];
                for (const entrada of [personas, [...personas].reverse()]) {
                    const ordenOriginal = entrada.map(p => p.id);
                    mockColaboradorService.buscarConAlgunaHabilidad.mockResolvedValue(entrada);
                    const resultado = await proyectoService.buscarPorPerfilDeProyecto('pr-1', 'perfil-1');
                    expect(resultado.map(r => r.persona.id)).toEqual(esperado);
                    expect(entrada.map(p => p.id)).toEqual(ordenOriginal);
                }
            });

            test('Devuelve solo los colaboradores que encajan con el perfil', async () => {
                // ------------- arrange
                const perfil = { 
                    id: 'perfil-1' ,
                    habilidadesRequeridas: [{ codigo: 'react' }, { codigo: 'javascript' }],
                    evaluarCompatibilidad: jest.fn(persona => persona.id === 'c1' ? { nivel: 'PARCIAL' } : null),
                };
                const proyecto = { id: 'pr-1', obtenerPerfilPorId: jest.fn().mockReturnValue(perfil) };

                const compatible = { id: 'c1'};

                mockProyectoRepo.findById.mockResolvedValue(proyecto);
                mockColaboradorService.buscarConAlgunaHabilidad.mockResolvedValue([compatible, { id: 'sin-requeridas' }]);

                // ------------- act
                const resultado = await proyectoService.buscarPorPerfilDeProyecto('pr-1', 'perfil-1');

                // ------------- assert
                expect(mockProyectoRepo.findById).toHaveBeenCalledWith('pr-1');
                expect(proyecto.obtenerPerfilPorId).toHaveBeenCalledWith('perfil-1');
                expect(mockColaboradorService.buscarConAlgunaHabilidad).toHaveBeenCalledWith(['react', 'javascript']);
                expect(resultado).toEqual([{ persona: compatible, coincidencia: { nivel: 'PARCIAL' } }]);
            });

            test('Se lanza NotFoundError si el proyecto no existe', async () => {
                // ------------- arrange
                mockProyectoRepo.findById.mockResolvedValue(undefined);

                // ------------- act y assert
                await expect(
                    proyectoService.buscarPorPerfilDeProyecto('no-existe', 'perfil-1')
                ).rejects.toThrow(NotFoundError);

                expect(mockColaboradorService.buscarConAlgunaHabilidad).not.toHaveBeenCalled();
            });

            test('Se lanza PerfilNotFoundError si el perfil no existe en el proyecto', async () => {
                // ------------- arrange
                const proyecto = {
                    id: 'pr-1',
                    obtenerPerfilPorId: jest.fn(() => { throw new PerfilNotFoundError('no-existe'); }),
                };
                mockProyectoRepo.findById.mockResolvedValue(proyecto);

                // ------------- act y assert
                await expect(
                    proyectoService.buscarPorPerfilDeProyecto('pr-1', 'no-existe')
                ).rejects.toThrow(PerfilNotFoundError);

                expect(mockColaboradorService.buscarConAlgunaHabilidad).not.toHaveBeenCalled();
            });
        })
    })   
})
