import { collection, getDocs, query, where, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '../../src/firebase.js';
import { GoogleGenAI, Type } from "@google/genai";
import { sendEmailNotification, sendWhatsAppNotification } from './notificationService.js';
import { UserProfile, Job } from '../../src/types.js';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

/**
 * Checks for new jobs and sends alerts to users based on their preferences.
 */
export async function processJobAlerts() {
  console.log('Starting job alert processing...');
  
  try {
    // 1. Fetch all users with job preferences
    const usersSnapshot = await getDocs(collection(db, 'users'));
    const users = usersSnapshot.docs.map(doc => ({ ...doc.data() } as UserProfile));

    // 2. Fetch new jobs (e.g., scraped in the last 24 hours)
    // For this mock, we'll just fetch all jobs and filter by a recent timestamp if available
    const jobsSnapshot = await getDocs(collection(db, 'jobs'));
    const jobs = jobsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Job));

    // In a real scenario, we'd only process jobs that haven't been alerted yet
    // For this demo, we'll look for jobs scraped in the last hour
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const newJobs = jobs.filter(job => job.scrapedAt >= oneHourAgo);

    if (newJobs.length === 0) {
      console.log('No new jobs found in the last hour.');
      return;
    }

    console.log(`Processing ${newJobs.length} new jobs for ${users.length} users...`);

    for (const user of users) {
      if (!user.jobPreferences && !user.extractedData) continue;

      for (const job of newJobs) {
        // Check if an alert already exists for this user and job
        const alertQuery = query(
          collection(db, 'alerts'), 
          where('userId', '==', user.uid), 
          where('jobId', '==', job.id)
        );
        const alertSnapshot = await getDocs(alertQuery);
        if (!alertSnapshot.empty) continue;

        // Calculate match score using AI
        const matchResult = await calculateMatchScore(user, job);

        if (matchResult.score > 70) {
          console.log(`Match found! User: ${user.email}, Job: ${job.title}, Score: ${matchResult.score}`);

          // Store alert in database
          await addDoc(collection(db, 'alerts'), {
            userId: user.uid,
            jobId: job.id,
            jobTitle: job.title,
            company: job.company,
            score: matchResult.score,
            reasoning: matchResult.reasoning,
            createdAt: new Date().toISOString(),
            status: 'sent'
          });

          // Send Email
          const emailSubject = `New Job Match: ${job.title} at ${job.company}`;
          const emailText = `
            Hi ${user.displayName || 'there'},
            
            We found a new job that matches your profile with a score of ${matchResult.score}%!
            
            Job: ${job.title}
            Company: ${job.company}
            Location: ${job.location}
            
            AI Reasoning: ${matchResult.reasoning}
            
            Apply now: ${process.env.APP_URL || 'http://localhost:3000'}/dashboard
          `;
          await sendEmailNotification(user.email, emailSubject, emailText);

          // Send WhatsApp if phone is available
          if (user.phoneNumber) {
            const whatsappMessage = `AutoJob AI: New Match! ${job.title} at ${job.company} (${matchResult.score}% match). Check your dashboard for details.`;
            await sendWhatsAppNotification(user.phoneNumber, whatsappMessage);
          }
        }
      }
    }
    
    console.log('Job alert processing completed.');
  } catch (error) {
    console.error('Error processing job alerts:', error);
  }
}

async function calculateMatchScore(userProfile: UserProfile, job: Job) {
  const prompt = `
    Compare the following user profile with the job description and calculate a match score (0-100).
    
    User Profile:
    - Current Title: ${userProfile.extractedData?.currentJobTitle || 'N/A'}
    - Skills: ${userProfile.extractedData?.skills.join(', ') || userProfile.jobPreferences?.skills.join(', ') || 'N/A'}
    - Experience: ${userProfile.extractedData?.experience.join('; ') || 'N/A'}
    - Preferred Field: ${userProfile.jobPreferences?.field || 'N/A'}
    
    Job Description:
    - Title: ${job.title}
    - Company: ${job.company}
    - Description: ${job.description}
    
    Return a JSON object with:
    - score: integer (0-100)
    - reasoning: a brief explanation (1 sentence)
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
          },
          required: ["score", "reasoning"],
        },
      },
    });

    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("Error calculating match score in alert service:", error);
    return { score: 0, reasoning: "Error" };
  }
}
