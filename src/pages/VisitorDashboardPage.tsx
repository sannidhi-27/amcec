import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  MapPin,
  Navigation,
  Compass,
  Building,
  Award,
  BookOpen,
  Users,
  CheckCircle,
  Camera,
  QrCode,
  Volume2,
  Save,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useNavStore } from '../store/useNavStore';
import { CampusQrCard } from '../components/qr/CampusQrCard';
import { PersonalDashboardLayout, DashboardSectionId } from '../components/dashboard/PersonalDashboardLayout';
import { VOICE_LANGUAGES } from '../lib/voice/translations';
import { fetchUserNavHistory, fetchUserQrScans, NavHistoryRecord, QrScanRecord } from '../services/firestoreTelemetry';

const VISITOR_DESTINATIONS = [
  {
    id: 'admissions-reception',
    name: 'Room 001 / Reception & Admissions',
    category: 'Reception & Enquiry',
    location: 'Main Building • Ground Floor',
    floor: 0,
    roomId: 'room_001_f0_0_col',
    roomNumber: '001',
    icon: Building,
    description: 'Admissions enquiry, visitor assistance, and department office.',
  },
  {
    id: 'central-library',
    name: 'Room 004 · Library & Reading Centre',
    category: 'Academic Resource',
    location: 'Main Building • Ground Floor',
    floor: 0,
    roomId: 'room_004_f0_2',
    roomNumber: '004',
    icon: BookOpen,
    description: 'Central Library reading wing and visitor reading pass desk.',
  },
  {
    id: 'ganesh-shrine',
    name: 'Central Ganesh Idol (Ground Atrium)',
    category: 'Central Landmark',
    location: 'Ground Floor Lobby (Opposite Lift)',
    floor: 0,
    roomId: 'room_ganesh_f0',
    roomNumber: 'Shrine',
    icon: Compass,
    description: 'Central Ground Floor orientation landmark opposite the main elevator.',
  },
  {
    id: 'seminar-hall',
    name: 'Main Seminar Hall & Auditorium',
    category: 'Events & Conferences',
    location: 'Main Building • 6th Floor',
    floor: 6,
    roomId: 'room_seminar-hall_f6_0_col',
    roomNumber: 'Seminar-Hall',
    icon: Users,
    description: 'Guest lectures, placement talks, and institutional conventions.',
  },
  {
    id: 'cse-hod',
    name: 'CSE HOD Office (Room 224)',
    category: 'Department Office',
    location: 'Main Building • 2nd Floor',
    floor: 2,
    roomId: 'room_224_f2_3_col',
    roomNumber: '224',
    icon: Navigation,
    description: 'Computer Science & Engineering Head of Department office.',
  },
  {
    id: 'ece-hod',
    name: 'ECE HOD Office (Room 101)',
    category: 'Department Office',
    location: 'Main Building • 1st Floor',
    floor: 1,
    roomId: 'room_101_f1_0_col',
    roomNumber: '101',
    icon: Navigation,
    description: 'Electronics & Communication Engineering HOD office.',
  },
  {
    id: 'washrooms',
    name: 'Ladies & Gents Washrooms',
    category: 'Public Amenity',
    location: 'Ground Floor Lift Core',
    floor: 0,
    roomId: 'room-f0-core-ladies',
    roomNumber: 'Ladies-WC-0',
    icon: CheckCircle,
    description: 'Restrooms adjacent to the central Ground Floor elevator.',
  },
  {
    id: 'admin-block',
    name: '3D Campus Map (Admin & Canteen)',
    category: 'Outdoor Campus',
    location: 'Outdoor Campus • All Buildings',
    icon: Award,
    description: 'Inspect Admin Block, Boys Hostel, Girls Hostel, Cricket Ground, and Canteen in 3D.',
  },
];

