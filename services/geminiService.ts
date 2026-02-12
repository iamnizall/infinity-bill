
import { GoogleGenAI } from "@google/genai";

// Always initialize with the named parameter apiKey from process.env.API_KEY
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function getBusinessInsights(history: any[]) {
  try {
    const prompt = `
      As a business consultant for a PlayStation Rental shop, analyze the following recent rental records:
      ${JSON.stringify(history.slice(-10))}
      
      Provide a very brief (2-sentence) insight or tip to improve revenue or customer satisfaction.
    `;

    // Always use ai.models.generateContent with both model name and prompt
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        // When setting maxOutputTokens, also set thinkingBudget for models that support it
        maxOutputTokens: 150,
        thinkingConfig: { thinkingBudget: 100 },
      }
    });

    // Access .text property directly (not a method)
    return response.text || "Keep providing great service to your gamers!";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Ready to analyze your business growth.";
  }
}
