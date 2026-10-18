import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import { crearRoutes } from "./routes/index.js";
import { generarSwagger } from "./config/swagger.js";

// Importa y ejecuta el registro de cada entidad en el registry compartido
import "./docs/ProyectoDocs.js";
import "./docs/ColaboradorDocs.js";
import "./docs/PerfilDocs.js";
import "./docs/ColaboracionDocs.js";
import "./docs/ColectivoDocs.js";

// Repositories
import { ProyectoRepository } from "./repositories/ProyectoRepository.js";
import { ColaboradorRepository } from "./repositories/ColaboradorRepository.js";
import { ColaboracionRepository } from "./repositories/ColaboracionRepository.js";
import { ColectivoRepository } from "./repositories/ColectivoRepository.js";
import { TipoColectivoRepository } from "./repositories/TipoColectivoRepository.js";
import { HabilidadRepository } from "./repositories/HabilidadRepository.js";


// Services
import { ProyectoService } from "./services/ProyectoService.js";
import { ColaboradorService } from "./services/ColaboradorService.js";
import { ColaboracionService } from "./services/ColaboracionService.js";
import { ColectivoService } from "./services/ColectivoService.js";
import { HabilidadService } from "./services/HabilidadService.js";
import { PaisRepository } from "./repositories/PaisRepository.js";
import { ProvinciaRepository } from "./repositories/ProvinciaRepository.js";
import { PerfilRepository } from "./repositories/PerfilRepository.js";
import { PerfilService } from "./services/PerfilService.js";

import { errorHandler } from "./middlewares/ErrorHandler.js";

const app = express();

app.use(express.json());
app.use(cors());

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(generarSwagger()));


const colectivoRepository = new ColectivoRepository();
const habilidadRepository = new HabilidadRepository();
const proyectoRepository = new ProyectoRepository(colectivoRepository,habilidadRepository);
const colaboradorRepository = new ColaboradorRepository(habilidadRepository);
const colaboracionRepository = new ColaboracionRepository(colaboradorRepository, proyectoRepository);
const tipoColectivoRepository = new TipoColectivoRepository();
const paisRepository = new PaisRepository();
const provinciaRepository = new ProvinciaRepository();
const perfilRepository = new PerfilRepository(proyectoRepository);

const colectivoService = new ColectivoService(colectivoRepository, tipoColectivoRepository,paisRepository,provinciaRepository);

const habilidadService = new HabilidadService(habilidadRepository);

const colaboradorService = new ColaboradorService(
                                        colaboradorRepository, habilidadService );
const proyectoService = new ProyectoService(proyectoRepository,colectivoService,habilidadService,colaboradorService, colaboracionRepository);
const colaboracionService = new ColaboracionService(
                                        colaboracionRepository, 
                                        colaboradorService, 
                                        proyectoService
);

const perfilService = new PerfilService(perfilRepository, proyectoService, habilidadService);



const services = { proyectoService, colaboradorService, colaboracionService, colectivoService, habilidadService, perfilService };

app.use("/api", crearRoutes(services));
app.use(errorHandler);

export default app;
