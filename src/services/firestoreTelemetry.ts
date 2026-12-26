import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../lib/firebase';
import { DEFAULT_QR_CHECKPOINTS, QrCheckpoint } from '../data/qrCheckpoints';

export interface LoginEventRecord {
  id: string;
  uid: string;
  email: string;
  role: 'student' | 'faculty' | 'visitor' | 'admin';
  status: 'success';
  userAgent?: string;
  createdAtMs: number;
}

export interface QrScanRecord {
  id: string;
  uid: string;
  checkpointId: string;
  nodeId: string;
  label: string;
  floor: number;
  role: 'student' | 'faculty' | 'visitor' | 'admin';
  createdAtMs: number;
}

export interface NavHistoryRecord {
  id: string;
  uid: string;
  startNodeId: string;
  startLabel: string;
  destinationRoomId: string;
  destinationName: string;
  floorFrom: number;
  floorTo: number;
  distanceM: number;
  createdAtMs: number;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof (val as { seconds?: number }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return Date.now();
}

function getSafeUserAgent(): string {
  if (typeof navigator === 'undefined') return 'node';
  return (navigator.userAgent || 'unknown').slice(0, 190);
}

export async function logFailedLogin(
  email: string,
  portal: 'user' | 'admin',
  reason: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await addDoc(collection(db, 'failedLogins'), {
      email: (email.trim() || 'unknown').slice(0, 180),
      portal,
      reason: (reason.trim() || 'Authentication failed').slice(0, 120),
      createdAt: serverTimestamp(),
      userAgent: getSafeUserAgent(),
    });
  } catch (err) {
    console.warn('Could not log failedLogin event:', err);
  }
}

export async function logSuccessLogin(params: {
  uid: string;
  email: string;
  role: 'student' | 'faculty' | 'visitor' | 'admin';
}): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  try {
    await addDoc(collection(db, 'loginEvents'), {
      uid: params.uid,
      email: params.email.trim().slice(0, 180),
      role: params.role,
      status: 'success',
      createdAt: serverTimestamp(),
      userAgent: getSafeUserAgent().slice(0, 290),
    });
  } catch (err) {
    console.warn('Could not log loginEvent:', err);
  }
}

export async function logQrScan(params: {
  uid: string;
  checkpointId: string;
  nodeId: string;
  label: string;
  floor: number;
  role: 'student' | 'faculty' | 'visitor' | 'admin';
}): Promise<void> {
  if (!isFirebaseConfigured || !db || !params.uid) return;
  try {
    await addDoc(collection(db, 'qrScans'), {
      uid: params.uid,
      checkpointId: params.checkpointId.slice(0, 40),
      nodeId: params.nodeId.slice(0, 64),
      label: params.label.slice(0, 140),
      floor: Math.trunc(params.floor),
      role: params.role,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not log qrScan event:', err);
  }
}

export async function logNavHistory(params: {
  uid: string;
  startNodeId: string;
  startLabel: string;
  destinationRoomId: string;
  destinationName: string;
  floorFrom: number;
  floorTo: number;
  distanceM: number;
}): Promise<void> {
  if (!isFirebaseConfigured || !db || !params.uid) return;
  try {
    await addDoc(collection(db, 'navHistory'), {
      uid: params.uid,
      startNodeId: params.startNodeId.slice(0, 64),
      startLabel: (params.startLabel || params.startNodeId).slice(0, 140),
      destinationRoomId: params.destinationRoomId.slice(0, 64),
      destinationName: (params.destinationName || params.destinationRoomId).slice(0, 140),
      floorFrom: Math.trunc(params.floorFrom),
      floorTo: Math.trunc(params.floorTo),
      distanceM: Math.max(0, Math.min(10000, Number(params.distanceM) || 0)),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not log navHistory:', err);
  }
}

export async function fetchUserNavHistory(uid: string, maxRows = 25): Promise<NavHistoryRecord[]> {
  if (!isFirebaseConfigured || !db || !uid) return [];
  try {
    const q = query(
      collection(db, 'navHistory'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid || ''),
        startNodeId: String(data.startNodeId || ''),
        startLabel: String(data.startLabel || ''),
        destinationRoomId: String(data.destinationRoomId || ''),
        destinationName: String(data.destinationName || ''),
        floorFrom: Number(data.floorFrom ?? 0),
        floorTo: Number(data.floorTo ?? 0),
        distanceM: Number(data.distanceM ?? 0),
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (err) {
    console.warn('Failed to fetch navHistory:', err);
    return [];
  }
}

export async function fetchUserQrScans(uid: string, maxRows = 25): Promise<QrScanRecord[]> {
  if (!isFirebaseConfigured || !db || !uid) return [];
  try {
    const q = query(
      collection(db, 'qrScans'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid || ''),
        checkpointId: String(data.checkpointId || ''),
        nodeId: String(data.nodeId || ''),
        label: String(data.label || ''),
        floor: Number(data.floor ?? 0),
        role: (data.role as QrScanRecord['role']) || 'visitor',
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (err) {
    console.warn('Failed to fetch qrScans:', err);
    return [];
  }
}

export async function fetchUserLoginEvents(uid: string, maxRows = 15): Promise<LoginEventRecord[]> {
  if (!isFirebaseConfigured || !db || !uid) return [];
  try {
    const q = query(
      collection(db, 'loginEvents'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid || ''),
        email: String(data.email || ''),
        role: (data.role as LoginEventRecord['role']) || 'student',
        status: 'success',
        userAgent: data.userAgent ? String(data.userAgent) : undefined,
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (err) {
    console.warn('Failed to fetch loginEvents:', err);
    return [];
  }
}

/**
 * Fetches live admin-managed checkpoints from Firestore `qrCheckpoints` collection.
 * Falls back cleanly to DEFAULT_QR_CHECKPOINTS if user is not signed in or collection is empty.
 */
export async function fetchLiveCheckpoints(): Promise<QrCheckpoint[]> {
  if (!isFirebaseConfigured || !db) return DEFAULT_QR_CHECKPOINTS;
  try {
    const snap = await getDocs(collection(db, 'qrCheckpoints'));
    if (snap.empty) return DEFAULT_QR_CHECKPOINTS;

    const remoteMap = new Map<string, QrCheckpoint>();
    for (const docSnap of snap.docs) {
      const d = docSnap.data();
      remoteMap.set(String(d.id || docSnap.id), {
        id: String(d.id || docSnap.id),
        nodeId: String(d.nodeId || ''),
        label: String(d.label || ''),
        shortLabel: String(d.shortLabel || d.label || docSnap.id),
        floor: Number(d.floor ?? 0),
        floorLabel: String(d.floorLabel || (Number(d.floor ?? 0) === 0 ? 'Ground Floor' : `Floor ${d.floor}`)),
        zone: (d.zone as QrCheckpoint['zone']) || 'corridor',
        enabled: Boolean(d.enabled),
        status: (d.status as QrCheckpoint['status']) || 'ready',
        description: String(d.description || ''),
        arHeadingDeg: typeof d.arHeadingDeg === 'number' ? d.arHeadingDeg : 0,
      });
    }

    // Merge remote admin updates over defaults (matching by nodeId when IDs are regenerated)
    const merged: QrCheckpoint[] = [];
    const seenNodes = new Set<string>();
    for (const remote of remoteMap.values()) {
      merged.push(remote);
      seenNodes.add(remote.nodeId);
    }
    for (const def of DEFAULT_QR_CHECKPOINTS) {
      if (!seenNodes.has(def.nodeId)) {
        merged.push(def);
      }
    }
    return merged;
  } catch {
    return DEFAULT_QR_CHECKPOINTS;
  }
}
