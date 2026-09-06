import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import { crearRoutes } from "./routes/index.js";
import { generarSwagger } from "./config/swagger.js";

// Importa y ejecuta el registro de cada entidad en el registry compartido
import "./docs/proyectoDocs.js";
import "./docs/ColaboradorDocs.js";

// Repositories
import { ProyectoRepository } from "./repositories/ProyectoRepository.js";
import { ColaboradorRepository } from "./repositories/ColaboradorRepository.js";
import { ColaboracionRepository } from "./repositories/ColaboracionRepository.js";

// Services
import { ProyectoService } from "./services/ProyectoService.js";
import { ColaboradorService } from "./services/ColaboradorService.js";
import { ColaboracionService } from "./services/ColaboracionService.js";

const app = express();
app.use(express.json());
app.use(cors());

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(generarSwagger()));

const proyectoRepository = new ProyectoRepository();
const colaboradorRepository = new ColaboradorRepository(); 
const colaboracionRepository = new ColaboracionRepository();

const proyectoService = new ProyectoService(proyectoRepository);
const colaboradorService = new ColaboradorService(
                                        colaboradorRepository, colaboracionRepository, proyectoRepository );
const colaboracionService = new ColaboracionService(
                                        colaboradorRepository, colaboracionRepository, proyectoRepository
);

const services = { proyectoService, colaboradorService, colaboracionService };

app.use("/api", crearRoutes(services));

export default app;