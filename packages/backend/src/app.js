import express from "express";
import cors from "cors";
import proyectoRoutes from './routes/proyectoRoutes.js';

const app = express();

app.use(express.json());
app.use(
  cors({
    origin: process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim())
      : true,
  }),
);

app.get("/hello", (req, res) => {
  res.json({ message: "hello world" });
});

// Futuras rutas del dominio aca:

export default app;