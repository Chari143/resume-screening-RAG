/**
 * Split text into overlapping chunks for better embedding and retrieval
 * Overlap ensures context isn't lost at chunk boundaries
 */
export function chunkText(
  text: string,
  chunkSize: number = 1000,
  overlap: number = 200
): Array<{ idx: number; text: string }> {
  const chunks: Array<{ idx: number; text: string }> = [];
  let startPosition = 0;
  let chunkIndex = 0;

  while (startPosition < text.length) {
    const endPosition = Math.min(startPosition + chunkSize, text.length);

    chunks.push({
      idx: chunkIndex++,
      text: text.slice(startPosition, endPosition)
    });

    // Move forward by (chunkSize - overlap) to create overlapping chunks
    startPosition += chunkSize - overlap;
  }

  return chunks;
}