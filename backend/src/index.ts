import dotenv from "dotenv";
dotenv.config({ override: true });
import express from "express";
import cors from "cors";
import { uploadRouter } from "./routes/upload";
import { chatRouter } from "./routes/chat";
import { migrate } from "./db";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_, res) => res.json({ ok: true }));
app.get("/health/providers", (_, res) => {
  res.json({
    ok: true,
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
    hasGeminiKey: Boolean(process.env.GEMINI_API_KEY)
  });
});

app.get("/health/cwd", (_, res) => {
  res.json({ cwd: process.cwd() });
});

app.get("/health/env", (_, res) => {
  res.json({
    GEMINI_API_KEY_present: Boolean(process.env.GEMINI_API_KEY)
  });
});
app.use("/api", uploadRouter);
app.use("/api", chatRouter);

const port = Number(process.env.PORT || 4000);
const dbUrl = process.env.DATABASE_URL;
if (dbUrl) {
  migrate()
    .then(() => {
      app.listen(port, () => {
        console.log(`backend listening on http://localhost:${port}`);
      });
    })
    .catch((e) => {
      console.error("migration failed", e);
      console.log("starting server without DB migration; endpoints will fail until DATABASE_URL is set");
      app.listen(port, () => {
        console.log(`backend listening on http://localhost:${port}`);
      });
    });
} else {
  console.warn("DATABASE_URL not set; starting server without DB migration");
  app.listen(port, () => {
    console.log(`backend listening on http://localhost:${port}`);
  });
}