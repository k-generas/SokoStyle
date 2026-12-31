import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  Phone,
  Store,
  User as UserIcon,
} from 'lucide-react';
import {
  mapAuthError,
  registerWithCredentials,
  requestPasswordReset,
  signInWithCredentials,
  signInWithGoogleAuth,
} from '../lib/authService';
import { SokoLogo } from './SokoLogo';
import { TemplateShowcaseRail } from './TemplateShowcaseRail';

export type LoginMode = 'signin' | 'signup' | 'reset';

interface LoginPageViewProps {
  initialMode?: LoginMode;
  onExploreSalons: () => void;
  onBackHome: () => void;
  onSuccess: () => void;
}

export function LoginPageView({
  initialMode = 'signin',
  onExploreSalons,
  onBackHome,
  onSuccess,
}: LoginPageViewProps) {
  const [mode, setMode] = useState<LoginMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+250 ');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await signInWithGoogleAuth();
      onSuccess();
    } catch (err) {
      setError(mapAuthError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await signInWithCredentials({ identifier, password });
      onSuccess();
    } catch (err) {
      setError(mapAuthError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await registerWithCredentials({ fullName, email, phone, password });
      if (res.verificationSent) {
        setNotice('Account created. A verification link was sent to your email.');
      }
      onSuccess();
    } catch (err) {
      setError(mapAuthError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await requestPasswordReset(identifier);
      setNotice('If an account exists for that email address, a password reset link has been sent.');
    } catch (err) {
      setError(mapAuthError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#f8fafc] text-[#0b1526] flex flex-col overflow-x-clip">
      {/* Subtle flanking animated template rails on desktop */}
      <div className="hidden lg:block fixed inset-y-0 left-5 xl:left-10 2xl:left-16 w-[200px] xl:w-[250px] 2xl:w-[285px] z-0 pointer-events-auto">
        <TemplateShowcaseRail
          side="left"
          direction="up"
          fadeColor="#f8fafc"
          durationSeconds={50}
          className="h-full w-full opacity-90 hover:opacity-100 transition-opacity duration-300"
        />
      </div>
      <div className="hidden lg:block fixed inset-y-0 right-5 xl:right-10 2xl:right-16 w-[200px] xl:w-[250px] 2xl:w-[285px] z-0 pointer-events-auto">
        <TemplateShowcaseRail
          side="right"
          direction="down"
          fadeColor="#f8fafc"
          durationSeconds={56}
          className="h-full w-full opacity-90 hover:opacity-100 transition-opacity duration-300"
        />
      </div>

      {/* Minimal Top Bar */}
      <div className="relative z-10 max-w-[520px] w-full mx-auto px-5 pt-7 pb-4 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onExploreSalons}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-[#006e51] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Explore Salons</span>
        </button>
        <button
          type="button"
          onClick={onBackHome}
          className="text-xs font-bold text-slate-500 hover:text-[#0b1526] cursor-pointer"
        >
          Home
        </button>
      </div>

      {/* Centered Card */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-start px-4 pb-12 pt-2">
        <div className="w-full max-w-[468px] bg-white border border-slate-200 rounded-[28px] p-7 sm:p-9 shadow-[0_18px_50px_rgba(11,21,38,0.08)] space-y-6">
          {/* Logo Header */}
          <div className="flex flex-col items-center text-center">
            <button type="button" onClick={onBackHome} className="cursor-pointer">
              <SokoLogo size="lg" layout="stacked" />
            </button>
          </div>

          {/* Segmented Switcher */}
          <div className="grid grid-cols-2 p-1.5 bg-slate-100 rounded-2xl gap-1">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
                setNotice(null);
              }}
              className={`py-2.5 text-sm font-extrabold rounded-xl transition-all cursor-pointer ${
                mode === 'signin' || mode === 'reset'
                  ? 'bg-white text-[#0b1526] shadow-xs'
                  : 'text-slate-500 hover:text-[#0b1526]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
                setNotice(null);
              }}
              className={`py-2.5 text-sm font-extrabold rounded-xl transition-all cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-[#0b1526] shadow-xs'
                  : 'text-slate-500 hover:text-[#0b1526]'
              }`}
            >
              Register Business
            </button>
          </div>

          {/* Headline */}
          <div className="text-center space-y-1">
            <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[#0b1526]">
              {mode === 'signin'
                ? 'Sign in to SokoStyle'
                : mode === 'signup'
                  ? 'Create your account'
                  : 'Reset your password'}
            </h1>
            <p className="text-sm text-slate-500 font-medium">
              {mode === 'reset'
                ? 'Enter your email address to receive a secure reset link.'
                : 'One account for customers, staff, and business owners.'}
            </p>
          </div>

          {/* Mint Live Directory Banner (honest, no fake passwords) */}
          {mode === 'signin' && (
            <button
              type="button"
              onClick={onExploreSalons}
              className="w-full rounded-2xl bg-[#ecfdf5] border border-[#a7f3d0] hover:border-[#006e51] p-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white border border-[#a7f3d0] flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5 text-[#006e51]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-extrabold text-[#006e51] truncate">
                      Live Salon Directory
                    </p>
                    <span className="px-2 py-0.5 rounded bg-white border border-[#a7f3d0] text-[10px] font-extrabold text-[#006e51] uppercase shrink-0">
                      Public
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 truncate mt-0.5">
                    Browse RWF services &amp; join queues without an account
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#006e51] shrink-0">
                View <ExternalLink className="w-3.5 h-3.5" />
              </span>
            </button>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="p-3.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-xs text-[#006e51] flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {/* Sign In Form */}
          {mode === 'signin' && (
            <form onSubmit={(e) => void handleSignIn(e)} className="space-y-4">
              <label className="block">
                <span className="text-xs font-extrabold text-[#0b1526]">Email or Phone Number</span>
                <div className="relative mt-1.5">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or +250 788 123 456"
                    className="w-full pl-10 pr-4 py-3 text-sm font-medium bg-[#eff6ff]/60 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006e51]"
                  />
                </div>
              </label>

              <label className="block">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#0b1526]">Password</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError(null);
                      setNotice(null);
                    }}
                    className="text-xs font-bold text-slate-500 hover:text-[#006e51] cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-11 py-3 text-sm font-medium bg-[#eff6ff]/60 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006e51]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0b1526] cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3.5 rounded-xl bg-[#0b1526] hover:bg-slate-800 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{busy ? 'Signing in...' : 'Sign In'}</span>
              </button>
            </form>
          )}

          {/* Create Account Form */}
          {mode === 'signup' && (
            <form onSubmit={(e) => void handleSignUp(e)} className="space-y-3.5">
              <label className="block">
                <span className="text-xs font-extrabold text-[#0b1526]">Full Name *</span>
                <div className="relative mt-1.5">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Patrick Ndayishimiye"
                    className="w-full pl-10 pr-4 py-2.5 text-sm font-medium bg-[#eff6ff]/60 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006e51]"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-extrabold text-[#0b1526]">Phone Number *</span>
                <div className="relative mt-1.5">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+250 788 123 456"
                    className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-[#eff6ff]/60 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006e51]"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-extrabold text-[#0b1526]">
                  Email Address <span className="text-slate-400 font-normal">(recommended for recovery &amp; invites)</span>
                </span>
                <div className="relative mt-1.5">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2.5 text-sm font-medium bg-[#eff6ff]/60 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006e51]"
                  />
                </div>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-extrabold text-[#0b1526]">Password *</span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 8 chars"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-[#eff6ff]/60 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006e51]"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-extrabold text-[#0b1526]">Confirm *</span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-[#eff6ff]/60 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006e51]"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3.5 rounded-xl bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] text-sm font-extrabold disabled:opacity-60 transition-colors cursor-pointer"
              >
                {busy ? 'Creating account...' : 'Create SokoStyle Account'}
              </button>
            </form>
          )}

          {/* Reset Password Form */}
          {mode === 'reset' && (
            <form onSubmit={(e) => void handleReset(e)} className="space-y-4">
              <label className="block">
                <span className="text-xs font-extrabold text-[#0b1526]">Email Address</span>
                <div className="relative mt-1.5">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-3 text-sm bg-[#eff6ff]/60 border border-slate-200 rounded-xl focus:bg-white focus:border-[#006e51]"
                  />
                </div>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3.5 rounded-xl bg-[#0b1526] hover:bg-slate-800 text-white text-sm font-extrabold disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Sending link...' : 'Send Reset Link'}
              </button>
              <button
                type="button"
                onClick={() => setMode('signin')}
                className="w-full text-xs font-bold text-slate-500 hover:text-[#0b1526] cursor-pointer"
              >
                ← Back to Sign In
              </button>
            </form>
          )}

          {/* Social Divider + Google Account */}
          {mode !== 'reset' && (
            <>
              <div className="relative flex items-center">
                <div className="flex-1 border-t border-slate-200" />
                <span className="px-3 text-xs font-medium text-slate-400">or continue with</span>
                <div className="flex-1 border-t border-slate-200" />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogle()}
                className="w-full py-3 px-4 text-sm font-extrabold text-[#0b1526] bg-white border border-slate-200 rounded-xl hover:bg-slate-50 disabled:opacity-60 flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>Google Account</span>
              </button>
            </>
          )}
        </div>

        <p className="text-xs font-medium text-slate-400 mt-6">
          © 2026 SokoStyle · Rwanda Beauty &amp; Grooming Platform
        </p>
      </main>
    </div>
  );
}
