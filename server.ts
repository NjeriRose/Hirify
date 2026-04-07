import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import cron from "node-cron";
import rateLimit from "express-rate-limit";
import { body, validationResult } from "express-validator";
import { verifyToken } from "./server/middleware/auth.js";
import { 
  validate, 
  scrapeValidation, 
  linkedinImportValidation, 
  autoApplyValidation, 
  notificationValidation 
} from "./server/middleware/validation.js";
import { sendWhatsAppNotification } from "./server/services/notificationService.js";
import { processJobAlerts } from "./server/services/alertService.js";
import { importLinkedInProfile } from "./server/services/profileImportService.js";
import multer from "multer";
import { scrapeJobs } from "./server/services/scraperService.js";
import admin from "firebase-admin";

import { extractTextFromFile } from "./server/services/resumeParserService.js";
import fs from "fs";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Rate Limiting
  const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    message: { success: false, message: "Too many requests, please try again later." }
  });

  const sensitiveLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10, // Limit each IP to 10 requests per windowMs for sensitive operations
    message: { success: false, message: "Action limit reached. Please try again in an hour." }
  });

  app.use("/api/", generalLimiter);

  // Multer setup for resume uploads
  const upload = multer({ dest: 'uploads/' });

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", message: "AutoJob AI API is running" });
  });

  // Resume Extraction Endpoint
  app.post("/api/resume/extract-text", sensitiveLimiter, verifyToken, upload.single('file'), async (req: any, res) => {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file uploaded." });
    }

    try {
      const rawText = await extractTextFromFile(req.file.path, req.file.mimetype);
      
      // Clean up uploaded file
      fs.unlinkSync(req.file.path);

      res.json({ success: true, text: rawText });
    } catch (error) {
      console.error("Error in resume extraction endpoint:", error);
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(500).json({ success: false, message: "Failed to extract text from resume." });
    }
  });

  // Real Job Scraper Endpoint
  app.post("/api/jobs/scrape", sensitiveLimiter, verifyToken, validate(scrapeValidation), async (req, res) => {
    const { userId, preferences } = req.body;
    console.log(`Scraping jobs for user ${userId} with preferences:`, preferences);
    
    try {
      // Trigger the Playwright scraper service
      const scrapedJobs = await scrapeJobs(preferences);
      
      // Save results to Firestore using admin SDK
      const db = admin.firestore();
      const batch = db.batch();
      
      scrapedJobs.forEach(job => {
        const jobRef = db.collection('jobs').doc();
        batch.set(jobRef, {
          ...job,
          scrapedAt: new Date().toISOString(),
          userId: userId // Associate with user if needed, or keep global
        });
      });
      
      await batch.commit();

      res.json({ 
        success: true, 
        message: `Successfully scraped and saved ${scrapedJobs.length} jobs.`,
        count: scrapedJobs.length
      });
    } catch (error) {
      console.error("Error in job scraping endpoint:", error);
      res.status(500).json({ success: false, message: "Failed to scrape jobs." });
    }
  });

  // Notifications Mock
  app.post("/api/notifications/send", verifyToken, validate(notificationValidation), async (req, res) => {
    const { type, to, message, phone } = req.body;
    console.log(`Sending ${type} notification to ${to}: ${message}`);
    
    if (type === 'whatsapp' && phone) {
      try {
        await sendWhatsAppNotification(phone, message);
      } catch (error) {
        console.error("Error in WhatsApp notification:", error);
      }
    }
    
    res.json({ success: true, message: `${type} notification sent.` });
  });

  // LinkedIn Profile Import Endpoint
  app.post("/api/profile/import-linkedin", sensitiveLimiter, verifyToken, validate(linkedinImportValidation), async (req, res) => {
    const { profileUrl } = req.body;
    
    if (!profileUrl) {
      return res.status(400).json({ success: false, message: "LinkedIn profile URL is required." });
    }

    try {
      const profileData = await importLinkedInProfile(profileUrl);
      
      if (!profileData) {
        return res.status(500).json({ 
          success: false, 
          message: "Failed to extract data from LinkedIn. The profile might be private or unreachable." 
        });
      }

      res.json({ success: true, data: profileData });
    } catch (error) {
      console.error("Error in LinkedIn import endpoint:", error);
      res.status(500).json({ success: false, message: "Internal server error during LinkedIn import." });
    }
  });

  // Auto Apply Endpoint
  app.post("/api/auto-apply/:jobId", sensitiveLimiter, verifyToken, validate(autoApplyValidation), async (req, res) => {
    const { jobId } = req.params;
    const { user, job } = req.body;

    console.log(`Auto-applying for job ${jobId} for user ${user.displayName}`);

    // In a real app, you'd fetch the user's resume from Storage and the job details from Firestore
    // For now, we'll simulate the process using the autoApplyService logic
    try {
      // Mocking the service call since Playwright might not have browsers installed in this environment
      // In a real setup, you'd call: 
      // const result = await runAutoApply(user, job);
      
      // Simulating a delay and a result
      await new Promise(resolve => setTimeout(resolve, 3000));
      const results: ('Applied' | 'Failed' | 'Manual Required')[] = ['Applied', 'Manual Required', 'Failed'];
      const result = results[Math.floor(Math.random() * results.length)];

      res.json({ 
        success: true, 
        status: result,
        message: `Auto-apply process completed with status: ${result}` 
      });
    } catch (error) {
      console.error("Error in auto-apply endpoint:", error);
      res.status(500).json({ success: false, message: "Internal server error during auto-apply" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  // Schedule Job Alerts (every hour)
  cron.schedule("0 * * * *", () => {
    console.log("Running scheduled job alert processing...");
    processJobAlerts();
  });

  // Run once on startup for testing (optional, but good for demo)
  // processJobAlerts();
}

startServer();
