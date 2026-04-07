export interface UserPreferences {
  field: string;
  skills: string[];
  jobType: string;
  location: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phoneNumber?: string;
  jobPreferences?: UserPreferences;
  resumeUrl?: string;
  resumeText?: string;
  extractedData?: {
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
  };
  createdAt: string;
}

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  applyLink: string;
  description: string;
  skills: string[];
  source: string;
  scrapedAt: string;
  matchScore?: number;
}

export interface Application {
  id: string;
  userId: string;
  jobId: string;
  status: 'Applied' | 'Pending' | 'Rejected' | 'Interview' | 'Failed' | 'Manual Required';
  appliedAt: string;
  jobTitle: string;
  company: string;
  tailoredResumeSummary?: string;
  tailoredCoverLetter?: string;
}
