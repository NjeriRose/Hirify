import React from 'react';
import { Job, Application } from '../types';
import { MapPin, Building2, ExternalLink, Sparkles, Loader2, Info, CheckCircle2, AlertCircle, Bookmark, BookmarkCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import StatusBadge from './StatusBadge';
import { MatchResult } from '../services/matchingService';

interface JobCardProps {
  job: Job;
  applicationStatus?: Application['status'];
  onApply: (job: Job) => void;
  onAutoApply: (job: Job) => void;
  onTailor: (job: Job) => void;
  onAIMatch: (job: Job) => void;
  onBookmark: (job: Job) => void;
  isAutoApplying?: boolean;
  isTailoring?: boolean;
  isMatching?: boolean;
  isBookmarked?: boolean;
  aiMatchDetails?: MatchResult;
}

export default function JobCard({ 
  job, 
  applicationStatus, 
  onApply, 
  onAutoApply, 
  onTailor, 
  onAIMatch,
  onBookmark,
  isAutoApplying, 
  isTailoring,
  isMatching,
  isBookmarked,
  aiMatchDetails
}: JobCardProps) {
  const isApplied = !!applicationStatus;
  const [showMatchDetails, setShowMatchDetails] = React.useState(false);

  const matchScore = aiMatchDetails?.score ?? job.matchScore;
  const isTopMatch = matchScore && matchScore >= 85;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ 
        y: -8,
        transition: { duration: 0.3, ease: "easeOut" }
      }}
      whileTap={{ scale: 0.98 }}
      className="bg-white/[0.03] border border-white/5 rounded-[2.5rem] p-8 shadow-2xl hover:shadow-indigo-500/10 transition-all duration-300 group relative overflow-hidden backdrop-blur-xl"
    >
      <div className="absolute top-0 left-0 w-1.5 h-full bg-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity" />
      <div className="flex justify-between items-start mb-6">
        <div className="space-y-2 flex-1">
          <div className="flex items-start justify-between gap-4">
            <h3 className="text-xl font-black text-white group-hover:text-indigo-400 transition-colors tracking-tight">{job.title}</h3>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onBookmark(job);
              }}
              className={`p-3 rounded-2xl transition-all ${isBookmarked ? 'bg-indigo-500/20 text-indigo-400' : 'text-slate-600 hover:text-indigo-400 hover:bg-white/5'}`}
              title={isBookmarked ? "Remove from saved" : "Save job"}
            >
              {isBookmarked ? <BookmarkCheck className="w-6 h-6 fill-current" /> : <Bookmark className="w-6 h-6" />}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-slate-400 text-sm font-medium">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-500" />
              <span>{job.company}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-500" />
              <span>{job.location}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end gap-3">
          <StatusBadge status={applicationStatus || 'New'} />
          {matchScore !== undefined && (
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border transition-all ${isTopMatch ? 'bg-green-500/10 text-green-400 border-green-500/20 shadow-lg shadow-green-500/10' : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'}`}>
              <Sparkles className={`w-3.5 h-3.5 ${isTopMatch ? 'animate-pulse' : ''}`} />
              {matchScore}% {aiMatchDetails ? 'AI Match' : 'Match'}
            </div>
          )}
          {aiMatchDetails && (
            <button 
              onClick={() => setShowMatchDetails(!showMatchDetails)}
              className="text-slate-600 hover:text-indigo-400 transition-colors p-1"
              title="View AI Match Reasoning"
            >
              <Info className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {showMatchDetails && aiMatchDetails && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="mb-8 overflow-hidden"
          >
            <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 space-y-6">
              <p className="text-sm text-slate-400 italic leading-relaxed">
                "{aiMatchDetails.reasoning}"
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <p className="text-[10px] font-black text-green-500 uppercase tracking-[0.2em]">Matched Skills</p>
                  <div className="flex flex-wrap gap-2">
                    {aiMatchDetails.matchedSkills.map((skill, i) => (
                      <span key={i} className="text-[10px] font-bold bg-green-500/10 text-green-400 px-2.5 py-1 rounded-lg border border-green-500/10 uppercase tracking-wider">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="space-y-3">
                  <p className="text-[10px] font-black text-yellow-500 uppercase tracking-[0.2em]">Missing Skills</p>
                  <div className="flex flex-wrap gap-2">
                    {aiMatchDetails.missingSkills.map((skill, i) => (
                      <span key={i} className="text-[10px] font-bold bg-yellow-500/10 text-yellow-400 px-2.5 py-1 rounded-lg border border-yellow-500/10 uppercase tracking-wider">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mb-8">
        <p className="text-slate-400 text-sm line-clamp-3 leading-relaxed font-medium">
          {job.description}
        </p>
      </div>

      <div className="flex flex-wrap gap-2 mb-10">
        {job.skills.slice(0, 4).map((skill, idx) => (
          <span key={idx} className="bg-white/5 text-slate-300 px-3 py-1.5 rounded-xl text-[10px] font-black border border-white/5 uppercase tracking-[0.15em]">
            {skill}
          </span>
        ))}
        {job.skills.length > 4 && (
          <span className="text-slate-500 text-[10px] font-black self-center ml-2 uppercase tracking-widest">
            +{job.skills.length - 4} more
          </span>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <a 
            href={job.applyLink} 
            target="_blank" 
            rel="noopener noreferrer"
            className="flex-1 btn-secondary flex items-center justify-center gap-3 text-sm"
            onClick={() => !isApplied && onApply(job)}
          >
            Apply Manually
            <ExternalLink className="w-4 h-4" />
          </a>
          {!isApplied && (
            <button 
              onClick={() => onAutoApply(job)}
              disabled={isAutoApplying}
              className="flex-1 btn-primary flex items-center justify-center gap-3 text-sm"
            >
              {isAutoApplying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Auto Apply
            </button>
          )}
        </div>
        
        {!isApplied && (
          <div className="flex flex-col gap-4">
            <button 
              onClick={() => onTailor(job)}
              disabled={isTailoring}
              className="w-full bg-white/[0.03] border border-indigo-500/20 text-indigo-400 py-4 px-6 rounded-2xl font-bold hover:bg-indigo-500/10 hover:border-indigo-500/40 transition-all flex items-center justify-center gap-3 text-sm disabled:opacity-50"
            >
              {isTailoring ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Tailor Resume & Cover Letter
            </button>
            
            {!aiMatchDetails && (
              <button 
                onClick={() => onAIMatch(job)}
                disabled={isMatching}
                className="w-full bg-indigo-500/5 text-indigo-400/60 py-3 px-6 rounded-2xl font-black uppercase tracking-[0.2em] hover:bg-indigo-500/10 hover:text-indigo-400 transition-all flex items-center justify-center gap-3 text-[10px] disabled:opacity-50 border border-indigo-500/10"
              >
                {isMatching ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                Run AI Match Analysis
              </button>
            )}
          </div>
        )}

        {isApplied && (
          <div className="w-full bg-white/5 text-slate-500 py-4 px-6 rounded-2xl font-black uppercase tracking-[0.2em] text-center text-xs border border-white/5 flex items-center justify-center gap-3 cursor-default">
            <CheckCircle2 className="w-4 h-4 text-green-500/50" />
            Already Applied
          </div>
        )}
      </div>
    </motion.div>
  );
}
