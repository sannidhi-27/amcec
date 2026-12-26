import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Navbar } from './components/ui/Navbar';
import { Footer } from './components/ui/Footer';
import { CommandPalette } from './components/ui/CommandPalette';
import { VoiceNavigationControl } from './features/voice/VoiceNavigationControl';
import { QrScannerModal } from './features/qr/QrScannerModal';
import { RoomSignScannerModal } from './features/ocr/RoomSignScannerModal';
import { LandingPage } from './pages/LandingPage';
import { AuthGatewayPage } from './pages/AuthGatewayPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExplorerPage } from './pages/ExplorerPage';
import { CampusMapPage } from './pages/CampusMapPage';
import { SearchPage } from './pages/SearchPage';
import { FloorsPage } from './pages/FloorsPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { RoomDetailsPage } from './pages/RoomDetailsPage';
import { NavigatePage } from './pages/NavigatePage';
import { EmergencyPage } from './pages/EmergencyPage';
import { StudentLoginPage } from './pages/StudentLoginPage';
import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { TeacherLoginPage } from './pages/TeacherLoginPage';
import { FacultyDashboardPage } from './pages/TeacherDashboardPage';
import { VisitorPage } from './pages/VisitorPage';
import { VisitorDashboardPage } from './pages/VisitorDashboardPage';
import { ExploreCameraPage } from './pages/ExploreCameraPage';
import { VirtualTourPage } from './pages/VirtualTourPage';
import { QrCheckpointsPage } from './pages/QrCheckpointsPage';
import { CheckpointLandingPage } from './pages/CheckpointLandingPage';
import { AuthGuard, getDashboardPathForRole } from './components/auth/AuthGuard';
import { useAuthStore } from './store/useAuthStore';
import { QrCode, Camera, Loader2 } from 'lucide-react';

const RootEntryRoute: React.FC = () => {
  const { user, isAuthenticated, authReady } = useAuthStore();

  if (!authReady) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 text-slate-300">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
        <p className="text-xs font-mono uppercase tracking-wider text-slate-400">
          Initializing AMC Wayfinder...
        </p>
      </div>
    );
  }

  if (isAuthenticated && user && user.status !== 'suspended') {
    return <Navigate to={getDashboardPathForRole(user.role)} replace />;
  }

  return <AuthGatewayPage />;
};

