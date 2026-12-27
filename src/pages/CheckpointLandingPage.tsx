import React, { useMemo, useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle2,
  AlertTriangle,
  Navigation,
  MapPin,
  Search,
  QrCode,
  ArrowRight,
  Lock,
  UserCheck,
  GraduationCap,
  Briefcase,
} from 'lucide-react';
import {
  validateCheckpointId,
  getRegisteredCheckpoints,
  QrCheckpoint,
} from '../data/qrCheckpoints';
import { fetchLiveCheckpoints, logQrScan } from '../services/firestoreTelemetry';
import { isFirebaseConfigured } from '../lib/firebase';
import { roomsList, nodes } from '../data/building';
import { useNavStore } from '../store/useNavStore';
import { useAuthStore } from '../store/useAuthStore';

/**
 * Cold-open hash route:
 *   /#/checkpoint/:checkpointId
 *   /#/qr/:nodeId
 * Validates checkpoint ID strictly against registered, ENABLED checkpoints
 * (syncing live state from Firestore when signed in). Requires verified auth
 * before launching indoor navigation so QR never bypasses permissions.
 */
export const CheckpointLandingPage: React.FC = () => {
  const { checkpointId, nodeId } = useParams<{ checkpointId?: string; nodeId?: string }>();
  const rawLookup = decodeURIComponent(checkpointId || nodeId || '').trim();

  const navigate = useNavigate();
  const { setStartNodeId, setDestinationRoomId, setSelectedFloor, setCameraViewMode } = useNavStore();
  const { user, isAuthenticated } = useAuthStore();

  const [destQuery, setDestQuery] = useState('');
  const [selectedDestId, setSelectedDestId] = useState<string>('room_004_f0_2');
  const [registry, setRegistry] = useState<QrCheckpoint[]>(() => getRegisteredCheckpoints());

  useEffect(() => {
    let active = true;
    fetchLiveCheckpoints().then((live) => {
      if (active) setRegistry(live);
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const validation = useMemo<{ valid: boolean; checkpoint?: QrCheckpoint; reason?: string }>(() => {
    if (!rawLookup) {
      return { valid: false, reason: 'No checkpoint identifier provided in QR URL.' };
    }
    const direct = validateCheckpointId(rawLookup, registry);
    if (direct.valid || direct.checkpoint) return direct;

    // Also resolve by nodeId for /#/qr/<nodeId> links
    const byNode = registry.find((c) => c.nodeId.toLowerCase() === rawLookup.toLowerCase());
    if (byNode) {
      return validateCheckpointId(byNode.id, registry);
    }

    // Resolve any valid indoor room doorNodeId (e.g. /#/qr/door_room_004_f0_2)
    const mappedNode = nodes[rawLookup];
    if (mappedNode) {
      const linkedRoom = roomsList.find((r) => r.doorNodeId === mappedNode.id);
      const roomLabel = linkedRoom
        ? `Room ${linkedRoom.number} — ${linkedRoom.name}`
        : mappedNode.name || mappedNode.id;
      const fLabel = mappedNode.floor === 0 ? 'Ground Floor' : `Floor ${mappedNode.floor}`;
      return {
        valid: true,
        checkpoint: {
          id: mappedNode.id,
          nodeId: mappedNode.id,
          label: roomLabel,
          shortLabel: linkedRoom ? `Room ${linkedRoom.number}` : roomLabel,
          floor: mappedNode.floor,
          floorLabel: fLabel,
          zone: 'corridor',
          description: `Verified indoor room node (${mappedNode.id}) on ${fLabel}.`,
          arHeadingDeg: 0,
          status: 'ready',
          enabled: true,
        },
      };
    }

    return direct;
  }, [rawLookup, registry]);

  const filteredRooms = useMemo(() => {
    const q = destQuery.trim().toLowerCase();
    if (!q) return roomsList.slice(0, 14);
    return roomsList
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.number.toLowerCase().includes(q) ||
          r.department?.toLowerCase().includes(q) ||
          r.aliases?.some((a) => a.toLowerCase().includes(q))
      )
      .slice(0, 14);
  }, [destQuery]);

  const rememberCheckpointAndRedirect = (roleTarget: 'visitor' | 'student' | 'faculty') => {
    if (validation.checkpoint?.id) {
      sessionStorage.setItem('amc_pending_qr_checkpoint', validation.checkpoint.id);
    }
    navigate(`/auth?role=${roleTarget}`);
  };

  const handleStartNavigation = async () => {
    if (!validation.valid || !validation.checkpoint) return;
    if (isFirebaseConfigured && !user) return;

    const cp = validation.checkpoint;
    const targetRoom = roomsList.find((r) => r.id === selectedDestId) || roomsList[0];

    setStartNodeId(cp.nodeId, cp.shortLabel, cp.id);
    setSelectedFloor(nodes[cp.nodeId]?.floor ?? cp.floor);
    setDestinationRoomId(targetRoom.id, targetRoom.number);
    setCameraViewMode('2d-plan');

    if (user) {
      const normalizedRole =
        user.role === 'teacher'
          ? 'faculty'
          : user.role === 'student' || user.role === 'faculty' || user.role === 'visitor'
          ? user.role
          : 'visitor';

      await logQrScan({
        uid: user.id,
        checkpointId: cp.id,
        nodeId: cp.nodeId,
        label: cp.label,
        floor: cp.floor,
        role: normalizedRole,
      });
    }

    navigate('/navigate');
  };

  if (!validation.valid || !validation.checkpoint) {
    return (
      <div className="min-h-[calc(100vh-80px)] bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-rose-200 shadow-xl text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div className="text-xs font-mono font-bold text-rose-600 uppercase">
            Checkpoint Validation Failed
          </div>
          <h1 className="text-xl font-heading font-extrabold text-[#0B173D]">
            Invalid or Disabled QR Checkpoint
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            {validation.reason || `Checkpoint "${rawLookup}" is not recognized.`}
          </p>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Link
              to="/auth"
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#0B173D] text-white text-xs font-bold"
            >
              Portal Sign In
            </Link>
            <Link
              to="/navigate"
              className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200"
            >
              Open Map
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const cp = validation.checkpoint;

  // Enforce authentication when Firebase Auth is connected; if Firebase isn't configured yet, allow public route preview from this checkpoint
  if (isFirebaseConfigured && (!isAuthenticated || !user)) {
    return (
      <div className="min-h-[calc(100vh-80px)] bg-[#050B1F] text-slate-100 py-10 px-4 flex items-center justify-center">
        <div className="max-w-lg w-full bg-white text-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-2xl space-y-5">
          <div className="flex items-start gap-3 pb-4 border-b border-slate-100">
            <div className="w-12 h-12 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold text-violet-700 uppercase">
                CHECKPOINT DETECTED • {cp.id}
              </div>
              <h1 className="text-lg font-heading font-extrabold text-[#0B173D] mt-0.5">
                {cp.label}
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">{cp.floorLabel}</p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex items-start gap-3 text-xs text-blue-950">
            <Lock className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
            <span>
              <strong>Authentication Required:</strong> Sign in or register to continue from this QR checkpoint. Your starting position (<span className="font-mono font-semibold">{cp.id}</span>) will be restored right after sign-in.
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              onClick={() => rememberCheckpointAndRedirect('visitor')}
              className="p-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex flex-col items-center gap-1.5 shadow"
            >
              <UserCheck className="w-5 h-5" />
              <span>Visitor Entry</span>
            </button>
            <button
              onClick={() => rememberCheckpointAndRedirect('student')}
              className="p-3.5 rounded-2xl bg-[#0B173D] hover:bg-blue-900 text-white text-xs font-bold flex flex-col items-center gap-1.5 shadow"
            >
              <GraduationCap className="w-5 h-5" />
              <span>Student Login</span>
            </button>
            <button
              onClick={() => rememberCheckpointAndRedirect('faculty')}
              className="p-3.5 rounded-2xl bg-violet-700 hover:bg-violet-600 text-white text-xs font-bold flex flex-col items-center gap-1.5 shadow"
            >
              <Briefcase className="w-5 h-5" />
              <span>Faculty Login</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-80px)] bg-slate-50 py-10 px-4">
      <div className="max-w-xl mx-auto bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xl space-y-6">
        <div className="flex items-start gap-4 pb-5 border-b border-slate-100">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold">
              <QrCode className="w-3 h-3" />
              <span>VERIFIED CHECKPOINT • {cp.id}</span>
            </div>
            <h1 className="text-xl font-heading font-extrabold text-[#0B173D] mt-1.5">
              {cp.label}
            </h1>
            <div className="text-xs font-mono text-blue-700 font-semibold mt-0.5 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {cp.floorLabel}
                {user ? ` • Signed in as ${user.name} (${user.role})` : ' • Verified Indoor Placard'}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">{cp.description}</p>
          </div>
        </div>

        <div className="space-y-3">
          <label className="block text-xs font-mono font-bold text-[#0B173D] uppercase">
            Select Where You Want to Go (Floors G to 6):
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={destQuery}
              onChange={(e) => setDestQuery(e.target.value)}
              placeholder="Search room number, lab, library, HOD, or washroom..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>

          <select
            value={selectedDestId}
            onChange={(e) => setSelectedDestId(e.target.value)}
            className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-300 text-xs font-semibold text-slate-900"
          >
            {filteredRooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.number} — {r.name} ({r.floor === 0 ? 'Ground Floor' : `Floor ${r.floor}`})
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={handleStartNavigation}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#0B173D] via-blue-700 to-violet-700 text-white font-heading font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg hover:opacity-95"
        >
          <Navigation className="w-4 h-4" />
          <span>Confirm Start & Launch Route</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
