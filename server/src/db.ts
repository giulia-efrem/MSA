import mongoose from "mongoose"

// Reads server/.env if it exists. That's where your MongoDB connection string goes
// on your laptop. On Render it's set in the dashboard instead (Environment tab).
// Only the real server (index.ts) calls this; the tests use their own temporary database.
export function loadEnvFile(): void {
  try {
    process.loadEnvFile()
  } catch {
    // No .env file: fine on Render, and on a laptop the local default below is used.
  }
}

// MongoDB Atlas (in the cloud) gives you a string like
//   mongodb+srv://user:password@cluster0.abcde.mongodb.net
// MongoDB installed on your own laptop is at mongodb://127.0.0.1:27017
function databaseUri(): string | null {
  const online = Boolean(process.env.RENDER) || process.env.NODE_ENV === "production"
  return process.env.MONGODB_URI ?? (online ? null : "mongodb://127.0.0.1:27017")
}

export async function connectDatabase(): Promise<void> {
  const uri = databaseUri()
  if (!uri) throw new Error("MONGODB_URI is not set. Add it in Render under Environment.")
  await mongoose.connect(uri, { dbName: "alarm-app", serverSelectionTimeoutMS: 10_000 })
  console.log("Connected to MongoDB")
}

export function databaseReady(): boolean {
  return mongoose.connection.readyState === 1
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect()
}
