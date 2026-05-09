import Anthropic from "@anthropic-ai/sdk";
import { config } from "./config.js";
import type { SchemaName } from "./schemas.js";
import { getPrompt } from "./schemas.js";

const client = new Anthropic({ apiKey: config.ANTHROPIC_API_KEY });

export interface ExtractionResult {
  data: unknown;
  model: string;
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
  raw_text: string;
}

export interface ExtractionOptions {
  schema?: SchemaName;
  customPrompt?: string;
  model?: string;
}

const DEFAULT_MODEL = "claude-sonnet-4-20250514";

/**
 * Sends a base64-encoded PDF to Claude and returns parsed JSON.
 */
export async function extractFromPdf(
  pdfBase64: string,
  options: ExtractionOptions = {}
): Promise<ExtractionResult> {
  const model = options.model ?? DEFAULT_MODEL;
  const prompt = getPrompt(options.schema, options.customPrompt);

  const message = await client.messages.create({
    model,
    max_tokens: 8192,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "document",
            source: {
              type: "base64",
              media_type: "application/pdf",
              data: pdfBase64,
            },
          },
          {
            type: "text",
            text: prompt,
          },
        ],
      },
    ],
  });

  // Collect all text blocks
  const rawText = message.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("");

  // Strip markdown code fences if Claude wrapped JSON in them
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    // Claude returned something that isn't valid JSON.
    // Return it as a string value so the API response stays consistent.
    parsed = { _raw: cleaned, _parse_error: "Response was not valid JSON" };
  }

  return {
    data: parsed,
    model: message.model,
    usage: {
      input_tokens: message.usage.input_tokens,
      output_tokens: message.usage.output_tokens,
    },
    raw_text: rawText,
  };
}
