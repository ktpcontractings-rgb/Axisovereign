import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { handleBoardroomStream } from "../boardroomStream";
import { runHiveWorker } from "../hiveWorker";
import { registerTtsRoutes } from "../ttsRoutes";
import { registerPhoneRoutes } from "../phoneRoutes";
import { runAutomaticIntakeCallback } from '../clientIntakeAutomation';
import { INTAKE_AUTOMATION_VERSION } from '../clientIntakeSchedule';
import { installBoardroomSocket } from "../boardroomSocket";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  installBoardroomSocket(server);
  // Phone search uses a small JSON parser; one-file imports use a separate 5-MB binary parser. Mount both before general uploads.
  registerPhoneRoutes(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  registerTtsRoutes(app);
  // Original Boardroom-compatible real-time stream contract.
  app.post("/api/boardroom/stream", handleBoardroomStream);
  app.get("/api/boardroom/ping", (_req, res) => res.status(200).json({ ok: true }));
  app.post("/api/scheduled/hive-research", runHiveWorker);
  app.post('/api/scheduled/client-intake', runAutomaticIntakeCallback);
  app.get('/api/client-intake/automation-version', (_req, res) => res.json({ version: INTAKE_AUTOMATION_VERSION }));
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
