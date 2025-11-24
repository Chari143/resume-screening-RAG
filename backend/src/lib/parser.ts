import pdf from "pdf-parse";

/**
 * Extract text content from uploaded files
 * Supports PDF and plain text formats
 */
export async function parseFile(mimetype: string, buffer: Buffer): Promise<string> {
  // Handle PDF files
  if (mimetype === "application/pdf") {
    const parsedData = await pdf(buffer);
    return parsedData.text;
  }

  // Handle plain text files
  if (mimetype === "text/plain") {
    return buffer.toString("utf-8");
  }

  // Reject unsupported file types
  throw new Error(`Unsupported file type: ${mimetype}. Only PDF and TXT files are supported.`);
}