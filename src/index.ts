import "dotenv/config"

import { Hono } from "hono"
import { cors } from "hono/cors"
import { serve } from "@hono/node-server"

import { dbConnect } from "./config/db.config"

const app = new Hono()

app.use("*", cors())

dbConnect()

app.get("/", (c) => {
  return c.text("Server running successfully")
})

serve({
  fetch: app.fetch,
  port: 3000
})

console.log("Server running on http://localhost:3000")