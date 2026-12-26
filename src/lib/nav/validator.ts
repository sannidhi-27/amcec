import { NavEdge, NavNode, Room, WallSegment } from '../../data/types';

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning';
  code: 'UNREACHABLE_ROOM' | 'EDGE_CROSSES_WALL' | 'DOOR_NOT_ON_CORRIDOR' | 'MISSING_FLOOR_CONNECTOR';
  floor: number;
  message: string;
  targetId?: string;
}

export interface TopologyValidationReport {
  valid: boolean;
  checkedAt: number;
  issues: ValidationIssue[];
  stats: {
    totalRooms: number;
    unreachableRooms: number;
    wallCrossings: number;
    detachedDoors: number;
    missingConnectors: number;
  };
}

/**
 * Pure 2D segment intersection check (excluding endpoint touches so doors terminating near wall corners don't false-trigger).
 */
export function segmentsProperlyIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): boolean {
  const ccw = (p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);

  // Exclude near-collinear endpoint touches within 0.25m tolerance
  const distToSeg = (px: number, py: number, x1: number, y1: number, x2: number, y2: number) => {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  };

  if (
    distToSeg(ax, ay, cx, cy, dx, dy) < 0.25 ||
    distToSeg(bx, by, cx, cy, dx, dy) < 0.25
  ) {
    return false;
  }

  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

/**
 * Validates indoor floor graph topology against strict AMC WAYFINDER rules:
 * 1. Unreachable rooms (BFS from Ground Floor main entrance `node_exit_north`)
 * 2. Corridor/door edges crossing wall segments
 * 3. Room doors that are not connected to any corridor/junction/exit node
 * 4. Missing staircase/lift floor connectors between adjacent floors (0..6)
 */
export function validateCampusTopology(params: {
  rooms: Room[];
  nodes: Record<string, NavNode>;
  edges: NavEdge[];
  wallsByFloor?: Record<number, WallSegment[]>;
  startNodeId?: string;
}): TopologyValidationReport {
  const { rooms, nodes, edges, wallsByFloor = {}, startNodeId = 'node_exit_north' } = params;
  const issues: ValidationIssue[] = [];

  // Build undirected adjacency for reachability & door connectivity
  const adj = new Map<string, { to: string; edge: NavEdge }[]>();
  for (const id of Object.keys(nodes)) adj.set(id, []);
  for (const e of edges) {
    if (!nodes[e.from] || !nodes[e.to]) continue;
    adj.get(e.from)!.push({ to: e.to, edge: e });
    if (e.bidirectional !== false) {
      adj.get(e.to)!.push({ to: e.from, edge: e });
    }
  }

  // 1. Reachability BFS
  const visited = new Set<string>();
  if (nodes[startNodeId]) {
    const queue = [startNodeId];
    visited.add(startNodeId);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const next of adj.get(cur) || []) {
        if (!visited.has(next.to)) {
          visited.add(next.to);
          queue.push(next.to);
        }
      }
    }
  }

  let unreachableRooms = 0;
  let detachedDoors = 0;

  for (const room of rooms) {
    const door = nodes[room.doorNodeId];
    if (!door) {
      unreachableRooms++;
      detachedDoors++;
      issues.push({
        id: `missing-door-${room.id}`,
        severity: 'error',
        code: 'DOOR_NOT_ON_CORRIDOR',
        floor: room.floor,
        targetId: room.id,
        message: `Room ${room.number} (${room.name}) references missing door node "${room.doorNodeId}".`,
      });
      continue;
    }

    if (!visited.has(door.id)) {
      unreachableRooms++;
      issues.push({
        id: `unreach-${room.id}`,
        severity: 'error',
        code: 'UNREACHABLE_ROOM',
        floor: room.floor,
        targetId: room.id,
        message: `Room ${room.number} (${room.name}) on Floor ${room.floor} is unreachable from entrance.`,
      });
    }

    // Check door is attached to at least one corridor/junction/stairs/lift/exit neighbor
    const neighbors = adj.get(door.id) || [];
    const connectedToWalkway = neighbors.some((n) => {
      const target = nodes[n.to];
      return (
        target &&
        ['corridor', 'junction', 'stairs', 'lift', 'exit'].includes(target.type)
      );
    });
    if (!connectedToWalkway && !['corridor', 'junction', 'stairs', 'lift', 'exit'].includes(door.type)) {
      detachedDoors++;
      issues.push({
        id: `detached-door-${room.id}`,
        severity: 'error',
        code: 'DOOR_NOT_ON_CORRIDOR',
        floor: room.floor,
        targetId: room.id,
        message: `Door for Room ${room.number} is not connected to a corridor or junction node.`,
      });
    }
  }

  // 2. Check indoor corridor/door edges crossing walls on the same floor
  const OUTDOOR_NODE_TYPES = new Set(['outdoor_path', 'outdoor_gate', 'outdoor_junction', 'building_entry']);
  let wallCrossings = 0;
  for (const e of edges) {
    if (e.type === 'outdoor') continue;
    const a = nodes[e.from];
    const b = nodes[e.to];
    if (!a || !b || a.floor !== b.floor) continue;
    if (OUTDOOR_NODE_TYPES.has(a.type) || OUTDOOR_NODE_TYPES.has(b.type)) continue;
    const floorWalls = wallsByFloor[a.floor] || [];
    for (const wall of floorWalls) {
      if (segmentsProperlyIntersect(a.x, a.y, b.x, b.y, wall.x1, wall.y1, wall.x2, wall.y2)) {
        wallCrossings++;
        issues.push({
          id: `wall-cross-${e.id}-${wall.id}`,
          severity: 'error',
          code: 'EDGE_CROSSES_WALL',
          floor: a.floor,
          targetId: e.id,
          message: `Edge ${e.from} -> ${e.to} crosses wall "${wall.id}" on Floor ${a.floor}.`,
        });
      }
    }
  }

  // 3. Check missing floor connectors between adjacent floors (0..5 <-> 1..6)
  let missingConnectors = 0;
  for (let f = 0; f < 6; f++) {
    const hasConnector = edges.some((e) => {
      const a = nodes[e.from];
      const b = nodes[e.to];
      if (!a || !b) return false;
      const connectsFloors =
        (a.floor === f && b.floor === f + 1) || (a.floor === f + 1 && b.floor === f);
      return connectsFloors && (e.type === 'stairs' || e.type === 'lift');
    });

    if (!hasConnector) {
      missingConnectors++;
      issues.push({
        id: `connector-${f}-${f + 1}`,
        severity: 'error',
        code: 'MISSING_FLOOR_CONNECTOR',
        floor: f,
        message: `Missing stairs or lift connector between Floor ${f} and Floor ${f + 1}.`,
      });
    }
  }

  return {
    valid: issues.filter((i) => i.severity === 'error').length === 0,
    checkedAt: Date.now(),
    issues,
    stats: {
      totalRooms: rooms.length,
      unreachableRooms,
      wallCrossings,
      detachedDoors,
      missingConnectors,
    },
  };
}
