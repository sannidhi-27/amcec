import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  UserCircle,
  FileBadge,
  History,
  Bookmark,
  Award,
  Compass,
  Navigation,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';

export type DashboardSectionId =
  | 'dashboard'
  | 'profile'
  | 'details'
  | 'visits'
  | 'saved'
  | 'vtu-marks'
  | 'settings';

interface PersonalDashboardLayoutProps {
  activeSection: DashboardSectionId;
  onSelectSection: (section: DashboardSectionId) => void;
  userName: string;
  userRoleBadge: string;
  userSubtext: string;
  onLogout: () => void;
  showVtuMarks?: boolean;
  children: React.ReactNode;
}

export const PersonalDashboardLayout: React.FC<PersonalDashboardLayoutProps> = ({
  activeSection,
  onSelectSection,
  userName,
  userRoleBadge,
  userSubtext,
  onLogout,
  showVtuMarks = true,
  children,
}) => {
  const navigate = useNavigate();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const sectionItems: Array<{
    id: DashboardSectionId;
    label: string;
    icon: any;
    visible?: boolean;
  }> = [
    { id: 'dashboard', label: 'My Dashboard', icon: LayoutDashboard, visible: true },
    { id: 'profile', label: 'My Profile', icon: UserCircle, visible: true },
    { id: 'details', label: 'My Details', icon: FileBadge, visible: true },
    { id: 'visits', label: 'My Campus Visits', icon: History, visible: true },
    { id: 'saved', label: 'My Saved Destinations', icon: Bookmark, visible: true },
    { id: 'vtu-marks', label: 'VTU Marks', icon: Award, visible: showVtuMarks },
    { id: 'settings', label: 'Settings', icon: Settings, visible: true },
  ];

  const handleSelect = (id: DashboardSectionId) => {
    onSelectSection(id);
    setMobileDrawerOpen(false);
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0B173D] text-white">
      {/* User Card Header */}
      <div className="p-5 border-b border-white/10 space-y-2">
        <span className="inline-block px-2.5 py-0.5 rounded-full bg-violet-500/30 border border-violet-400/40 text-violet-200 text-[10px] font-mono font-bold uppercase">
          {userRoleBadge}
        </span>
        <div className="font-heading font-extrabold text-base truncate">{userName}</div>
        <div className="text-[11px] font-mono text-blue-200 truncate">{userSubtext}</div>
      </div>

      {/* Navigation Links (Exact 10 Sidebar Items) */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {sectionItems
          .filter((item) => item.visible !== false)
          .slice(0, 6)
          .map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-md'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

        <div className="pt-2 pb-1 px-3 text-[10px] font-mono text-blue-300/70 uppercase tracking-wider">
          Campus Tools
        </div>

        {/* 7. Explore AMC Campus */}
        <Link
          to="/campus"
          onClick={() => setMobileDrawerOpen(false)}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white transition-all"
        >
          <Compass className="w-4 h-4 shrink-0 text-cyan-300" />
          <span>Explore AMC Campus</span>
        </Link>

        {/* 8. Indoor Navigation */}
        <Link
          to="/navigate"
          onClick={() => setMobileDrawerOpen(false)}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-white/10 hover:text-white transition-all"
        >
          <Navigation className="w-4 h-4 shrink-0 text-emerald-300" />
          <span>Indoor Navigation</span>
        </Link>

        {/* 9. Settings */}
        <button
          onClick={() => handleSelect('settings')}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
            activeSection === 'settings'
              ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-md'
              : 'text-slate-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Settings</span>
        </button>
      </nav>

      {/* 10. Logout */}
      <div className="p-3 border-t border-white/10">
        <button
          onClick={() => {
            onLogout();
            navigate('/');
          }}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-300 hover:bg-rose-500/20 hover:text-rose-200 transition-all"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-64px)] bg-slate-50 text-slate-900 flex flex-col lg:flex-row relative">
      {/* Mobile Top Bar for Collapsible Drawer */}
      <div className="lg:hidden flex items-center justify-between bg-[#0B173D] text-white px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMobileDrawerOpen(true)}
            className="p-2 rounded-lg bg-white/10 text-white"
            aria-label="Open Dashboard Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div>
            <div className="text-xs font-heading font-bold">{userName}</div>
            <div className="text-[10px] font-mono text-blue-300">{userRoleBadge}</div>
          </div>
        </div>
        <Link
          to="/navigate"
          className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center gap-1"
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>Navigate</span>
        </Link>
      </div>

      {/* Mobile Collapsible Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 h-full shadow-2xl relative z-10">
            <button
              onClick={() => setMobileDrawerOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg bg-white/10 text-white z-20"
            >
              <X className="w-4 h-4" />
            </button>
            <SidebarContent />
          </div>
          <div
            className="flex-1 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileDrawerOpen(false)}
          />
        </div>
      )}

      {/* Permanent Desktop Left Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 min-h-[calc(100vh-64px)]">
        <div className="sticky top-16 h-[calc(100vh-64px)]">
          <SidebarContent />
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl">{children}</div>
    </div>
  );
};
