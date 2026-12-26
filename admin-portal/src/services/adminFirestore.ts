import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { auth, db, isFirebaseConfigured } from '../lib/firebase';
import { AdminQrCheckpoint, DEFAULT_CHECKPOINTS } from '../data/defaultCheckpoints';
import { ExportableUserRecord } from '../utils/adminCsv';

export interface AdminProfile {
  uid: string;
  email: string;
  displayName: string;
}

export interface AdminLoginEventRow {
  id: string;
  uid?: string;
  fullName?: string;
  officialId?: string;
  department?: string;
  email: string;
  role?: string;
  portal: 'user' | 'admin';
  status: 'success' | 'failed';
  reason?: string;
  userAgent?: string;
  createdAtMs: number;
}

export interface AdminQrScanRow {
  id: string;
  uid: string;
  userName?: string;
  userEmail?: string;
  officialId?: string;
  checkpointId: string;
  nodeId: string;
  label: string;
  floor: number;
  role: string;
  createdAtMs: number;
}

export interface AdminNavRow {
  id: string;
  uid: string;
  userName?: string;
  userEmail?: string;
  userRole?: string;
  officialId?: string;
  department?: string;
  startNodeId: string;
  startLabel: string;
  destinationRoomId: string;
  destinationName: string;
  floorFrom: number;
  floorTo: number;
  distanceM: number;
  createdAtMs: number;
}

