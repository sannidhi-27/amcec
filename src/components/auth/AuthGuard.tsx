import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { UserRole } from '../../data/types';

interface AuthGuardProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export function getDashboardPathForRole(role: UserRole): string {
  if (role === 'student') return '/student/dashboard';
  if (role === 'faculty' || role === 'teacher') return '/faculty/dashboard';
  if (role === 'visitor') return '/visitor/dashboard';
  return '/auth';
}

export const AuthGuard: React.FC<AuthGuardProps> = ({ children, allowedRoles }) => {
  const { user, isAuthenticated, authReady } = useAuthStore();
  const location = useLocation();

  if (!authReady) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-300">
        <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
        <p className="text-xs font-mono uppercase tracking-wider text-slate-400">
          Verifying AMC Wayfinder session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated || !user || user.status === 'suspended') {
    let loginTarget = '/auth';
    if (location.pathname.startsWith('/student')) {
      loginTarget = '/student/login';
    } else if (location.pathname.startsWith('/faculty') || location.pathname.startsWith('/teacher')) {
      loginTarget = '/faculty/login';
    } else if (location.pathname.startsWith('/visitor')) {
      loginTarget = '/visitor';
    }
    return <Navigate to={loginTarget} state={{ from: location }} replace />;
  }

  if (allowedRoles) {
    const expandedAllowed = new Set<UserRole>(allowedRoles);
    if (expandedAllowed.has('faculty')) expandedAllowed.add('teacher');
    if (expandedAllowed.has('teacher')) expandedAllowed.add('faculty');

    if (!expandedAllowed.has(user.role)) {
      return <Navigate to={getDashboardPathForRole(user.role)} replace />;
    }
  }

  return <>{children}</>;
};
