import { Router } from "express";
import multer from "multer";
import { parseFile } from "../lib/parser";
import { chunkText } from "../lib/chunker";
import { generateEmbeddings, generateAnalysis } from "../lib/gemini";
import { query } from "../db";
import { v4 as generateUUID } from "uuid";

// Configure file upload (max 15MB, store in memory)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }
});

export const uploadRouter = Router();

/**
 * Main upload endpoint - handles resume and job description processing
 * POST /upload
 */
uploadRouter.post(
  "/upload",
  upload.fields([
    { name: "resume", maxCount: 1 },
    { name: "jd", maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      // Extract uploaded files
      const resumeFile = (req.files as any)?.["resume"]?.[0];
      const jobDescriptionFile = (req.files as any)?.["jd"]?.[0];
      const jobDescriptionText = typeof req.body?.jdText === "string" ? req.body.jdText : "";

      // Validate required inputs
      if (!resumeFile || (!jobDescriptionFile && !jobDescriptionText)) {
        res.status(400).json({
          error: "Please provide both a resume file and job description (as file or text)"
        });
        return;
      }

      // Step 1: Parse files to extract text
      const resumeText = await parseFile(resumeFile.mimetype, resumeFile.buffer);
      const jobDescText = jobDescriptionFile
        ? await parseFile(jobDescriptionFile.mimetype, jobDescriptionFile.buffer)
        : jobDescriptionText;

      // Step 2: Save resume document to database
      const resumeId = generateUUID();
      await query(
        `INSERT INTO documents (id, type, filename, mimetype, size, text) 
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [resumeId, "RESUME", resumeFile.originalname, resumeFile.mimetype, resumeFile.size, resumeText]
      );

      // Step 3: Save job description document to database
      const jobDescriptionId = generateUUID();
      await query(
        `INSERT INTO documents (id, type, filename, mimetype, size, text) 
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          jobDescriptionId,
          "JD",
          jobDescriptionFile ? jobDescriptionFile.originalname : "jd.txt",
          jobDescriptionFile ? jobDescriptionFile.mimetype : "text/plain",
          jobDescriptionFile ? jobDescriptionFile.size : jobDescText.length,
          jobDescText
        ]
      );

      // Step 4: Split resume into smaller chunks for better search
      const textChunks = chunkText(resumeText);

      // Step 5: Generate embeddings for each chunk (processed in parallel with limit)
      await processChunksInParallel(textChunks, resumeId, 4);

      // Step 6: Analyze resume against job description using AI
      const analysis = await generateAnalysis(resumeText, jobDescText);

      // Step 7: Save analysis results
      const analysisId = generateUUID();
      await query(
        `INSERT INTO job_analyses (id, resume_id, jd_id, jd_text, score, strengths, gaps, key_insights)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb)`,
        [
          analysisId,
          resumeId,
          jobDescriptionId,
          jobDescText,
          analysis.score,
          JSON.stringify(analysis.strengths),
          JSON.stringify(analysis.gaps),
          JSON.stringify(analysis.keyInsights)
        ]
      );

      // Step 8: Create a chat session for this analysis
      const chatSessionId = generateUUID();
      await query(
        `INSERT INTO chat_sessions (id, analysis_id) VALUES ($1, $2)`,
        [chatSessionId, analysisId]
      );

      // Return results to client
      res.json({
        analysisId,
        chatSessionId,
        score: analysis.score,
        strengths: analysis.strengths,
        gaps: analysis.gaps,
        keyInsights: analysis.keyInsights
      });

    } catch (error: any) {
      console.error("Upload error:", error);
      res.status(500).json({
        error: error?.message || "Failed to process upload"
      });
    }
  }
);

/**
 * Process text chunks in parallel with a concurrency limit
 * This prevents overwhelming the embedding API
 */
async function processChunksInParallel(
  chunks: Array<{ idx: number; text: string }>,
  resumeId: string,
  concurrencyLimit: number
) {
  const promises: Promise<void>[] = [];
  let currentIndex = 0;

  async function processNextChunk() {
    if (currentIndex >= chunks.length) return;

    const chunk = chunks[currentIndex++];

    try {
      // Generate embedding for this chunk
      const embedding = await generateEmbeddings(chunk.text);

      // Save chunk with its embedding to database
      const chunkId = generateUUID();
      await query(
        `INSERT INTO document_chunks (id, document_id, idx, text, embedding) 
         VALUES ($1, $2, $3, $4, $5::vector)`,
        [chunkId, resumeId, chunk.idx, chunk.text, `[${embedding.join(",")}]`]
      );
    } catch (error) {
      console.error(`Failed to process chunk ${chunk.idx}:`, error);
    } finally {
      // Process next chunk when this one completes
      await processNextChunk();
    }
  }

  // Start initial batch of workers
  const workerCount = Math.min(concurrencyLimit, chunks.length);
  for (let i = 0; i < workerCount; i++) {
    promises.push(processNextChunk());
  }

  // Wait for all chunks to be processed
  await Promise.all(promises);
}