export interface LiveUserJourneyRow {
  uid: string;
  fullName: string;
  email: string;
  role: 'student' | 'faculty' | 'visitor';
  officialId: string;
  departmentOrVisit: string;
  status: 'active' | 'suspended';
  lastLoginAtMs?: number;
  latestCheckpointLabel?: string;
  latestCheckpointFloor?: number;
  latestCheckpointAtMs?: number;
  currentOrigin?: string;
  currentDestination?: string;
  routeFloors?: string;
  routeDistanceM?: number;
  navUpdatedAtMs?: number;
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof (val as { seconds?: number }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return 0;
}

export async function verifyAdminRecord(uid: string): Promise<AdminProfile | null> {
  if (!isFirebaseConfigured || !db) return null;
  const adminSnap = await getDoc(doc(db, 'admins', uid));
  if (!adminSnap.exists()) return null;
  const d = adminSnap.data();
  return {
    uid,
    email: String(d.email || auth?.currentUser?.email || ''),
    displayName: String(d.displayName || d.name || auth?.currentUser?.displayName || 'Sannidhi'),
  };
}

export async function logAdminLoginSuccess(uid: string, email: string): Promise<void> {
  if (!db) return;
  try {
    await addDoc(collection(db, 'loginEvents'), {
      uid,
      email: email.trim().slice(0, 180),
      role: 'admin',
      status: 'success',
      createdAt: serverTimestamp(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 290) : 'node',
    });
  } catch (err) {
    console.warn('Could not log admin login event:', err);
  }
}

export async function logAdminLoginFailure(email: string, reason: string): Promise<void> {
  if (!db) return;
  try {
    await addDoc(collection(db, 'failedLogins'), {
      email: (email.trim() || 'unknown').slice(0, 180),
      portal: 'admin',
      reason: reason.slice(0, 120),
      createdAt: serverTimestamp(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 190) : 'node',
    });
  } catch {
    // ignore
  }
}

export async function fetchAllAdminDashboardData(): Promise<{
  users: ExportableUserRecord[];
  loginEvents: AdminLoginEventRow[];
  qrScans: AdminQrScanRow[];
  navHistory: AdminNavRow[];
  liveJourneys: LiveUserJourneyRow[];
  checkpoints: AdminQrCheckpoint[];
}> {
  if (!db) {
    return {
      users: [],
      loginEvents: [],
      qrScans: [],
      navHistory: [],
      liveJourneys: [],
      checkpoints: DEFAULT_CHECKPOINTS,
    };
  }

  const [usersSnap, successSnap, failedSnap, qrSnap, navSnap, cpSnap] = await Promise.all([
    getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(500))),
    getDocs(query(collection(db, 'loginEvents'), orderBy('createdAt', 'desc'), limit(300))),
    getDocs(query(collection(db, 'failedLogins'), orderBy('createdAt', 'desc'), limit(300))),
    getDocs(query(collection(db, 'qrScans'), orderBy('createdAt', 'desc'), limit(400))),
    getDocs(query(collection(db, 'navHistory'), orderBy('createdAt', 'desc'), limit(400))),
    getDocs(collection(db, 'qrCheckpoints')),
  ]);

  const users: ExportableUserRecord[] = usersSnap.docs.map((d) => {
    const data = d.data();
    return {
      uid: String(data.uid || d.id),
      fullName: String(data.fullName || ''),
      email: String(data.email || ''),
      phone: data.phone ? String(data.phone) : undefined,
      role: (data.role as 'student' | 'faculty' | 'visitor') || 'visitor',
      usn: data.usn ? String(data.usn) : undefined,
      facultyId: data.facultyId ? String(data.facultyId) : undefined,
      designation: data.designation ? String(data.designation) : undefined,
      department: data.department ? String(data.department) : undefined,
      semester: data.semester !== undefined ? String(data.semester) : undefined,
      purpose: data.purpose ? String(data.purpose) : undefined,
      departmentOrPerson: data.departmentOrPerson ? String(data.departmentOrPerson) : undefined,
      status: data.status === 'suspended' ? 'suspended' : 'active',
      emailVerified: Boolean(data.emailVerified),
      createdAtMs: toMs(data.createdAt),
      lastLoginAtMs: data.lastLoginAt ? toMs(data.lastLoginAt) : undefined,
    };
  });

  const userMap = new Map<string, ExportableUserRecord>(users.map((u) => [u.uid, u]));

  const loginSuccessRows: AdminLoginEventRow[] = successSnap.docs.map((d) => {
    const data = d.data();
    const uid = String(data.uid || '');
    const matched = userMap.get(uid);
    return {
      id: d.id,
      uid,
      fullName: matched?.fullName || (data.role === 'admin' ? 'Sannidhi (Administrator)' : undefined),
      officialId: matched?.usn || matched?.facultyId || undefined,
      department: matched?.department || matched?.departmentOrPerson || undefined,
      email: String(data.email || ''),
      role: String(data.role || matched?.role || 'student'),
      portal: data.role === 'admin' ? 'admin' : 'user',
      status: 'success',
      userAgent: data.userAgent ? String(data.userAgent) : undefined,
      createdAtMs: toMs(data.createdAt),
    };
  });

  const failedRows: AdminLoginEventRow[] = failedSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      email: String(data.email || ''),
      portal: data.portal === 'admin' ? 'admin' : 'user',
      status: 'failed',
      reason: String(data.reason || 'Failed login'),
      userAgent: data.userAgent ? String(data.userAgent) : undefined,
      createdAtMs: toMs(data.createdAt),
    };
  });

  const loginEvents = [...loginSuccessRows, ...failedRows].sort((a, b) => b.createdAtMs - a.createdAtMs);

  const qrScans: AdminQrScanRow[] = qrSnap.docs.map((d) => {
    const data = d.data();
    const uid = String(data.uid || '');
    const matched = userMap.get(uid);
    return {
      id: d.id,
      uid,
      userName: matched?.fullName,
      userEmail: matched?.email,
      officialId: matched?.usn || matched?.facultyId,
      checkpointId: String(data.checkpointId || ''),
      nodeId: String(data.nodeId || ''),
      label: String(data.label || ''),
      floor: Number(data.floor ?? 0),
      role: String(data.role || matched?.role || 'visitor'),
      createdAtMs: toMs(data.createdAt),
    };
  });

  const navHistory: AdminNavRow[] = navSnap.docs.map((d) => {
    const data = d.data();
    const uid = String(data.uid || '');
    const matched = userMap.get(uid);
    return {
      id: d.id,
      uid,
      userName: matched?.fullName,
      userEmail: matched?.email,
      userRole: matched?.role,
      officialId: matched?.usn || matched?.facultyId,
      department: matched?.department || matched?.departmentOrPerson,
      startNodeId: String(data.startNodeId || ''),
      startLabel: String(data.startLabel || ''),
      destinationRoomId: String(data.destinationRoomId || ''),
      destinationName: String(data.destinationName || ''),
      floorFrom: Number(data.floorFrom ?? 0),
      floorTo: Number(data.floorTo ?? 0),
      distanceM: Number(data.distanceM ?? 0),
      createdAtMs: toMs(data.createdAt),
    };
  });

  // Build per-user live Website 1 activity summary ("who logged in and where they are going")
  const latestQrByUid = new Map<string, AdminQrScanRow>();
  for (const scan of qrScans) {
    if (!latestQrByUid.has(scan.uid)) latestQrByUid.set(scan.uid, scan);
  }
  const latestNavByUid = new Map<string, AdminNavRow>();
  for (const nav of navHistory) {
    if (!latestNavByUid.has(nav.uid)) latestNavByUid.set(nav.uid, nav);
  }
  const latestLoginByUid = new Map<string, number>();
  for (const ev of loginSuccessRows) {
    if (ev.uid && !latestLoginByUid.has(ev.uid)) latestLoginByUid.set(ev.uid, ev.createdAtMs);
  }

  const liveJourneys: LiveUserJourneyRow[] = users
    .map((u) => {
      const scan = latestQrByUid.get(u.uid);
      const nav = latestNavByUid.get(u.uid);
      const loginAt = u.lastLoginAtMs || latestLoginByUid.get(u.uid);
      return {
        uid: u.uid,
        fullName: u.fullName || u.email,
        email: u.email,
        role: u.role,
        officialId: u.usn || u.facultyId || (u.role === 'visitor' ? 'VISITOR PASS' : '—'),
        departmentOrVisit: u.department || u.departmentOrPerson || u.purpose || '—',
        status: u.status,
        lastLoginAtMs: loginAt,
        latestCheckpointLabel: scan ? `${scan.label} (${scan.checkpointId})` : undefined,
        latestCheckpointFloor: scan?.floor,
        latestCheckpointAtMs: scan?.createdAtMs,
        currentOrigin: nav?.startLabel,
        currentDestination: nav?.destinationName,
        routeFloors: nav
          ? `${nav.floorFrom === 0 ? 'G' : nav.floorFrom} → ${nav.floorTo === 0 ? 'G' : nav.floorTo}`
          : undefined,
        routeDistanceM: nav?.distanceM,
        navUpdatedAtMs: nav?.createdAtMs,
      };
    })
    .sort((a, b) => {
      const aTime = Math.max(a.navUpdatedAtMs || 0, a.latestCheckpointAtMs || 0, a.lastLoginAtMs || 0);
      const bTime = Math.max(b.navUpdatedAtMs || 0, b.latestCheckpointAtMs || 0, b.lastLoginAtMs || 0);
      return bTime - aTime;
    });

  let checkpoints: AdminQrCheckpoint[] = DEFAULT_CHECKPOINTS;
  if (!cpSnap.empty) {
    const remote = cpSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        nodeId: String(data.nodeId || ''),
        label: String(data.label || ''),
        shortLabel: String(data.shortLabel || data.label || d.id),
        floor: Number(data.floor ?? 0),
        floorLabel: String(data.floorLabel || (Number(data.floor ?? 0) === 0 ? 'Ground Floor' : `Floor ${data.floor}`)),
        zone: (data.zone as AdminQrCheckpoint['zone']) || 'corridor',
        enabled: Boolean(data.enabled),
        status: (data.status as AdminQrCheckpoint['status']) || 'ready',
        description: String(data.description || ''),
        arHeadingDeg: typeof data.arHeadingDeg === 'number' ? data.arHeadingDeg : 0,
      };
    });
    const coveredNodes = new Set(remote.map((r) => r.nodeId));
    checkpoints = [...remote, ...DEFAULT_CHECKPOINTS.filter((c) => !coveredNodes.has(c.nodeId))];
  }

  return { users, loginEvents, qrScans, navHistory, liveJourneys, checkpoints };
}

