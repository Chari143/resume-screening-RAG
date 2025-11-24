import { GoogleGenerativeAI } from "@google/generative-ai";

// Singleton instance to avoid re-creating the client
let geminiClient: GoogleGenerativeAI;

/**
 * Get or create the Gemini AI client
 * Lazy initialization ensures environment variables are loaded
 */
function getGeminiClient() {
    if (!geminiClient) {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            throw new Error("GEMINI_API_KEY environment variable is not set");
        }
        geminiClient = new GoogleGenerativeAI(apiKey);
    }
    return geminiClient;
}

/**
 * Convert text into a vector embedding for similarity search
 * Uses Gemini's text-embedding-004 model (768 dimensions)
 */
export async function generateEmbeddings(text: string): Promise<number[]> {
    const model = getGeminiClient().getGenerativeModel({
        model: "text-embedding-004"
    });

    const result = await model.embedContent(text);
    return result.embedding.values;
}

/**
 * Analyze a resume against a job description
 * Returns a structured analysis with score, strengths, gaps, and insights
 */
export async function generateAnalysis(resumeText: string, jobDescriptionText: string) {
    const model = getGeminiClient().getGenerativeModel({
        model: "gemini-2.0-flash",
        generationConfig: { responseMimeType: "application/json" }
    });

    // Limit text length to stay within token limits
    const maxResumeLength = 10000;
    const maxJobDescLength = 5000;

    const prompt = `
You are an expert recruiter. Analyze how well this resume matches the job description.

Resume:
${resumeText.slice(0, maxResumeLength)}

Job Description:
${jobDescriptionText.slice(0, maxJobDescLength)}

Return a JSON object with this exact structure:
{
  "score": number between 0-100,
  "strengths": array of strings (what matches well),
  "gaps": array of strings (what's missing),
  "keyInsights": array of strings (important observations)
}
  `;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    return JSON.parse(responseText);
}

/**
 * Generate a chat response using RAG (Retrieval-Augmented Generation)
 * Combines relevant resume chunks, job description, and chat history
 */
export async function generateChatResponse(
    relevantResumeChunks: string[],
    chatHistory: { role: "USER" | "AI"; content: string }[],
    userQuestion: string,
    jobDescriptionText: string
): Promise<string> {
    const model = getGeminiClient().getGenerativeModel({
        model: "gemini-2.0-flash"
    });

    // Build the system context with relevant information
    const systemContext = `
You are a helpful assistant answering questions about a candidate's resume.
Use the provided context and job description to answer accurately.
If you don't know the answer, say so clearly.

Relevant Resume Context:
${relevantResumeChunks.join("\n---\n")}

Job Description:
${jobDescriptionText.slice(0, 2000)}
  `;

    // Convert our chat history to Gemini's format
    const geminiHistory = [
        // System setup
        {
            role: "user",
            parts: [{ text: systemContext }]
        },
        {
            role: "model",
            parts: [{ text: "I understand. I'll answer questions based on the resume and job description provided." }]
        },
        // Convert previous messages
        ...chatHistory.map(message => ({
            role: message.role === "USER" ? "user" as const : "model" as const,
            parts: [{ text: message.content }]
        }))
    ];

    // Start a chat session with history
    const chat = model.startChat({ history: geminiHistory });

    // Send the current question
    const result = await chat.sendMessage(userQuestion);
    return result.response.text();
}
