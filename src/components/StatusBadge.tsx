import React from 'react';
import { Clock, Loader2, MessageSquare, XCircle, AlertTriangle, Sparkles } from 'lucide-react';
import { Application } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface StatusBadgeProps {
  status: Application['status'] | 'New';
  className?: string;
}

const statusConfig = {
  New: { color: 'bg-blue-500/10 text-blue-400 border-blue-500/20', icon: Sparkles },
  Applied: { color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20', icon: Clock },
  Pending: { color: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20', icon: Loader2 },
  Interview: { color: 'bg-purple-500/10 text-purple-400 border-purple-500/20', icon: MessageSquare },
  Rejected: { color: 'bg-red-500/10 text-red-400 border-red-500/20', icon: XCircle },
  Failed: { color: 'bg-gray-500/10 text-gray-400 border-gray-500/20', icon: XCircle },
  'Manual Required': { color: 'bg-orange-500/10 text-orange-400 border-orange-500/20', icon: AlertTriangle },
};

export default function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.New;
  const Icon = config.icon;

  return (
    <motion.span 
      layout
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      key={status}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${config.color} ${className}`}
    >
      <Icon className={`w-3.5 h-3.5 ${status === 'Pending' ? 'animate-spin' : ''}`} />
      {status}
    </motion.span>
  );
}
