import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, Briefcase, User, Bookmark } from 'lucide-react';
import { auth, logOut } from '../firebase';
import { useAuthState } from 'react-firebase-hooks/auth';

export default function Layout({ children }: { children: React.ReactNode }) {
  const [user] = useAuthState(auth);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logOut();
    navigate('/auth');
  };

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-slate-200 flex flex-col">
      <nav className="bg-[#121214]/80 backdrop-blur-md border-b border-white/5 px-6 py-4 flex items-center justify-between sticky top-0 z-50">
        <Link to="/" id="tour-logo" className="flex items-center gap-3 group">
          <div className="bg-indigo-600 p-2 rounded-xl group-hover:scale-110 transition-transform">
            <Briefcase className="w-6 h-6 text-white" />
          </div>
          <span className="text-xl font-black text-white tracking-tighter">AutoJob <span className="text-indigo-500">AI</span></span>
        </Link>
        
        {user && (
          <div className="flex items-center gap-8">
            <Link to="/" id="tour-dashboard" className="flex items-center gap-2 text-slate-400 hover:text-white font-bold transition-colors">
              <LayoutDashboard className="w-5 h-5" />
              <span className="hidden md:inline">Dashboard</span>
            </Link>
            <Link to="/profile" id="tour-profile" className="flex items-center gap-2 text-slate-400 hover:text-white font-bold transition-colors">
              <User className="w-5 h-5" />
              <span className="hidden md:inline">Profile</span>
            </Link>
            <Link to="/saved-jobs" id="tour-saved" className="flex items-center gap-2 text-slate-400 hover:text-white font-bold transition-colors">
              <Bookmark className="w-5 h-5" />
              <span className="hidden md:inline">Saved</span>
            </Link>
          </div>
        )}
      </nav>

      <main className="flex-1 container mx-auto px-6 py-12 max-w-7xl">
        {children}
      </main>
      
      <footer className="bg-[#121214] border-t border-white/5 py-8 text-center text-slate-500 text-sm font-medium">
        &copy; 2026 AutoJob AI. Built with precision for your career.
      </footer>
    </div>
  );
}
