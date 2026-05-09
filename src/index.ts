import "dotenv/config";
import express, { type Request, type Response, type NextFunction } from "express";
import { config } from "./config.js";
import { router } from "./router.js";

const app = express();

// ─── Middleware ────────────────────────────────────────────────────────────

app.use(express.json({ limit: "1mb" }));

// Basic request logger
app.use((req: Request, _res: Response, next: NextFunction) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ─── Routes ────────────────────────────────────────────────────────────────

app.use("/", router);

// ─── 404 ───────────────────────────────────────────────────────────────────

app.use((_req: Request, res: Response) => {
  res.status(404).json({
    ok: false,
    error: "Not found",
    hint: "Available routes: POST /extract  GET /schemas  GET /health",
  });
});

// ─── Global error handler ──────────────────────────────────────────────────

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[error]", err);

  // Anthropic API errors
  if (
    err &&
    typeof err === "object" &&
    "status" in err &&
    "message" in err
  ) {
    const apiErr = err as { status: number; message: string };
    res.status(apiErr.status >= 400 && apiErr.status < 600 ? apiErr.status : 500).json({
      ok: false,
      error: "Claude API error",
      detail: apiErr.message,
    });
    return;
  }

  const message = err instanceof Error ? err.message : "Internal server error";
  res.status(500).json({ ok: false, error: message });
});

// ─── Start ─────────────────────────────────────────────────────────────────

app.listen(config.PORT, () => {
  console.log(`
╔══════════════════════════════════════════╗
║       pdf-to-json-api is running         ║
╠══════════════════════════════════════════╣
║  http://localhost:${String(config.PORT).padEnd(24)}║
║                                          ║
║  POST /extract   → extract JSON from PDF ║
║  GET  /schemas   → list built-in schemas ║
║  GET  /health    → health check          ║
╚══════════════════════════════════════════╝
  `);
});

export default app;
