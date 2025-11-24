import "dotenv/config";

async function upload(base = process.env.TEST_BASE || "http://localhost:4000") {
  const fd = new FormData();
  const resume = new File([`John Doe\nExperience: Node.js, React, PostgreSQL, RAG.`], "resume.txt", { type: "text/plain" });
  fd.append("resume", resume);
  fd.append("jdText", `Senior Full Stack Engineer, Node.js, React, Prisma, pgvector.`);
  const r = await fetch(`${base}/api/upload`, { method: "POST", body: fd });
  const json = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(json));
  console.log("Upload OK:", json);
  return json as { analysisId: string; chatSessionId: string; score: number };
}

async function ask(analysisId: string, base = process.env.TEST_BASE || "http://localhost:4000") {
  const r = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ analysisId, message: "Does he have pgvector experience?", history: [] })
  });
  const json = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(json));
  console.log("Chat OK:", json);
}

async function main() {
  const up = await upload();
  await ask(up.analysisId);
}

main().catch(e => { console.error("E2E failed:", e); process.exit(1); });