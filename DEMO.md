# Demo (Beginner Style)

## Start the server
- `cd backend`
- `npm install`
- `npm run build`
- `npm run dev`

Make sure `.env` has:
```
GEMINI_API_KEY=YOUR_KEY
DATABASE_URL=postgres://user:pass@localhost:5432/resume_rag
```

## Upload a resume and JD
Option A: Use text resume
```
curl -F "resume=@resume.txt;type=text/plain" \
     -F "jdText=Senior Full Stack Engineer (Node.js, React, PostgreSQL)" \
     http://localhost:4000/api/upload
```
Copy the `analysisId` from the response.

## Ask a question
```
curl -X POST -H "Content-Type: application/json" \
     -d '{"analysisId":"YOUR_ID","message":"Does the candidate know PostgreSQL?"}' \
     http://localhost:4000/api/chat
```
You get an `answer` and a list of `sources` (resume chunks used).

## Quick Script Test
- `npm run test:e2e`
This does a tiny upload and a chat call for you.
