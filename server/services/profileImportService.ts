import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface LinkedInProfileData {
  name: string;
  currentTitle: string;
  currentCompany: string;
  experience: string[];
  skills: string[];
  education: string[];
  location: string;
  summary: string;
}

/**
 * Imports a LinkedIn profile by extracting data from the provided URL using Gemini's URL Context tool.
 * @param {string} profileUrl - The LinkedIn profile URL.
 */
export async function importLinkedInProfile(profileUrl: string): Promise<LinkedInProfileData | null> {
  console.log(`Importing LinkedIn profile from URL: ${profileUrl}`);

  const prompt = `
    Extract the following information from the LinkedIn profile at ${profileUrl}:
    - Full Name
    - Current Job Title
    - Current Company
    - Professional Experience (list of roles and descriptions)
    - Skills (list of key skills)
    - Education (list of degrees and institutions)
    - Location
    - Professional Summary
    
    Return the data in a structured JSON format.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        tools: [{ urlContext: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            currentTitle: { type: Type.STRING },
            currentCompany: { type: Type.STRING },
            experience: { type: Type.ARRAY, items: { type: Type.STRING } },
            skills: { type: Type.ARRAY, items: { type: Type.STRING } },
            education: { type: Type.ARRAY, items: { type: Type.STRING } },
            location: { type: Type.STRING },
            summary: { type: Type.STRING },
          },
          required: ["name", "currentTitle", "currentCompany", "experience", "skills", "education", "location", "summary"],
        },
      },
    });

    const result = JSON.parse(response.text || "{}");
    return result as LinkedInProfileData;
  } catch (error) {
    console.error("Error importing LinkedIn profile:", error);
    
    // Fallback: If URL Context fails (e.g., due to LinkedIn's login wall), 
    // we might need to inform the user or provide a mock for the demo if absolutely necessary.
    // However, the prompt asks for a real integration.
    return null;
  }
}
