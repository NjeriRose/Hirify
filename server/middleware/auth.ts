import admin from 'firebase-admin';
import { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';

dotenv.config();

let isInitialized = false;

function initializeFirebaseAdmin() {
  if (isInitialized) return;

  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;

  if (serviceAccount) {
    try {
      const cert = JSON.parse(serviceAccount);
      admin.initializeApp({
        credential: admin.credential.cert(cert),
        projectId: projectId
      });
      isInitialized = true;
      console.log("Firebase Admin initialized with service account.");
    } catch (error) {
      console.error("Error parsing FIREBASE_SERVICE_ACCOUNT:", error);
    }
  } else if (projectId) {
    // Fallback for environments where default credentials might be available (like Cloud Run)
    try {
      admin.initializeApp({
        projectId: projectId
      });
      isInitialized = true;
      console.log("Firebase Admin initialized with Project ID.");
    } catch (error) {
      console.warn("Firebase Admin initialization failed. Auth middleware will be disabled.");
    }
  } else {
    console.warn("FIREBASE_SERVICE_ACCOUNT or VITE_FIREBASE_PROJECT_ID not found. Auth middleware will be disabled.");
  }
}

export interface AuthRequest extends Request {
  user?: admin.auth.DecodedIdToken;
}

export const verifyToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  initializeFirebaseAdmin();

  if (!isInitialized) {
    // If not initialized, we allow the request but log a warning
    // This prevents the app from breaking if the user hasn't set up the service account yet
    console.warn("Auth middleware skipped: Firebase Admin not initialized.");
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: "Unauthorized: No token provided." });
  }

  const idToken = authHeader.split('Bearer ')[1];

  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error("Error verifying Firebase ID token:", error);
    return res.status(401).json({ success: false, message: "Unauthorized: Invalid token." });
  }
};
