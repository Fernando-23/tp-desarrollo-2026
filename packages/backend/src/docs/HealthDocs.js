import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { registry } from "../config/swagger.js";

extendZodWithOpenApi(z);

const healthDoc = registry.register("EstadoServicio", z.object({ estado: z.literal("ok") }));

registry.registerPath({
    tags: ["Health"],
    method: "get",
    path: "/api/health",
    summary: "Comprueba que el backend responde",
    description: "Devuelve el estado del proceso HTTP. No consulta MongoDB ni verifica la disponibilidad de los proveedores externos.",
    responses: {
        200: {
            description: "Backend disponible",
            content: { "application/json": { schema: healthDoc } },
        },
    },
});
