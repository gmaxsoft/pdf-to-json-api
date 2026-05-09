import { config } from "./config.js";

const MAX_BYTES = config.MAX_PDF_SIZE_MB * 1024 * 1024;

export interface FetchedPdf {
  base64: string;
  sizeBytes: number;
  contentType: string;
  url: string;
}

/**
 * Fetches a PDF from a URL and returns it as base64.
 * Validates size and content-type before loading the full body.
 */
export async function fetchPdfAsBase64(url: string): Promise<FetchedPdf> {
  let response: Response;

  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(config.REQUEST_TIMEOUT_MS),
      headers: {
        // Some servers return PDF only when Accept is set appropriately
        Accept: "application/pdf,*/*",
        "User-Agent": "pdf-to-json-api/1.0",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new PdfFetchError(`Failed to fetch URL: ${message}`, 502);
  }

  if (!response.ok) {
    throw new PdfFetchError(
      `Remote server returned ${response.status} ${response.statusText}`,
      502
    );
  }

  // Check content-type — allow pdf and octet-stream
  const contentType = response.headers.get("content-type") ?? "";
  const isPdf =
    contentType.includes("application/pdf") ||
    contentType.includes("application/octet-stream") ||
    // Some servers omit content-type for PDFs served from storage
    url.toLowerCase().endsWith(".pdf");

  if (!isPdf) {
    throw new PdfFetchError(
      `URL does not point to a PDF (content-type: ${contentType || "unknown"})`,
      400
    );
  }

  // Check content-length before downloading if available
  const contentLength = response.headers.get("content-length");
  if (contentLength && parseInt(contentLength, 10) > MAX_BYTES) {
    throw new PdfFetchError(
      `PDF exceeds size limit of ${config.MAX_PDF_SIZE_MB} MB`,
      413
    );
  }

  // Stream the body while enforcing size limit
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  const reader = response.body?.getReader();

  if (!reader) {
    throw new PdfFetchError("Response body is not readable", 502);
  }

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_BYTES) {
      reader.cancel();
      throw new PdfFetchError(
        `PDF exceeds size limit of ${config.MAX_PDF_SIZE_MB} MB`,
        413
      );
    }
    chunks.push(value);
  }

  const buffer = Buffer.concat(chunks.map((c) => Buffer.from(c)));

  // Validate PDF magic bytes (%PDF-)
  if (buffer.length < 5 || buffer.slice(0, 5).toString() !== "%PDF-") {
    throw new PdfFetchError(
      "Downloaded file does not appear to be a valid PDF",
      400
    );
  }

  return {
    base64: buffer.toString("base64"),
    sizeBytes: totalBytes,
    contentType,
    url,
  };
}

export class PdfFetchError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "PdfFetchError";
  }
}
