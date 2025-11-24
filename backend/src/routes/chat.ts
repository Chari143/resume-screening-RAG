import { Router } from "express";
import { generateEmbeddings, generateChatResponse } from "../lib/gemini";
import { searchResumeChunks } from "../lib/vector-store";
import { query } from "../db";
import { v4 as generateUUID } from "uuid";

export const chatRouter = Router();

/**
 * Chat endpoint - handles questions about the resume using RAG
 * POST /chat
 */
chatRouter.post("/chat", async (req, res) => {
  try {
    // Extract request data
    const { message, analysisId, history } = req.body as {
      message: string;
      analysisId: string;
      history?: { role: "USER" | "AI"; content: string }[];
    };

    // Validate required fields
    if (!message || !analysisId) {
      res.status(400).json({
        error: "Please provide both a message and analysisId"
      });
      return;
    }

    // Step 1: Convert question to embedding for similarity search
    const questionEmbedding = await generateEmbeddings(message);

    // Step 2: Find most relevant resume chunks (using vector similarity)
    const relevantChunks = await searchResumeChunks(analysisId, questionEmbedding, 6);
    const contextTexts = relevantChunks.map(chunk => chunk.text);

    // Step 3: Get the original job description
    const jobDescResult = await query<{ jd_text: string }>(
      `SELECT jd_text FROM job_analyses WHERE id = $1`,
      [analysisId]
    );
    const jobDescriptionText = jobDescResult.rows[0]?.jd_text || "";

    // Step 4: Generate AI response using RAG (retrieved context + question)
    const aiResponse = await generateChatResponse(
      contextTexts,
      history || [],
      message,
      jobDescriptionText
    );

    // Step 5: Save messages to database for history
    const chatSessionResult = await query<{ id: string }>(
      `SELECT id FROM chat_sessions WHERE analysis_id = $1 LIMIT 1`,
      [analysisId]
    );

    // Create session if it doesn't exist
    let sessionId = chatSessionResult.rows[0]?.id;
    if (!sessionId) {
      sessionId = generateUUID();
      await query(
        `INSERT INTO chat_sessions (id, analysis_id) VALUES ($1, $2)`,
        [sessionId, analysisId]
      );
    }

    // Save user message
    await query(
      `INSERT INTO chat_messages (id, session_id, role, content) 
       VALUES ($1, $2, $3, $4)`,
      [generateUUID(), sessionId, "USER", message]
    );

    // Save AI response
    await query(
      `INSERT INTO chat_messages (id, session_id, role, content) 
       VALUES ($1, $2, $3, $4)`,
      [generateUUID(), sessionId, "AI", aiResponse]
    );

    // Return response with sources
    res.json({
      answer: aiResponse,
      sources: relevantChunks.map(chunk => ({
        id: chunk.id,
        idx: chunk.idx,
        distance: chunk.distance
      }))
    });

  } catch (error: any) {
    console.error("Chat error:", error);
    res.status(500).json({
      error: error?.message || "Failed to generate response"
    });
  }
});
// test-gemini endpoint removed to reduce surface area for submission