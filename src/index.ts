import "dotenv/config";
import { APIError } from "@anthropic-ai/sdk";
import express, { type Request, type Response, type NextFunction } from "express";
import { config } from "./config";
import { router } from "./router";

function anthropicHttpStatus(err: APIError): number {
  const s = err.status;
  return typeof s === "number" && s >= 400 && s < 600 ? s : 502;
}

/** Tekst z responsu API (np. brak środków), zamiast surowego Error.message */
function anthropicUserMessage(err: APIError): string {
  const body = err.error;
  if (body && typeof body === "object") {
    const nested = body as {
      error?: { message?: string };
      message?: string;
    };
    if (typeof nested.error?.message === "string") {
      return nested.error.message;
    }
    if (typeof nested.message === "string") {
      return nested.message;
    }
  }
  return err.message;
}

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
  if (err instanceof APIError) {
    const status = anthropicHttpStatus(err);
    const message = anthropicUserMessage(err);
    console.error("[anthropic]", status, message);
    res.status(status).json({
      ok: false,
      error: "Błąd API Claude",
      message,
      ...(err.request_id ? { request_id: err.request_id } : {}),
    });
    return;
  }

  console.error("[error]", err);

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