export default function App() {
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [signModalOpen, setSignModalOpen] = useState(false);

  useEffect(() => {
    const unsub = useAuthStore.getState().initAuth();
    return () => {
      if (typeof unsub === 'function') unsub();
    };
  }, []);

  return (
    <HashRouter>
      <div className="min-h-screen flex flex-col bg-navy-900 text-slate-100 font-sans selection:bg-cyan/30 selection:text-cyan-200">
        <Navbar />

        {/* Global Floating Utility Buttons (QR Code Scan & Sign OCR) */}
        <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2 pointer-events-none print:hidden">
          <button
            onClick={() => setQrModalOpen(true)}
            className="pointer-events-auto p-3 rounded-2xl bg-navy-950/90 text-cyan border border-cyan/40 hover:border-cyan shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center gap-2 group backdrop-blur-md"
            title="Scan Door QR Code"
          >
            <QrCode className="w-5 h-5 text-cyan group-hover:rotate-12 transition-transform" />
            <span className="text-xs font-mono font-bold hidden sm:inline">Scan QR</span>
          </button>

          <button
            onClick={() => setSignModalOpen(true)}
            className="pointer-events-auto p-3 rounded-2xl bg-navy-950/90 text-cyan border border-cyan/40 hover:border-cyan shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center gap-2 group backdrop-blur-md"
            title="OCR Room Sign Scanner"
          >
            <Camera className="w-5 h-5 text-cyan group-hover:scale-110 transition-transform" />
            <span className="text-xs font-mono font-bold hidden sm:inline">Read Sign</span>
          </button>
        </div>

        {/* Main Content Router */}
        <main className="flex-1">
          <Routes>
            {/* First screen: Auth & Registration gateway when signed out, role dashboard when authenticated */}
            <Route path="/" element={<RootEntryRoute />} />
            <Route path="/auth" element={<AuthGatewayPage />} />
            <Route path="/student/login" element={<StudentLoginPage />} />
            <Route path="/faculty/login" element={<TeacherLoginPage />} />
            <Route path="/teacher/login" element={<TeacherLoginPage />} />
            <Route path="/visitor" element={<VisitorPage />} />

            {/* QR cold-open hash routes (validate checkpoint & enforce sign-in before navigation) */}
            <Route path="/checkpoint/:checkpointId" element={<CheckpointLandingPage />} />
            <Route path="/qr/:nodeId" element={<CheckpointLandingPage />} />

            {/* Protected Campus Hub & Navigation Routes */}
            <Route
              path="/home"
              element={
                <AuthGuard>
                  <LandingPage />
                </AuthGuard>
              }
            />
            <Route
              path="/campus"
              element={
                <AuthGuard>
                  <CampusMapPage />
                </AuthGuard>
              }
            />
            <Route
              path="/dashboard"
              element={
                <AuthGuard>
                  <DashboardPage />
                </AuthGuard>
              }
            />
            <Route
              path="/explorer"
              element={
                <AuthGuard>
                  <ExplorerPage />
                </AuthGuard>
              }
            />
            <Route
              path="/indoor"
              element={
                <AuthGuard>
                  <ExplorerPage />
                </AuthGuard>
              }
            />
            <Route
              path="/search"
              element={
                <AuthGuard>
                  <SearchPage />
                </AuthGuard>
              }
            />
            <Route
              path="/floors"
              element={
                <AuthGuard>
                  <FloorsPage />
                </AuthGuard>
              }
            />
            <Route
              path="/departments"
              element={
                <AuthGuard>
                  <DepartmentsPage />
                </AuthGuard>
              }
            />
            <Route
              path="/rooms/:number"
              element={
                <AuthGuard>
                  <RoomDetailsPage />
                </AuthGuard>
              }
            />
            <Route
              path="/navigate"
              element={
                <AuthGuard>
                  <NavigatePage />
                </AuthGuard>
              }
            />
            <Route
              path="/camera-explore"
              element={
                <AuthGuard>
                  <ExploreCameraPage />
                </AuthGuard>
              }
            />
            <Route
              path="/tour"
              element={
                <AuthGuard>
                  <VirtualTourPage />
                </AuthGuard>
              }
            />
            <Route
              path="/qr"
              element={
                <AuthGuard>
                  <QrCheckpointsPage />
                </AuthGuard>
              }
            />
            <Route path="/emergency" element={<EmergencyPage />} />

            {/* Role-Isolated Dashboards */}
            <Route
              path="/student/dashboard"
              element={
                <AuthGuard allowedRoles={['student']}>
                  <StudentDashboardPage />
                </AuthGuard>
              }
            />
            <Route
              path="/faculty/dashboard"
              element={
                <AuthGuard allowedRoles={['faculty', 'teacher']}>
                  <FacultyDashboardPage />
                </AuthGuard>
              }
            />
            <Route
              path="/teacher/dashboard"
              element={
                <AuthGuard allowedRoles={['faculty', 'teacher']}>
                  <FacultyDashboardPage />
                </AuthGuard>
              }
            />
            <Route
              path="/visitor/dashboard"
              element={
                <AuthGuard allowedRoles={['visitor']}>
                  <VisitorDashboardPage />
                </AuthGuard>
              }
            />

            {/* Catch-all: never expose /admin inside User Portal */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <Footer />

        {/* Global Command Palette (Ctrl/Cmd+K) */}
        <CommandPalette />

        {/* Voice Navigation Speech Synthesis & Voice Command Control */}
        <VoiceNavigationControl />

        {/* QR Scanner Modal */}
        <QrScannerModal
          isOpen={qrModalOpen}
          onClose={() => setQrModalOpen(false)}
        />

        {/* Room Sign OCR Scanner Modal */}
        <RoomSignScannerModal
          isOpen={signModalOpen}
          onClose={() => setSignModalOpen(false)}
        />
      </div>
    </HashRouter>
  );
}
