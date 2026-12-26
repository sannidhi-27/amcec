export interface QrCheckpoint {
  id: string; // Short opaque unique ID (e.g. GF-ENT-01, F1-STR-L)
  nodeId: string;
  label: string;
  shortLabel: string;
  floor: number;
  floorLabel: string;
  zone: 'entrance' | 'lobby' | 'corridor' | 'stairs' | 'lift' | 'landmark';
  description: string;
  arHeadingDeg: number;
  status: 'ready' | 'pending_plan';
  enabled: boolean;
}

export const PUBLIC_SITE_URL = 'https://sannidhi-27.github.io/amcec/';

export const DEFAULT_QR_CHECKPOINTS: QrCheckpoint[] = [
  {
    id: 'SITE-GATE-01',
    nodeId: 'node_gate_north',
    label: 'AMC Campus Main Gate (South Entrance)',
    shortLabel: 'Main Gate',
    floor: 0,
    floorLabel: 'Campus Entrance',
    zone: 'entrance',
    description: 'Primary campus entry gate facing Admin Block & Central Avenue.',
    arHeadingDeg: 0,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'GF-ENT-01',
    nodeId: 'node_exit_north',
    label: 'Main Academic Block — Ground Floor Entrance',
    shortLabel: 'Ground Entrance',
    floor: 0,
    floorLabel: 'Ground Floor',
    zone: 'entrance',
    description: 'Main lobby entry facing the Central Ganesh Idol & Reception.',
    arHeadingDeg: 0,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'GF-GN-01',
    nodeId: 'node_corridor_core_f0',
    label: 'Central Ganesh Idol & Ground Atrium',
    shortLabel: 'Ganesh Idol Lobby',
    floor: 0,
    floorLabel: 'Ground Floor',
    zone: 'landmark',
    description: 'Central Ground Floor landmark opposite Lift and Snack Vending Machine.',
    arHeadingDeg: 0,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'GF-LFT-01',
    nodeId: 'node_lift_f0',
    label: 'Ground Floor Lift & Washroom Area',
    shortLabel: 'Ground Lift',
    floor: 0,
    floorLabel: 'Ground Floor',
    zone: 'lift',
    description: 'Passenger lift beside Ladies & Gents Washrooms serving Ground to 6th Floor.',
    arHeadingDeg: 180,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'GF-COR-E1',
    nodeId: 'node_corridor_tr2_f0',
    label: 'Ground Floor East Corridor (Rooms 008–012 & NCC)',
    shortLabel: 'GF East Corridor',
    floor: 0,
    floorLabel: 'Ground Floor',
    zone: 'corridor',
    description: 'East wing corridor leading to Rooms 008–010, Physics Labs 011–012, and NCC.',
    arHeadingDeg: 90,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'GF-COR-W1',
    nodeId: 'node_corridor_tl2_f0',
    label: 'Ground Floor West Corridor (Rooms 001–006 & Library)',
    shortLabel: 'GF West Corridor',
    floor: 0,
    floorLabel: 'Ground Floor',
    zone: 'corridor',
    description: 'West wing corridor leading to Chemistry Labs 005/002, Library 004, and Stairs.',
    arHeadingDeg: 270,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'GF-STR-L',
    nodeId: 'node_stairs_bl_f0',
    label: 'Ground Floor Left Corner Staircase',
    shortLabel: 'Left Stairs (GF)',
    floor: 0,
    floorLabel: 'Ground Floor',
    zone: 'stairs',
    description: 'Left wing corner staircase connecting Ground Floor to 1st–5th Floors.',
    arHeadingDeg: 180,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'GF-STR-R',
    nodeId: 'node_stairs_br_f0',
    label: 'Ground Floor Right Corner Staircase',
    shortLabel: 'Right Stairs (GF)',
    floor: 0,
    floorLabel: 'Ground Floor',
    zone: 'stairs',
    description: 'Right wing corner staircase connecting Ground Floor to upper wings.',
    arHeadingDeg: 180,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'GF-STR-1F',
    nodeId: 'node_stairs_front_f0',
    label: 'Direct Ground-to-First-Floor Staircase',
    shortLabel: 'Front Stairs (GF->1F)',
    floor: 0,
    floorLabel: 'Ground Floor',
    zone: 'stairs',
    description: 'Staircase near Room 001 connecting Ground Floor directly to First Floor.',
    arHeadingDeg: 0,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'F1-LOB-01',
    nodeId: 'node_corridor_core_f1',
    label: 'First Floor Central Lobby (ECE & Maths)',
    shortLabel: '1st Floor Lobby',
    floor: 1,
    floorLabel: '1st Floor',
    zone: 'lobby',
    description: 'Central landing outside First Floor lift and circular core stairs.',
    arHeadingDeg: 0,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'F2-LOB-01',
    nodeId: 'node_corridor_core_f2',
    label: 'Second Floor Central Lobby (CSE & ISE)',
    shortLabel: '2nd Floor Lobby',
    floor: 2,
    floorLabel: '2nd Floor',
    zone: 'lobby',
    description: 'Second Floor central corridor junction near CSE & ISE HOD wings.',
    arHeadingDeg: 0,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'F3-LOB-01',
    nodeId: 'node_corridor_core_f3',
    label: 'Third Floor Central Lobby (Rooms 301–320)',
    shortLabel: '3rd Floor Lobby',
    floor: 3,
    floorLabel: '3rd Floor',
    zone: 'lobby',
    description: 'Third Floor central junction beside lift and circular core.',
    arHeadingDeg: 0,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'F4-LOB-01',
    nodeId: 'node_corridor_core_f4',
    label: 'Fourth Floor Central Lobby (Circular Core Top)',
    shortLabel: '4th Floor Lobby',
    floor: 4,
    floorLabel: '4th Floor',
    zone: 'lobby',
    description: 'Fourth Floor landing at the top of the central circular core.',
    arHeadingDeg: 0,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'F5-LOB-01',
    nodeId: 'node_corridor_core_f5',
    label: 'Fifth Floor Central Lobby (Research Labs)',
    shortLabel: '5th Floor Lobby',
    floor: 5,
    floorLabel: '5th Floor',
    zone: 'lobby',
    description: 'Fifth Floor central corridor beside lift landing.',
    arHeadingDeg: 0,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'F6-LOB-01',
    nodeId: 'node_corridor_core_f6',
    label: 'Sixth Floor Central Lobby (Seminar Hall)',
    shortLabel: '6th Floor Lobby',
    floor: 6,
    floorLabel: '6th Floor',
    zone: 'lobby',
    description: 'Sixth Floor lift foyer leading to Main Seminar Hall.',
    arHeadingDeg: 0,
    status: 'ready',
    enabled: true,
  },
  {
    id: 'GF-003-PENDING',
    nodeId: 'door_room_003_f0_1',
    label: 'Room 003 Checkpoint (Pending Official Floor Plan)',
    shortLabel: 'Room 003 (Pending)',
    floor: 0,
    floorLabel: 'Ground Floor',
    zone: 'corridor',
    description: 'Location unconfirmed on Ground Floor; checkpoint QR withheld until plan verification.',
    arHeadingDeg: 0,
    status: 'pending_plan',
    enabled: false,
  },
];

