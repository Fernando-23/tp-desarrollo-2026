import express from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import { crearRoutes } from "./routes/index.js";
import { generarSwagger } from "./config/swagger.js";

// Importa y ejecuta el registro de cada entidad en el registry compartido
import "./docs/proyectoDocs.js";


// Repositories
import { ProyectoRepository } from "./repositories/ProyectoRepository.js";

// Services
import { ProyectoService } from "./services/ProyectoService.js";

const app = express();
app.use(express.json());
app.use(cors());

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(generarSwagger()));

const proyectoRepository = new ProyectoRepository();
const proyectoService = new ProyectoService(proyectoRepository);
const services = { proyectoService };

app.use("/api", crearRoutes(services));

export default app;