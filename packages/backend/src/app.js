import express from "express";
import cors from "cors";
import { ColectivoController } from "./domain/controller/ColectivoController.js";

const app = express();
const colectivoController = new ColectivoController();

app.use(express.json());
app.use(
  cors({
    origin: process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim())
      : true,
  }),
);

app.get("/healthcheck", (req, res) => {
  res.status(200).json({ 
    status: 200,
    timestamp: new Date().toISOString()});
});


export default app;