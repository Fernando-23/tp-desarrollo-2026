export class HealthController {
    obtenerEstado = (req, res) => res.status(200).json({ estado: "ok" });
}