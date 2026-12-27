import React, { useState, useEffect } from 'react';
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
} from 'firebase/auth';
import { ShieldAlert, Mail, Lock, Eye, EyeOff, AlertCircle, CheckCircle2, KeyRound } from 'lucide-react';
import {
  auth,
  isFirebaseConfigured,
  missingFirebaseVars,
  checkFirebaseConnection,
} from '../lib/firebase';
import {
  AdminProfile,
  verifyAdminRecord,
  logAdminLoginSuccess,
  logAdminLoginFailure,
} from '../services/adminFirestore';

interface AdminLoginProps {
  onAdminVerified: (profile: AdminProfile) => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onAdminVerified }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [connState, setConnState] = useState<{
    status: 'checking' | 'connected' | 'error';
    reason?: string;
  }>({ status: 'checking' });

  const verifyBackend = () => {
    setConnState({ status: 'checking' });
    checkFirebaseConnection().then((res) => {
      setConnState(res.ok ? { status: 'connected' } : { status: 'error', reason: res.reason });
    });
  };

  useEffect(() => {
    verifyBackend();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isFirebaseConfigured || !auth) {
      setErrorMsg(
        'Firebase Web Config is not set in admin-portal environment variables (VITE_FIREBASE_*).'
      );
      return;
    }

    const emailClean = email.trim().toLowerCase();
    if (!emailClean || !password) {
      setErrorMsg('Enter administrator email and password.');
      return;
    }

    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, emailClean, password);
      const profile = await verifyAdminRecord(cred.user.uid);
      if (!profile) {
        await logAdminLoginFailure(emailClean, 'Non-admin UID attempted admin portal login');
        await signOut(auth);
        setErrorMsg(
          'Access denied: this account UID is not registered in the backend admins collection.'
        );
        return;
      }

      await logAdminLoginSuccess(cred.user.uid, emailClean);
      onAdminVerified(profile);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const friendly =
        code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found'
          ? 'Incorrect administrator email or password.'
          : (err as { message?: string })?.message || 'Admin login failed.';
      await logAdminLoginFailure(emailClean, friendly);
      setErrorMsg(friendly);
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!auth) {
      setErrorMsg('Firebase is not configured.');
      return;
    }
    const clean = email.trim().toLowerCase();
    if (!clean) {
      setErrorMsg('Enter administrator email to receive a password reset link.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, clean);
      setInfoMsg('Password reset instructions sent to administrator inbox.');
    } catch (err: unknown) {
      setErrorMsg((err as { message?: string })?.message || 'Could not send reset email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B173D] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-7 sm:p-8 shadow-2xl border border-slate-200 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-[#0B173D] text-white flex items-center justify-center mx-auto shadow-lg">
            <ShieldAlert className="w-7 h-7 text-cyan-300" />
          </div>
          <div className="text-[11px] font-mono font-bold text-indigo-700 uppercase tracking-wider">
            AMC WAYFINDER • RESTRICTED ADMIN WEBSITE
          </div>
          <h1 className="text-2xl font-extrabold text-[#0B173D]">
            Administrator Sign In
          </h1>
          <p className="text-xs text-slate-600">
            Authorized Sannidhi &amp; Campus System Administrators only. Access is enforced by Cloud Firestore <code className="font-mono">admins/{'{uid}'}</code> rules.
          </p>
        </div>

        {connState.status !== 'connected' && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="font-bold">
                {connState.status === 'checking'
                  ? 'Checking Firebase connection...'
                  : 'Firebase Backend Connection Required'}
              </div>
              <div className="font-mono font-semibold break-all">
                {missingFirebaseVars.length > 0
                  ? `Missing: ${missingFirebaseVars.join(', ')}`
                  : connState.reason}
              </div>
            </div>
            <button
              type="button"
              onClick={verifyBackend}
              disabled={connState.status === 'checking'}
              className="px-3 py-1.5 rounded-lg bg-amber-900 text-white font-bold text-[11px] shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{infoMsg}</span>
          </div>
        )}

        {forgotMode ? (
          <form onSubmit={handlePasswordReset} className="space-y-4">
            <div>
              <label className="text-xs font-mono font-bold text-slate-700 block mb-1">
                ADMIN EMAIL ADDRESS
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Official administrator email"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 text-sm"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-3 rounded-xl bg-[#0B173D] text-white font-bold text-xs"
              >
                Send Reset Link
              </button>
              <button
                type="button"
                onClick={() => setForgotMode(false)}
                className="px-4 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
              >
                Back
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-xs font-mono font-bold text-slate-700 block mb-1">
                ADMIN EMAIL
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Authorized administrator email"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-mono font-bold text-slate-700 block mb-1">
                PASSWORD
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-10 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setForgotMode(true)}
                className="text-xs font-semibold text-indigo-700 hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading || !isFirebaseConfigured}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#0B173D] via-blue-700 to-indigo-700 text-white font-bold text-sm shadow-lg disabled:opacity-50"
            >
              {loading ? 'Verifying Administrator UID...' : 'Sign In to Admin Console'}
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-500 text-center">
          No self-registration is permitted on the Administrator Portal. Passwords and tokens are never stored in Firestore.
        </div>
      </div>
    </div>
  );
};
