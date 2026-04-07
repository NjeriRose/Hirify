import { GoogleGenAI, Type } from "@google/genai";
import { UserProfile, Job } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface MatchResult {
  score: number;
  reasoning: string;
  matchedSkills: string[];
  missingSkills: string[];
}

export async function calculateMatchScore(
  userProfile: UserProfile,
  job: Job
): Promise<MatchResult> {
  const prompt = `
    Compare the following user profile with the job description and calculate a match score (0-100).
    
    User Profile:
    - Current Title: ${userProfile.extractedData?.currentJobTitle || 'N/A'}
    - Current Company: ${userProfile.extractedData?.currentCompany || 'N/A'}
    - Skills: ${userProfile.extractedData?.skills.join(', ') || userProfile.jobPreferences?.skills.join(', ') || 'N/A'}
    - Experience: ${userProfile.extractedData?.experience.join('; ') || 'N/A'}
    - Education: ${userProfile.extractedData?.education.join('; ') || 'N/A'}
    - Preferred Field: ${userProfile.jobPreferences?.field || 'N/A'}
    
    Job Description:
    - Title: ${job.title}
    - Company: ${job.company}
    - Description: ${job.description}
    - Required Skills: ${job.skills.join(', ')}
    
    Analyze:
    1. Semantic similarity between user experience and job requirements.
    2. Skills match (direct and related).
    3. Career level alignment.
    
    Return a JSON object with:
    - score: integer (0-100)
    - reasoning: a brief explanation of the score (1-2 sentences)
    - matchedSkills: list of user skills that match the job
    - missingSkills: list of key job skills the user might be missing
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.INTEGER },
            reasoning: { type: Type.STRING },
            matchedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ["score", "reasoning", "matchedSkills", "missingSkills"],
        },
      },
    });

    const result = JSON.parse(response.text || "{}");
    return {
      score: result.score || 0,
      reasoning: result.reasoning || "No reasoning provided.",
      matchedSkills: result.matchedSkills || [],
      missingSkills: result.missingSkills || [],
    };
  } catch (error) {
    console.error("Error calculating match score:", error);
    return {
      score: 0,
      reasoning: "Failed to calculate match score.",
      matchedSkills: [],
      missingSkills: [],
    };
  }
}
