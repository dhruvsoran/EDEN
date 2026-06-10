import { GoogleGenAI } from "@google/genai";

// Prefer the direct GEMINI_API_KEY (no proxy).
// Fall back to the Replit integration proxy only when no direct key is set.
const directKey = process.env.GEMINI_API_KEY;
const proxyKey = process.env.AI_INTEGRATIONS_GEMINI_API_KEY;
const proxyUrl = process.env.AI_INTEGRATIONS_GEMINI_BASE_URL;

const apiKey = directKey ?? proxyKey;

if (!apiKey) {
  throw new Error(
    "No Gemini API key found. Set GEMINI_API_KEY or AI_INTEGRATIONS_GEMINI_API_KEY.",
  );
}

// Only use the proxy base URL when we're actually using the proxy key
const useProxy = !directKey && !!proxyUrl;

export const ai = new GoogleGenAI({
  apiKey,
  ...(useProxy
    ? { httpOptions: { apiVersion: "", baseUrl: proxyUrl! } }
    : {}),
});
