# Architecture (Simple Overview)

## Tech Stack
- HTTP server: Express
- AI: Gemini (`@google/generative-ai`)
- Database: PostgreSQL + `pgvector`

## Main Flow
- Upload
  - Parse resume and job description
  - Chunk the resume text
  - Make embeddings for each chunk (Gemini)
  - Save chunks + embeddings
  - Ask Gemini to analyze resume vs JD (JSON: score/strengths/gaps/keyInsights)
  - Create a chat session id

- Chat
  - Embed the question (Gemini)
  - Find nearest resume chunks from Postgres using cosine distance
  - Ask Gemini for the final answer using chunks + JD + chat history
  - Save user and AI messages

## Important Files
- `backend/src/index.ts` → server boot + health
- `backend/src/db.ts` → Postgres pool + migrations
- `backend/src/routes/upload.ts` → upload endpoint
- `backend/src/routes/chat.ts` → chat endpoint
- `backend/src/lib/gemini.ts` → embeddings, analysis, chat generation
- `backend/src/lib/vector-store.ts` → cosine search with pgvector
- `backend/src/lib/chunker.ts` → split resume into chunks
- `backend/src/lib/parser.ts` → PDF/TXT parsing

## Data Model (Simple)
- `documents` (resume and JD)
- `document_chunks` (text + embedding `vector(768)`)
- `job_analyses` (score + arrays)
- `chat_sessions` (one per analysis)
- `chat_messages` (history)

## Why RAG
- It keeps answers grounded in resume content
- It gives sources for transparency
