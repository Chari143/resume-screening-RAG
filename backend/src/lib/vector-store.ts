import { query } from "../db";

export interface SearchResult {
  id: string;
  idx: number;
  text: string;
  distance: number; // Lower distance = more similar
}

/**
 * Search for resume chunks most similar to the query
 * Uses cosine distance for vector similarity search
 */
export async function searchResumeChunks(
  analysisId: string,
  queryEmbedding: number[],
  limit: number = 5
): Promise<SearchResult[]> {
  // Step 1: Get the resume ID from the analysis
  const analysisResult = await query<{ resume_id: string }>(
    `SELECT resume_id FROM job_analyses WHERE id = $1`,
    [analysisId]
  );

  const resumeId = analysisResult.rows[0]?.resume_id;
  if (!resumeId) {
    return []; // No resume found for this analysis
  }

  // Step 2: Perform vector similarity search
  // The <=> operator calculates cosine distance (0 = identical, 2 = opposite)
  const searchQuery = `
    SELECT 
      id, 
      idx, 
      text, 
      embedding <=> $1::vector as distance
    FROM document_chunks
    WHERE document_id = $2
    ORDER BY distance ASC
    LIMIT $3
  `;

  const searchResult = await query<SearchResult>(searchQuery, [
    `[${queryEmbedding.join(",")}]`,
    resumeId,
    limit,
  ]);

  return searchResult.rows;
}