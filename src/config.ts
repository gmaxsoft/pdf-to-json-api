import { z } from "zod";

const envSchema = z.object({
  ANTHROPIC_API_KEY: z.string().min(1, "ANTHROPIC_API_KEY is required"),
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  MAX_PDF_SIZE_MB: z.coerce.number().default(50),
  REQUEST_TIMEOUT_MS: z.coerce.number().default(120_000),
});

function loadConfig() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("❌ Invalid environment variables:");
    for (const [field, errors] of Object.entries(
      parsed.error.flatten().fieldErrors
    )) {
      console.error(`   ${field}: ${(errors as string[]).join(", ")}`);
    }
    process.exit(1);
  }
  return parsed.data;
}

export const config = loadConfig();
