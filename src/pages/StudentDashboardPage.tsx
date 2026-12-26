import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Navigation,
  Bookmark,
  Award,
  Compass,
  MapPin,
  Save,
  CheckCircle2,
  Trash2,
  QrCode,
  Volume2,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useNavStore } from '../store/useNavStore';
import { campusDataService } from '../services/campusDataService';
import { fetchUserNavHistory, fetchUserQrScans, NavHistoryRecord, QrScanRecord } from '../services/firestoreTelemetry';
import { roomsList } from '../data/building';
import { PersonalDashboardLayout, DashboardSectionId } from '../components/dashboard/PersonalDashboardLayout';
import { VtuMarksSection } from '../features/vtu/VtuMarksSection';
import { VOICE_LANGUAGES } from '../lib/voice/translations';

const SAVED_KEY = 'amc_wayfinder_saved_dests_v1';

export const StudentDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const updateOwnProfile = useAuthStore((s) => s.updateOwnProfile);
  const logout = useAuthStore((s) => s.logout);
  const { setDestinationRoomId, setSelectedFloor, setSelectedRoomId, voiceLang, setVoiceLang } = useNavStore();

  const [activeSection, setActiveSection] = useState<DashboardSectionId>('dashboard');
  const [activeDay, setActiveDay] = useState<'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday'>('Monday');

  // Personal saved room numbers (starts from user favourites or Ground Floor key landmarks)
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(`${SAVED_KEY}_${user?.id || 'default'}`);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return ['room_004_f0_2', 'room_224_f2_3_col', 'room_101_f1_0_col', 'room_seminar-hall_f6_0_col'];
  });

  const [navHistory, setNavHistory] = useState<NavHistoryRecord[]>([]);
  const [qrScans, setQrScans] = useState<QrScanRecord[]>([]);

  // Editable personal profile details
  const [editName, setEditName] = useState(user?.name || '');
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [editCity, setEditCity] = useState(user?.city || 'Bangalore');
  const [editUsn, setEditUsn] = useState(user?.usn || user?.studentId || '');
  const [editDept, setEditDept] = useState(user?.department || 'Computer Science & Engineering');
  const [editSem, setEditSem] = useState(user?.semester || '4th Semester');
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    fetchUserNavHistory(user.id).then(setNavHistory);
    fetchUserQrScans(user.id).then(setQrScans);
  }, [user?.id]);

  const timetable = campusDataService.getStudentTimetable();
  const daySlots = timetable.filter((slot) => slot.day === activeDay);
  const recentSearches = campusDataService.getRecentNavLogs();

  const savedRooms = roomsList.filter((r) => savedIds.includes(r.id));

  const persistSaved = (next: string[]) => {
    setSavedIds(next);
    localStorage.setItem(`${SAVED_KEY}_${user?.id || 'default'}`, JSON.stringify(next));
  };

  const handleNavigateToRoom = (roomIdOrNum: string) => {
    const room =
      roomsList.find((r) => r.id === roomIdOrNum) ||
      roomsList.find((r) => r.number.toLowerCase() === roomIdOrNum.toLowerCase());
    if (room) {
      setSelectedFloor(room.floor);
      setSelectedRoomId(room.id);
      setDestinationRoomId(room.id, room.number);
      navigate('/navigate');
    } else {
      navigate(`/search?q=${encodeURIComponent(roomIdOrNum)}`);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateOwnProfile({
      fullName: editName,
      phone: editPhone,
      department: editDept,
      semester: editSem,
    });
    setProfileSavedMsg(res.success ? 'Personal details saved to Firestore.' : res.error || 'Update failed.');
    setTimeout(() => setProfileSavedMsg(null), 3000);
  };

  return (
    <PersonalDashboardLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      userName={user?.name || 'AMC Student'}
      userRoleBadge="STUDENT PORTAL"
      userSubtext={`${user?.usn || user?.studentId || 'USN Not Set'} • ${user?.department || 'AMC Engineering College'}`}
      onLogout={logout}
      showVtuMarks={true}
    >
      {activeSection === 'dashboard' && (
        <div className="space-y-6">
          {/* Welcome Banner */}
          <div className="rounded-3xl bg-gradient-to-r from-[#0B173D] via-[#13255E] to-[#3B1E78] text-white p-6 sm:p-7 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-mono text-blue-200 uppercase">
                AMC WAYFINDER • STUDENT COMMAND CENTER
              </div>
              <h1 className="text-2xl sm:text-3xl font-heading font-extrabold mt-1">
                Welcome, {user?.name || 'Student'}
              </h1>
              <p className="text-xs text-slate-200 mt-1">
                USN: <span className="font-mono font-bold">{user?.usn || user?.studentId || 'Add in My Details'}</span> •{' '}
                {user?.department || 'Department'} • {user?.semester || 'Semester'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                to="/navigate"
                className="px-4 py-2.5 rounded-xl bg-white text-[#0B173D] font-heading font-bold text-xs flex items-center gap-1.5 shadow-md hover:bg-slate-100"
              >
                <Navigation className="w-4 h-4 text-blue-600" />
                <span>Start Indoor Nav</span>
              </Link>
              <button
                onClick={() => setActiveSection('vtu-marks')}
                className="px-4 py-2.5 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-heading font-bold text-xs flex items-center gap-1.5 shadow-md"
              >
                <Award className="w-4 h-4" />
                <span>VTU Marks</span>
              </button>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <div className="text-xs font-mono text-slate-500">SAVED DESTINATIONS</div>
              <div className="text-2xl font-heading font-extrabold text-[#0B173D] mt-1">{savedRooms.length}</div>
              <button
                onClick={() => setActiveSection('saved')}
                className="text-xs text-blue-600 font-semibold mt-2 hover:underline"
              >
                Quick Launch Route →
              </button>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <div className="text-xs font-mono text-slate-500">NAVIGATION LOGS</div>
              <div className="text-2xl font-heading font-extrabold text-violet-700 mt-1">
                {navHistory.length > 0 ? navHistory.length : recentSearches.length}
              </div>
              <button
                onClick={() => setActiveSection('visits')}
                className="text-xs text-violet-700 font-semibold mt-2 hover:underline"
              >
                View Recent Activity →
              </button>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <div className="text-xs font-mono text-slate-500">VTU RESULTS</div>
              <div className="text-base font-heading font-bold text-emerald-700 mt-1">PDF Import Ready</div>
              <button
                onClick={() => setActiveSection('vtu-marks')}
                className="text-xs text-emerald-700 font-semibold mt-2 hover:underline"
              >
                Upload Official Marks PDF →
              </button>
            </div>
          </div>

          {/* Weekly Class Schedule with One-Click Route Launch */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 font-heading font-bold text-[#0B173D] text-base">
                <Calendar className="w-4 h-4 text-blue-600" />
                <span>Campus Timetable & Classroom Routes</span>
              </div>
              <div className="flex gap-1.5 overflow-x-auto">
                {(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => setActiveDay(d)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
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
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-mono text-blue-700 font-bold flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{slot.time}</span>
                      <span>• Room {slot.roomNumber}</span>
                    </div>
                    <div className="font-heading font-bold text-sm text-[#0B173D] mt-0.5">
                      {slot.subject} ({slot.subjectCode})
                    </div>
                    <div className="text-xs text-slate-500">{slot.teacher}</div>
                  </div>
                  <button
                    onClick={() => handleNavigateToRoom(slot.roomNumber)}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-bold flex items-center gap-1.5 self-start sm:self-center"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Navigate</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {(activeSection === 'profile' || activeSection === 'details') && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-5">
          <h2 className="text-xl font-heading font-extrabold text-[#0B173D]">
            {activeSection === 'profile' ? 'My Profile' : 'My Academic & Contact Details'}
          </h2>

          {profileSavedMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{profileSavedMsg}</span>
            </div>
          )}

          <form onSubmit={handleSaveDetails} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-mono font-semibold text-slate-600 block mb-1">FULL NAME</label>
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-mono font-semibold text-slate-600 block mb-1">USN</label>
              <input
                value={editUsn}
                onChange={(e) => setEditUsn(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-mono font-semibold text-slate-600 block mb-1">PHONE NUMBER</label>
              <input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-mono font-semibold text-slate-600 block mb-1">CITY</label>
              <input
                value={editCity}
                onChange={(e) => setEditCity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-mono font-semibold text-slate-600 block mb-1">DEPARTMENT</label>
              <input
                value={editDept}
                onChange={(e) => setEditDept(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-mono font-semibold text-slate-600 block mb-1">SEMESTER</label>
              <input
                value={editSem}
                onChange={(e) => setEditSem(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end pt-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#0B173D] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>Save Details</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {activeSection === 'visits' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-5">
          <h2 className="text-xl font-heading font-extrabold text-[#0B173D]">
            Recent Navigation & Checkpoint Activity
          </h2>
          {navHistory.length > 0 ? (
            <div className="space-y-2">
              {navHistory.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-[#0B173D]">
                      {item.startLabel} → {item.destinationName}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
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
              ))}
            </div>
          ) : recentSearches.length === 0 ? (
            <p className="text-xs text-slate-500">
              No navigation history recorded yet. Start a route in Indoor Navigation to track recent rooms.
            </p>
          ) : (
            <div className="space-y-2">
              {recentSearches.map((log, i) => (
                <div
                  key={i}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-[#0B173D]">Destination Query: {log.query}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {new Date(log.timestamp).toLocaleString()}
                    </div>
                  </div>
                  <button
                    onClick={() => handleNavigateToRoom(log.roomId || log.query)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                  >
                    Route Again
                  </button>
                </div>
              ))}
            </div>
          )}

          {qrScans.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <div className="text-xs font-mono font-bold text-slate-500">QR CHECKPOINTS SCANNED</div>
              {qrScans.map((s) => (
                <div key={s.id} className="p-3 rounded-xl bg-violet-50 border border-violet-200 flex items-center gap-2 text-xs">
                  <QrCode className="w-4 h-4 text-violet-700" />
                  <span>{s.label} ({s.checkpointId}) • {new Date(s.createdAtMs).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeSection === 'saved' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-heading font-extrabold text-[#0B173D]">
              My Saved Campus Destinations
            </h2>
            <Link to="/search" className="text-xs text-blue-600 font-bold hover:underline">
              + Browse All Rooms
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {savedRooms.map((r) => (
              <div
                key={r.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-mono font-bold text-xs text-blue-700">{r.number}</div>
                  <div className="font-heading font-bold text-sm text-[#0B173D] truncate">{r.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {r.floor === 0 ? 'Ground Floor' : `Floor ${r.floor}`}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleNavigateToRoom(r.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B173D] text-white text-xs font-bold"
                  >
                    Go
                  </button>
                  <button
                    onClick={() => persistSaved(savedIds.filter((x) => x !== r.id))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSection === 'vtu-marks' && <VtuMarksSection />}

      {activeSection === 'settings' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-xl font-heading font-extrabold text-[#0B173D]">Navigation Settings</h2>
          <div className="space-y-2">
            <label className="text-xs font-mono font-semibold text-slate-600 flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-blue-600" />
              <span>PREFERRED VOICE GUIDANCE LANGUAGE</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {VOICE_LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  onClick={() => setVoiceLang(l.code)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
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
        </div>
      )}
    </PersonalDashboardLayout>
  );
};
