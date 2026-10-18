import mongoose from "mongoose";

export async function conectarDB() {
  const uri = process.env.MONGO_URI ?? "mongodb://localhost:27017/codigo-a-voluntad";
  await mongoose.connect(uri);
  
  console.log(`MongoDB conectado en ${uri}`); //deberiamos de crear un log en un futuro mepa
}