import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  updateProfile as firebaseUpdateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../lib/firebase';
import { User, UserRole } from '../data/types';
import {
  PublicUserRole,
  validateRegistrationInput,
} from '../utils/validation';
import { logFailedLogin, logSuccessLogin } from './firestoreTelemetry';

export interface RegisterUserPayload {
  role: PublicUserRole;
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone: string;
  usn?: string;
  department?: string;
  semester?: string;
  facultyId?: string;
  designation?: string;
  purpose?: string;
  departmentOrPerson?: string;
  consentAccepted?: boolean;
}

export interface AuthActionResult {
  success: boolean;
  user?: User;
  error?: string;
}

function normalizeFirebaseError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = (err as { message?: string })?.message || 'Authentication error.';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in or reset your password.';
    case 'auth/invalid-email':
      return 'Invalid email address format.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with letters and numbers.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes before trying again.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    default:
      return msg.replace(/^Firebase:\s*/i, '');
  }
}

function mapFirestoreDocToUser(uid: string, fbUser: FirebaseUser, data: Record<string, unknown> | undefined): User {
  const rawRole = String(data?.role || 'student');
  const normalizedRole: UserRole =
    rawRole === 'faculty' || rawRole === 'visitor' || rawRole === 'student'
      ? (rawRole as UserRole)
      : 'student';

  return {
    id: uid,
    email: String(data?.email || fbUser.email || ''),
    name: String(data?.fullName || fbUser.displayName || 'AMC Campus User'),
    role: normalizedRole,
    status: (data?.status as 'active' | 'suspended') || 'active',
    emailVerified: true,
    phone: data?.phone ? String(data.phone) : undefined,
    usn: data?.usn ? String(data.usn) : undefined,
    studentId: data?.usn ? String(data.usn) : undefined,
    facultyId: data?.facultyId ? String(data.facultyId) : undefined,
    employeeId: data?.facultyId ? String(data.facultyId) : undefined,
    designation: data?.designation ? String(data.designation) : undefined,
    department: data?.department ? String(data.department) : undefined,
    semester: data?.semester !== undefined ? String(data.semester) : undefined,
    purpose: data?.purpose ? String(data.purpose) : undefined,
    departmentOrPerson: data?.departmentOrPerson ? String(data.departmentOrPerson) : undefined,
    favouriteRooms: [],
    assignedRooms: [],
  };
}

class FirebaseAuthService {
  public subscribeAuth(
    onChange: (state: {
      user: User | null;
      error: string | null;
    }) => void
  ): () => void {
    if (!isFirebaseConfigured || !auth || !db) {
      onChange({
        user: null,
        error: null,
      });
      return () => {};
    }

    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        onChange({
          user: null,
          error: null,
        });
        return;
      }

