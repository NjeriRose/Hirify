import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, where, deleteDoc, doc, addDoc, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { Job, Application, UserProfile } from '../types';
import JobCard from '../components/JobCard';
import { JobCardSkeleton } from '../components/SkeletonLoader';
import { Bookmark, Loader2, Sparkles, Globe, X, CheckCircle2, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateTailoredApplication, TailoredApplication } from '../services/aiService';
import { calculateMatchScore, MatchResult } from '../services/matchingService';
import { fetchWithAuth } from '../lib/api';

export default function SavedJobs() {
  const [user] = useAuthState(auth);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [savedJobs, setSavedJobs] = useState<any[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [autoApplyingJobId, setAutoApplyingJobId] = useState<string | null>(null);
  const [tailoringJobId, setTailoringJobId] = useState<string | null>(null);
  const [tailoredContent, setTailoredContent] = useState<{ job: Job; content: TailoredApplication } | null>(null);
  const [matchingJobId, setMatchingJobId] = useState<string | null>(null);
  const [jobMatches, setJobMatches] = useState<Record<string, MatchResult>>({});

  useEffect(() => {
    if (!user) return;

    const fetchProfile = async () => {
      const profileDoc = await getDoc(doc(db, 'users', user.uid));
      if (profileDoc.exists()) {
        setProfile(profileDoc.data() as UserProfile);
      }
    };
    fetchProfile();

    const savedQuery = query(collection(db, 'savedJobs'), where('userId', '==', user.uid));
    const unsubscribeSaved = onSnapshot(savedQuery, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setSavedJobs(data);
      setLoading(false);
    });

    const appsQuery = query(collection(db, 'applications'), where('userId', '==', user.uid));
    const unsubscribeApps = onSnapshot(appsQuery, (snapshot) => {
      const appData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Application));
      setApplications(appData);
    });

    const matchesQuery = query(collection(db, 'jobMatches'), where('userId', '==', user.uid));
    const unsubscribeMatches = onSnapshot(matchesQuery, (snapshot) => {
      const matchData: Record<string, MatchResult> = {};
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        matchData[data.jobId] = {
          score: data.score,
          reasoning: data.reasoning,
          matchedSkills: data.matchedSkills,
          missingSkills: data.missingSkills
        };
      });
      setJobMatches(matchData);
    });

    return () => {
      unsubscribeSaved();
      unsubscribeApps();
      unsubscribeMatches();
    };
  }, [user]);

  const handleBookmark = async (job: Job) => {
    if (!user) return;
    const existing = savedJobs.find(sj => sj.jobId === job.id);
    if (existing) {
      await deleteDoc(doc(db, 'savedJobs', existing.id));
    }
  };

  const handleApply = async (job: Job) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'applications'), {
        userId: user.uid,
        jobId: job.id,
        jobTitle: job.title,
        company: job.company,
        status: 'Applied',
        appliedAt: new Date().toISOString()
      });
    } catch (error) {
      console.error("Error applying:", error);
    }
  };

  const handleAutoApply = async (job: Job) => {
    if (!user) return;
    setAutoApplyingJobId(job.id);
    try {
      const data = await fetchWithAuth(`/api/auto-apply/${job.id}`, {
        method: 'POST',
        body: JSON.stringify({
          user: { displayName: user.displayName, email: user.email || '' },
          job: { title: job.title, company: job.company, applyLink: job.applyLink }
        })
      });
      if (data.success) {
        await addDoc(collection(db, 'applications'), {
          userId: user.uid,
          jobId: job.id,
          jobTitle: job.title,
          company: job.company,
          status: data.status,
          appliedAt: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error("Error in auto-apply:", error);
    } finally {
      setAutoApplyingJobId(null);
    }
  };

  const handleTailor = async (job: Job) => {
    if (!user || !profile?.resumeText) return;
    setTailoringJobId(job.id);
    try {
      const content = await generateTailoredApplication(profile.resumeText, job.description);
      setTailoredContent({ job, content });
    } catch (error) {
      console.error("Error tailoring:", error);
    } finally {
      setTailoringJobId(null);
    }
  };

  const handleRunAIMatch = async (job: Job) => {
    if (!user || !profile) return;
    setMatchingJobId(job.id);
    try {
      const result = await calculateMatchScore(profile, job);
      const { setDoc } = await import('firebase/firestore');
      await setDoc(doc(db, 'jobMatches', `${user.uid}_${job.id}`), {
        userId: user.uid,
        jobId: job.id,
        ...result,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      console.error("Error matching:", error);
    } finally {
      setMatchingJobId(null);
    }
  };

  const appliedJobMap = new Map(applications.map(app => [app.jobId, app.status]));

  return (
    <div className="space-y-12 pb-24">
      <div className="space-y-4">
        <h1 className="text-6xl font-black text-white tracking-tighter flex items-center gap-6">
          <Bookmark className="w-16 h-16 text-indigo-500" />
          Saved Jobs
        </h1>
        <p className="text-slate-400 text-xl font-medium max-w-lg leading-relaxed">Review and manage the opportunities you've bookmarked for your next career move.</p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map(i => <JobCardSkeleton key={i} />)}
        </div>
      ) : savedJobs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {savedJobs.map((saved, index) => (
            <motion.div
              key={saved.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <JobCard 
                job={saved.jobData} 
                applicationStatus={appliedJobMap.get(saved.jobId)}
                onApply={handleApply}
                onAutoApply={handleAutoApply}
                onTailor={handleTailor}
                onAIMatch={handleRunAIMatch}
                onBookmark={handleBookmark}
                isAutoApplying={autoApplyingJobId === saved.jobId}
                isTailoring={tailoringJobId === saved.jobId}
                isMatching={matchingJobId === saved.jobId}
                isBookmarked={true}
                aiMatchDetails={jobMatches[saved.jobId]}
              />
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="bg-white/5 border border-white/5 rounded-[2.5rem] p-24 text-center shadow-2xl backdrop-blur-xl">
          <div className="bg-white/5 w-24 h-24 rounded-3xl flex items-center justify-center mx-auto mb-8 border border-white/5">
            <Bookmark className="w-12 h-12 text-slate-600" />
          </div>
          <h3 className="text-3xl font-black text-white mb-3">No saved jobs</h3>
          <p className="text-slate-500 max-w-md mx-auto text-lg font-medium">Start bookmarking jobs from the dashboard to keep track of them here.</p>
          <button 
            onClick={() => window.location.href = '/'}
            className="mt-8 btn-primary px-8 py-4 rounded-2xl"
          >
            Browse Jobs
          </button>
        </div>
      )}

      <AnimatePresence>
        {tailoredContent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-[#121214] border border-white/10 rounded-[2.5rem] shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col"
            >
              <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
                <div className="flex items-center gap-4">
                  <div className="bg-indigo-600 p-3 rounded-2xl shadow-lg shadow-indigo-500/20">
                    <Sparkles className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-white tracking-tight">AI Tailored Application</h2>
                    <p className="text-slate-400 font-medium">{tailoredContent.job.title} @ {tailoredContent.job.company}</p>
                  </div>
                </div>
                <button onClick={() => setTailoredContent(null)} className="p-3 hover:bg-white/5 rounded-2xl transition-colors group">
                  <X className="w-8 h-8 text-slate-500 group-hover:text-white" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-10 space-y-12">
                <section className="space-y-6">
                  <h3 className="text-xl font-bold text-white flex items-center gap-3">
                    <CheckCircle2 className="w-6 h-6 text-green-500" />
                    Tailored Resume Summary
                  </h3>
                  <div className="bg-white/[0.03] p-8 rounded-3xl border border-white/5 text-slate-300 leading-relaxed italic text-lg">
                    "{tailoredContent.content.resumeSummary}"
                  </div>
                </section>
                <section className="space-y-6">
                  <h3 className="text-xl font-bold text-white flex items-center gap-3">
                    <FileText className="w-6 h-6 text-indigo-400" />
                    Custom Cover Letter
                  </h3>
                  <div className="bg-white/[0.03] p-10 rounded-3xl border border-white/5 text-slate-300 leading-relaxed whitespace-pre-wrap font-serif text-xl">
                    {tailoredContent.content.coverLetter}
                  </div>
                </section>
              </div>
              <div className="p-8 border-t border-white/5 bg-white/[0.02] flex flex-col sm:flex-row gap-4">
                <button onClick={() => setTailoredContent(null)} className="flex-1 px-8 py-5 rounded-2xl font-bold text-slate-400 hover:text-white hover:bg-white/5 transition-all">
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
