import { env } from "./env";

let geminiClient: any = null;
let isInitialized = false;

export const geminiModel = env.GEMINI_MODEL;

export async function getGemini() {
  if (!env.GEMINI_API_KEY) {
    return null;
  }

  if (isInitialized) {
    return geminiClient;
  }

  const dynamicImport = new Function(
    "specifier",
    "return import(specifier)",
  ) as (specifier: string) => Promise<any>;

  const { GoogleGenAI } = await dynamicImport("@google/genai");

  geminiClient = new GoogleGenAI({
    apiKey: env.GEMINI_API_KEY,
  });

  isInitialized = true;

  return geminiClient;
}