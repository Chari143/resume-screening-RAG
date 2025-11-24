I am building a "Resume Screening with RAG" application for a technical assessment. I need you to act as a Senior Full Stack Engineer and scaffold the project.

**Project Constraints & Stack:**
- **Framework:** Next.js 14+ (App Router).
- **Language:** TypeScript.
- **Database:** PostgreSQL with `pgvector` extension.
- **ORM:** Prisma.
- **AI Provider:** Google Gemini API (`@google/generative-ai`). **Do not use OpenAI.**
- **Parsing:** `pdf-parse` for PDF text extraction.
- **Styling:** Tailwind CSS + Shadcn/UI (lucide-react for icons).

**Core Objective:**
A recruiter uploads a Resume (PDF) and a Job Description (PDF/TXT). The system parses them, stores embeddings using RAG, and provides a Match Score and a Context-Aware Chat Interface.

**Architecture Requirements (CRITICAL):**
1.  **Real RAG Implementation:**
    -   **Ingestion:** Parse PDF -> Chunk text -> Generate Embeddings (Gemini `text-embedding-004`) -> Store in Postgres `vector` column.
    -   **Retrieval:** User Question -> Generate Embedding -> Cosine Similarity Search (pgvector) -> Retrieve Top K Chunks.
    -   **Generation:** Pass [System Prompt + Retrieved Chunks + Chat History + Current Question] to Gemini Flash 1.5.
2.  **State Management:** Use React hooks to manage the upload flow and chat history.

**Database Schema (Prisma):**
Create a schema with:
- `JobAnalysis`: Stores the parsed JD text, match score (Int), strengths (JSON), gaps (JSON), and keyInsights (JSON).
- `Document`: Represents an uploaded file (Resume or JD).
- `DocumentChunk`: Stores text chunks and their `vector` embeddings (use `Unsupported("vector(768)")` for Gemini).
- `ChatSession`: To store the history of messages (User vs AI) for context-awareness.

**Step-by-Step Implementation Plan:**

**Step 1: Database & Utils**
- Create `schema.prisma` (include `vector` extension setup).
- Create `lib/gemini.ts` handling:
    - `generateEmbeddings(text)`
    - `generateAnalysis(resumeText, jdText)` -> Returns JSON { score, strengths, gaps, keyInsights }.
    - `generateChatResponse(context, history, query)` -> Handles multi-turn conversation.
- Create `lib/vector-store.ts` for Prisma raw queries (cosine distance).

**Step 2: Backend API Routes**
- `POST /api/upload`:
    - Parse Resume & JD.
    - Chunk Resume & Store Vectors.
    - Generate Analysis (Match Score, Strengths, Gaps, Key Insights).
    - Return `analysisId` and data.
- `POST /api/chat`:
    - Inputs: `{ message, analysisId, history }`.
    - Logic: Embed query -> Vector Search (RAG) -> Send (Chunks + History + Query) to Gemini -> Return Answer.

**Step 3: Frontend UI**
- **Upload View:** Two file inputs (Resume, JD).
- **Dashboard View:**
    - **Match Analysis:** Circular Progress for score. Three sections: "Strengths", "Gaps", "Key Insights".
    - **Chat Interface:** A standard chat window. It must display the chat history and allow new questions (e.g., "Does he have a degree from a state university?").

**Step 4: Deliverables & Docs (Important)**
- Create a `README.md` with setup instructions.
- Create an `ARCHITECTURE.md` describing the RAG flow.
- Create a script `scripts/generate-samples.ts` that generates 2 dummy text files (one Resume, one JD) so I can test the upload immediately.

**Tone & Style:**
Code should be production-ready, clean, and modular. Use strict TypeScript types. Ensure error handling for the parsing and AI steps.