export async function updateUserStatusOrRole(
  uid: string,
  patch: { status?: 'active' | 'suspended'; role?: 'student' | 'faculty' | 'visitor' }
): Promise<void> {
  if (!db) throw new Error('Firestore unavailable.');
  await updateDoc(doc(db, 'users', uid), patch);
}

export async function saveQrCheckpointDoc(
  adminUid: string,
  checkpoint: AdminQrCheckpoint
): Promise<void> {
  if (!db) throw new Error('Firestore unavailable.');
  await setDoc(doc(db, 'qrCheckpoints', checkpoint.id), {
    id: checkpoint.id,
    nodeId: checkpoint.nodeId,
    label: checkpoint.label,
    shortLabel: checkpoint.shortLabel,
    floor: checkpoint.floor,
    floorLabel: checkpoint.floorLabel,
    zone: checkpoint.zone,
    description: checkpoint.description,
    arHeadingDeg: checkpoint.arHeadingDeg,
    status: checkpoint.status,
    enabled: checkpoint.enabled,
    updatedAt: serverTimestamp(),
    updatedBy: adminUid,
  });
}

export async function syncAllDefaultCheckpointsToFirestore(adminUid: string): Promise<void> {
  for (const cp of DEFAULT_CHECKPOINTS) {
    await saveQrCheckpointDoc(adminUid, cp);
  }
}

export async function adminSignOut(): Promise<void> {
  if (auth) await signOut(auth);
}
