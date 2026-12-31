import { useState } from 'react';
import { Eye, EyeOff, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { SokoLogo } from './SokoLogo';
import { TemplateShowcaseRail } from './TemplateShowcaseRail';
import {
  mapAuthError,
  registerWithCredentials,
  requestPasswordReset,
  signInWithCredentials,
  signInWithGoogleAuth,
} from '../lib/authService';

export type AuthModalTab = 'signin' | 'signup' | 'reset';

interface AuthModalProps {
  initialTab?: AuthModalTab;
  onClose: () => void;
  onSuccess: (mode?: 'signin' | 'signup') => void;
}

export function AuthModal({ initialTab = 'signin', onClose, onSuccess }: AuthModalProps) {
  const [tab, setTab] = useState<AuthModalTab>(initialTab);
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+250 ');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    setNeedsSetup(false);
    try {
      await signInWithGoogleAuth();
      onSuccess(tab === 'signup' ? 'signup' : 'signin');
    } catch (err) {
      const mapped = mapAuthError(err);
      setError(mapped.message);
      setNeedsSetup(Boolean(mapped.needsConsoleSetup));
    } finally {
      setBusy(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNeedsSetup(false);
    setNotice(null);
    try {
      await signInWithCredentials({ identifier, password });
      onSuccess('signin');
    } catch (err) {
      const mapped = mapAuthError(err);
      setError(mapped.message);
      setNeedsSetup(Boolean(mapped.needsConsoleSetup));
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
    setNeedsSetup(false);
    setNotice(null);
    try {
      const res = await registerWithCredentials({
        fullName,
        email,
        phone,
        password,
      });
      if (res.verificationSent) {
        setNotice('Account created. We sent a verification link to your email.');
      }
      onSuccess('signup');
    } catch (err) {
      const mapped = mapAuthError(err);
      setError(mapped.message);
      setNeedsSetup(Boolean(mapped.needsConsoleSetup));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNeedsSetup(false);
    setNotice(null);
    try {
      await requestPasswordReset(identifier);
      // Non-enumerating confirmation message
      setNotice('If an account exists for that email address, a password reset link has been sent.');
    } catch (err) {
      const mapped = mapAuthError(err);
      setError(mapped.message);
      setNeedsSetup(Boolean(mapped.needsConsoleSetup));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1526]/65 backdrop-blur-sm overflow-hidden">
      {/* Flanking animated template rails on desktop */}
      <div className="hidden lg:block fixed inset-y-0 left-5 xl:left-10 w-[200px] xl:w-[250px] pointer-events-none opacity-80">
        <TemplateShowcaseRail
          side="left"
          direction="up"
          fadeColor="mask"
          durationSeconds={50}
          className="h-full w-full"
        />
      </div>
      <div className="hidden lg:block fixed inset-y-0 right-5 xl:right-10 w-[200px] xl:w-[250px] pointer-events-none opacity-80">
        <TemplateShowcaseRail
          side="right"
          direction="down"
          fadeColor="mask"
          durationSeconds={56}
          className="h-full w-full"
        />
      </div>

      <div
        className="relative z-10 w-full max-w-md bg-white border border-neutral-200 rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label="SokoStyle authentication"
      >
        <div className="px-6 pt-5 pb-4 border-b border-neutral-200 flex items-start justify-between gap-4">
          <div>
            <SokoLogo size="sm" />
            <p className="text-xs text-slate-500 mt-1.5">
              One personal account for customers, staff, and business owners
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-neutral-400 hover:text-neutral-900 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Mode Tabs */}
          <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
            {(
              [
                { id: 'signin', label: 'Sign in' },
                { id: 'signup', label: 'Create account' },
                { id: 'reset', label: 'Reset' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setError(null);
                  setNotice(null);
                  setNeedsSetup(false);
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'bg-white text-neutral-950 shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Google Sign-In */}
          {tab !== 'reset' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogle()}
                className="w-full py-2.5 px-4 text-sm font-medium text-neutral-900 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 disabled:opacity-60 flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                Continue with Google
              </button>

              <div className="relative flex items-center">
                <div className="flex-1 border-t border-neutral-200" />
                <span className="px-3 text-[11px] text-neutral-400">or with email / phone</span>
                <div className="flex-1 border-t border-neutral-200" />
              </div>
            </>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 space-y-1.5">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              {needsSetup && (
                <p className="pl-6 text-[11px] text-red-800">
                  Tip: Open Firebase Console → Project → Authentication → Sign-in method → turn on <strong>Email/Password</strong>, then click Save.
                </p>
              )}
            </div>
          )}

          {notice && (
            <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {tab === 'signin' && (
            <form onSubmit={(e) => void handleSignIn(e)} className="space-y-4">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">
                  Email or phone number
                </span>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com or +250 788 123 456"
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Password</span>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2 pr-10 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-2.5 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 text-sm font-extrabold text-[#0b1526] bg-[#19c35b] rounded-xl hover:bg-[#14a84d] disabled:opacity-60 cursor-pointer transition-colors"
              >
                {busy ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          )}

          {tab === 'signup' && (
            <form onSubmit={(e) => void handleSignUp(e)} className="space-y-3.5">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Full name *</span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Patrick Ndayishimiye"
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Phone number *</span>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+250 788 123 456"
                  className="mt-1 w-full px-3.5 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">
                  Email address <span className="text-neutral-400 font-normal">(recommended for recovery &amp; staff invites)</span>
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Password *</span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 8 chars"
                    className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Confirm *</span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 text-sm font-extrabold text-[#0b1526] bg-[#19c35b] rounded-xl hover:bg-[#14a84d] disabled:opacity-60 cursor-pointer transition-colors"
              >
                {busy ? 'Creating account...' : 'Create SokoStyle account'}
              </button>
            </form>
          )}

          {tab === 'reset' && (
            <form onSubmit={(e) => void handleReset(e)} className="space-y-4">
              <p className="text-xs text-neutral-600">
                Enter the email address connected to your account. We will send a secure password reset link if an account exists.
              </p>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Email address</span>
                <input
                  type="email"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 text-sm font-semibold text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Sending link...' : 'Send reset link'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
