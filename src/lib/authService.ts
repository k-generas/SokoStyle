import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';

export const PHONE_ALIAS_DOMAIN = 'phone.sokostyle.rw';

/**
 * Normalizes a Rwanda or international phone number into digits-only E.164 (without '+').
 * Examples:
 *   "0788 123 456"     -> "+250788123456"
 *   "+250 788 123 456" -> "+250788123456"
 *   "788123456"        -> "+250788123456"
 */
export function normalizeRwandaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('250') && digits.length === 12) return `+${digits}`;
  if (digits.startsWith('07') && digits.length === 10) return `+250${digits.slice(1)}`;
  if (digits.startsWith('7') && digits.length === 9) return `+250${digits}`;
  if (digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return '';
}

export function isPhoneIdentifier(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) return false;
  return normalizeRwandaPhone(trimmed).length >= 9;
}

export function isPhoneAliasEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.toLowerCase().endsWith(`@${PHONE_ALIAS_DOMAIN}`));
}

export function toPhoneAuthEmail(rawPhone: string): string {
  const normalized = normalizeRwandaPhone(rawPhone);
  const digits = normalized.replace(/\D/g, '');
  return `${digits}@${PHONE_ALIAS_DOMAIN}`;
}

export interface FriendlyAuthError {
  message: string;
  needsConsoleSetup?: boolean;
}

export function mapAuthError(err: unknown): FriendlyAuthError {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  if (code === 'auth/unauthorized-domain') {
    const host =
      typeof window !== 'undefined' && window.location.hostname
        ? window.location.hostname
        : 'this domain';
    return {
      needsConsoleSetup: true,
      message: `Google sign-in is blocked because "${host}" is not yet listed as an authorized domain in Firebase. In Firebase Console → Authentication → Settings → Authorized domains, click "Add domain" and enter ${host}, then try again.`,
    };
  }
  if (code === 'auth/operation-not-allowed') {
    return {
      needsConsoleSetup: true,
      message:
        'Email/Password sign-in is not yet enabled in Firebase Console. Go to Authentication → Sign-in method → enable "Email/Password" (and optionally "Phone" for SMS verification codes), then retry.',
    };
  }
  if (code === 'auth/email-already-in-use') {
    return {
      message:
        'An account with this email or phone number already exists. Try signing in or resetting your password.',
    };
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return {
      message: 'Incorrect email/phone number or password. Check your details and try again.',
    };
  }
  if (code === 'auth/invalid-email') {
    return { message: 'Enter a valid email address or Rwanda phone number (+250 7XX XXX XXX).' };
  }
  if (code === 'auth/weak-password') {
    return { message: 'Choose a stronger password (at least 8 characters).' };
  }
  if (code === 'auth/too-many-requests') {
    return { message: 'Too many attempts. Wait a moment before trying again.' };
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return { message: 'Google sign-in was cancelled.' };
  }
  if (code === 'auth/requires-recent-login') {
    return { message: 'Please confirm your current password and try again.' };
  }
  return {
    message: err instanceof Error ? err.message : 'Authentication failed. Please try again.',
  };
}

export async function signInWithGoogleAuth(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function registerWithCredentials(input: {
  fullName: string;
  email?: string;
  phone: string;
  password: string;
}): Promise<{ user: User; verificationSent: boolean; usedPhoneAlias: boolean }> {
  const name = input.fullName.trim().slice(0, 120);
  if (name.length < 2) {
    throw new Error('Enter your full name (at least 2 characters).');
  }
  const normalizedPhone = normalizeRwandaPhone(input.phone);
  if (!normalizedPhone) {
    throw new Error('Enter a valid phone number (for example +250 788 123 456).');
  }
  if (input.password.length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }

  const trimmedEmail = (input.email ?? '').trim().toLowerCase();
  const usedPhoneAlias = !trimmedEmail;
  const authEmail = usedPhoneAlias ? toPhoneAuthEmail(normalizedPhone) : trimmedEmail;

  const cred = await createUserWithEmailAndPassword(auth, authEmail, input.password);
  await updateProfile(cred.user, { displayName: name });

  // Persist user profile with permanent internal UID, email, and normalized phone
  const path = `users/${cred.user.uid}`;
  try {
    await setDoc(doc(db, 'users', cred.user.uid), {
      uid: cred.user.uid,
      displayName: name,
      email: usedPhoneAlias ? authEmail : trimmedEmail,
      phone: normalizedPhone,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  let verificationSent = false;
  if (!usedPhoneAlias) {
    try {
      await sendEmailVerification(cred.user);
      verificationSent = true;
    } catch {
      verificationSent = false;
    }
  }

  return { user: cred.user, verificationSent, usedPhoneAlias };
}

export async function signInWithCredentials(input: {
  identifier: string;
  password: string;
}): Promise<User> {
  const trimmed = input.identifier.trim();
  if (!trimmed) {
    throw new Error('Enter your email address or phone number.');
  }
  if (!input.password) {
    throw new Error('Enter your password.');
  }
  const authEmail = isPhoneIdentifier(trimmed)
    ? toPhoneAuthEmail(trimmed)
    : trimmed.toLowerCase();

  const cred = await signInWithEmailAndPassword(auth, authEmail, input.password);
  return cred.user;
}

export async function requestPasswordReset(email: string): Promise<void> {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed.includes('@')) {
    throw new Error('Enter the email address attached to your account.');
  }
  await sendPasswordResetEmail(auth, trimmed);
}

export async function resendVerificationEmail(user: User): Promise<void> {
  if (!user.email || isPhoneAliasEmail(user.email)) {
    throw new Error('Add a real email address to receive verification emails.');
  }
  await sendEmailVerification(user);
}

export async function refreshAuthUser(user: User): Promise<User> {
  await reload(user);
  return auth.currentUser ?? user;
}

export async function updateAccountProfile(
  user: User,
  updates: { fullName: string; phone: string },
): Promise<void> {
  const name = updates.fullName.trim().slice(0, 120);
  if (name.length < 2) throw new Error('Full name must be at least 2 characters.');
  const phone = updates.phone.trim() ? normalizeRwandaPhone(updates.phone) : '';
  if (updates.phone.trim() && !phone) {
    throw new Error('Enter a valid phone number (e.g. +250 788 123 456).');
  }

  await updateProfile(user, { displayName: name });
  const ref = doc(db, 'users', user.uid);
  const path = `users/${user.uid}`;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        displayName: name,
        phone,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: user.uid,
        displayName: name,
        email: (user.email ?? 'user@sokostyle.rw').slice(0, 160),
        phone,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function changeUserPassword(
  user: User,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  if (!user.email) throw new Error('No password credential attached to this account.');
  if (newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters.');
  }
  const cred = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, cred);
  await updatePassword(user, newPassword);
}

export function getAuthProviderLabels(user: User): string[] {
  const ids = user.providerData.map((p) => p.providerId);
  const labels: string[] = [];
  if (ids.includes('google.com')) labels.push('Google');
  if (ids.includes('password')) {
    labels.push(isPhoneAliasEmail(user.email) ? 'Phone & Password' : 'Email & Password');
  }
  return labels.length > 0 ? labels : ['SokoStyle Account'];
}
