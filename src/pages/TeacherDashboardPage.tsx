import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Briefcase,
  Calendar,
  Navigation,
  Building2,
  DoorOpen,
  Search,
  QrCode,
  Volume2,
  Save,
  Bookmark,
  Trash2,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useNavStore } from '../store/useNavStore';
import { campusDataService } from '../services/campusDataService';
import { fetchUserNavHistory, fetchUserQrScans, NavHistoryRecord, QrScanRecord } from '../services/firestoreTelemetry';
import { roomsList } from '../data/building';
import { PersonalDashboardLayout, DashboardSectionId } from '../components/dashboard/PersonalDashboardLayout';
import { VOICE_LANGUAGES } from '../lib/voice/translations';

const SAVED_FACULTY_KEY = 'amc_wayfinder_faculty_saved_v1';

export const TeacherDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, updateOwnProfile, logout } = useAuthStore();
  const { setDestinationRoomId, setSelectedFloor, setSelectedRoomId, voiceLang, setVoiceLang } = useNavStore();

  const [activeSection, setActiveSection] = useState<DashboardSectionId>('dashboard');
  const [activeDay, setActiveDay] = useState<'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday'>('Monday');

  const [navHistory, setNavHistory] = useState<NavHistoryRecord[]>([]);
  const [qrScans, setQrScans] = useState<QrScanRecord[]>([]);
  const [roomSearch, setRoomSearch] = useState('');

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(`${SAVED_FACULTY_KEY}_${user?.id || 'default'}`);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return ['room_224_f2_3_col', 'room_223_f2_3_col', 'room_seminar-hall_f6_0_col', 'room_004_f0_2'];
  });

  const [editName, setEditName] = useState(user?.name || '');
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [editDept, setEditDept] = useState(user?.department || '');
  const [editDesignation, setEditDesignation] = useState(user?.designation || '');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    fetchUserNavHistory(user.id).then(setNavHistory);
    fetchUserQrScans(user.id).then(setQrScans);
  }, [user?.id]);

  const timetable = campusDataService.getTeacherTimetable();
  const daySlots = timetable.filter((slot) => slot.day === activeDay);
  const savedRooms = roomsList.filter((r) => savedIds.includes(r.id));

  const persistSaved = (next: string[]) => {
    setSavedIds(next);
    localStorage.setItem(`${SAVED_FACULTY_KEY}_${user?.id || 'default'}`, JSON.stringify(next));
  };

  const handleNavigateToRoom = (roomIdOrNumber: string) => {
    const room =
      roomsList.find((r) => r.id === roomIdOrNumber) ||
      roomsList.find((r) => r.number.toLowerCase() === roomIdOrNumber.toLowerCase());
    if (room) {
      setSelectedFloor(room.floor);
      setSelectedRoomId(room.id);
      setDestinationRoomId(room.id, room.number);
      navigate('/navigate');
    } else {
      navigate(`/search?q=${encodeURIComponent(roomIdOrNumber)}`);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateOwnProfile({
      fullName: editName,
      phone: editPhone,
      department: editDept,
      designation: editDesignation,
    });
    setProfileMsg(res.success ? 'Faculty profile saved to Firestore.' : res.error || 'Update failed.');
    setTimeout(() => setProfileMsg(null), 3500);
  };

  const officeMatches = roomsList
    .filter((r) => {
      const q = roomSearch.trim().toLowerCase();
      if (!q) return r.type === 'hod' || r.type === 'staff' || r.type === 'lab' || r.type === 'seminar';
      return (
        r.name.toLowerCase().includes(q) ||
        r.number.toLowerCase().includes(q) ||
        (r.department || '').toLowerCase().includes(q)
      );
    })
    .slice(0, 12);

  return (
    <PersonalDashboardLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      userName={user?.name || 'Faculty Member'}
      userRoleBadge="FACULTY PORTAL"
      userSubtext={`${user?.facultyId || 'Faculty ID'} • ${user?.department || 'AMC Engineering College'}`}
      onLogout={logout}
      showVtuMarks={false}
    >
      {activeSection === 'dashboard' && (
        <div className="space-y-6">
          <div className="rounded-3xl bg-gradient-to-r from-[#0B173D] via-[#1B2B65] to-[#4C1D95] text-white p-6 sm:p-7 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-mono text-amber-200 uppercase">
                AMC WAYFINDER • FACULTY & OFFICE WORKSPACE
              </div>
              <h1 className="text-2xl sm:text-3xl font-heading font-extrabold mt-1">
                {user?.name || 'Faculty Member'}
              </h1>
              <p className="text-xs text-slate-200 mt-1">
                ID: <span className="font-mono font-bold">{user?.facultyId || '—'}</span> •{' '}
                {user?.designation || 'Faculty'} • {user?.department || 'Department'}
              </p>
              <p className="text-[11px] font-mono text-blue-200 mt-0.5">{user?.email}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                to="/navigate"
                className="px-4 py-2.5 rounded-xl bg-white text-[#0B173D] font-heading font-bold text-xs flex items-center gap-1.5 shadow-md"
              >
                <Navigation className="w-4 h-4 text-blue-600" />
                <span>Open 7-Floor Nav</span>
              </Link>
              <Link
                to="/campus"
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-heading font-bold text-xs flex items-center gap-1.5 shadow-md"
              >
                <DoorOpen className="w-4 h-4" />
                <span>3D Campus</span>
              </Link>
            </div>
          </div>

          {/* Search Classrooms & Faculty Offices */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-heading font-bold text-[#0B173D] text-base flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                <span>Search Classrooms, Labs & Faculty Cabins</span>
              </h2>
              <div className="relative sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={roomSearch}
                  onChange={(e) => setRoomSearch(e.target.value)}
                  placeholder="Room number, lab, HOD cabin..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {officeMatches.map((r) => (
                <button
                  key={r.id}
                  onClick={() => handleNavigateToRoom(r.id)}
                  className="p-3.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-left flex items-center justify-between gap-2 transition-all"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono font-bold text-blue-700">
                      {r.number} • {r.floor === 0 ? 'Ground' : `Floor ${r.floor}`}
                    </div>
                    <div className="font-bold text-xs text-[#0B173D] truncate">{r.name}</div>
                  </div>
                  <Navigation className="w-4 h-4 text-blue-600 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {/* Academic Timetable Shortcut */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 font-heading font-bold text-[#0B173D] text-base">
                <Calendar className="w-4 h-4 text-blue-600" />
                <span>Lecture & Seminar Room Shortcuts</span>
              </div>
              <div className="flex gap-1.5 overflow-x-auto">
                {(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => setActiveDay(d)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                      activeDay === d ? 'bg-[#0B173D] text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {d.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {daySlots.map((slot) => (
                <div
                  key={slot.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-xs text-[#0B173D]">
                      {slot.subject} ({slot.subjectCode})
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      Room {slot.roomNumber} • {slot.time}
                    </div>
                  </div>
                  <button
                    onClick={() => handleNavigateToRoom(slot.roomNumber)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B173D] text-white text-xs font-bold shrink-0"
                  >
                    Route →
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {(activeSection === 'profile' || activeSection === 'details') && (
        <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-heading font-extrabold text-[#0B173D]">
              Faculty Profile & Credentials
            </h2>
            <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-violet-100 text-violet-800 font-bold">
              FACULTY
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500 font-mono">REGISTERED EMAIL</div>
              <div className="font-mono font-bold text-sm text-[#0B173D] mt-0.5">{user?.email}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500 font-mono">FACULTY ID (ADMIN LOCKED)</div>
              <div className="font-mono font-bold text-sm text-[#0B173D] mt-0.5">{user?.facultyId || '—'}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-mono font-bold text-slate-600 block mb-1">FULL NAME</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300"
              />
            </div>
            <div>
              <label className="font-mono font-bold text-slate-600 block mb-1">PHONE NUMBER</label>
              <input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300"
              />
            </div>
            <div>
              <label className="font-mono font-bold text-slate-600 block mb-1">DEPARTMENT</label>
              <input
                type="text"
                value={editDept}
                onChange={(e) => setEditDept(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300"
              />
            </div>
            <div>
              <label className="font-mono font-bold text-slate-600 block mb-1">DESIGNATION</label>
              <input
                type="text"
                value={editDesignation}
                onChange={(e) => setEditDesignation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300"
              />
            </div>
          </div>

          {profileMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">
              {profileMsg}
            </div>
          )}

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#0B173D] text-white text-xs font-bold flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Save Faculty Details</span>
          </button>
        </form>
      )}

      {activeSection === 'visits' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-5">
          <h2 className="text-xl font-heading font-extrabold text-[#0B173D]">
            Navigation & QR Checkpoint Activity
          </h2>
          <div className="space-y-2">
            <div className="text-xs font-mono font-bold text-slate-500">RECENT ROUTES ({navHistory.length})</div>
            {navHistory.length === 0 ? (
              <p className="text-xs text-slate-500">No routes logged yet.</p>
            ) : (
              navHistory.map((item) => (
                <div key={item.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-[#0B173D]">
                      {item.startLabel} → {item.destinationName}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500">
                      Floors {item.floorFrom === 0 ? 'G' : item.floorFrom}→{item.floorTo === 0 ? 'G' : item.floorTo} • {item.distanceM}m • {new Date(item.createdAtMs).toLocaleString()}
                    </div>
                  </div>
                  <button
                    onClick={() => handleNavigateToRoom(item.destinationRoomId)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                  >
                    Route Again
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-100">
            <div className="text-xs font-mono font-bold text-slate-500">QR CHECKPOINTS SCANNED ({qrScans.length})</div>
            {qrScans.length === 0 ? (
              <p className="text-xs text-slate-500">No QR checkpoint scans recorded yet.</p>
            ) : (
              qrScans.map((scan) => (
                <div key={scan.id} className="p-3 rounded-xl bg-violet-50 border border-violet-200 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-violet-700" />
                    <div>
                      <div className="font-bold text-[#0B173D]">{scan.label} ({scan.checkpointId})</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        Floor {scan.floor === 0 ? 'G' : scan.floor} • {new Date(scan.createdAtMs).toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeSection === 'saved' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-xl font-heading font-extrabold text-[#0B173D] flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-blue-600" />
            <span>Saved Rooms & Labs</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {savedRooms.map((r) => (
              <div key={r.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono font-bold text-xs text-blue-700">{r.number}</div>
                  <div className="font-bold text-sm text-[#0B173D] truncate">{r.name}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleNavigateToRoom(r.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B173D] text-white text-xs font-bold"
                  >
                    Go
                  </button>
                  <button
                    onClick={() => persistSaved(savedIds.filter((x) => x !== r.id))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSection === 'settings' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-xl font-heading font-extrabold text-[#0B173D] flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-blue-600" />
            <span>Voice Navigation Language</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {VOICE_LANGUAGES.map((l) => (
              <button
                key={l.code}
                onClick={() => setVoiceLang(l.code)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border ${
                  voiceLang === l.code
                    ? 'bg-[#0B173D] text-white border-[#0B173D]'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {l.label} ({l.nativeLabel})
              </button>
            ))}
          </div>
        </div>
      )}
    </PersonalDashboardLayout>
  );
};

export const FacultyDashboardPage = TeacherDashboardPage;
