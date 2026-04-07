import React, { useState } from 'react';
import { signInWithGoogle, auth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from '../firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { Navigate } from 'react-router-dom';
import { Briefcase, LogIn, UserPlus, Mail, Lock } from 'lucide-react';
import { motion } from 'motion/react';

const EMAIL_REGEX = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,4}$/i;

export default function Auth() {
  const [user, loading] = useAuthState(auth);
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (loading) return null;
  if (user) return <Navigate to="/" />;

  const handleAuth = async () => {
    setError(''); // Clear previous errors
    if (!EMAIL_REGEX.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
    } catch (err: any) {
      setError(err.message);
      console.error(err);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white/[0.03] p-10 rounded-[3rem] shadow-2xl border border-white/5 max-w-md w-full text-center backdrop-blur-xl"
      >
        <div className="bg-indigo-500/10 w-24 h-24 rounded-3xl flex items-center justify-center mx-auto mb-10 border border-indigo-500/20">
          {isLogin ? (
            <LogIn className="w-12 h-12 text-indigo-400" />
          ) : (
            <UserPlus className="w-12 h-12 text-indigo-400" />
          )}
        </div>
        
        <h1 className="text-4xl font-black text-white mb-4 tracking-tight">
          {isLogin ? 'Welcome Back' : 'Get Started'}
        </h1>
        <p className="text-slate-400 mb-10 leading-relaxed font-medium">
          {isLogin 
            ? 'Sign in to continue your career journey.' 
            : 'Join AutoJob AI and automate your job search.'}
        </p>

        {error && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-2xl mb-6 text-sm font-bold"
          >
            {error}
          </motion.div>
        )}

        <div className="space-y-4">
          <div className="relative group">
            <Mail className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-600 w-5 h-5 group-focus-within:text-indigo-400 transition-colors" />
            <input 
              type="email" 
              placeholder="Email Address"
              className="w-full bg-white/5 border border-white/5 pl-14 pr-6 py-4 rounded-2xl focus:border-indigo-500/50 focus:ring-8 focus:ring-indigo-500/10 outline-none transition-all text-white placeholder:text-slate-700 font-medium"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="relative group">
            <Lock className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-600 w-5 h-5 group-focus-within:text-indigo-400 transition-colors" />
            <input 
              type="password" 
              placeholder="Password"
              className="w-full bg-white/5 border border-white/5 pl-14 pr-6 py-4 rounded-2xl focus:border-indigo-500/50 focus:ring-8 focus:ring-indigo-500/10 outline-none transition-all text-white placeholder:text-slate-700 font-medium"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
        </div>

        <button 
          onClick={handleAuth}
          disabled={!email || !password}
          className="mt-10 w-full btn-primary py-5 rounded-2xl flex items-center justify-center gap-3 text-lg"
        >
          {isLogin ? 'Sign In' : 'Create Account'}
        </button>

        <div className="relative my-10">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-white/5"></div>
          </div>
          <div className="relative flex justify-center text-xs uppercase tracking-[0.2em] font-black">
            <span className="bg-[#0a0a0c] px-4 text-slate-600">Or continue with</span>
          </div>
        </div>

        <button 
          onClick={signInWithGoogle}
          className="w-full flex items-center justify-center gap-3 bg-white/[0.03] border border-white/5 py-4 rounded-2xl font-bold text-slate-300 hover:bg-white/5 transition-all group"
        >
          <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
          Google Account
        </button>
        
        <p className="mt-10 text-sm text-slate-500 font-medium">
          {isLogin ? "Don't have an account?" : "Already have an account?"}
          <button 
            onClick={() => setIsLogin(!isLogin)}
            className="ml-2 text-indigo-400 font-black hover:text-indigo-300 transition-colors uppercase tracking-widest text-xs"
          >
            {isLogin ? 'Sign Up' : 'Sign In'}
          </button>
        </p>

        <p className="mt-10 text-[10px] text-slate-600 font-medium leading-relaxed uppercase tracking-widest">
          By continuing, you agree to our <a href="#" className="text-slate-400 hover:text-white transition-colors">Terms</a> & <a href="#" className="text-slate-400 hover:text-white transition-colors">Privacy</a>.
        </p>
      </motion.div>
    </div>
  );
}
