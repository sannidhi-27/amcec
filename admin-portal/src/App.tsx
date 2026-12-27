import { useState, useEffect, useMemo } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  ShieldAlert,
  LayoutDashboard,
  Users,
  Activity,
  UserCheck,
  BarChart3,
  QrCode,
  LogOut,
  RefreshCw,
  Search,
  Download,
  UserX,
  UserPlus,
  Eye,
  X,
  Menu,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { auth, isFirebaseConfigured } from './lib/firebase';
import {
  AdminProfile,
  AdminLoginEventRow,
  AdminNavRow,
  AdminQrScanRow,
  LiveUserJourneyRow,
  verifyAdminRecord,
  fetchAllAdminDashboardData,
  updateUserStatusOrRole,
  adminSignOut,
} from './services/adminFirestore';
import { AdminQrCheckpoint } from './data/defaultCheckpoints';
import { ExportableUserRecord, buildUsersCsv } from './utils/adminCsv';
import { AdminLogin } from './components/AdminLogin';
import { QrManagerSection } from './components/QrManagerSection';
import { LiveLocationBoard } from './components/LiveLocationBoard';

type AdminTab = 'overview' | 'users' | 'logins' | 'visitors' | 'analytics' | 'qr';

export default function App() {
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [users, setUsers] = useState<ExportableUserRecord[]>([]);
  const [loginEvents, setLoginEvents] = useState<AdminLoginEventRow[]>([]);
  const [qrScans, setQrScans] = useState<AdminQrScanRow[]>([]);
  const [navHistory, setNavHistory] = useState<AdminNavRow[]>([]);
  const [liveJourneys, setLiveJourneys] = useState<LiveUserJourneyRow[]>([]);
  const [checkpoints, setCheckpoints] = useState<AdminQrCheckpoint[]>([]);
  const [journeySearch, setJourneySearch] = useState('');
  const [journeyRoleFilter, setJourneyRoleFilter] = useState<'all' | 'student' | 'faculty' | 'visitor'>('all');

  // User Table Filters
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'faculty' | 'visitor'>('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [selectedUser, setSelectedUser] = useState<ExportableUserRecord | null>(null);

  // Login Activity Filters
  const [loginWindow, setLoginWindow] = useState<'today' | '7d' | '30d' | 'custom'>('7d');
  const [loginStatusFilter, setLoginStatusFilter] = useState<'all' | 'success' | 'failed'>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  // Visitor Search
  const [visitorSearch, setVisitorSearch] = useState('');

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthChecked(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setAdminProfile(null);
        setAuthChecked(true);
        return;
      }
      const verified = await verifyAdminRecord(fbUser.uid);
      if (!verified) {
        await adminSignOut();
        setAdminProfile(null);
      } else {
        setAdminProfile(verified);
      }
      setAuthChecked(true);
    });
    return () => unsub();
  }, []);

  const refreshAll = async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const payload = await fetchAllAdminDashboardData();
      setUsers(payload.users);
      setLoginEvents(payload.loginEvents);
      setQrScans(payload.qrScans);
      setNavHistory(payload.navHistory);
      setLiveJourneys(payload.liveJourneys);
      setCheckpoints(payload.checkpoints);
    } catch (err: unknown) {
      setDataError((err as { message?: string })?.message || 'Failed to read Firestore data.');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (adminProfile) {
      refreshAll();
    }
  }, [adminProfile]);

  const filteredJourneys = useMemo(() => {
    const q = journeySearch.trim().toLowerCase();
    return liveJourneys
      .filter((j) => (journeyRoleFilter === 'all' ? true : j.role === journeyRoleFilter))
      .filter((j) => {
        if (!q) return true;
        return (
          j.fullName.toLowerCase().includes(q) ||
          j.email.toLowerCase().includes(q) ||
          j.officialId.toLowerCase().includes(q) ||
          j.departmentOrVisit.toLowerCase().includes(q) ||
          (j.currentDestination || '').toLowerCase().includes(q) ||
          (j.latestCheckpointLabel || '').toLowerCase().includes(q)
        );
      });
  }, [liveJourneys, journeySearch, journeyRoleFilter]);

  const departments = useMemo(() => {
    const set = new Set<string>();
    users.forEach((u) => {
      if (u.department) set.add(u.department);
    });
    return Array.from(set).sort();
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users
      .filter((u) => (roleFilter === 'all' ? true : u.role === roleFilter))
      .filter((u) => (deptFilter === 'all' ? true : u.department === deptFilter))
      .filter((u) => {
        if (!q) return true;
        return (
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.usn || '').toLowerCase().includes(q) ||
          (u.facultyId || '').toLowerCase().includes(q) ||
          (u.department || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        sortOrder === 'newest' ? b.createdAtMs - a.createdAtMs : a.createdAtMs - b.createdAtMs
      );
  }, [users, userSearch, roleFilter, deptFilter, sortOrder]);

  const filteredLogins = useMemo(() => {
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return loginEvents
      .filter((ev) => (loginStatusFilter === 'all' ? true : ev.status === loginStatusFilter))
      .filter((ev) => {
        if (loginWindow === 'today') return ev.createdAtMs >= startOfToday.getTime();
        if (loginWindow === '7d') return ev.createdAtMs >= now - 7 * 86400 * 1000;
        if (loginWindow === '30d') return ev.createdAtMs >= now - 30 * 86400 * 1000;
        if (loginWindow === 'custom') {
          const fromMs = customFrom ? new Date(customFrom).getTime() : 0;
          const toMs = customTo ? new Date(customTo).getTime() + 86400 * 1000 : Number.MAX_SAFE_INTEGER;
          return ev.createdAtMs >= fromMs && ev.createdAtMs <= toMs;
        }
        return true;
      });
  }, [loginEvents, loginWindow, loginStatusFilter, customFrom, customTo]);

  const visitorUsers = useMemo(() => {
    const q = visitorSearch.trim().toLowerCase();
    return users
      .filter((u) => u.role === 'visitor')
      .filter((u) => {
        if (!q) return true;
        return (
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.purpose || '').toLowerCase().includes(q) ||
          (u.departmentOrPerson || '').toLowerCase().includes(q)
        );
      });
  }, [users, visitorSearch]);

  // Genuine Analytics derived strictly from Firestore records
  const stats = useMemo(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 86400 * 1000;
    const students = users.filter((u) => u.role === 'student').length;
    const faculty = users.filter((u) => u.role === 'faculty').length;
    const visitors = users.filter((u) => u.role === 'visitor').length;
    const activeAccounts = users.filter((u) => u.status === 'active').length;
    const newReg7d = users.filter((u) => u.createdAtMs >= weekAgo).length;
    return {
      totalUsers: users.length,
      students,
      faculty,
      visitors,
      activeAccounts,
      newReg7d,
      totalLogins: loginEvents.length,
      totalQrScans: qrScans.length,
      totalRoutes: navHistory.length,
    };
  }, [users, loginEvents, qrScans, navHistory]);

  const topDestinationsChart = useMemo(() => {
    const counts = new Map<string, number>();
    navHistory.forEach((n) => {
      const label = n.destinationName || n.destinationRoomId;
      counts.set(label, (counts.get(label) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, visits]) => ({ name: name.slice(0, 20), visits }))
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 8);
  }, [navHistory]);

  const roleChartData = useMemo(
    () => [
      { category: 'Students', count: stats.students },
      { category: 'Faculty', count: stats.faculty },
      { category: 'Visitors', count: stats.visitors },
    ],
    [stats]
  );

  const handleToggleUserStatus = async (u: ExportableUserRecord) => {
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    await updateUserStatusOrRole(u.uid, { status: nextStatus });
    setUsers((prev) => prev.map((row) => (row.uid === u.uid ? { ...row, status: nextStatus } : row)));
    if (selectedUser?.uid === u.uid) {
      setSelectedUser({ ...selectedUser, status: nextStatus });
    }
  };

  const handleExportCsv = (rows: ExportableUserRecord[], filename: string) => {
    const csv = buildUsersCsv(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#0B173D] flex items-center justify-center text-white text-xs font-mono">
        Verifying Administrator Session...
      </div>
    );
  }

  if (!adminProfile) {
    return <AdminLogin onAdminVerified={(p) => setAdminProfile(p)} />;
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: any }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'User Management', icon: Users },
    { id: 'logins', label: 'Login Monitoring', icon: Activity },
    { id: 'visitors', label: 'Visitors', icon: UserCheck },
    { id: 'analytics', label: 'Campus Analytics', icon: BarChart3 },
    { id: 'qr', label: 'QR Checkpoints', icon: QrCode },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar (Enterprise Admin Console) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0B173D] text-white flex flex-col justify-between transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="p-5 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-cyan-300">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <div className="font-extrabold text-sm tracking-tight">AMC WAYFINDER</div>
                <div className="text-[10px] font-mono text-cyan-300 uppercase">Admin Console</div>
              </div>
            </div>
            <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-300">
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                    active ? 'bg-indigo-600 text-white shadow' : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="text-xs">
            <div className="font-bold text-white truncate">{adminProfile.displayName}</div>
            <div className="text-[10px] font-mono text-slate-400 truncate">{adminProfile.email}</div>
          </div>
          <button
            onClick={adminSignOut}
            className="w-full py-2 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-xs font-bold flex items-center justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Panel */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-lg font-extrabold text-[#0B173D]">
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
              <div className="text-[11px] font-mono text-slate-500">
                Real-Time Firestore Governance • Zero Passwords/Tokens Stored
              </div>
            </div>
          </div>

          <button
            onClick={refreshAll}
            disabled={loadingData}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 border border-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span>Refresh Data</span>
          </button>
        </header>

        <main className="p-4 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {dataError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              {dataError}
            </div>
          )}

          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Total Registered Users', value: stats.totalUsers },
                  { label: 'Students / Faculty', value: `${stats.students} / ${stats.faculty}` },
                  { label: 'Visitors Logged', value: stats.visitors },
                  { label: 'Active Accounts', value: stats.activeAccounts },
                  { label: 'New Users (7 Days)', value: stats.newReg7d },
                  { label: 'Login Events', value: stats.totalLogins },
                  { label: 'QR Code Scans', value: stats.totalQrScans },
                  { label: 'Indoor Routes Calculated', value: stats.totalRoutes },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                    <div className="text-[11px] font-mono font-bold text-slate-500 uppercase">
                      {kpi.label}
                    </div>
                    <div className="text-2xl font-extrabold text-[#0B173D] mt-1">{kpi.value}</div>
                  </div>
                ))}
              </div>

              {/* VISUAL 7-FLOOR & CAMPUS LOCATION BOARD */}
              <LiveLocationBoard journeys={filteredJourneys} />

              {/* LIVE WEBSITE 1 ACTIVITY TRACKER: WHO LOGGED IN & WHERE THEY ARE GOING */}
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-bold text-sm text-[#0B173D]">
                      Website 1 Live User Activity — Who Logged In &amp; Where They Are Going
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Real official names, IDs, login times, latest QR checkpoints, and active room/floor destinations synced from AMC Wayfinder User Portal.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <input
                      type="text"
                      value={journeySearch}
                      onChange={(e) => setJourneySearch(e.target.value)}
                      placeholder="Filter name, USN, room..."
                      className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs"
                    />
                    <select
                      value={journeyRoleFilter}
                      onChange={(e) => setJourneyRoleFilter(e.target.value as typeof journeyRoleFilter)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-xs"
                    >
                      <option value="all">All Users</option>
                      <option value="student">Students</option>
                      <option value="faculty">Faculty</option>
                      <option value="visitor">Visitors</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 font-mono text-slate-500">
                        <th className="py-2 px-2">Official User Name</th>
                        <th className="py-2 px-2">Role &amp; USN / ID</th>
                        <th className="py-2 px-2">Last Login</th>
                        <th className="py-2 px-2">Latest QR Location</th>
                        <th className="py-2 px-2">Where They Are Going (Origin → Destination)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredJourneys.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-slate-500">
                            No logged-in users or active navigation routes recorded in Firestore yet.
                          </td>
                        </tr>
                      ) : (
                        filteredJourneys.map((j) => (
                          <tr key={j.uid} className="hover:bg-slate-50">
                            <td className="py-2.5 px-2">
                              <div className="font-bold text-[#0B173D]">{j.fullName}</div>
                              <div className="font-mono text-[11px] text-slate-500">{j.email}</div>
                            </td>
                            <td className="py-2.5 px-2">
                              <div className="font-mono font-bold uppercase text-indigo-700">{j.role} • {j.officialId}</div>
                              <div className="text-[11px] text-slate-600 truncate max-w-[190px]">{j.departmentOrVisit}</div>
                            </td>
                            <td className="py-2.5 px-2 font-mono text-[11px]">
                              {j.lastLoginAtMs ? new Date(j.lastLoginAtMs).toLocaleString() : '—'}
                            </td>
                            <td className="py-2.5 px-2">
                              {j.latestCheckpointLabel ? (
                                <div>
                                  <div className="font-semibold text-violet-800">{j.latestCheckpointLabel}</div>
                                  <div className="font-mono text-[10px] text-slate-500">
                                    Floor {j.latestCheckpointFloor === 0 ? 'Ground' : j.latestCheckpointFloor}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-slate-400">No QR scan yet</span>
                              )}
                            </td>
                            <td className="py-2.5 px-2">
                              {j.currentDestination ? (
                                <div>
                                  <div className="font-bold text-emerald-800">
                                    {j.currentOrigin || 'Campus'} → {j.currentDestination}
                                  </div>
                                  <div className="font-mono text-[10px] text-slate-500">
                                    Floors {j.routeFloors} • {j.routeDistanceM}m • {j.navUpdatedAtMs ? new Date(j.navUpdatedAtMs).toLocaleTimeString() : ''}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-slate-400">Browsing dashboard</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                  <h3 className="font-bold text-sm text-[#0B173D] mb-4">Registered Users by Category</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={roleChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#4F46E5" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                  <h3 className="font-bold text-sm text-[#0B173D] mb-4">Most Navigated Destinations</h3>
                  {topDestinationsChart.length === 0 ? (
                    <div className="h-64 flex items-center justify-center text-xs text-slate-500">
                      No navigation routes recorded in Firestore yet.
                    </div>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={topDestinationsChart} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                          <YAxis type="category" dataKey="name" width={125} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="visits" fill="#0B173D" radius={[0, 8, 8, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* USER MANAGEMENT TAB */}
          {tab === 'users' && (
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, USN, Faculty ID, department..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-300"
                  >
                    <option value="all">All Roles</option>
                    <option value="student">Students</option>
                    <option value="faculty">Faculty</option>
                    <option value="visitor">Visitors</option>
                  </select>

                  <select
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 max-w-[180px]"
                  >
                    <option value="all">All Departments</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>

                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-300"
                  >
                    <option value="newest">Newest Registered</option>
                    <option value="oldest">Oldest Registered</option>
                  </select>

                  <button
                    onClick={() => handleExportCsv(filteredUsers, 'amc-wayfinder-users.csv')}
                    className="px-3.5 py-2 rounded-xl bg-[#0B173D] text-white font-bold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> CSV
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 font-mono text-slate-500">
                      <th className="py-2.5 px-2">Name &amp; Email</th>
                      <th className="py-2.5 px-2">Role</th>
                      <th className="py-2.5 px-2">USN / Faculty ID</th>
                      <th className="py-2.5 px-2">Department / Visit</th>
                      <th className="py-2.5 px-2">Registered</th>
                      <th className="py-2.5 px-2">Status</th>
                      <th className="py-2.5 px-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500">
                          No matching user accounts recorded in Firestore.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => (
                        <tr key={u.uid} className="hover:bg-slate-50">
                          <td className="py-2.5 px-2">
                            <div className="font-bold text-[#0B173D]">{u.fullName}</div>
                            <div className="font-mono text-[11px] text-slate-500">{u.email}</div>
                          </td>
                          <td className="py-2.5 px-2 font-mono uppercase">{u.role}</td>
                          <td className="py-2.5 px-2 font-mono">{u.usn || u.facultyId || '—'}</td>
                          <td className="py-2.5 px-2">{u.department || u.departmentOrPerson || '—'}</td>
                          <td className="py-2.5 px-2 font-mono text-[11px]">
                            {u.createdAtMs ? new Date(u.createdAtMs).toLocaleDateString() : '—'}
                          </td>
                          <td className="py-2.5 px-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                                u.status === 'active'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {u.status.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-right space-x-1">
                            <button
                              onClick={() => setSelectedUser(u)}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100"
                              title="View User Profile"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-700" />
                            </button>
                            <button
                              onClick={() => handleToggleUserStatus(u)}
                              className={`p-1.5 rounded-lg border ${
                                u.status === 'active'
                                  ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                  : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                              }`}
                              title={u.status === 'active' ? 'Suspend Account' : 'Reactivate Account'}
                            >
                              {u.status === 'active' ? (
                                <UserX className="w-3.5 h-3.5" />
                              ) : (
                                <UserPlus className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* LOGIN MONITORING TAB */}
          {tab === 'logins' && (
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {(['today', '7d', '30d', 'custom'] as const).map((w) => (
                    <button
                      key={w}
                      onClick={() => setLoginWindow(w)}
                      className={`px-3 py-1.5 rounded-lg font-mono font-bold ${
                        loginWindow === w ? 'bg-[#0B173D] text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {w === 'today' ? 'Today' : w === '7d' ? 'Last 7 Days' : w === '30d' ? 'Last 30 Days' : 'Custom Range'}
                    </button>
                  ))}
                </div>

                <select
                  value={loginStatusFilter}
                  onChange={(e) => setLoginStatusFilter(e.target.value as typeof loginStatusFilter)}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-300"
                >
                  <option value="all">Success &amp; Failed</option>
                  <option value="success">Successful Only</option>
                  <option value="failed">Failed Attempts Only</option>
                </select>
              </div>

              {loginWindow === 'custom' && (
                <div className="flex flex-wrap gap-3 text-xs">
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300"
                  />
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 font-mono text-slate-500">
                      <th className="py-2 px-2">Official Name &amp; Email</th>
                      <th className="py-2 px-2">Role &amp; ID</th>
                      <th className="py-2 px-2">Result</th>
                      <th className="py-2 px-2">Reason / Details</th>
                      <th className="py-2 px-2">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLogins.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500">
                          No login events match this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredLogins.map((ev) => (
                        <tr key={ev.id}>
                          <td className="py-2 px-2">
                            <div className="font-bold text-[#0B173D]">{ev.fullName || ev.email}</div>
                            <div className="font-mono text-[11px] text-slate-500">{ev.email}</div>
                          </td>
                          <td className="py-2 px-2 font-mono uppercase">
                            {ev.role || ev.portal}{ev.officialId ? ` (${ev.officialId})` : ''}
                          </td>
                          <td className="py-2 px-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                                ev.status === 'success'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {ev.status.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-slate-600">{ev.reason || 'Authenticated'}</td>
                          <td className="py-2 px-2 font-mono text-[11px]">
                            {ev.createdAtMs ? new Date(ev.createdAtMs).toLocaleString() : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VISITORS TAB */}
          {tab === 'visitors' && (
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="text"
                  value={visitorSearch}
                  onChange={(e) => setVisitorSearch(e.target.value)}
                  placeholder="Search visitors by name, purpose, department..."
                  className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs flex-1 min-w-[220px]"
                />
                <button
                  onClick={() => handleExportCsv(visitorUsers, 'amc-visitors.csv')}
                  className="px-3.5 py-2 rounded-xl bg-[#0B173D] text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Export Visitors CSV
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 font-mono text-slate-500">
                      <th className="py-2 px-2">Visitor</th>
                      <th className="py-2 px-2">Mobile</th>
                      <th className="py-2 px-2">Purpose</th>
                      <th className="py-2 px-2">Person / Dept Visited</th>
                      <th className="py-2 px-2">Entry Date</th>
                      <th className="py-2 px-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visitorUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500">
                          No registered visitors recorded yet.
                        </td>
                      </tr>
                    ) : (
                      visitorUsers.map((v) => (
                        <tr key={v.uid}>
                          <td className="py-2 px-2">
                            <div className="font-bold text-[#0B173D]">{v.fullName}</div>
                            <div className="font-mono text-[11px] text-slate-500">{v.email}</div>
                          </td>
                          <td className="py-2 px-2 font-mono">{v.phone || '—'}</td>
                          <td className="py-2 px-2">{v.purpose || '—'}</td>
                          <td className="py-2 px-2">{v.departmentOrPerson || '—'}</td>
                          <td className="py-2 px-2 font-mono text-[11px]">
                            {v.createdAtMs ? new Date(v.createdAtMs).toLocaleString() : '—'}
                          </td>
                          <td className="py-2 px-2 font-mono uppercase">{v.status}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ANALYTICS TAB */}
          {tab === 'analytics' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
                <h3 className="font-bold text-sm text-[#0B173D]">Recent QR Checkpoint Scans ({qrScans.length})</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {qrScans.length === 0 ? (
                    <p className="text-xs text-slate-500">No QR scans logged in Firestore yet.</p>
                  ) : (
                    qrScans.map((s) => (
                      <div key={s.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex justify-between">
                        <div>
                          <div className="font-bold text-[#0B173D]">
                            {s.userName || s.uid} — {s.label}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {s.checkpointId} • {s.role}{s.officialId ? ` (${s.officialId})` : ''}
                          </div>
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {s.createdAtMs ? new Date(s.createdAtMs).toLocaleString() : '—'}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
                <h3 className="font-bold text-sm text-[#0B173D]">Recent Navigation Routes ({navHistory.length})</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {navHistory.length === 0 ? (
                    <p className="text-xs text-slate-500">No navigation activity logged in Firestore yet.</p>
                  ) : (
                    navHistory.map((n) => (
                      <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex justify-between">
                        <div>
                          <div className="font-bold text-[#0B173D]">
                            {n.userName || n.uid} {n.officialId ? `(${n.officialId})` : ''}
                          </div>
                          <div className="font-semibold text-emerald-800">
                            {n.startLabel} → {n.destinationName}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            Floors {n.floorFrom}→{n.floorTo} • {n.distanceM}m
                          </div>
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {n.createdAtMs ? new Date(n.createdAtMs).toLocaleString() : '—'}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* QR MANAGER TAB */}
          {tab === 'qr' && (
            <QrManagerSection
              adminUid={adminProfile.uid}
              checkpoints={checkpoints}
              onCheckpointsChanged={setCheckpoints}
            />
          )}
        </main>
      </div>

      {/* User Details Drawer Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-[#0B173D] text-base">User Profile Record</h3>
              <button onClick={() => setSelectedUser(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div><strong>Name:</strong> {selectedUser.fullName}</div>
              <div><strong>Email:</strong> {selectedUser.email}</div>
              <div><strong>Role:</strong> {selectedUser.role}</div>
              <div><strong>Phone:</strong> {selectedUser.phone || '—'}</div>
              <div><strong>USN / Faculty ID:</strong> {selectedUser.usn || selectedUser.facultyId || '—'}</div>
              <div><strong>Department:</strong> {selectedUser.department || selectedUser.departmentOrPerson || '—'}</div>
              <div><strong>Status:</strong> {selectedUser.status}</div>
              <div><strong>UID:</strong> <code className="font-mono text-[11px]">{selectedUser.uid}</code></div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => handleToggleUserStatus(selectedUser)}
                className="flex-1 py-2.5 rounded-xl bg-[#0B173D] text-white text-xs font-bold"
              >
                {selectedUser.status === 'active' ? 'Suspend Account' : 'Reactivate Account'}
              </button>
              <button
                onClick={() => setSelectedUser(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