      try {
        const userRef = doc(db!, 'users', fbUser.uid);
        const snap = await getDoc(userRef);
        const profile = snap.exists() ? (snap.data() as Record<string, unknown>) : undefined;

        if (profile?.status === 'suspended') {
          await signOut(auth!);
          onChange({
            user: null,
            error: 'Your account has been suspended by the campus administrator.',
          });
          return;
        }

        const mapped = mapFirestoreDocToUser(fbUser.uid, fbUser, profile);
        onChange({
          user: mapped,
          error: null,
        });
      } catch (err) {
        onChange({
          user: null,
          error: normalizeFirebaseError(err),
        });
      }
    });
  }

  public async registerUser(payload: RegisterUserPayload): Promise<AuthActionResult> {
    if (!isFirebaseConfigured || !auth || !db) {
      return {
        success: false,
        error:
          'Firebase Authentication is not connected yet. Configure VITE_FIREBASE_* variables from your Firebase project to enable live accounts.',
      };
    }

    const validation = validateRegistrationInput(payload);
    if (!validation.valid) {
      const firstError = Object.values(validation.errors)[0] || 'Invalid registration fields.';
      return { success: false, error: firstError };
    }

    const emailClean = payload.email.trim().toLowerCase();

    try {
      const cred = await createUserWithEmailAndPassword(auth, emailClean, payload.password);
      await firebaseUpdateProfile(cred.user, { displayName: payload.fullName.trim() });

      const userDoc: Record<string, unknown> = {
        uid: cred.user.uid,
        email: emailClean,
        fullName: payload.fullName.trim().slice(0, 120),
        phone: payload.phone.trim().slice(0, 25),
        role: payload.role,
        status: 'active',
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      };

      if (payload.role === 'student') {
        userDoc.usn = (payload.usn || '').trim().toUpperCase().slice(0, 40);
        userDoc.department = (payload.department || '').trim().slice(0, 100);
        userDoc.semester = (payload.semester || '').trim().slice(0, 30);
      } else if (payload.role === 'faculty') {
        userDoc.facultyId = (payload.facultyId || '').trim().toUpperCase().slice(0, 40);
        userDoc.department = (payload.department || '').trim().slice(0, 100);
        userDoc.designation = (payload.designation || '').trim().slice(0, 100);
      } else if (payload.role === 'visitor') {
        userDoc.purpose = (payload.purpose || '').trim().slice(0, 200);
        userDoc.departmentOrPerson = (payload.departmentOrPerson || '').trim().slice(0, 120);
      }

      await setDoc(doc(db, 'users', cred.user.uid), userDoc);

      const mapped = mapFirestoreDocToUser(cred.user.uid, cred.user, userDoc);
      await logSuccessLogin({
        uid: cred.user.uid,
        email: emailClean,
        role: payload.role,
      });

      return {
        success: true,
        user: mapped,
      };
    } catch (err) {
      return {
        success: false,
        error: normalizeFirebaseError(err),
      };
    }
  }

  public async loginUser(
    email: string,
    password: string,
    rememberMe = true
  ): Promise<AuthActionResult> {
    if (!isFirebaseConfigured || !auth || !db) {
      return {
        success: false,
        error:
          'Firebase Authentication is not connected yet. Configure VITE_FIREBASE_* variables from your Firebase project to sign in.',
      };
    }

    const emailClean = email.trim().toLowerCase();
    if (!emailClean || !password) {
      return { success: false, error: 'Email and password are required.' };
    }

    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
      const cred = await signInWithEmailAndPassword(auth, emailClean, password);

      const userRef = doc(db, 'users', cred.user.uid);
      const snap = await getDoc(userRef);

      if (!snap.exists()) {
        await logFailedLogin(emailClean, 'user', 'User profile missing');
        await signOut(auth);
        return {
          success: false,
          error: 'No student, faculty, or visitor profile exists for this account.',
        };
      }

      const profile = snap.data() as Record<string, unknown>;
      if (profile.status === 'suspended') {
        await logFailedLogin(emailClean, 'user', 'Account suspended');
        await signOut(auth);
        return {
          success: false,
          error: 'Account suspended by administrator. Please contact the campus office.',
        };
      }

      await updateDoc(userRef, {
        lastLoginAt: serverTimestamp(),
      });

      const mapped = mapFirestoreDocToUser(cred.user.uid, cred.user, profile);
      await logSuccessLogin({
        uid: cred.user.uid,
        email: emailClean,
        role: (mapped.role === 'teacher' ? 'faculty' : mapped.role) as
          | 'student'
          | 'faculty'
          | 'visitor'
          | 'admin',
      });

      return {
        success: true,
        user: mapped,
      };
    } catch (err) {
      const msg = normalizeFirebaseError(err);
      await logFailedLogin(emailClean, 'user', msg);
      return {
        success: false,
        error: msg,
      };
    }
  }

  public async sendPasswordReset(email: string): Promise<{ success: boolean; error?: string }> {
    if (!isFirebaseConfigured || !auth) {
      return { success: false, error: 'Firebase Authentication is not configured.' };
    }
    const clean = email.trim().toLowerCase();
    if (!clean) {
      return { success: false, error: 'Enter your registered email address.' };
    }
    try {
      await sendPasswordResetEmail(auth, clean);
      return { success: true };
    } catch (err) {
      return { success: false, error: normalizeFirebaseError(err) };
    }
  }

  public async updateOwnProfile(
    uid: string,
    updates: {
      fullName?: string;
      phone?: string;
      department?: string;
      semester?: string;
      designation?: string;
      purpose?: string;
      departmentOrPerson?: string;
    }
  ): Promise<{ success: boolean; error?: string }> {
    if (!isFirebaseConfigured || !db || !auth?.currentUser || auth.currentUser.uid !== uid) {
      return { success: false, error: 'Not authorized to update profile.' };
    }
    try {
      const payload: Record<string, unknown> = {};
      if (updates.fullName !== undefined) payload.fullName = updates.fullName.trim().slice(0, 120);
      if (updates.phone !== undefined) payload.phone = updates.phone.trim().slice(0, 25);
      if (updates.department !== undefined) payload.department = updates.department.trim().slice(0, 100);
      if (updates.semester !== undefined) payload.semester = updates.semester.trim().slice(0, 30);
      if (updates.designation !== undefined) payload.designation = updates.designation.trim().slice(0, 100);
      if (updates.purpose !== undefined) payload.purpose = updates.purpose.trim().slice(0, 200);
      if (updates.departmentOrPerson !== undefined) {
        payload.departmentOrPerson = updates.departmentOrPerson.trim().slice(0, 120);
      }

      if (Object.keys(payload).length > 0) {
        await updateDoc(doc(db, 'users', uid), payload);
      }
      if (updates.fullName) {
        await firebaseUpdateProfile(auth.currentUser, { displayName: updates.fullName.trim() });
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: normalizeFirebaseError(err) };
    }
  }

  public async logout(): Promise<void> {
    if (auth) {
      await signOut(auth);
    }
  }
}

export const authService = new FirebaseAuthService();
