import React, { useState } from 'react';
import { Application } from '../types';
import { Building2, Calendar, FileText, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import StatusBadge from './StatusBadge';

interface ApplicationCardProps {
  application: Application;
}

export default function ApplicationCard({ application }: ApplicationCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const updateStatus = async (newStatus: Application['status']) => {
    try {
      const appRef = doc(db, 'applications', application.id);
      await updateDoc(appRef, { status: newStatus });
    } catch (error) {
      console.error("Error updating application status:", error);
    }
  };

  const hasTailoredContent = !!(application.tailoredResumeSummary || application.tailoredCoverLetter);

  return (
    <motion.div 
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      className="bg-white/[0.03] border border-white/5 rounded-[2.5rem] shadow-2xl hover:shadow-indigo-500/5 transition-all overflow-hidden group backdrop-blur-xl"
    >
      <div className="p-8 flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="flex items-center gap-6">
          <div className="bg-indigo-500/10 p-4 rounded-2xl border border-indigo-500/20">
            <Building2 className="w-8 h-8 text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h3 className="font-black text-white text-xl tracking-tight">{application.jobTitle}</h3>
              {hasTailoredContent && (
                <span className="bg-indigo-500/10 text-indigo-400 text-[10px] font-black px-2.5 py-1 rounded-full flex items-center gap-1.5 border border-indigo-500/20 uppercase tracking-widest">
                  <Sparkles className="w-3 h-3" />
                  AI TAILORED
                </span>
              )}
            </div>
            <div className="flex items-center gap-6 text-slate-400 text-sm mt-2 font-medium">
              <div className="flex items-center gap-2">
                <span className="text-slate-300">{application.company}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-slate-600" />
                <span>{new Date(application.appliedAt).toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6">
          {hasTailoredContent && (
            <button 
              onClick={() => setIsExpanded(!isExpanded)}
              className="flex items-center gap-2 text-indigo-400 font-bold text-sm hover:bg-indigo-500/10 px-5 py-3 rounded-2xl transition-all border border-indigo-500/10"
            >
              <FileText className="w-4 h-4" />
              {isExpanded ? 'Hide AI Content' : 'View AI Content'}
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] ml-1">Current Status</span>
            <div className="relative group">
              <select 
                value={application.status}
                onChange={(e) => updateStatus(e.target.value as Application['status'])}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              >
                <option value="Applied">Applied</option>
                <option value="Pending">Pending</option>
                <option value="Interview">Interview</option>
                <option value="Rejected">Rejected</option>
                <option value="Failed">Failed</option>
                <option value="Manual Required">Manual Required</option>
              </select>
              <StatusBadge status={application.status} className="group-hover:ring-8 group-hover:ring-indigo-500/10 transition-all" />
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && hasTailoredContent && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-white/5 bg-white/[0.01]"
          >
            <div className="p-8 space-y-8">
              {application.tailoredResumeSummary && (
                <div className="space-y-3">
                  <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Tailored Resume Summary</h4>
                  <p className="text-slate-300 text-sm italic bg-white/[0.02] p-6 rounded-2xl border border-white/5 leading-relaxed">
                    "{application.tailoredResumeSummary}"
                  </p>
                </div>
              )}
              {application.tailoredCoverLetter && (
                <div className="space-y-3">
                  <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Custom Cover Letter</h4>
                  <div className="text-slate-300 text-sm bg-white/[0.02] p-8 rounded-2xl border border-white/5 leading-relaxed whitespace-pre-wrap font-serif">
                    {application.tailoredCoverLetter}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
