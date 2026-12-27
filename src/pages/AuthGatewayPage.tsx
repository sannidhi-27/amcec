import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import {
  GraduationCap,
  Briefcase,
  UserCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Phone,
  BookOpen,
  Building2,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  KeyRound,
  Compass,
  QrCode,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import {
  isFirebaseConfigured,
  missingFirebaseVars,
  checkFirebaseConnection,
} from '../lib/firebase';
import { PublicUserRole, validatePasswordStrength, validateRegistrationInput } from '../utils/validation';
import { getDashboardPathForRole } from '../components/auth/AuthGuard';
import { CampusQrCard } from '../components/qr/CampusQrCard';

const DEPARTMENTS = [
  'Computer Science & Engineering (CSE)',
  'Information Science & Engineering (ISE)',
  'Electronics & Communication Engineering (ECE)',
  'Artificial Intelligence & Machine Learning (AI&ML)',
  'Mechanical Engineering (MECH)',
  'Civil Engineering',
  'First Year Basic Sciences (Physics / Chemistry)',
  'Admissions, Library & Administration',
  'MCA / MBA / M.Tech',
];

const VISITOR_PURPOSES = [
  'Admission Enquiry',
  'Meeting Faculty / HOD',
  'Parent Visit',
  'Campus Tour & Inspection',
  'Guest Lecture / Seminar / Event',
  'Official Administration / Accounts',
  'Library Visitor Access',
  'Placement / Recruitment',
];

interface AuthGatewayPageProps {
  defaultRole?: PublicUserRole;
  defaultTab?: 'login' | 'register';
}

export const AuthGatewayPage: React.FC<AuthGatewayPageProps> = ({
  defaultRole = 'student',
  defaultTab = 'login',
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const {
    user,
    isAuthenticated,
    isLoading,
    loginWithPassword,
    registerUser,
    sendPasswordReset,
  } = useAuthStore();

  const queryRole = searchParams.get('role') as PublicUserRole | null;
  const queryTab = searchParams.get('mode') === 'register' ? 'register' : defaultTab;
  const initialRole: PublicUserRole =
    queryRole && ['student', 'faculty', 'visitor'].includes(queryRole) ? queryRole : defaultRole;

  const [role, setRole] = useState<PublicUserRole>(initialRole);
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(queryTab);
  const [showPassword, setShowPassword] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [formInfo, setFormInfo] = useState<string | null>(null);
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

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const [resetEmail, setResetEmail] = useState('');

  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [usn, setUsn] = useState('');
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [semester, setSemester] = useState('4th Semester');
  const [facultyId, setFacultyId] = useState('');
  const [designation, setDesignation] = useState('Assistant Professor');
  const [purpose, setPurpose] = useState(VISITOR_PURPOSES[0]);
  const [departmentOrPerson, setDepartmentOrPerson] = useState('Admissions & Reception');
  const [consentAccepted, setConsentAccepted] = useState(false);

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    if (isAuthenticated && user && user.status !== 'suspended') {
      const pendingCp = sessionStorage.getItem('amc_pending_qr_checkpoint');
      if (pendingCp) {
        sessionStorage.removeItem('amc_pending_qr_checkpoint');
        navigate(`/checkpoint/${encodeURIComponent(pendingCp)}`, { replace: true });
        return;
      }
      const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      if (fromPath && fromPath !== '/' && fromPath !== '/auth') {
        navigate(fromPath, { replace: true });
      } else {
        navigate(getDashboardPathForRole(user.role), { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate, location.state]);

  const pwStrength = validatePasswordStrength(regPassword);
  const pendingCheckpointHint =
    typeof window !== 'undefined' ? sessionStorage.getItem('amc_pending_qr_checkpoint') : null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormInfo(null);

    if (!loginEmail.trim() || !loginPassword) {
      setFormError('Enter your registered email address and password.');
      return;
    }

    const res = await loginWithPassword(loginEmail, loginPassword, rememberMe);
    if (!res.success) {
      setFormError(res.error || 'Sign in failed.');
      return;
    }

    if (res.user) {
      const pendingCp = sessionStorage.getItem('amc_pending_qr_checkpoint');
      if (pendingCp) {
        sessionStorage.removeItem('amc_pending_qr_checkpoint');
        navigate(`/checkpoint/${encodeURIComponent(pendingCp)}`, { replace: true });
        return;
      }
      const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(fromPath || getDashboardPathForRole(res.user.role), { replace: true });
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormInfo(null);

    const payload = {
      role,
      fullName,
      email: regEmail,
      password: regPassword,
      confirmPassword,
      phone,
      usn: role === 'student' ? usn : undefined,
      department: role === 'student' || role === 'faculty' ? department : undefined,
      semester: role === 'student' ? semester : undefined,
      facultyId: role === 'faculty' ? facultyId : undefined,
      designation: role === 'faculty' ? designation : undefined,
      purpose: role === 'visitor' ? purpose : undefined,
      departmentOrPerson: role === 'visitor' ? departmentOrPerson : undefined,
      consentAccepted,
    };

    const validation = validateRegistrationInput(payload);
    if (!validation.valid) {
      setFormError(Object.values(validation.errors)[0]);
      return;
    }

    const res = await registerUser(payload);
    if (res.success && res.user) {
      const pendingCp = sessionStorage.getItem('amc_pending_qr_checkpoint');
      if (pendingCp) {
        sessionStorage.removeItem('amc_pending_qr_checkpoint');
        navigate(`/checkpoint/${encodeURIComponent(pendingCp)}`, { replace: true });
        return;
      }
      navigate(getDashboardPathForRole(res.user.role), { replace: true });
    } else {
      setFormError(res.error || 'Could not create account.');
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormInfo(null);
    const res = await sendPasswordReset(resetEmail || loginEmail);
    if (res.success) {
      setFormInfo('Password reset link sent to your inbox. Check spam/junk if needed.');
    } else {
      setFormError(res.error || 'Could not send reset email.');
    }
  };

  const roleConfig: Record<
    PublicUserRole,
    { label: string; badge: string; icon: any }
  > = {
    student: {
      label: 'Student',
      badge: 'USN & SEMESTER ACCESS',
      icon: GraduationCap,
    },
    faculty: {
      label: 'Faculty',
      badge: 'FACULTY ID & OFFICE ACCESS',
      icon: Briefcase,
    },
    visitor: {
      label: 'Visitor',
      badge: 'GUEST WAYFINDING PASS',
      icon: UserCheck,
    },
  };

  return (
    <div className="min-h-screen bg-[#050B1F] text-slate-100 py-8 px-4 lg:px-8">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl overflow-hidden border border-cyan-500/30 bg-navy-950/90 shadow-2xl">
            <div className="relative h-56 sm:h-64 overflow-hidden">
              <img
                src={`${import.meta.env.BASE_URL}amc_aerial.jpg`}
                alt="AMC Engineering College Campus Aerial View"
                className="w-full h-full object-cover object-center"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = './amc_aerial.jpg';
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#050B1F] via-[#050B1F]/45 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-[10px] font-mono mb-2">
                  <Compass className="w-3 h-3 text-cyan-300" />
                  <span>AMC ENGINEERING COLLEGE, BANGALORE</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-heading font-black tracking-tight text-white">
                  AMC WAYFINDER
                </h1>
                <p className="text-xs text-cyan-200 font-medium mt-0.5">
                  Find your way. Every floor. Every room. (Ground to 6th Floor)
                </p>
              </div>
            </div>

            <div className="p-5 space-y-3 text-xs text-slate-300">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Direct account sign-in and instant dashboard access backed by Firebase Authentication and Cloud Firestore. No verification email barrier required.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>
                  Your official name, ID, login timestamps, QR scans, and active indoor destinations sync live to the AMC Administrator Console.
                </span>
              </div>
              <div className="pt-2 flex flex-wrap gap-2">
                <Link
                  to="/campus"
                  className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-[#050B1F] font-bold text-xs flex items-center gap-1.5 shadow"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Open 3D Campus Map</span>
                </Link>
                <Link
                  to="/navigate"
                  className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-xs flex items-center gap-1.5"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>Indoor Navigation (Floors G–6)</span>
                </Link>
              </div>
            </div>
          </div>

          {pendingCheckpointHint && (
            <div className="rounded-2xl p-4 bg-violet-950/70 border border-violet-400/40 text-xs text-violet-100 flex items-start gap-3">
              <QrCode className="w-5 h-5 text-violet-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">QR Checkpoint Pending Sign-In</div>
                <p className="text-violet-200/90 mt-0.5">
                  Sign in or register to unlock guided navigation from checkpoint <span className="font-mono font-bold">{pendingCheckpointHint}</span>.
                </p>
              </div>
            </div>
          )}

          <div className="hidden lg:block">
            <CampusQrCard title="Campus Public Access QR" />
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="bg-white text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-6">
            {connState.status !== 'connected' && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                    <span>
                      {connState.status === 'checking'
                        ? 'Checking Firebase Backend Connection...'
                        : 'Firebase Backend Connection Required'}
                    </span>
                  </div>
                  <p>
                    {missingFirebaseVars.length > 0 ? (
                      <>
                        Missing environment variable(s):{' '}
                        <code className="font-mono font-bold bg-amber-100 px-1.5 py-0.5 rounded">
                          {missingFirebaseVars.join(', ')}
                        </code>
                        . Set them in <code className="font-mono">.env</code> / GitHub Actions Variables (<code className="font-mono">vars.*</code>).
                      </>
                    ) : (
                      connState.reason || 'Connecting to Cloud Firestore...'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={verifyBackend}
                  disabled={connState.status === 'checking'}
                  className="px-3.5 py-2 rounded-xl bg-amber-900 hover:bg-amber-800 text-white font-bold text-xs shrink-0 self-start sm:self-center disabled:opacity-50"
                >
                  {connState.status === 'checking' ? 'Checking...' : 'Retry'}
                </button>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="text-[11px] font-mono font-bold text-blue-700 uppercase tracking-wider">
                  AMC WAYFINDER • USER PORTAL
                </div>
                <h2 className="text-2xl font-heading font-extrabold text-[#0B173D]">
                  {mode === 'login'
                    ? 'Sign In to Your Account'
                    : mode === 'register'
                    ? 'Create Campus Account'
                    : 'Reset Password'}
                </h2>
              </div>

              <div className="flex p-1 rounded-xl bg-slate-100 border border-slate-200 self-start">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setFormError(null);
                    setFormInfo(null);
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                    mode === 'login' ? 'bg-[#0B173D] text-white shadow' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setFormError(null);
                    setFormInfo(null);
                  }}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                    mode === 'register' ? 'bg-[#0B173D] text-white shadow' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Create Account
                </button>
              </div>
            </div>

            {mode !== 'forgot' && (
              <div className="space-y-2">
                <div className="text-[11px] font-mono font-bold text-slate-500 uppercase">
                  Select Account Category
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {(['student', 'faculty', 'visitor'] as PublicUserRole[]).map((r) => {
                    const cfg = roleConfig[r];
                    const Icon = cfg.icon;
                    const active = role === r;
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setRole(r);
                          setFormError(null);
                        }}
                        className={`p-3 rounded-2xl border text-left transition-all ${
                          active
                            ? 'bg-[#0B173D] text-white border-[#0B173D] shadow-md'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
                        }`}
                      >
                        <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-cyan-300' : 'text-blue-700'}`} />
                        <div className="font-heading font-bold text-xs sm:text-sm">{cfg.label}</div>
                        <div className={`text-[9px] font-mono truncate ${active ? 'text-blue-200' : 'text-slate-500'}`}>
                          {cfg.badge}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {formError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            {formInfo && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <span>{formInfo}</span>
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-mono font-bold text-slate-700 block mb-1">
                    REGISTERED EMAIL ADDRESS
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="Enter your email address"
                      className="w-full bg-slate-50 border border-slate-300 focus:border-blue-600 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none"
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
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full bg-slate-50 border border-slate-300 focus:border-blue-600 rounded-xl pl-10 pr-10 py-2.5 text-sm focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    <span>Remember me on this browser</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(loginEmail);
                      setMode('forgot');
                      setFormError(null);
                      setFormInfo(null);
                    }}
                    className="font-semibold text-blue-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || !isFirebaseConfigured}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#0B173D] via-blue-700 to-violet-700 text-white font-heading font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg hover:opacity-95 disabled:opacity-50"
                >
                  <span>{isLoading ? 'Signing in...' : 'Sign In & Open Dashboard'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleResetSubmit} className="space-y-4">
                <div>
                  <label className="text-xs font-mono font-bold text-slate-700 block mb-1">
                    ACCOUNT EMAIL ADDRESS
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="Enter your registered email"
                      className="w-full bg-slate-50 border border-slate-300 focus:border-blue-600 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={isLoading || !isFirebaseConfigured}
                    className="flex-1 py-3 rounded-xl bg-[#0B173D] text-white font-heading font-bold text-xs shadow"
                  >
                    Send Password Reset Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="px-4 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
                  >
                    Back to Login
                  </button>
                </div>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                      OFFICIAL FULL NAME *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Enter official full name"
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                      MOBILE NUMBER *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="10-digit mobile number"
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                    EMAIL ADDRESS *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="Enter your email address"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                {role === 'student' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <div>
                      <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                        VTU USN *
                      </label>
                      <input
                        type="text"
                        required
                        value={usn}
                        onChange={(e) => setUsn(e.target.value.toUpperCase())}
                        placeholder="Enter official USN"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                        DEPARTMENT *
                      </label>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                        SEMESTER *
                      </label>
                      <select
                        value={semester}
                        onChange={(e) => setSemester(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs"
                      >
                        {[
                          '1st Semester',
                          '2nd Semester',
                          '3rd Semester',
                          '4th Semester',
                          '5th Semester',
                          '6th Semester',
                          '7th Semester',
                          '8th Semester',
                        ].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {role === 'faculty' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <div>
                      <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                        FACULTY ID *
                      </label>
                      <input
                        type="text"
                        required
                        value={facultyId}
                        onChange={(e) => setFacultyId(e.target.value.toUpperCase())}
                        placeholder="Enter official Faculty ID"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                        DEPARTMENT *
                      </label>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                        DESIGNATION *
                      </label>
                      <input
                        type="text"
                        required
                        value={designation}
                        onChange={(e) => setDesignation(e.target.value)}
                        placeholder="Professor / HOD / Staff"
                        className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                )}

                {role === 'visitor' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                    <div>
                      <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                        PURPOSE OF VISIT *
                      </label>
                      <select
                        value={purpose}
                        onChange={(e) => setPurpose(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs"
                      >
                        {VISITOR_PURPOSES.map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                        PERSON OR DEPARTMENT TO VISIT *
                      </label>
                      <div className="relative">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={departmentOrPerson}
                          onChange={(e) => setDepartmentOrPerson(e.target.value)}
                          placeholder="e.g. Admissions Office / HOD CSE"
                          className="w-full bg-white border border-slate-300 rounded-xl pl-8 pr-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                      CREATE PASSWORD *
                    </label>
                    <input
                      type="password"
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 8 chars, upper, lower, digit"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
                    />
                    {regPassword && (
                      <div className="mt-1 flex items-center gap-2">
                        <div className="flex-1 h-1 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              pwStrength.score >= 3
                                ? 'bg-emerald-500'
                                : pwStrength.score === 2
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${(pwStrength.score / 4) * 100}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-slate-600">
                          {pwStrength.valid ? 'Strong' : 'Needs upper/lower/digit'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-[11px] font-mono font-bold text-slate-700 block mb-1">
                      CONFIRM PASSWORD *
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-600 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>
                    I understand that my account details, QR checkpoint scans, and selected indoor routes are logged for AMC Engineering College campus security and administration.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={isLoading || !isFirebaseConfigured}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#0B173D] via-blue-700 to-violet-700 text-white font-heading font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg hover:opacity-95 disabled:opacity-50"
                >
                  <span>
                    {isLoading ? 'Creating Account...' : `Register & Open ${roleConfig[role].label} Dashboard`}
                  </span>
                  <BookOpen className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
