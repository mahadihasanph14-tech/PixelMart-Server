import { GoogleGenAI } from "@google/genai";
import { env } from "./env";

export const gemini = env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: env.GEMINI_API_KEY,
    })
  : null;

export const geminiModel = env.GEMINI_MODEL;