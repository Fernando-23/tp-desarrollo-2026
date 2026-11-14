import { afterAll, afterEach, beforeAll, describe, expect, test } from "@jest/globals";
import { createServer, request } from "node:http";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import express from "express";
import { servirFrontend } from "../../middlewares/Frontend.js";

const INDEX = "<!doctype html><title>app</title>";
const JS = "console.log('app')";

let build;
let server;

beforeAll(() => {
    build = mkdtempSync(path.join(tmpdir(), "build-front-"));
    mkdirSync(path.join(build, "static", "js"), { recursive: true });
    writeFileSync(path.join(build, "index.html"), INDEX);
    writeFileSync(path.join(build, "static", "js", "main.abc123.js"), JS);
    writeFileSync(path.join(build, "favicon.ico"), "icono");
});

afterAll(() => rmSync(build, { recursive: true, force: true }));

afterEach(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    server = null;
});

async function levantar(directorio) {
    const app = express();
    app.get("/api/health", (req, res) => res.json({ ok: true }));
    app.use("/api", express.Router());
    app.use(servirFrontend(directorio));
    app.use((req, res) => res.status(404).json({ error: "No encontrado" }));
    server = createServer(app);
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
}

const consultar = (method, ruta, headers = { Accept: "text/html" }) => new Promise((resolve, reject) => {
    const req = request({ hostname: "127.0.0.1", port: server.address().port, method, path: ruta, headers }, res => {
        let cuerpo = "";
        res.on("data", chunk => { cuerpo += chunk; });
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, cuerpo }));
    });
    req.on("error", reject);
    req.end();
});

describe("servirFrontend", () => {
    test("la raíz y las rutas de React devuelven index.html sin cache", async () => {
        await levantar(build);

        for (const ruta of ["/", "/proyectos/123", "/mi-perfil?tab=datos"]) {
            const res = await consultar("GET", ruta);
            expect(res.status).toBe(200);
            expect(res.cuerpo).toBe(INDEX);
            expect(res.headers["cache-control"]).toBe("no-cache");
        }
    });

    test("los archivos con hash de static/ se cachean y el resto no", async () => {
        await levantar(build);

        const js = await consultar("GET", "/static/js/main.abc123.js", {});
        expect(js.status).toBe(200);
        expect(js.cuerpo).toBe(JS);
        expect(js.headers["cache-control"]).toBe("public, max-age=31536000, immutable");

        const icono = await consultar("GET", "/favicon.ico", {});
        expect(icono.headers["cache-control"]).toBe("no-cache");
    });

    test("no intercepta la API: las rutas existentes responden y las inexistentes dan 404 JSON", async () => {
        await levantar(build);

        expect((await consultar("GET", "/api/health")).cuerpo).toBe(JSON.stringify({ ok: true }));
        const inexistente = await consultar("GET", "/api/no-existe");
        expect(inexistente.status).toBe(404);
        expect(inexistente.cuerpo).not.toBe(INDEX);
    });

    test("no responde index.html a métodos que no son GET o HEAD ni a pedidos que no aceptan HTML", async () => {
        await levantar(build);

        expect((await consultar("POST", "/proyectos")).status).toBe(404);
        expect((await consultar("GET", "/proyectos", { Accept: "application/json" })).status).toBe(404);
    });

    test("un archivo inexistente da 404 y no index.html", async () => {
        await levantar(build);

        const res = await consultar("GET", "/static/js/main.viejo.js");
        expect(res.status).toBe(404);
        expect(res.cuerpo).not.toBe(INDEX);
    });

    test("no sirve archivos fuera del build", async () => {
        await levantar(build);

        const res = await consultar("GET", "/../../package.json", {});
        expect(res.cuerpo).not.toMatch(/"name"/);
    });

    test("sin build (desarrollo) no hace nada", async () => {
        await levantar(path.join(build, "no-existe"));

        expect((await consultar("GET", "/proyectos")).status).toBe(404);
    });
});
