import { create } from 'zustand';
import { User } from '../data/types';
import { authService, RegisterUserPayload } from '../services/authService';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  authReady: boolean;
  isLoading: boolean;
  error: string | null;

  initAuth: () => () => void;
  loginWithPassword: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<{ success: boolean; user?: User; error?: string }>;
  registerUser: (
    payload: RegisterUserPayload
  ) => Promise<{ success: boolean; user?: User; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>;
  updateOwnProfile: (updates: {
    fullName?: string;
    phone?: string;
    department?: string;
    semester?: string;
    designation?: string;
    purpose?: string;
    departmentOrPerson?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  clearError: () => void;
}

let activeUnsubscribe: (() => void) | null = null;

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  isAuthenticated: false,
  authReady: false,
  isLoading: false,
  error: null,

  initAuth: () => {
    if (activeUnsubscribe) return activeUnsubscribe;
    const unsub = authService.subscribeAuth((snapshot) => {
      set({
        user: snapshot.user,
        isAuthenticated: Boolean(snapshot.user),
        error: snapshot.error,
        authReady: true,
      });
    });
    activeUnsubscribe = unsub;
    return unsub;
  },

  loginWithPassword: async (email, password, rememberMe = true) => {
    set({ isLoading: true, error: null });
    const res = await authService.loginUser(email, password, rememberMe);
    if (res.success && res.user) {
      set({
        user: res.user,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return { success: true, user: res.user };
    }
    set({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: res.error || 'Authentication failed.',
    });
    return {
      success: false,
      error: res.error,
    };
  },

  registerUser: async (payload) => {
    set({ isLoading: true, error: null });
    const res = await authService.registerUser(payload);
    if (res.success && res.user) {
      set({
        user: res.user,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return { success: true, user: res.user };
    }
    set({ isLoading: false, error: res.error || 'Registration failed.' });
    return { success: false, error: res.error };
  },

  sendPasswordReset: async (email) => {
    set({ isLoading: true, error: null });
    const res = await authService.sendPasswordReset(email);
    set({ isLoading: false, error: res.success ? null : res.error || null });
    return res;
  },

  updateOwnProfile: async (updates) => {
    const current = get().user;
    if (!current) return { success: false, error: 'Sign in required.' };
    const res = await authService.updateOwnProfile(current.id, updates);
    if (res.success) {
      set({
        user: {
          ...current,
          name: updates.fullName !== undefined ? updates.fullName : current.name,
          phone: updates.phone !== undefined ? updates.phone : current.phone,
          department: updates.department !== undefined ? updates.department : current.department,
          semester: updates.semester !== undefined ? updates.semester : current.semester,
          designation: updates.designation !== undefined ? updates.designation : current.designation,
          purpose: updates.purpose !== undefined ? updates.purpose : current.purpose,
          departmentOrPerson:
            updates.departmentOrPerson !== undefined
              ? updates.departmentOrPerson
              : current.departmentOrPerson,
        },
      });
    }
    return res;
  },

  logout: async () => {
    await authService.logout();
    set({
      user: null,
      isAuthenticated: false,
      error: null,
    });
  },

  clearError: () => set({ error: null }),
}));
