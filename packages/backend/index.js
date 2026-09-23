import "dotenv/config";
import app from "./src/app.js";

const PORT = process.env.PORT || process.env.SERVER_PORT || 3000;

app.listen(PORT, () => {
  console.log(`Backend escuchando en puerto ${PORT}`);
});