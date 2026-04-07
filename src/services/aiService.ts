import { GoogleGenAI, Type } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

export interface TailoredApplication {
  resumeSummary: string;
  coverLetter: string;
}

export interface ExtractedResumeData {
  name?: string;
  email?: string;
  phone?: string;
  skills: string[];
  experience: {
    company: string;
    role: string;
    duration: string;
    description?: string;
  }[];
  education: string[];
  languages?: string[];
  certifications?: string[];
  currentJobTitle?: string;
  currentCompany?: string;
  suggestedPreferences: {
    field: string;
    jobType: string;
    location: string;
  };
}

export interface FullDocument {
  cv: string;
  coverLetter: string;
}

export async function parseResume(resumeText: string): Promise<ExtractedResumeData> {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const prompt = `
    You are a highly accurate resume parsing engine. Analyze the following resume text and extract key information into a structured JSON format.
    
    RESUME TEXT:
    ${resumeText}
    
    INSTRUCTIONS:
    1. Extract the candidate's full name, email, and phone number.
    2. Extract technical and soft skills as a flat array of strings.
    3. Extract work experience as an array of objects, each containing company, role, duration, and a brief description.
    4. Extract education as an array of strings.
    5. Extract languages and certifications if available.
    6. Identify the candidate's current or most recent job title and company.
    7. Suggest job preferences (field, job type, location) based on the resume's history.
    
    EXAMPLE OUTPUT:
    {
      "name": "John Doe",
      "email": "john@example.com",
      "phone": "+1234567890",
      "skills": ["React", "TypeScript", "Node.js"],
      "experience": [
        {
          "company": "TechCorp",
          "role": "Senior Developer",
          "duration": "2018-Present",
          "description": "Leading the frontend team..."
        }
      ],
      "education": ["Master of Science in IT, MIT"],
      "languages": ["English", "Spanish"],
      "certifications": ["AWS Solutions Architect"],
      "currentJobTitle": "Senior Developer",
      "currentCompany": "TechCorp",
      "suggestedPreferences": {
        "field": "Software Engineering",
        "jobType": "Full-time",
        "location": "Remote"
      }
    }

    Return ONLY the JSON.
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
              name: { type: Type.STRING },
              email: { type: Type.STRING },
              phone: { type: Type.STRING },
              skills: { type: Type.ARRAY, items: { type: Type.STRING } },
              experience: { 
                type: Type.ARRAY, 
                items: { 
                  type: Type.OBJECT,
                  properties: {
                    company: { type: Type.STRING },
                    role: { type: Type.STRING },
                    duration: { type: Type.STRING },
                    description: { type: Type.STRING }
                  },
                  required: ["company", "role", "duration"]
                } 
              },
              education: { type: Type.ARRAY, items: { type: Type.STRING } },
              languages: { type: Type.ARRAY, items: { type: Type.STRING } },
              certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
              currentJobTitle: { type: Type.STRING },
              currentCompany: { type: Type.STRING },
              suggestedPreferences: {
                type: Type.OBJECT,
                properties: {
                  field: { type: Type.STRING },
                  jobType: { type: Type.STRING },
                  location: { type: Type.STRING }
                },
                required: ["field", "jobType", "location"]
              }
            },
            required: ["skills", "experience", "education", "suggestedPreferences"]
          }
        }
      });

    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("Error parsing resume:", error);
    throw new Error("Failed to parse resume content.");
  }
}

export async function generateTailoredApplication(
  resumeText: string,
  jobDescription: string
): Promise<TailoredApplication> {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const prompt = `
    You are an expert career coach. Tailor the candidate's application for the specific job description provided.
    
    RESUME:
    ${resumeText}
    
    JOB DESCRIPTION:
    ${jobDescription}
    
    INSTRUCTIONS:
    1. Generate a "resumeSummary" (3-4 sentences) that directly addresses the job's core requirements using keywords from the description.
    2. Generate a "coverLetter" (300-400 words) that is professional, enthusiastic, and connects the candidate's specific achievements to the job's needs.
    
    EXAMPLE SUMMARY:
    "Results-driven Software Engineer with 5+ years of experience in React and Node.js, matching the requirements for high-performance web application development. Proven track record of optimizing system performance by 40% at TechCorp, aligning with your need for scalable solutions."

    Return ONLY the JSON.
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
            resumeSummary: {
              type: Type.STRING,
              description: "A tailored resume summary highlighting relevant skills.",
            },
            coverLetter: {
              type: Type.STRING,
              description: "A custom cover letter matching job keywords.",
            },
          },
          required: ["resumeSummary", "coverLetter"],
        },
      },
    });

    const result = JSON.parse(response.text || "{}");
    return {
      resumeSummary: result.resumeSummary || "Failed to generate summary.",
      coverLetter: result.coverLetter || "Failed to generate cover letter.",
    };
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Failed to generate tailored application content.");
  }
}

export async function generateFullCV(
  profileData: any,
  jobDescription?: string
): Promise<FullDocument> {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const ai = new GoogleGenAI({ apiKey });
  
  const prompt = `
    You are a professional CV writer. Create a full, structured professional CV and a tailored cover letter based on the user's profile.
    
    USER PROFILE:
    ${JSON.stringify(profileData, null, 2)}
    
    ${jobDescription ? `TARGET JOB DESCRIPTION:\n${jobDescription}` : "No specific job description provided. Create a general high-quality professional CV."}
    
    INSTRUCTIONS:
    1. Generate a "cv" in a clean, structured Markdown format. Include sections: Professional Summary, Skills, Work Experience, and Education.
    2. Generate a "coverLetter" (300-400 words) that is professional and persuasive.
    
    Return ONLY the JSON.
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
            cv: { type: Type.STRING },
            coverLetter: { type: Type.STRING },
          },
          required: ["cv", "coverLetter"],
        },
      },
    });

    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("Error generating full CV:", error);
    throw new Error("Failed to generate full professional documents.");
  }
}
