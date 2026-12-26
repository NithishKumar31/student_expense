import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  TrendingUp,
  Sparkles,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  UserCheck,
} from 'lucide-react';
import { API_BASE_URL, apiService } from '../services/api.js';

export const AuthPage: React.FC = () => {
  const { login, signup, googleLogin, demoLogin, user } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [initialPocketMoney, setInitialPocketMoney] = useState<number>(0);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  React.useEffect(() => {
    if (user) navigate('/');
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        await login(email, password);
        navigate('/');
      } else if (mode === 'signup') {
        if (name.trim().length < 2) {
          setError('Name must be at least 2 characters.');
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters (e.g. 312000).');
          setLoading(false);
          return;
        }
        await signup(name, email, password, initialPocketMoney);
        navigate('/');
      } else if (mode === 'reset') {
        if (newPassword.length < 6) {
          setError('New password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        const res = await apiService.resetPassword({ email, newPassword });
        if (res.data?.success) {
          setSuccessMsg('Password has been reset successfully! You can now log in.');
          setMode('login');
        }
      }
    } catch (err: any) {
      if (!err.response) {
        setError(`Cannot connect to ${API_BASE_URL}. Please check your internet connection and Firebase Firestore Rules.`);
      } else {
        const validationMsg = err.response?.data?.errors?.[0]?.message;
        setError(validationMsg || err.response?.data?.message || 'Invalid email or password.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await demoLogin();
      navigate('/');
    } catch (err: any) {
      if (!err.response) {
        setError(`Cannot connect to ${API_BASE_URL}. Please check your internet connection and Firebase Firestore Rules.`);
      } else {
        setError(err.response?.data?.message || 'Could not sign into demo account.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      await googleLogin();
      navigate('/');
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Google sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F3F4F6] dark:bg-[#0D0E11] p-4 font-sans transition-colors duration-200">
      <div className="w-full max-w-4xl grid md:grid-cols-2 bg-white dark:bg-[#17181C] rounded-3xl shadow-2xl border border-neutral-200/80 dark:border-neutral-800 overflow-hidden">
        {/* Left: Carbon Minimalist Panel */}
        <div className="hidden md:flex flex-col justify-between p-10 bg-carbon-card text-white relative overflow-hidden">
          <div>
            <span className="text-2xl font-extrabold tracking-tight">SmartSpend</span>
            <p className="mt-1.5 text-[11px] text-neutral-400 font-medium tracking-wide uppercase">
              Personal Finance & Expense System
            </p>
          </div>

          <div className="space-y-6 my-8">
            <div className="flex items-start gap-4">
              <div className="p-2.5 rounded-2xl bg-white/10">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h4 className="font-semibold text-sm">Voice Expense Recording</h4>
                <p className="text-xs text-neutral-400 mt-1">
                  Speak naturally to parse, categorize, and confirm transactions in seconds.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="p-2.5 rounded-2xl bg-white/10">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
              <div>
                <h4 className="font-semibold text-sm">Multi-Account & Budgets</h4>
                <p className="text-xs text-neutral-400 mt-1">
                  Manage cash, bank, and savings with atomic transfers and spending limits.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="p-2.5 rounded-2xl bg-white/10">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div>
                <h4 className="font-semibold text-sm">Private Financial Insights</h4>
                <p className="text-xs text-neutral-400 mt-1">
                  Constructive guidance on discretionary spending and savings milestones.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 text-[11px] text-neutral-400">
            Secured with bcrypt hashing & JWT session tokens.
          </div>
        </div>

        {/* Right: Auth Form */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="text-center md:text-left">
            <h2 className="text-2xl font-bold text-neutral-950 dark:text-white">
              {mode === 'login' ? 'Welcome Back' : mode === 'signup' ? 'Create Account' : 'Reset Password'}
            </h2>
            <p className="text-xs text-neutral-500 mt-1">
              {mode === 'login'
                ? 'Sign in to access your financial dashboard'
                : mode === 'signup'
                ? 'Start tracking your pocket money and expenses today'
                : 'Enter your email and chosen new password'}
            </p>
          </div>

          {/* Demo Login Pill */}
          <div className="mt-5 p-3.5 rounded-2xl bg-[#F3F4F6] dark:bg-neutral-800/60 border border-neutral-200/80 dark:border-neutral-700 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <UserCheck className="w-4 h-4 text-neutral-700 dark:text-neutral-200" />
              <div className="text-left">
                <p className="text-xs font-semibold text-neutral-900 dark:text-white">Quick Demo Access</p>
                <p className="text-[10px] text-neutral-500">Sign in instantly as demo user</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleDemoSignIn}
              disabled={loading}
              className="px-3.5 py-1.5 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 text-white text-xs font-semibold rounded-full shadow-sm transition active:scale-95"
            >
              Demo Login
            </button>
          </div>

          {/* Continue with Google */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full mt-3 py-2.5 px-4 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700/80 text-neutral-900 dark:text-white border border-neutral-300 dark:border-neutral-700 rounded-full text-xs font-semibold shadow-sm transition flex items-center justify-center gap-2.5 active:scale-95 disabled:opacity-50"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="relative my-4 flex items-center justify-center">
            <div className="border-t border-neutral-200 dark:border-neutral-800 w-full" />
            <span className="px-3 text-[11px] text-neutral-400 bg-white dark:bg-[#17181C] uppercase">
              or
            </span>
            <div className="border-t border-neutral-200 dark:border-neutral-800 w-full" />
          </div>

          {error && (
            <div className="mt-4 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl text-rose-700 dark:text-rose-300 text-xs space-y-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              {mode === 'signup' && error.toLowerCase().includes('already exists') && (
                <div className="flex items-center gap-2 pt-1 pl-6">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className="px-3 py-1 rounded-full bg-[#1F2125] text-white text-[11px] font-semibold hover:bg-neutral-800 transition"
                  >
                    Sign In Instead
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError(null);
                    }}
                    className="px-3 py-1 rounded-full bg-white border border-rose-300 text-rose-700 text-[11px] font-semibold hover:bg-rose-100 transition"
                  >
                    Reset Password
                  </button>
                </div>
              )}
            </div>
          )}

          {successMsg && (
            <div className="mt-4 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Alex Johnson"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-neutral-900/20"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2.5 text-sm bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-neutral-900/20"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                    Password {mode === 'signup' && <span className="text-[11px] text-neutral-400">(min 6 characters)</span>}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => setMode('reset')}
                      className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400 hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'signup' ? 6 : undefined}
                    placeholder={mode === 'signup' ? 'At least 6 characters' : '••••••••'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-2.5 text-sm bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-neutral-900/20 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-neutral-600 hover:text-neutral-900"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                  Initial Pocket Money / Opening Cash (₹, optional)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 5000"
                  value={initialPocketMoney || ''}
                  onChange={(e) => setInitialPocketMoney(parseFloat(e.target.value) || 0)}
                  className="w-full px-4 py-2.5 text-sm bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-neutral-900/20"
                />
              </div>
            )}

            {mode === 'reset' && (
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                  New Password <span className="text-[11px] text-neutral-400">(min 6 characters)</span>
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="At least 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-[#F3F4F6] dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-neutral-900/20"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 bg-[#1F2125] hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 disabled:opacity-50 text-white font-semibold text-sm rounded-full shadow-sm transition-all flex items-center justify-center gap-2 active:scale-95"
            >
              <span>
                {loading
                  ? 'Processing...'
                  : mode === 'login'
                  ? 'Sign In to SmartSpend'
                  : mode === 'signup'
                  ? 'Create SmartSpend Account'
                  : 'Reset Password'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-neutral-500">
            {mode === 'login' ? (
              <p>
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className="font-bold text-neutral-900 dark:text-white hover:underline"
                >
                  Create one now
                </button>
              </p>
            ) : (
              <p>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="font-bold text-neutral-900 dark:text-white hover:underline"
                >
                  Sign in
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
