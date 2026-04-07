import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db, auth, logOut } from '../firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { UserProfile, UserPreferences, Application } from '../types';
import { fetchWithAuth } from '../lib/api';
import { COUNTRIES } from '../constants';
import { 
  Loader2, 
  Sparkles, 
  FileText, 
  Globe, 
  MapPin, 
  Briefcase, 
  GraduationCap, 
  CheckCircle2, 
  Save, 
  ListChecks, 
  Upload,
  Linkedin,
  Link2,
  LogOut,
  HelpCircle,
  Download
} from 'lucide-react';
import { parseResume, generateFullCV, FullDocument, ExtractedResumeData } from '../services/aiService';
import { motion, AnimatePresence } from 'motion/react';
import * as pdfjsLib from 'pdfjs-dist';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

export default function Profile() {
  const [user] = useAuthState(auth);
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [importingLinkedIn, setImportingLinkedIn] = useState(false);
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [generatingCV, setGeneratingCV] = useState(false);
  const [resumeText, setResumeText] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [fullDoc, setFullDoc] = useState<FullDocument | null>(null);
  const [isEditingCV, setIsEditingCV] = useState(false);
  const [previewData, setPreviewData] = useState<ExtractedResumeData | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [preferences, setPreferences] = useState<UserPreferences>({
    field: '',
    skills: [],
    jobType: 'Full-time',
    location: ''
  });
  const [appSummary, setAppSummary] = useState({
    total: 0,
    applied: 0,
    interview: 0,
    pending: 0
  });

  useEffect(() => {
    if (!user) return;

    const fetchData = async () => {
      try {
        const profileDoc = await getDoc(doc(db, 'users', user.uid));
        if (profileDoc.exists()) {
          const data = profileDoc.data() as UserProfile;
          setProfile(data);
          setResumeText(data.resumeText || '');
          setPhoneNumber(data.phoneNumber || '');
          if (data.jobPreferences) {
            setPreferences(data.jobPreferences);
          }
        }

        const appsQuery = query(collection(db, 'applications'), where('userId', '==', user.uid));
        const appsSnapshot = await getDocs(appsQuery);
        const apps = appsSnapshot.docs.map(doc => doc.data() as Application);
        
        setAppSummary({
          total: apps.length,
          applied: apps.filter(a => a.status === 'Applied').length,
          interview: apps.filter(a => a.status === 'Interview').length,
          pending: apps.filter(a => a.status === 'Pending').length
        });
      } catch (error) {
        console.error("Error fetching profile data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setExtracting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const result = await fetchWithAuth('/api/resume/extract-text', {
        method: 'POST',
        body: formData,
        // fetchWithAuth handles Authorization header
      });

      if (result.success) {
        setResumeText(result.text);
        // Automatically trigger AI parsing after extraction
        handleParseResume(result.text);
      } else {
        alert(result.message || 'Failed to extract text from file.');
      }
    } catch (error) {
      console.error("Error extracting text from file:", error);
      alert('Failed to extract text from file. Please try again or paste manually.');
    } finally {
      setExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSavePreferences = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, { 
        jobPreferences: preferences,
        phoneNumber,
        resumeText
      });
      alert('Profile updated successfully!');
    } catch (error) {
      console.error("Error updating profile:", error);
      alert('Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleParseResume = async (textToParse?: string) => {
    const text = textToParse || resumeText;
    if (!text) {
      alert("Please upload or paste your resume text first.");
      return;
    }
    setParsing(true);
    try {
      const extracted = await parseResume(text);
      setPreviewData(extracted);
      setShowPreviewModal(true);
    } catch (error) {
      console.error("Error parsing resume:", error);
      alert('Failed to parse resume. Please try again.');
    } finally {
      setParsing(false);
    }
  };

  const handleSaveExtractedData = async () => {
    if (!user || !previewData) return;
    setSaving(true);
    try {
      // Update local state
      setPreferences(prev => ({
        ...prev,
        field: previewData.suggestedPreferences.field || prev.field,
        jobType: previewData.suggestedPreferences.jobType || prev.jobType,
        location: previewData.suggestedPreferences.location || prev.location,
        skills: Array.from(new Set([...prev.skills, ...previewData.skills]))
      }));

      if (previewData.phone) setPhoneNumber(previewData.phone);

      // Update Firestore
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, { 
        displayName: previewData.name || user.displayName,
        phoneNumber: previewData.phone || phoneNumber,
        extractedData: {
          name: previewData.name,
          email: previewData.email,
          phone: previewData.phone,
          skills: previewData.skills,
          experience: previewData.experience,
          education: previewData.education,
          languages: previewData.languages,
          certifications: previewData.certifications,
          currentJobTitle: previewData.currentJobTitle,
          currentCompany: previewData.currentCompany
        },
        jobPreferences: {
          field: previewData.suggestedPreferences.field || preferences.field,
          jobType: previewData.suggestedPreferences.jobType || preferences.jobType,
          location: previewData.suggestedPreferences.location || preferences.location,
          skills: Array.from(new Set([...preferences.skills, ...previewData.skills]))
        },
        resumeText
      });

      setProfile(prev => prev ? {
        ...prev,
        displayName: previewData.name || prev.displayName,
        phoneNumber: previewData.phone || prev.phoneNumber,
        extractedData: {
          name: previewData.name,
          email: previewData.email,
          phone: previewData.phone,
          skills: previewData.skills,
          experience: previewData.experience,
          education: previewData.education,
          languages: previewData.languages,
          certifications: previewData.certifications,
          currentJobTitle: previewData.currentJobTitle,
          currentCompany: previewData.currentCompany
        }
      } : null);

      setShowPreviewModal(false);
      alert('Profile updated with extracted data!');
    } catch (error) {
      console.error("Error saving extracted data:", error);
      alert('Failed to save extracted data.');
    } finally {
      setSaving(false);
    }
  };

  const handleImportLinkedIn = async () => {
    if (!linkedinUrl) {
      alert("Please enter a LinkedIn profile URL.");
      return;
    }
    setImportingLinkedIn(true);
    try {
      const result = await fetchWithAuth('/api/profile/import-linkedin', {
        method: 'POST',
        body: JSON.stringify({ profileUrl: linkedinUrl })
      });
      if (result.success) {
        const data = result.data;
        
        // Update local state
        setPreferences(prev => ({
          ...prev,
          field: data.currentTitle || prev.field,
          location: data.location || prev.location,
          skills: Array.from(new Set([...prev.skills, ...data.skills]))
        }));

        // Update Firestore
        const userRef = doc(db, 'users', user!.uid);
        await updateDoc(userRef, { 
          displayName: data.name,
          extractedData: {
            currentJobTitle: data.currentTitle,
            currentCompany: data.currentCompany,
            skills: data.skills,
            experience: data.experience,
            education: data.education
          }
        });
        
        setProfile(prev => prev ? {
          ...prev,
          displayName: data.name,
          extractedData: {
            currentJobTitle: data.currentTitle,
            currentCompany: data.currentCompany,
            skills: data.skills,
            experience: data.experience,
            education: data.education
          }
        } : null);

        setLinkedinUrl('');
        alert('LinkedIn profile imported successfully!');
      } else {
        alert(result.message);
      }
    } catch (error) {
      console.error("Error importing LinkedIn profile:", error);
      alert('Failed to import LinkedIn profile.');
    } finally {
      setImportingLinkedIn(false);
    }
  };

  const handleDownloadResume = () => {
    if (!resumeText) return;
    const blob = new Blob([resumeText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'resume.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleUploadNew = () => {
    setResumeText('');
    fileInputRef.current?.click();
  };

  const handleGenerateCV = async () => {
    if (!profile) return;
    setGeneratingCV(true);
    try {
      const doc = await generateFullCV(profile);
      setFullDoc(doc);
    } catch (error) {
      console.error("Error generating CV:", error);
      alert("Failed to generate CV. Please check your API key.");
    } finally {
      setGeneratingCV(false);
    }
  };

  const downloadPDF = async () => {
    const element = document.getElementById('cv-preview');
    if (!element) return;
    
    const canvas = await html2canvas(element);
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const imgProps = pdf.getImageProperties(imgData);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save(`${user?.displayName?.replace(/\s+/g, '_')}_CV.pdf`);
  };

  const handleLogout = async () => {
    await logOut();
    navigate('/auth');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-12 h-12 text-indigo-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-12 pb-24">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row justify-between items-start md:items-center gap-10"
      >
        <div className="space-y-4">
          <h1 className="text-6xl font-black text-white tracking-tighter">User Profile</h1>
          <p className="text-slate-400 text-xl font-medium max-w-lg leading-relaxed">Manage your career profile and AI matching preferences.</p>
        </div>
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          <div className="flex items-center gap-6 bg-white/[0.03] p-6 rounded-[2.5rem] border border-white/5 shadow-2xl backdrop-blur-xl">
            <div className="text-right">
              <p className="text-xl font-black text-white tracking-tight">{user?.displayName}</p>
              <p className="text-sm text-slate-500 font-medium">{user?.email}</p>
            </div>
            <div className="w-16 h-16 bg-indigo-600 rounded-3xl flex items-center justify-center text-white font-black text-3xl shadow-2xl shadow-indigo-500/40">
              {user?.displayName?.charAt(0)}
            </div>
          </div>
          <div className="flex gap-4">
            <button 
              onClick={() => {
                localStorage.removeItem('autojob_tour_completed');
                window.location.reload();
              }}
              className="flex items-center gap-3 px-8 py-5 bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 rounded-3xl font-black uppercase tracking-widest transition-all border border-indigo-500/20 shadow-xl shadow-indigo-500/5 text-xs"
            >
              <HelpCircle className="w-5 h-5" />
              Restart Tour
            </button>
            <button 
              onClick={handleLogout}
              className="flex items-center gap-3 px-8 py-5 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-3xl font-black uppercase tracking-widest transition-all border border-red-500/20 shadow-xl shadow-red-500/5 text-xs"
            >
              <LogOut className="w-5 h-5" />
              Logout
            </button>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        {/* Left Column: Stats & Contact */}
        <div className="space-y-10">
          <motion.section 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white/5 border border-white/5 rounded-[2.5rem] p-8 shadow-2xl backdrop-blur-xl space-y-8"
          >
            <h3 className="text-xl font-bold text-white flex items-center gap-3">
              <ListChecks className="w-6 h-6 text-indigo-400" />
              Application Summary
            </h3>
            <div className="grid grid-cols-2 gap-5">
              <div className="bg-white/[0.03] p-5 rounded-2xl border border-white/5">
                <p className="text-3xl font-black text-white">{appSummary.total}</p>
                <p className="text-[10px] text-slate-500 font-black uppercase tracking-[0.2em] mt-1">Total Apps</p>
              </div>
              <div className="bg-indigo-500/10 p-5 rounded-2xl border border-indigo-500/20">
                <p className="text-3xl font-black text-indigo-400">{appSummary.applied}</p>
                <p className="text-[10px] text-indigo-400/60 font-black uppercase tracking-[0.2em] mt-1">Applied</p>
              </div>
              <div className="bg-purple-500/10 p-5 rounded-2xl border border-purple-500/20">
                <p className="text-3xl font-black text-purple-400">{appSummary.interview}</p>
                <p className="text-[10px] text-purple-400/60 font-black uppercase tracking-[0.2em] mt-1">Interviews</p>
              </div>
              <div className="bg-yellow-500/10 p-5 rounded-2xl border border-yellow-500/20">
                <p className="text-3xl font-black text-yellow-400">{appSummary.pending}</p>
                <p className="text-[10px] text-yellow-400/60 font-black uppercase tracking-[0.2em] mt-1">Pending</p>
              </div>
            </div>
          </motion.section>

          <motion.section 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white/5 border border-white/5 rounded-[2.5rem] p-8 shadow-2xl backdrop-blur-xl space-y-8"
          >
            <h3 className="text-xl font-bold text-white flex items-center gap-3">
              <Globe className="w-6 h-6 text-indigo-400" />
              Contact Info
            </h3>
            <div className="space-y-6">
              <div className="space-y-3">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">WhatsApp Number</label>
                <div className="relative group">
                  <Globe className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-600 w-5 h-5 group-focus-within:text-indigo-400 transition-colors" />
                  <input 
                    type="tel" 
                    placeholder="+1234567890"
                    className="w-full pl-14 pr-6 py-4 bg-white/[0.03] border border-white/5 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/50 outline-none transition-all text-white placeholder:text-slate-700"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </motion.section>
        </div>

        {/* Middle/Right Column: Resume & Preferences */}
        <div className="lg:col-span-2 space-y-10">
          <motion.section 
            id="tour-resume-upload"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-white/5 border border-white/5 rounded-[2.5rem] p-10 shadow-2xl backdrop-blur-xl space-y-10"
          >
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
              <div className="space-y-2">
                <h3 className="text-2xl font-black text-white flex items-center gap-3">
                  <FileText className="w-8 h-8 text-indigo-400" />
                  Resume & AI Parsing
                </h3>
                <p className="text-slate-400 font-medium">Upload or paste your resume to auto-fill your profile.</p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept=".pdf,.docx,.jpg,.png,.jpeg"
                  className="hidden"
                />
                <button 
                  onClick={handleUploadNew}
                  disabled={extracting}
                  className="btn-secondary px-6 py-3 rounded-2xl flex items-center gap-2"
                >
                  {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  Upload New
                </button>
                <button 
                  onClick={handleDownloadResume}
                  disabled={!resumeText}
                  className="bg-white/5 text-slate-300 px-6 py-3 rounded-2xl font-bold hover:bg-white/10 transition-all flex items-center gap-2 disabled:opacity-50 border border-white/5"
                >
                  <Download className="w-4 h-4" />
                  Download TXT
                </button>
                <button 
                  onClick={handleGenerateCV}
                  disabled={generatingCV || !profile}
                  className="bg-purple-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-purple-700 transition-all flex items-center gap-2 disabled:opacity-50 shadow-xl shadow-purple-500/20"
                >
                  {generatingCV && <Loader2 className="w-4 h-4 animate-spin" />}
                  Generate CV
                </button>
                <button 
                  onClick={() => handleParseResume()}
                  disabled={parsing || !resumeText}
                  className="btn-primary px-6 py-3 rounded-2xl flex items-center gap-2"
                >
                  {parsing && <Loader2 className="w-4 h-4 animate-spin" />}
                  Parse AI
                </button>
              </div>
            </div>

            <div className="pt-6 border-t border-white/5">
              <label className="block text-sm font-black text-slate-400 uppercase tracking-widest mb-4">
                Import from LinkedIn
              </label>
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Link2 className="w-4 h-4 text-slate-500" />
                  </div>
                  <input 
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/username"
                    className="w-full bg-white/5 border border-white/5 rounded-2xl py-3 pl-12 pr-4 text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                  />
                </div>
                <button 
                  onClick={handleImportLinkedIn}
                  disabled={importingLinkedIn || !linkedinUrl}
                  className="btn-secondary px-8 py-3 rounded-2xl flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {importingLinkedIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Linkedin className="w-4 h-4" />}
                  Import Profile
                </button>
              </div>
              <p className="mt-2 text-[10px] text-slate-500 font-medium">
                * Note: Profile must be public for AI extraction.
              </p>
            </div>

            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <label className="text-sm font-black text-slate-400 uppercase tracking-widest">Resume Text</label>
              </div>
              <textarea 
                placeholder="Paste your full resume text here..."
                className="w-full p-8 bg-white/[0.03] border border-white/5 rounded-3xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/50 outline-none transition-all min-h-[400px] font-mono text-sm leading-relaxed text-slate-300 placeholder:text-slate-700"
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
              />
              
              {profile?.extractedData && (
                <div className="space-y-10 mt-10">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="bg-indigo-500/5 p-6 rounded-3xl border border-indigo-500/10">
                      <p className="text-[10px] font-black text-indigo-400/60 uppercase tracking-[0.2em] mb-2">Current Role</p>
                      <p className="text-lg font-black text-white tracking-tight">{profile.extractedData.currentJobTitle || 'Not found'}</p>
                    </div>
                    <div className="bg-indigo-500/5 p-6 rounded-3xl border border-indigo-500/10">
                      <p className="text-[10px] font-black text-indigo-400/60 uppercase tracking-[0.2em] mb-2">Current Company</p>
                      <p className="text-lg font-black text-white tracking-tight">{profile.extractedData.currentCompany || 'Not found'}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                    <div className="space-y-6">
                    <h4 className="text-lg font-bold text-white flex items-center gap-3">
                      <Briefcase className="w-6 h-6 text-indigo-400" />
                      Extracted Experience
                    </h4>
                    <ul className="space-y-4">
                      {profile.extractedData.experience.map((exp: any, i: number) => (
                        <li key={i} className="text-sm text-slate-400 flex flex-col gap-1 leading-relaxed">
                          <div className="flex items-start gap-3">
                            <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5 shrink-0" />
                            <span className="font-bold text-white">{exp.role} at {exp.company}</span>
                          </div>
                          <div className="ml-8 text-xs text-slate-500">{exp.duration}</div>
                          {exp.description && <div className="ml-8 text-xs italic">{exp.description}</div>}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-6">
                    <h4 className="text-lg font-bold text-white flex items-center gap-3">
                      <GraduationCap className="w-6 h-6 text-indigo-400" />
                      Extracted Education
                    </h4>
                    <ul className="space-y-4">
                      {profile.extractedData.education.map((edu, i) => (
                        <li key={i} className="text-sm text-slate-400 flex items-start gap-3 leading-relaxed">
                          <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5 shrink-0" />
                          {edu}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
          </motion.section>

          <motion.section 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-white/5 border border-white/5 rounded-[2.5rem] p-10 shadow-2xl backdrop-blur-xl space-y-10"
          >
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <h3 className="text-2xl font-black text-white flex items-center gap-3">
                  <Save className="w-8 h-8 text-indigo-400" />
                  Job Preferences
                </h3>
                <p className="text-slate-400 font-medium">Define what you're looking for to improve job matching.</p>
              </div>
              <button 
                onClick={handleSavePreferences}
                disabled={saving}
                className="btn-primary px-8 py-4 rounded-2xl flex items-center gap-3"
              >
                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                Save Changes
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-3">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Target Field</label>
                <input 
                  type="text" 
                  placeholder="e.g. Software Engineering"
                  className="w-full px-6 py-4 bg-white/[0.03] border border-white/5 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/50 outline-none transition-all text-white placeholder:text-slate-700"
                  value={preferences.field}
                  onChange={(e) => setPreferences({...preferences, field: e.target.value})}
                />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Job Type</label>
                <select 
                  className="w-full px-6 py-4 bg-white/[0.03] border border-white/5 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/50 outline-none transition-all text-white appearance-none cursor-pointer"
                  value={preferences.jobType}
                  onChange={(e) => setPreferences({...preferences, jobType: e.target.value})}
                >
                  <option value="Full-time" className="bg-[#121214]">Full-time</option>
                  <option value="Part-time" className="bg-[#121214]">Part-time</option>
                  <option value="Contract" className="bg-[#121214]">Contract</option>
                  <option value="Internship" className="bg-[#121214]">Internship</option>
                </select>
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Preferred Location</label>
                <div className="relative group">
                  <MapPin className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-600 w-5 h-5 group-focus-within:text-indigo-400 transition-colors pointer-events-none" />
                  <select 
                    className="w-full pl-14 pr-6 py-4 bg-white/[0.03] border border-white/5 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/50 outline-none transition-all text-white appearance-none cursor-pointer"
                    value={preferences.location}
                    onChange={(e) => setPreferences({...preferences, location: e.target.value})}
                  >
                    <option value="" className="bg-[#121214]">Select a country</option>
                    {COUNTRIES.map(country => (
                      <option key={country} value={country} className="bg-[#121214]">{country}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Key Skills (comma separated)</label>
                <input 
                  type="text" 
                  placeholder="e.g. React, Node.js, Python"
                  className="w-full px-6 py-4 bg-white/[0.03] border border-white/5 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500/50 outline-none transition-all text-white placeholder:text-slate-700"
                  value={preferences.skills.join(', ')}
                  onChange={(e) => setPreferences({...preferences, skills: e.target.value.split(',').map(s => s.trim()).filter(s => s !== '')})}
                />
              </div>
            </div>

            <div className="space-y-6">
              <h4 className="text-sm font-black text-white uppercase tracking-widest">Active Skills for Matching</h4>
              <div className="flex flex-wrap gap-3">
                {preferences.skills.map((skill, i) => (
                  <span key={i} className="bg-indigo-500/10 text-indigo-400 px-4 py-2 rounded-2xl text-xs font-black border border-indigo-500/20 flex items-center gap-3">
                    {skill}
                    <button 
                      onClick={() => setPreferences({...preferences, skills: preferences.skills.filter((_, idx) => idx !== i)})}
                      className="hover:text-white transition-colors"
                    >
                      ×
                    </button>
                  </span>
                ))}
                {preferences.skills.length === 0 && (
                  <p className="text-sm text-slate-600 italic font-medium">No skills added yet. Parse your resume to auto-fill.</p>
                )}
              </div>
            </div>
          </motion.section>
        </div>
      </div>

      <AnimatePresence>
        {fullDoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-[#121214] border border-white/10 rounded-[2.5rem] shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col"
            >
              <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
                <div className="flex items-center gap-4">
                  <div className="bg-purple-600 p-3 rounded-2xl shadow-lg shadow-purple-500/20">
                    <Sparkles className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-white tracking-tight">Professional CV & Cover Letter</h2>
                    <p className="text-slate-400 font-medium">AI-Generated Professional Documents</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setIsEditingCV(!isEditingCV)}
                    className="px-6 py-3 rounded-2xl font-bold text-sm bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10 transition-all"
                  >
                    {isEditingCV ? 'Preview' : 'Edit Content'}
                  </button>
                  <button 
                    onClick={() => setFullDoc(null)}
                    className="p-3 hover:bg-white/5 rounded-2xl transition-colors group"
                  >
                    <X className="w-8 h-8 text-slate-500 group-hover:text-white" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-10 space-y-12">
                {isEditingCV ? (
                  <div className="space-y-10">
                    <div className="space-y-4">
                      <h3 className="text-xl font-bold text-white">Edit CV (Markdown)</h3>
                      <textarea 
                        className="w-full p-8 bg-white/[0.03] border border-white/5 rounded-3xl min-h-[400px] font-mono text-sm text-slate-300"
                        value={fullDoc.cv}
                        onChange={(e) => setFullDoc({...fullDoc, cv: e.target.value})}
                      />
                    </div>
                    <div className="space-y-4">
                      <h3 className="text-xl font-bold text-white">Edit Cover Letter</h3>
                      <textarea 
                        className="w-full p-8 bg-white/[0.03] border border-white/5 rounded-3xl min-h-[300px] font-mono text-sm text-slate-300"
                        value={fullDoc.coverLetter}
                        onChange={(e) => setFullDoc({...fullDoc, coverLetter: e.target.value})}
                      />
                    </div>
                  </div>
                ) : (
                  <div id="cv-preview" className="space-y-12 bg-white p-12 rounded-3xl shadow-inner">
                    <section className="space-y-8">
                      <div className="border-b-4 border-indigo-600 pb-8">
                        <h1 className="text-5xl font-black text-gray-900 tracking-tighter">{user?.displayName}</h1>
                        <p className="text-xl text-gray-500 font-medium mt-2">{user?.email} | {profile?.phoneNumber}</p>
                      </div>
                      <div className="prose prose-indigo max-w-none whitespace-pre-wrap text-gray-800 leading-relaxed text-lg">
                        {fullDoc.cv}
                      </div>
                    </section>
                    <section className="pt-16 border-t-2 border-gray-100">
                      <h2 className="text-3xl font-black text-gray-900 mb-8 tracking-tight">Cover Letter</h2>
                      <div className="whitespace-pre-wrap text-gray-800 leading-relaxed font-serif text-xl">
                        {fullDoc.coverLetter}
                      </div>
                    </section>
                  </div>
                )}
              </div>

              <div className="p-8 border-t border-white/5 bg-white/[0.02] flex flex-col sm:flex-row gap-4">
                <button 
                  onClick={() => setFullDoc(null)}
                  className="flex-1 px-8 py-5 rounded-2xl font-bold text-slate-400 hover:text-white hover:bg-white/5 transition-all"
                >
                  Close
                </button>
                <button 
                  onClick={downloadPDF}
                  className="flex-1 bg-indigo-600 text-white px-8 py-5 rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-500/20 flex items-center justify-center gap-3"
                >
                  <FileText className="w-6 h-6" />
                  Download as PDF
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Extracted Data Preview Modal */}
      <AnimatePresence>
        {showPreviewModal && previewData && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPreviewModal(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-4xl max-h-[90vh] bg-slate-900 border border-white/10 rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-500/20 rounded-2xl flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-white tracking-tight">Review Extracted Data</h2>
                    <p className="text-slate-400 text-sm font-medium">Verify and edit the information found in your resume.</p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowPreviewModal(false)}
                  className="p-3 hover:bg-white/5 rounded-2xl transition-colors text-slate-400 hover:text-white"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-10 custom-scrollbar">
                {/* Basic Info */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Full Name</label>
                    <input 
                      type="text"
                      className="w-full px-5 py-3 bg-white/[0.03] border border-white/5 rounded-xl text-white focus:border-indigo-500/50 outline-none transition-all"
                      value={previewData.name || ''}
                      onChange={(e) => setPreviewData({...previewData, name: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Email</label>
                    <input 
                      type="email"
                      className="w-full px-5 py-3 bg-white/[0.03] border border-white/5 rounded-xl text-white focus:border-indigo-500/50 outline-none transition-all"
                      value={previewData.email || ''}
                      onChange={(e) => setPreviewData({...previewData, email: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Phone</label>
                    <input 
                      type="tel"
                      className="w-full px-5 py-3 bg-white/[0.03] border border-white/5 rounded-xl text-white focus:border-indigo-500/50 outline-none transition-all"
                      value={previewData.phone || ''}
                      onChange={(e) => setPreviewData({...previewData, phone: e.target.value})}
                    />
                  </div>
                </div>

                {/* Skills */}
                <div className="space-y-4">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Skills</label>
                  <div className="flex flex-wrap gap-2">
                    {previewData.skills.map((skill, idx) => (
                      <div key={idx} className="flex items-center gap-2 px-3 py-1.5 bg-indigo-500/10 border border-indigo-500/20 rounded-lg text-indigo-300 text-sm">
                        {skill}
                        <button 
                          onClick={() => setPreviewData({...previewData, skills: previewData.skills.filter((_, i) => i !== idx)})}
                          className="hover:text-white"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <input 
                      type="text"
                      placeholder="Add skill..."
                      className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm outline-none focus:border-indigo-500/50"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const val = (e.target as HTMLInputElement).value;
                          if (val) {
                            setPreviewData({...previewData, skills: [...previewData.skills, val]});
                            (e.target as HTMLInputElement).value = '';
                          }
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Experience */}
                <div className="space-y-6">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Work Experience</label>
                  <div className="space-y-4">
                    {previewData.experience.map((exp: any, idx: number) => (
                      <div key={idx} className="p-6 bg-white/[0.02] border border-white/5 rounded-2xl space-y-4 relative group">
                        <button 
                          onClick={() => setPreviewData({...previewData, experience: previewData.experience.filter((_, i) => i !== idx)})}
                          className="absolute top-4 right-4 p-2 opacity-0 group-hover:opacity-100 hover:bg-red-500/10 text-red-400 rounded-lg transition-all"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <input 
                            placeholder="Company"
                            className="bg-transparent border-b border-white/10 focus:border-indigo-500 outline-none text-white font-bold"
                            value={exp.company}
                            onChange={(e) => {
                              const newExp = [...previewData.experience];
                              newExp[idx].company = e.target.value;
                              setPreviewData({...previewData, experience: newExp});
                            }}
                          />
                          <input 
                            placeholder="Role"
                            className="bg-transparent border-b border-white/10 focus:border-indigo-500 outline-none text-white"
                            value={exp.role}
                            onChange={(e) => {
                              const newExp = [...previewData.experience];
                              newExp[idx].role = e.target.value;
                              setPreviewData({...previewData, experience: newExp});
                            }}
                          />
                          <input 
                            placeholder="Duration"
                            className="bg-transparent border-b border-white/10 focus:border-indigo-500 outline-none text-slate-400 text-sm"
                            value={exp.duration}
                            onChange={(e) => {
                              const newExp = [...previewData.experience];
                              newExp[idx].duration = e.target.value;
                              setPreviewData({...previewData, experience: newExp});
                            }}
                          />
                        </div>
                        <textarea 
                          placeholder="Description"
                          className="w-full bg-transparent border-b border-white/10 focus:border-indigo-500 outline-none text-slate-500 text-sm resize-none"
                          rows={2}
                          value={exp.description || ''}
                          onChange={(e) => {
                            const newExp = [...previewData.experience];
                            newExp[idx].description = e.target.value;
                            setPreviewData({...previewData, experience: newExp});
                          }}
                        />
                      </div>
                    ))}
                    <button 
                      onClick={() => setPreviewData({...previewData, experience: [...previewData.experience, { company: '', role: '', duration: '', description: '' }]})}
                      className="w-full py-4 border-2 border-dashed border-white/5 rounded-2xl text-slate-500 hover:text-indigo-400 hover:border-indigo-500/30 transition-all font-bold text-sm"
                    >
                      + Add Experience
                    </button>
                  </div>
                </div>

                {/* Education */}
                <div className="space-y-4">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Education</label>
                  <div className="space-y-3">
                    {previewData.education.map((edu, idx) => (
                      <div key={idx} className="flex items-center gap-3">
                        <input 
                          className="flex-1 px-5 py-3 bg-white/[0.03] border border-white/5 rounded-xl text-white outline-none focus:border-indigo-500/50"
                          value={edu}
                          onChange={(e) => {
                            const newEdu = [...previewData.education];
                            newEdu[idx] = e.target.value;
                            setPreviewData({...previewData, education: newEdu});
                          }}
                        />
                        <button onClick={() => setPreviewData({...previewData, education: previewData.education.filter((_, i) => i !== idx)})} className="p-3 hover:bg-red-500/10 text-red-400 rounded-xl transition-colors">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button 
                      onClick={() => setPreviewData({...previewData, education: [...previewData.education, '']})}
                      className="text-indigo-400 text-sm font-bold hover:text-indigo-300"
                    >
                      + Add Education
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-8 border-t border-white/5 bg-white/[0.02] flex items-center justify-end gap-4">
                <button 
                  onClick={() => setShowPreviewModal(false)}
                  className="px-8 py-4 text-slate-400 font-bold hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSaveExtractedData}
                  disabled={saving}
                  className="px-10 py-4 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-500/20 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Save & Auto-fill'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

const X = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
);
