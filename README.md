# Resume Screening RAG (Backend)

This is a simple backend that checks a resume against a job description and answers questions using RAG (Retrieval Augmented Generation).

## Requirements
- Node.js (v20+)
- PostgreSQL (with `pgvector` extension)
- A Gemini API key (`GEMINI_API_KEY`)

## Setup
1. Go to the backend folder:
   - `cd backend`
2. Create a `.env` file with:
   - `GEMINI_API_KEY=YOUR_KEY_HERE`
   - `DATABASE_URL=postgres://user:pass@localhost:5432/resume_rag`
3. Install and build:
   - `npm install`
   - `npm run build`
4. Start the server:
   - `npm run dev`

Server runs at `http://localhost:4000`.

## Endpoints
- `POST /api/upload`
  - Form fields:
    - `resume` (file: PDF or TXT)
    - `jd` (file) or `jdText` (string)
  - Returns: `analysisId`, `chatSessionId`, `score`, `strengths`, `gaps`, `keyInsights`

- `POST /api/chat`
  - JSON body: `{ analysisId: string, message: string, history?: { role: "USER" | "AI"; content: string }[] }`
  - Returns: `answer` and `sources` (which chunks were used)

## Quick Test
- Upload (using a text resume):
  - `curl -F "resume=@resume.txt;type=text/plain" -F "jdText=Senior Full Stack Engineer" http://localhost:4000/api/upload`
- Ask a chat question:
  - `curl -X POST -H "Content-Type: application/json" -d '{"analysisId":"YOUR_ID","message":"Am I qualified?"}' http://localhost:4000/api/chat`

## Notes
- Embeddings and generation use Gemini.
- Vectors are stored as `vector(768)` in Postgres.
