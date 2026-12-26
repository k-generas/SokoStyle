import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, ShieldCheck, AlertTriangle } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import {
  changeUserPassword,
  getAuthProviderLabels,
  isPhoneAliasEmail,
  mapAuthError,
  refreshAuthUser,
  resendVerificationEmail,
  updateAccountProfile,
} from '../lib/authService';

interface AccountSecurityViewProps {
  user: User;
  onBack: () => void;
  onUserUpdated: (user: User) => void;
}

export function AccountSecurityView({
  user,
  onBack,
  onUserUpdated,
}: AccountSecurityViewProps) {
  const [fullName, setFullName] = useState(user.displayName ?? '');
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const providers = getAuthProviderLabels(user);
  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
  const phoneAlias = isPhoneAliasEmail(user.email);

  useEffect(() => {
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (snap.exists()) {
          const data = snap.data() as { displayName?: string; phone?: string };
          if (data.displayName) setFullName(data.displayName);
          if (data.phone) setPhone(data.phone);
        }
      } catch {
        // Non-blocking
      }
    })();
  }, [user.uid]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await updateAccountProfile(user, { fullName, phone });
      onUserUpdated(await refreshAuthUser(user));
      setNotice('Personal profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleResendVerification = async () => {
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await resendVerificationEmail(user);
      setNotice('Verification email sent. Open the link in your inbox, then click Refresh status.');
    } catch (err) {
      setError(mapAuthError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleRefreshStatus = async () => {
    setSaving(true);
    try {
      const updated = await refreshAuthUser(user);
      onUserUpdated(updated);
      setNotice(updated.emailVerified ? 'Email verified!' : 'Still unverified. Check your inbox.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await changeUserPassword(user, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setNotice('Password updated securely.');
    } catch (err) {
      setError(mapAuthError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-950 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to My SokoStyle
      </button>

      <div>
        <p className="text-xs font-medium text-[#0f766e]">Personal identity &amp; security</p>
        <h1 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">
          Account Settings
        </h1>
        <p className="text-xs text-neutral-500 mt-1 font-mono">
          Internal ID: {user.uid}
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {/* Identity & Verification Summary */}
      <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#0f766e]" />
          <h2 className="font-display text-sm font-semibold text-neutral-950">Sign-in identity</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <span className="text-neutral-500 block">Sign-in methods</span>
            <span className="font-medium text-neutral-900">{providers.join(' · ')}</span>
          </div>
          <div>
            <span className="text-neutral-500 block">Email verification</span>
            <span className={`font-medium ${user.emailVerified ? 'text-[#0f766e]' : 'text-amber-700'}`}>
              {phoneAlias
                ? 'Phone-only login handle'
                : user.emailVerified
                  ? 'Verified'
                  : 'Pending verification'}
            </span>
          </div>
        </div>
        {!phoneAlias && !user.emailVerified && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-100">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleResendVerification()}
              className="px-3 py-1.5 text-xs font-medium text-white bg-[#0f766e] rounded-lg cursor-pointer"
            >
              Resend verification email
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleRefreshStatus()}
              className="px-3 py-1.5 text-xs font-medium text-neutral-700 border border-neutral-300 rounded-lg cursor-pointer"
            >
              Refresh status
            </button>
          </div>
        )}
      </div>

      {/* Personal Profile */}
      <form
        onSubmit={(e) => void handleSaveProfile(e)}
        className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4"
      >
        <h2 className="font-display text-sm font-semibold text-neutral-950">Personal details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-neutral-700">Full name</span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-neutral-700">Phone number</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+250 788 123 456"
              className="mt-1 w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 text-xs font-semibold text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
        >
          Save profile
        </button>
      </form>

      {/* Change Password */}
      {hasPasswordProvider && (
        <form
          onSubmit={(e) => void handleChangePassword(e)}
          className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-neutral-600" />
            <h2 className="font-display text-sm font-semibold text-neutral-950">Change password</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-neutral-700">Current password</span>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-neutral-700">New password</span>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 8 characters"
                className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] disabled:opacity-50 cursor-pointer"
          >
            Update password
          </button>
        </form>
      )}
    </div>
  );
}