const CHECKPOINT_OVERRIDES_KEY = 'amc_wayfinder_checkpoint_registry_v1';

export function getRegisteredCheckpoints(): QrCheckpoint[] {
  if (typeof window === 'undefined') return DEFAULT_QR_CHECKPOINTS;
  try {
    const raw = localStorage.getItem(CHECKPOINT_OVERRIDES_KEY);
    if (!raw) return DEFAULT_QR_CHECKPOINTS;
    const saved = JSON.parse(raw) as QrCheckpoint[];
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_QR_CHECKPOINTS;
  } catch {
    return DEFAULT_QR_CHECKPOINTS;
  }
}

export function saveRegisteredCheckpoints(list: QrCheckpoint[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(CHECKPOINT_OVERRIDES_KEY, JSON.stringify(list));
}

export const QR_CHECKPOINTS = DEFAULT_QR_CHECKPOINTS;

export function getPublicBaseUrl(): string {
  const envUrl = (import.meta.env.VITE_PUBLIC_URL as string | undefined)?.trim();
  if (envUrl) return envUrl.endsWith('/') ? envUrl : `${envUrl}/`;
  return PUBLIC_SITE_URL;
}

export function buildCheckpointQrUrl(checkpoint: QrCheckpoint): string {
  const base = getPublicBaseUrl().replace(/\/+$/, '');
  return `${base}/#/checkpoint/${encodeURIComponent(checkpoint.id)}`;
}

export function validateCheckpointId(
  checkpointId: string,
  registry: QrCheckpoint[] = getRegisteredCheckpoints()
): { valid: boolean; checkpoint?: QrCheckpoint; reason?: string } {
  const clean = checkpointId.trim().toUpperCase();
  if (!clean) return { valid: false, reason: 'Empty checkpoint ID.' };

  const found = registry.find((c) => c.id.toUpperCase() === clean);
  if (!found) {
    return { valid: false, reason: `Unknown checkpoint ID "${checkpointId}".` };
  }
  if (found.status === 'pending_plan') {
    return { valid: false, checkpoint: found, reason: `Checkpoint "${found.id}" is pending floor-plan verification.` };
  }
  if (!found.enabled) {
    return { valid: false, checkpoint: found, reason: `Checkpoint "${found.id}" is currently disabled by administrator.` };
  }
  return { valid: true, checkpoint: found };
}

export function parseCheckpointQrPayload(
  raw: string,
  registry: QrCheckpoint[] = getRegisteredCheckpoints()
): { valid: boolean; nodeId?: string; checkpoint?: QrCheckpoint; reason?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, reason: 'Empty QR content.' };

  // Public site root URL MUST NOT set indoor position
  const normalizedUrl = trimmed.replace(/\/+$/, '').toLowerCase();
  const baseNorm = getPublicBaseUrl().replace(/\/+$/, '').toLowerCase();
  if (normalizedUrl === baseNorm || normalizedUrl === `${baseNorm}/#` || normalizedUrl === `${baseNorm}/#/`) {
    return {
      valid: false,
      reason: 'Public campus entry QR opens the website only and does not verify indoor position.',
    };
  }

  // Match #/checkpoint/<ID>
  const hashCpMatch = trimmed.match(/#\/checkpoint\/([^/?#]+)/i);
  if (hashCpMatch) {
    const id = decodeURIComponent(hashCpMatch[1]);
    const check = validateCheckpointId(id, registry);
    return check.valid && check.checkpoint
      ? { valid: true, nodeId: check.checkpoint.nodeId, checkpoint: check.checkpoint }
      : { valid: false, checkpoint: check.checkpoint, reason: check.reason };
  }

  // Match #/qr/<nodeId_or_checkpointId>
  const hashQrMatch = trimmed.match(/#\/qr\/([^/?#]+)/i);
  if (hashQrMatch) {
    const target = decodeURIComponent(hashQrMatch[1]).trim();
    const byId = validateCheckpointId(target, registry);
    if (byId.valid && byId.checkpoint) {
      return { valid: true, nodeId: byId.checkpoint.nodeId, checkpoint: byId.checkpoint };
    }
    const byNode = registry.find((c) => c.nodeId.toLowerCase() === target.toLowerCase());
    if (byNode) {
      const nodeCheck = validateCheckpointId(byNode.id, registry);
      return nodeCheck.valid
        ? { valid: true, nodeId: byNode.nodeId, checkpoint: byNode }
        : { valid: false, checkpoint: byNode, reason: nodeCheck.reason };
    }
    return { valid: false, checkpoint: byId.checkpoint, reason: byId.reason || `Unknown QR node "${target}".` };
  }

  // Match legacy query format ?cp=<ID> or ?checkpoint=<nodeId>
  if (trimmed.includes('checkpoint=') || trimmed.includes('cp=')) {
    try {
      const urlPart = trimmed.includes('#') ? trimmed.split('#')[1] : trimmed;
      const queryStr = urlPart.includes('?') ? urlPart.split('?')[1] : '';
      const params = new URLSearchParams(queryStr);
      const cpId = params.get('cp') || params.get('checkpoint') || '';
      const check = validateCheckpointId(cpId, registry);
      if (check.valid && check.checkpoint) {
        return { valid: true, nodeId: check.checkpoint.nodeId, checkpoint: check.checkpoint };
      }
      const byNode = registry.find((c) => c.nodeId === cpId);
      if (byNode) {
        const nodeCheck = validateCheckpointId(byNode.id, registry);
        return nodeCheck.valid
          ? { valid: true, nodeId: byNode.nodeId, checkpoint: byNode }
          : { valid: false, checkpoint: byNode, reason: nodeCheck.reason };
      }
    } catch {
      // fall through
    }
  }

  // Direct ID or prefix amcwayfinder:<ID>
  const stripped = trimmed.replace(/^amcwayfinder:/i, '').replace(/^campusnav:/i, '').trim();
  const byId = validateCheckpointId(stripped, registry);
  if (byId.valid && byId.checkpoint) {
    return { valid: true, nodeId: byId.checkpoint.nodeId, checkpoint: byId.checkpoint };
  }
  if (byId.checkpoint) {
    return { valid: false, checkpoint: byId.checkpoint, reason: byId.reason };
  }

  // Match by nodeId directly
  const byNode = registry.find((c) => c.nodeId.toLowerCase() === stripped.toLowerCase());
  if (byNode) {
    const nodeCheck = validateCheckpointId(byNode.id, registry);
    return nodeCheck.valid
      ? { valid: true, nodeId: byNode.nodeId, checkpoint: byNode }
      : { valid: false, checkpoint: byNode, reason: nodeCheck.reason };
  }

  return { valid: false, reason: `Unrecognized checkpoint code "${trimmed}".` };
}
