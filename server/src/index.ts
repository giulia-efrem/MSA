import { networkInterfaces } from "node:os"

import { createApp } from "./app.js"
import { connectDatabase, disconnectDatabase, loadEnvFile } from "./db.js"

loadEnvFile()

const PORT = Number(process.env.PORT) || 3000 // Render chooses the port itself

const app = createApp()

// Connect to MongoDB first, then start listening.
try {
  await connectDatabase()
} catch (error) {
  console.error("Could not connect to MongoDB:", (error as Error).message)
  console.error("Check MONGODB_URI (server/.env on a laptop, Environment tab on Render).")
  process.exit(1)
}

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Alarm server running on port ${PORT}`)
  if (process.env.RENDER) return
  for (const addresses of Object.values(networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family === "IPv4" && !address.internal) {
        console.log(`  Phones on your Wi-Fi can reach it at http://${address.address}:${PORT}`)
      }
    }
  }
})

// Render stops the old server when it deploys a new version: finish open requests first.
process.on("SIGTERM", () => {
  server.close(() => {
    disconnectDatabase().finally(() => process.exit(0))
  })
})
