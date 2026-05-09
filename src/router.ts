import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { fetchPdfAsBase64, PdfFetchError } from "./pdf";
import { extractFromPdf } from "./extractor";
import type { SchemaName } from "./schemas";
import { SCHEMAS } from "./schemas";

export const router = Router();

// ─── Request validation schema ─────────────────────────────────────────────

const extractBodySchema = z.object({
  /** URL pointing to a PDF file */
  url: z.string().url("Must be a valid URL"),

  /**
   * Built-in schema name.
   * One of: "krs" | "faktura" | "umowa" | "generic"
   * Ignored when customPrompt is provided.
   */
  schema: z
    .enum(["krs", "faktura", "umowa", "generic"] as const)
    .optional()
    .default("generic"),

  /**
   * Override the built-in schema with your own extraction prompt.
   * Claude will append "Return ONLY valid JSON." automatically.
   */
  customPrompt: z.string().max(4000).optional(),

  /**
   * Claude model to use.
   * Defaults to claude-sonnet-4-20250514.
   */
  model: z.string().optional(),

  /**
   * When true, include the raw Claude response text in the API response.
   * Useful for debugging.
   */
  includeRaw: z.boolean().optional().default(false),
});

type ExtractBody = z.infer<typeof extractBodySchema>;

// ─── POST /extract ──────────────────────────────────────────────────────────

/**
 * @route  POST /extract
 * @body   { url, schema?, customPrompt?, model?, includeRaw? }
 *
 * Fetches a PDF from `url`, sends it to Claude, and returns
 * structured JSON extracted from the document.
 */
router.post(
  "/extract",
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 1. Validate request body
      const parseResult = extractBodySchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json({
          ok: false,
          error: "Invalid request body",
          details: parseResult.error.flatten().fieldErrors,
        });
        return;
      }

      const body: ExtractBody = parseResult.data;

      // 2. Fetch PDF
      let pdf;
      try {
        pdf = await fetchPdfAsBase64(body.url);
      } catch (err) {
        if (err instanceof PdfFetchError) {
          res.status(err.statusCode).json({ ok: false, error: err.message });
          return;
        }
        throw err;
      }

      // 3. Extract JSON via Claude
      const result = await extractFromPdf(pdf.base64, {
        schema: body.schema as SchemaName,
        customPrompt: body.customPrompt,
        model: body.model,
      });

      // 4. Build response
      const response: Record<string, unknown> = {
        ok: true,
        data: result.data,
        meta: {
          source_url: body.url,
          schema: body.customPrompt ? "custom" : body.schema,
          model: result.model,
          pdf_size_bytes: pdf.sizeBytes,
          usage: result.usage,
        },
      };

      if (body.includeRaw) {
        response.raw_text = result.raw_text;
      }

      res.json(response);
    } catch (err) {
      next(err);
    }
  }
);

// ─── GET /schemas ───────────────────────────────────────────────────────────

/**
 * @route  GET /schemas
 * Returns the list of available built-in schema names and their prompts.
 */
router.get("/schemas", (_req: Request, res: Response) => {
  res.json({
    ok: true,
    schemas: Object.fromEntries(
      Object.entries(SCHEMAS).map(([name, prompt]) => [
        name,
        {
          name,
          prompt_preview: prompt.trim().slice(0, 120) + "...",
        },
      ])
    ),
  });
});

// ─── GET /health ────────────────────────────────────────────────────────────

router.get("/health", (_req: Request, res: Response) => {
  res.json({ ok: true, status: "healthy", timestamp: new Date().toISOString() });
});