export const VisitorDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, updateOwnProfile, logout } = useAuthStore();
  const { setStartNodeId, setDestinationRoomId, setSelectedFloor, voiceLang, setVoiceLang } = useNavStore();

  const [activeSection, setActiveSection] = useState<DashboardSectionId>('dashboard');
  const [navHistory, setNavHistory] = useState<NavHistoryRecord[]>([]);
  const [qrScans, setQrScans] = useState<QrScanRecord[]>([]);

  const [editPurpose, setEditPurpose] = useState(user?.purpose || '');
  const [editTarget, setEditTarget] = useState(user?.departmentOrPerson || '');
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    fetchUserNavHistory(user.id).then(setNavHistory);
    fetchUserQrScans(user.id).then(setQrScans);
  }, [user?.id]);

  const handleNavigateDest = (dest: (typeof VISITOR_DESTINATIONS)[0]) => {
    if (dest.roomId) {
      setStartNodeId('node_exit_north', 'Ground Floor Entrance');
      setDestinationRoomId(dest.roomId, dest.roomNumber);
      setSelectedFloor(dest.floor || 0);
      navigate('/navigate');
    } else {
      navigate('/campus');
    }
  };

  const handleUpdateVisitInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateOwnProfile({
      purpose: editPurpose,
      departmentOrPerson: editTarget,
    });
    setSaveMsg(res.success ? 'Visit details updated.' : res.error || 'Update failed.');
    setTimeout(() => setSaveMsg(null), 3000);
  };

  return (
    <PersonalDashboardLayout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      userName={user?.name || 'Campus Visitor'}
      userRoleBadge="VISITOR ACCOUNT"
      userSubtext={`${user?.purpose || 'Campus Visit'} • ${user?.departmentOrPerson || 'AMC Engineering College'}`}
      onLogout={logout}
      showVtuMarks={false}
    >
      {activeSection === 'dashboard' && (
        <div className="space-y-6">
          <div className="rounded-3xl bg-gradient-to-r from-[#0B173D] via-[#13255E] to-[#0F766E] text-white p-6 sm:p-7 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-mono text-emerald-200 uppercase">
                VERIFIED VISITOR PASS • AMC WAYFINDER
              </div>
              <h1 className="text-2xl sm:text-3xl font-heading font-extrabold mt-1">
                Welcome, {user?.name || 'Visitor'}
              </h1>
              <p className="text-xs text-slate-200 mt-1">
                Visiting: <span className="font-semibold">{user?.departmentOrPerson || 'Reception'}</span> • Purpose:{' '}
                {user?.purpose || 'Campus Enquiry'}
              </p>
              <p className="text-[11px] font-mono text-blue-200 mt-0.5">{user?.email}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                to="/camera-explore"
                className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md"
              >
                <Camera className="w-4 h-4" />
                <span>Scan QR / Camera</span>
              </Link>
              <Link
                to="/navigate"
                className="px-4 py-2.5 rounded-xl bg-white text-[#0B173D] font-bold text-xs flex items-center gap-1.5 shadow-md"
              >
                <Navigation className="w-4 h-4 text-blue-600" />
                <span>7-Floor Indoor Map</span>
              </Link>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-heading font-extrabold text-[#0B173D]">
              Permitted Visitor Destinations
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {VISITOR_DESTINATIONS.map((dest) => {
                const Icon = dest.icon;
                return (
                  <div
                    key={dest.id}
                    className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between gap-4 hover:border-blue-400 transition-all"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="p-2 rounded-xl bg-blue-50 text-blue-700">
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 font-bold">
                          {dest.category}
                        </span>
                      </div>
                      <h3 className="font-heading font-bold text-sm text-[#0B173D]">{dest.name}</h3>
                      <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-blue-600" />
                        <span>{dest.location}</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{dest.description}</p>
                    </div>
                    <button
                      onClick={() => handleNavigateDest(dest)}
                      className="w-full py-2.5 rounded-xl bg-[#0B173D] hover:bg-blue-900 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Navigate Here</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <CampusQrCard title="Share Campus Wayfinder QR" />
        </div>
      )}

      {(activeSection === 'profile' || activeSection === 'details') && (
        <form onSubmit={handleUpdateVisitInfo} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-xl font-heading font-extrabold text-[#0B173D]">Visitor Profile & Pass Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500 font-mono">FULL NAME</div>
              <div className="font-bold text-sm text-[#0B173D] mt-0.5">{user?.name}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500 font-mono">REGISTERED EMAIL</div>
              <div className="font-mono font-bold text-sm text-[#0B173D] mt-0.5">{user?.email}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500 font-mono">MOBILE NUMBER</div>
              <div className="font-mono font-bold text-sm text-[#0B173D] mt-0.5">{user?.phone || '—'}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500 font-mono">ACCOUNT STATUS</div>
              <div className="font-mono font-bold text-sm text-emerald-700 mt-0.5 uppercase">{user?.status || 'active'}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-mono font-bold text-slate-600 block mb-1">PURPOSE OF VISIT</label>
              <input
                type="text"
                value={editPurpose}
                onChange={(e) => setEditPurpose(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300"
              />
            </div>
            <div>
              <label className="font-mono font-bold text-slate-600 block mb-1">PERSON OR DEPARTMENT VISITED</label>
              <input
                type="text"
                value={editTarget}
                onChange={(e) => setEditTarget(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300"
              />
            </div>
          </div>

          {saveMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-semibold">
              {saveMsg}
            </div>
          )}

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#0B173D] text-white text-xs font-bold flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Update Visit Details</span>
          </button>
        </form>
      )}

      {activeSection === 'visits' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-5">
          <h2 className="text-xl font-heading font-extrabold text-[#0B173D]">My Visit & Navigation History</h2>
          <div className="space-y-2">
            {navHistory.length === 0 ? (
              <p className="text-xs text-slate-500">No routes navigated yet during this session.</p>
            ) : (
              navHistory.map((h) => (
                <div key={h.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center text-xs">
                  <div>
                    <div className="font-bold text-[#0B173D]">
                      {h.startLabel} → {h.destinationName}
                    </div>
                    <div className="font-mono text-slate-500 mt-0.5">
                      {h.distanceM}m • {new Date(h.createdAtMs).toLocaleString()}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-mono font-bold text-[10px]">
                    Recorded
                  </span>
                </div>
              ))
            )}
          </div>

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
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-3">
          <h2 className="text-xl font-heading font-extrabold text-[#0B173D]">Permitted Public Quick Links</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {VISITOR_DESTINATIONS.slice(0, 6).map((d) => (
              <button
                key={d.id}
                onClick={() => handleNavigateDest(d)}
                className="p-4 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 text-left flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-sm text-[#0B173D]">{d.name}</div>
                  <div className="text-xs text-slate-500">{d.location}</div>
                </div>
                <Navigation className="w-4 h-4 text-blue-600 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {activeSection === 'settings' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-xl font-heading font-extrabold text-[#0B173D] flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-blue-600" />
            <span>Visitor Navigation Preferences</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {VOICE_LANGUAGES.map((l) => (
              <button
                key={l.code}
                onClick={() => setVoiceLang(l.code)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border ${
                  voiceLang === l.code ? 'bg-[#0B173D] text-white' : 'bg-slate-50 text-slate-700'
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
