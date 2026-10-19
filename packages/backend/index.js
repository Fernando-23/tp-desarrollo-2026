import "dotenv/config";
import app from "./src/app.js";
import { conectarDB } from "./src/config/db.js";
import { cargarSeedBasica } from "./src/seed/seedBasica.js";

const PORT = process.env.PORT || process.env.SERVER_PORT || 3000;

await conectarDB();
await cargarSeedBasica();

app.listen(PORT, () => {
  console.log(`Backend escuchando en puerto ${PORT}`);
});
