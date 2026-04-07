import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, addDoc, where, doc, getDoc, updateDoc, deleteDoc, setDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { COUNTRIES } from '../constants';
import { Job, Application, UserProfile } from '../types';
import JobCard from '../components/JobCard';
import ApplicationCard from '../components/ApplicationCard';
import { JobCardSkeleton, ApplicationCardSkeleton } from '../components/SkeletonLoader';
import { Search, Loader2, Sparkles, Briefcase, ListChecks, Filter, MapPin, Globe, FileText, X, CheckCircle2 } from 'lucide-react';
import { generateTailoredApplication, TailoredApplication } from '../services/aiService';
import { calculateMatchScore, MatchResult } from '../services/matchingService';
import { motion, AnimatePresence } from 'motion/react';
import { fetchWithAuth } from '../lib/api';

export default function Dashboard() {
  const [user] = useAuthState(auth);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [locationFilter, setLocationFilter] = useState('All Locations');
  const [jobTypeFilter, setJobTypeFilter] = useState('All Types');
  const [activeTab, setActiveTab] = useState<'jobs' | 'applications' | 'alerts'>('jobs');
  const [autoApplyingJobId, setAutoApplyingJobId] = useState<string | null>(null);
  const [tailoringJobId, setTailoringJobId] = useState<string | null>(null);
  const [tailoredContent, setTailoredContent] = useState<{ job: Job; content: TailoredApplication } | null>(null);
  const [resumeText, setResumeText] = useState('');
  const [matchingJobId, setMatchingJobId] = useState<string | null>(null);
  const [jobMatches, setJobMatches] = useState<Record<string, MatchResult>>({});
  const [alerts, setAlerts] = useState<any[]>([]);
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());
  const [savedJobs, setSavedJobs] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;

    const fetchProfile = async () => {
      const profileDoc = await getDoc(doc(db, 'users', user.uid));
      if (profileDoc.exists()) {
        const data = profileDoc.data() as UserProfile;
        setProfile(data);
        setResumeText(data.resumeText || '');
      }
    };
    fetchProfile();
  }, [user]);

  useEffect(() => {
    if (!user) return;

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

    return () => unsubscribeMatches();
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const jobsQuery = query(collection(db, 'jobs'));
    const unsubscribeJobs = onSnapshot(jobsQuery, (snapshot) => {
      const jobData = snapshot.docs.map(doc => {
        const job = { id: doc.id, ...doc.data() } as Job;
        
        // Use AI Match Score if available, otherwise fallback to manual
        const aiMatch = jobMatches[job.id];
        if (aiMatch) {
          return { ...job, matchScore: aiMatch.score };
        }

        // Fallback Manual Match Score
        let score = 0;
        if (profile?.jobPreferences) {
          const userSkills = new Set([
            ...(profile.jobPreferences.skills || []),
            ...(profile.extractedData?.skills || [])
          ].map(s => s.toLowerCase()));
          
          const jobSkills = job.skills.map(s => s.toLowerCase());
          const matchingSkills = jobSkills.filter(s => userSkills.has(s));
          
          if (jobSkills.length > 0) {
            score += (matchingSkills.length / jobSkills.length) * 60;
          }

          if (profile.jobPreferences.field && job.title.toLowerCase().includes(profile.jobPreferences.field.toLowerCase())) {
            score += 20;
          }

          if (profile.jobPreferences.location && job.location.toLowerCase().includes(profile.jobPreferences.location.toLowerCase())) {
            score += 10;
          }

          if (profile.jobPreferences.jobType && job.description.toLowerCase().includes(profile.jobPreferences.jobType.toLowerCase())) {
            score += 10;
          }
        }
        
        return { ...job, matchScore: Math.round(score) };
      });

      // Sort jobs by match score
      const sortedJobs = jobData.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
      setJobs(sortedJobs);
      setLoading(false);
    });

    const appsQuery = query(collection(db, 'applications'), where('userId', '==', user.uid));
    const unsubscribeApps = onSnapshot(appsQuery, (snapshot) => {
      const appData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Application));
      setApplications(appData);
    });

    const alertsQuery = query(collection(db, 'alerts'), where('userId', '==', user.uid));
    const unsubscribeAlerts = onSnapshot(alertsQuery, (snapshot) => {
      const alertData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setAlerts(alertData);
    });

    const savedQuery = query(collection(db, 'savedJobs'), where('userId', '==', user.uid));
    const unsubscribeSaved = onSnapshot(savedQuery, (snapshot) => {
      const savedData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setSavedJobs(savedData);
      setSavedJobIds(new Set(savedData.map((sj: any) => sj.jobId)));
    });

    return () => {
      unsubscribeJobs();
      unsubscribeApps();
      unsubscribeAlerts();
      unsubscribeSaved();
    };
  }, [user, profile]);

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
      
      // Send Email Notification
      await fetchWithAuth('/api/notifications/send', {
        method: 'POST',
        body: JSON.stringify({
          type: 'email',
          to: user.email,
          message: `You successfully applied for ${job.title} at ${job.company}!`
        })
      });

      // Send WhatsApp Notification if phone is available
      if (profile?.phoneNumber) {
        await fetchWithAuth('/api/notifications/send', {
          method: 'POST',
          body: JSON.stringify({
            type: 'whatsapp',
            phone: profile.phoneNumber,
            message: `AutoJob AI: Application submitted for ${job.title} at ${job.company}. Status: Applied.`
          })
        });
      }
    } catch (error) {
      console.error("Error applying for job:", error);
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
        
        // Send Email Notification
        if (data.status === 'Applied') {
          await fetchWithAuth('/api/notifications/send', {
            method: 'POST',
            body: JSON.stringify({
              type: 'email',
              to: user.email,
              message: `Auto-apply successful for ${job.title} at ${job.company}!`
            })
          });
        }

        // Send WhatsApp Notification if phone is available
        if (profile?.phoneNumber) {
          await fetchWithAuth('/api/notifications/send', {
            method: 'POST',
            body: JSON.stringify({
              type: 'whatsapp',
              phone: profile.phoneNumber,
              message: `AutoJob AI: Auto-apply process completed for ${job.title} at ${job.company}. Status: ${data.status}.`
            })
          });
        }
      }
    } catch (error) {
      console.error("Error in auto-apply:", error);
    } finally {
      setAutoApplyingJobId(null);
    }
  };

  const handleTailor = async (job: Job) => {
    if (!user) return;
    if (!resumeText) {
      alert("Please add your resume text in Profile first!");
      window.location.href = '/profile';
      return;
    }

    setTailoringJobId(job.id);
    try {
      const content = await generateTailoredApplication(resumeText, job.description);
      setTailoredContent({ job, content });
    } catch (error) {
      console.error("Error tailoring application:", error);
      alert("Failed to generate tailored content. Please check your API key.");
    } finally {
      setTailoringJobId(null);
    }
  };

  const handleRunAIMatch = async (job: Job) => {
    if (!user || !profile) return;
    setMatchingJobId(job.id);
    try {
      const result = await calculateMatchScore(profile, job);
      
      // Store in Firestore
      await setDoc(doc(db, 'jobMatches', `${user.uid}_${job.id}`), {
        userId: user.uid,
        jobId: job.id,
        ...result,
        updatedAt: new Date().toISOString()
      });

    } catch (error) {
      console.error("Error running AI match:", error);
    } finally {
      setMatchingJobId(null);
    }
  };

  const handleBookmark = async (job: Job) => {
    if (!user) return;
    const existing = savedJobs.find(sj => sj.jobId === job.id);
    
    try {
      if (existing) {
        await deleteDoc(doc(db, 'savedJobs', existing.id));
      } else {
        await addDoc(collection(db, 'savedJobs'), {
          userId: user.uid,
          jobId: job.id,
          savedAt: new Date().toISOString(),
          jobData: job
        });
      }
    } catch (error) {
      console.error("Error toggling bookmark:", error);
    }
  };

  const handleSaveTailoredApplication = async () => {
    if (!user || !tailoredContent) return;
    try {
      await addDoc(collection(db, 'applications'), {
        userId: user.uid,
        jobId: tailoredContent.job.id,
        jobTitle: tailoredContent.job.title,
        company: tailoredContent.job.company,
        status: 'Pending',
        appliedAt: new Date().toISOString(),
        tailoredResumeSummary: tailoredContent.content.resumeSummary,
        tailoredCoverLetter: tailoredContent.content.coverLetter
      });
      setTailoredContent(null);
      alert("Tailored application saved! You can find it in 'Applied Jobs'.");
      setActiveTab('applications');
    } catch (error) {
      console.error("Error saving tailored application:", error);
      alert("Failed to save tailored application.");
    }
  };
  const handleScrape = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await fetchWithAuth('/api/jobs/scrape', {
        method: 'POST',
        body: JSON.stringify({ userId: user.uid })
      });
      alert(data.message);
    } catch (error) {
      console.error("Error scraping jobs:", error);
      alert(error instanceof Error ? error.message : "Failed to scrape jobs.");
    } finally {
      setLoading(false);
    }
  };

  const locations = ['All Locations', ...COUNTRIES];
  const jobTypes = ['All Types', 'Full-time', 'Part-time', 'Contract', 'Internship'];

  const filteredJobs = jobs.filter(job => {
    const matchesSearch = job.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         job.company.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLocation = locationFilter === 'All Locations' || job.location === locationFilter;
    const matchesJobType = jobTypeFilter === 'All Types' || job.description.toLowerCase().includes(jobTypeFilter.toLowerCase());
    return matchesSearch && matchesLocation && matchesJobType;
  });

  const appliedJobMap = new Map(applications.map(app => [app.jobId, app.status]));

  return (
    <div className="space-y-12 pb-24">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-10">
        <div className="space-y-4">
          <h1 className="text-6xl font-black text-white tracking-tighter">Dashboard</h1>
          <p className="text-slate-400 text-xl font-medium max-w-lg leading-relaxed">Your AI-powered career command center. Automate, track, and land your dream job.</p>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={handleScrape}
            disabled={loading}
            className="flex-1 lg:flex-none btn-secondary px-10 py-5 rounded-2xl flex items-center justify-center gap-3 text-base"
          >
            {loading && <Loader2 className="w-6 h-6 animate-spin" />}
            Refresh Jobs
          </button>
        </div>
      </div>

      <motion.div 
        id="tour-tabs"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row items-center gap-4 bg-white/[0.03] p-3 rounded-[2.5rem] border border-white/5 shadow-2xl backdrop-blur-xl"
      >
        <div className="flex gap-3 flex-1 w-full sm:w-auto">
          <button 
            onClick={() => setActiveTab('jobs')}
            className={`relative flex-1 sm:flex-none flex items-center justify-center gap-4 px-10 py-5 rounded-3xl font-black uppercase tracking-widest text-xs transition-all ${activeTab === 'jobs' ? 'text-white' : 'text-slate-500 hover:text-white hover:bg-white/5'}`}
          >
            {activeTab === 'jobs' && (
              <motion.div 
                layoutId="activeTab"
                className="absolute inset-0 bg-indigo-600 rounded-3xl shadow-2xl shadow-indigo-500/40"
                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
              />
            )}
            <Briefcase className={`relative z-10 w-5 h-5 ${activeTab === 'jobs' ? 'text-white' : 'text-slate-500'}`} />
            <span className="relative z-10">Job Listings</span>
          </button>
          <button 
            onClick={() => setActiveTab('applications')}
            className={`relative flex-1 sm:flex-none flex items-center justify-center gap-4 px-10 py-5 rounded-3xl font-black uppercase tracking-widest text-xs transition-all ${activeTab === 'applications' ? 'text-white' : 'text-slate-500 hover:text-white hover:bg-white/5'}`}
          >
            {activeTab === 'applications' && (
              <motion.div 
                layoutId="activeTab"
                className="absolute inset-0 bg-indigo-600 rounded-3xl shadow-2xl shadow-indigo-500/40"
                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
              />
            )}
            <ListChecks className={`relative z-10 w-5 h-5 ${activeTab === 'applications' ? 'text-white' : 'text-slate-500'}`} />
            <span className="relative z-10">Applied Jobs</span>
            {applications.length > 0 && (
              <span className={`relative z-10 text-[10px] px-2.5 py-1 rounded-lg ml-2 font-black ${activeTab === 'applications' ? 'bg-white/20 text-white' : 'bg-white/5 text-slate-600'}`}>
                {applications.length}
              </span>
            )}
          </button>
          <button 
            onClick={() => setActiveTab('alerts')}
            className={`relative flex-1 sm:flex-none flex items-center justify-center gap-4 px-10 py-5 rounded-3xl font-black uppercase tracking-widest text-xs transition-all ${activeTab === 'alerts' ? 'text-white' : 'text-slate-500 hover:text-white hover:bg-white/5'}`}
          >
            {activeTab === 'alerts' && (
              <motion.div 
                layoutId="activeTab"
                className="absolute inset-0 bg-indigo-600 rounded-3xl shadow-2xl shadow-indigo-500/40"
                transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
              />
            )}
            <Sparkles className={`relative z-10 w-5 h-5 ${activeTab === 'alerts' ? 'text-white' : 'text-slate-500'}`} />
            <span className="relative z-10">Job Alerts</span>
            {alerts.length > 0 && (
              <span className={`relative z-10 text-[10px] px-2.5 py-1 rounded-lg ml-2 font-black ${activeTab === 'alerts' ? 'bg-white/20 text-white' : 'bg-white/5 text-slate-600'}`}>
                {alerts.length}
              </span>
            )}
          </button>
        </div>
      </motion.div>

      <AnimatePresence mode="wait">
        {activeTab === 'jobs' ? (
          <motion.div 
            key="jobs"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="space-y-12"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div id="tour-search" className="md:col-span-1 relative group">
                <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500 w-5 h-5 group-focus-within:text-indigo-400 transition-colors" />
                <input 
                  type="text" 
                  placeholder="Search jobs or companies..."
                  className="w-full pl-14 pr-6 py-5 bg-white/5 border border-white/5 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/50 outline-none transition-all text-white placeholder:text-slate-600"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="relative group">
                <MapPin className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500 w-5 h-5 group-focus-within:text-indigo-400 transition-colors" />
                <select 
                  className="w-full pl-14 pr-6 py-5 bg-white/5 border border-white/5 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/50 outline-none transition-all text-white appearance-none cursor-pointer"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                >
                  {locations.map(loc => (
                    <option key={loc} value={loc} className="bg-[#121214]">{loc}</option>
                  ))}
                </select>
              </div>
              <div className="relative group">
                <Filter className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500 w-5 h-5 group-focus-within:text-indigo-400 transition-colors" />
                <select 
                  className="w-full pl-14 pr-6 py-5 bg-white/5 border border-white/5 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/50 outline-none transition-all text-white appearance-none cursor-pointer"
                  value={jobTypeFilter}
                  onChange={(e) => setJobTypeFilter(e.target.value)}
                >
                  {jobTypes.map(type => (
                    <option key={type} value={type} className="bg-[#121214]">{type}</option>
                  ))}
                </select>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[1, 2, 3, 4].map(i => <JobCardSkeleton key={i} />)}
              </div>
            ) : filteredJobs.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredJobs.map((job, index) => (
                  <motion.div
                    key={job.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <JobCard 
                      job={job} 
                      applicationStatus={appliedJobMap.get(job.id)}
                      onApply={handleApply}
                      onAutoApply={handleAutoApply}
                      onTailor={handleTailor}
                      onAIMatch={handleRunAIMatch}
                      onBookmark={handleBookmark}
                      isAutoApplying={autoApplyingJobId === job.id}
                      isTailoring={tailoringJobId === job.id}
                      isMatching={matchingJobId === job.id}
                      isBookmarked={savedJobIds.has(job.id)}
                      aiMatchDetails={jobMatches[job.id]}
                    />
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="bg-white/5 border border-white/5 rounded-[2.5rem] p-24 text-center shadow-2xl backdrop-blur-xl">
                <div className="bg-white/5 w-24 h-24 rounded-3xl flex items-center justify-center mx-auto mb-8 border border-white/5">
                  <Globe className="w-12 h-12 text-slate-600" />
                </div>
                <h3 className="text-3xl font-black text-white mb-3">No jobs found</h3>
                <p className="text-slate-500 max-w-md mx-auto text-lg font-medium">We couldn't find any jobs matching your current search or filters. Try broadening your criteria.</p>
              </div>
            )}
          </motion.div>
        ) : activeTab === 'applications' ? (
          <motion.div 
            key="applications"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-8"
          >
            <div className="flex items-center justify-between mb-4 px-4">
              <h2 className="text-2xl font-black text-white flex items-center gap-3">
                Recent Applications
                <span className="text-sm font-bold text-slate-500 bg-white/5 px-3 py-1 rounded-full">
                  {applications.length}
                </span>
              </h2>
            </div>
            {loading ? (
              <div className="space-y-6">
                {[1, 2, 3].map(i => <ApplicationCardSkeleton key={i} />)}
              </div>
            ) : applications.length > 0 ? (
              <div className="space-y-6">
                {applications
                  .sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime())
                  .map((app, index) => (
                    <motion.div
                      key={app.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <ApplicationCard application={app} />
                    </motion.div>
                  ))}
              </div>
            ) : (
              <div className="bg-white/5 border border-white/5 rounded-[2.5rem] p-24 text-center shadow-2xl backdrop-blur-xl">
                <div className="bg-white/5 w-24 h-24 rounded-3xl flex items-center justify-center mx-auto mb-8 border border-white/5">
                  <ListChecks className="w-12 h-12 text-slate-600" />
                </div>
                <h3 className="text-3xl font-black text-white mb-3">No applications yet</h3>
                <p className="text-slate-500 max-w-md mx-auto text-lg font-medium">Your applied jobs will appear here. Start applying to track your progress!</p>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div 
            key="alerts"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-8"
          >
            <div className="flex items-center justify-between mb-4 px-4">
              <h2 className="text-2xl font-black text-white flex items-center gap-3">
                AI Job Alerts
                <span className="text-sm font-bold text-slate-500 bg-white/5 px-3 py-1 rounded-full">
                  {alerts.length}
                </span>
              </h2>
            </div>
            {alerts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {alerts
                  .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  .map((alert, index) => (
                    <motion.div
                      key={alert.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="bg-white/5 border border-white/5 rounded-[2rem] p-8 shadow-2xl backdrop-blur-xl relative overflow-hidden group"
                    >
                      <div className="absolute top-0 right-0 p-4">
                        <div className="bg-green-500/10 text-green-400 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-green-500/20">
                          {alert.score}% Match
                        </div>
                      </div>
                      <div className="space-y-4">
                        <div>
                          <h3 className="text-xl font-black text-white group-hover:text-indigo-400 transition-colors">{alert.jobTitle}</h3>
                          <p className="text-slate-400 font-bold">{alert.company}</p>
                        </div>
                        <p className="text-sm text-slate-500 italic leading-relaxed">
                          "{alert.reasoning}"
                        </p>
                        <div className="flex items-center justify-between pt-4 border-t border-white/5">
                          <span className="text-[10px] text-slate-600 font-black uppercase tracking-widest">
                            {new Date(alert.createdAt).toLocaleDateString()}
                          </span>
                          <button 
                            onClick={() => {
                              const job = jobs.find(j => j.id === alert.jobId);
                              if (job) {
                                setActiveTab('jobs');
                                setSearchTerm(job.title);
                              }
                            }}
                            className="text-indigo-400 hover:text-white text-xs font-black uppercase tracking-widest transition-colors"
                          >
                            View Job Details
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
              </div>
            ) : (
              <div className="bg-white/5 border border-white/5 rounded-[2.5rem] p-24 text-center shadow-2xl backdrop-blur-xl">
                <div className="bg-white/5 w-24 h-24 rounded-3xl flex items-center justify-center mx-auto mb-8 border border-white/5">
                  <Briefcase className="w-12 h-12 text-slate-600" />
                </div>
                <h3 className="text-3xl font-black text-white mb-3">No alerts yet</h3>
                <p className="text-slate-500 max-w-md mx-auto text-lg font-medium">We'll notify you when we find jobs that match your profile perfectly.</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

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
                <button 
                  onClick={() => setTailoredContent(null)}
                  className="p-3 hover:bg-white/5 rounded-2xl transition-colors group"
                >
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
                <button 
                  onClick={() => setTailoredContent(null)}
                  className="flex-1 px-8 py-5 rounded-2xl font-bold text-slate-400 hover:text-white hover:bg-white/5 transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSaveTailoredApplication}
                  className="flex-1 bg-indigo-600 text-white px-8 py-5 rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-500/20 flex items-center justify-center gap-3"
                >
                  <Sparkles className="w-6 h-6" />
                  Save & Apply Later
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

