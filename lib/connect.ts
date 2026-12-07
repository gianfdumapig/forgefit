import mongoose from "mongoose";

const MONGGO_URI = process.env.MONGGO_URL as string;

if (!MONGGO_URI) {
  throw new Error("MONGGO_URL is not defined in the environment variables");
}

let cached = (global as any).mongoose;

if (!cached) {
  cached = (global as any).mongoose = { conn: null, promise: null };
}

export async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!cached.conn) {
    cached.promise = mongoose
      .connect(MONGGO_URI, {
        bufferCommands: false,
      })
      .then((mongoose) => {
        console.log("DATABASE ACTIVE");
        return mongoose;
      });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}
