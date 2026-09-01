import express, { type Express } from "express";
import fs from "node:fs";
import path from "node:path";
import type { Server } from "node:http";
export async function setupVite(app: Express, server: Server) {
  const { createServer } = await import("vite");
  const vite = await createServer({ server: { middlewareMode: true, hmr: { server } }, appType: "spa" });
  app.use(vite.middlewares);
}
export function serveStatic(app: Express) {
  const publicDir = path.resolve(process.cwd(), "dist/public");
  app.use(express.static(publicDir));
  app.get("*", (_req, res) => { const index = path.join(publicDir, "index.html"); if (fs.existsSync(index)) res.sendFile(index); else res.status(404).send("Application build not found"); });
}
