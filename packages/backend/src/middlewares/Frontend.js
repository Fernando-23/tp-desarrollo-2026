import express from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// packages/backend/src/middlewares -> packages/frontend/build
const BUILD_PREDETERMINADO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../frontend/build");
const RUTA_API = /^\/api(\/|$)/;

// En el deploy el backend sirve el build del front desde el mismo origen, así la cookie de
// sesión (SameSite=Lax) viaja sin CORS entre sitios. En desarrollo no hay build y no hace nada:
// el front corre aparte con CRA.
export function servirFrontend(directorio = process.env.FRONTEND_BUILD_DIR || BUILD_PREDETERMINADO) {
    const router = express.Router();
    const indice = path.join(directorio, "index.html");
    if (!existsSync(indice)) return router;

    router.use(express.static(directorio, {
        index: false,
        setHeaders: (res, archivo) => {
            // CRA agrega un hash a los nombres en static/: se pueden cachear para siempre.
            const esEstaticoConHash = archivo.split(path.sep).includes("static");
            res.setHeader("Cache-Control", esEstaticoConHash ? "public, max-age=31536000, immutable" : "no-cache");
        },
    }));

    // Las rutas de React Router (/proyectos/:id, /mi-perfil...) se resuelven en el navegador.
    // Un archivo inexistente (p. ej. un chunk de un deploy anterior) da 404, no index.html.
    router.use((req, res, next) => {
        if (!["GET", "HEAD"].includes(req.method) || RUTA_API.test(req.path) || path.extname(req.path) || !req.accepts("html")) return next();
        res.setHeader("Cache-Control", "no-cache");
        res.sendFile(indice);
    });

    return router;
}
