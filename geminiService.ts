
import { GoogleGenAI, Type } from "@google/genai";
import { WordItem } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Robust JSON cleaner to handle AI responses that might include markdown formatting
 */
const cleanJsonResponse = (text: string): string => {
  // Remove markdown code blocks if present
  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  return jsonMatch ? jsonMatch[1] : text;
};

export const fetchNewWords = async (category: string): Promise<WordItem[]> => {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Generate a list of 10 unique words related to "${category}". 
    Each word must be between 4 and 10 letters. 
    Provide a short, cryptic hint for each. 
    Respond ONLY with the JSON array.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            word: { type: Type.STRING },
            hint: { type: Type.STRING },
          },
          required: ["word", "hint"],
        },
      },
    },
  });

  try {
    // Fix: response.text is a property and can be undefined. Providing a fallback string to ensure cleanJsonResponse works.
    const cleaned = cleanJsonResponse(response.text || "");
    return JSON.parse(cleaned);
  } catch (error) {
    console.error("Failed to parse Gemini response", error);
    // Return safe defaults in case of catastrophic AI failure
    return [
      { word: "BRAIN", hint: "It's inside your head." },
      { word: "STORM", hint: "Weather with flashes." }
    ];
  }
};

export const getSmartHint = async (word: string): Promise<string> => {
    const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `The user is stuck on the word "${word}" in a scramble game. Give them a one-sentence clever hint without using the word itself.`
    });
    // Fix: Use optional chaining as response.text can be undefined according to @google/genai guidelines.
    return response.text?.trim() || "No hint available.";
};
