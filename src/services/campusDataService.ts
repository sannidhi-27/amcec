import rawConfig from '../data/campus.config.json';
import { CampusConfig, Building, Room, NavNode, NavEdge, Notice, CampusEvent, TimetableSlot, WallSegment, FloorPlanFile } from '../data/types';
import { CampusConfigSchema, FloorPlanFileSchema } from '../data/schema';
import { FLOOR_PLANS } from '../data/floors';
import { validateCampusTopology, TopologyValidationReport } from '../lib/nav/validator';

const STORAGE_KEY = 'amc_wayfinder_config_v6';

class CampusDataService {
  private config: CampusConfig;

  constructor() {
    this.config = this.loadConfig();
  }

  private loadConfig(): CampusConfig {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        const validated = CampusConfigSchema.safeParse(parsed);
        if (validated.success) {
          return validated.data;
        } else {
          console.warn('Stored config invalid, falling back to bundled default:', validated.error);
        }
      }
    } catch (e) {
      console.warn('Error reading from localStorage:', e);
    }
    return rawConfig as unknown as CampusConfig;
  }

  public getConfig(): CampusConfig {
    return this.config;
  }

  public saveConfig(newConfig: CampusConfig): void {
    this.config = newConfig;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newConfig));
    } catch (e) {
      console.error('Failed to save config to localStorage:', e);
    }
  }

  public resetToDefaults(): CampusConfig {
    localStorage.removeItem(STORAGE_KEY);
    this.config = rawConfig as unknown as CampusConfig;
    return this.config;
  }

  public exportToJson(): string {
    return JSON.stringify(this.config, null, 2);
  }

  public importFromJson(jsonString: string): { success: boolean; error?: string } {
    try {
      const parsed = JSON.parse(jsonString);
      const validated = CampusConfigSchema.safeParse(parsed);
      if (!validated.success) {
        return {
          success: false,
          error: validated.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join(', '),
        };
      }
      this.saveConfig(validated.data);
      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Invalid JSON format' };
    }
  }

  // Building CRUD
  public getBuildings(): Building[] {
    return this.config.buildings;
  }

  public getBuildingById(id: string): Building | undefined {
    return this.config.buildings.find((b) => b.id === id);
  }

  public saveBuilding(building: Building): void {
    const idx = this.config.buildings.findIndex((b) => b.id === building.id);
    const updated = [...this.config.buildings];
    if (idx >= 0) {
      updated[idx] = building;
    } else {
      updated.push(building);
    }
    this.saveConfig({ ...this.config, buildings: updated });
  }

  public deleteBuilding(id: string): void {
    const updated = this.config.buildings.filter((b) => b.id !== id);
    this.saveConfig({ ...this.config, buildings: updated });
  }

  // Room CRUD
  public getRooms(): Record<string, Room> {
    return this.config.rooms;
  }

  public getRoomById(id: string): Room | undefined {
    return this.config.rooms[id];
  }

  public getRoomsList(): Room[] {
    return Object.values(this.config.rooms);
  }

  public saveRoom(room: Room): void {
    const updatedRooms = { ...this.config.rooms, [room.id]: room };
    this.saveConfig({ ...this.config, rooms: updatedRooms });
  }

  public deleteRoom(id: string): void {
    const updatedRooms = { ...this.config.rooms };
    delete updatedRooms[id];
    this.saveConfig({ ...this.config, rooms: updatedRooms });
  }

  // Node & Edge CRUD
  public getNodes(): Record<string, NavNode> {
    return this.config.nodes;
  }

  public getEdges(): NavEdge[] {
    return this.config.edges;
  }

  public saveNode(node: NavNode): void {
    const updatedNodes = { ...this.config.nodes, [node.id]: node };
    this.saveConfig({ ...this.config, nodes: updatedNodes });
  }

  public deleteNode(id: string): void {
    const updatedNodes = { ...this.config.nodes };
    delete updatedNodes[id];
    const updatedEdges = this.config.edges.filter((e) => e.from !== id && e.to !== id);
    this.saveConfig({ ...this.config, nodes: updatedNodes, edges: updatedEdges });
  }

  public saveEdge(edge: NavEdge): void {
    const idx = this.config.edges.findIndex((e) => e.id === edge.id);
    const updatedEdges = [...this.config.edges];
    if (idx >= 0) {
      updatedEdges[idx] = edge;
    } else {
      updatedEdges.push(edge);
    }
    this.saveConfig({ ...this.config, edges: updatedEdges });
  }

  public deleteEdge(id: string): void {
    const updatedEdges = this.config.edges.filter((e) => e.id !== id);
    this.saveConfig({ ...this.config, edges: updatedEdges });
  }

  // Notices CRUD
  public getNotices(): Notice[] {
    return this.config.notices;
  }

  public saveNotice(notice: Notice): void {
    const idx = this.config.notices.findIndex((n) => n.id === notice.id);
    const updated = [...this.config.notices];
    if (idx >= 0) {
      updated[idx] = notice;
    } else {
      updated.unshift(notice);
    }
    this.saveConfig({ ...this.config, notices: updated });
  }

  public deleteNotice(id: string): void {
    const updated = this.config.notices.filter((n) => n.id !== id);
    this.saveConfig({ ...this.config, notices: updated });
  }

  // Timetables
  public getStudentTimetable(): TimetableSlot[] {
    return this.config.timetables.student;
  }

  public getTeacherTimetable(): TimetableSlot[] {
    return this.config.timetables.teacher;
  }

  // Personal Search / Navigation Log History
  public logSearch(query: string, roomId?: string): void {
    try {
      const key = 'amc_wayfinder_nav_history_v1';
      const cur = this.getRecentNavLogs();
      const next = [{ query, roomId, timestamp: Date.now() }, ...cur].slice(0, 25);
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }

  public getRecentNavLogs(): Array<{ query: string; roomId?: string; timestamp: number }> {
    try {
      const raw = localStorage.getItem('amc_wayfinder_nav_history_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  // Floor-wise geometry, walls, verification state & drop-in JSON import/export
  public getFloorWalls(floor: number): WallSegment[] {
    const fl = this.config.floors.find((f) => f.floor === floor);
    if (fl?.walls && fl.walls.length > 0) return fl.walls;
    return FLOOR_PLANS[floor]?.walls || [];
  }

  public isFloorGeometryVerified(floor: number): boolean {
    const fl = this.config.floors.find((f) => f.floor === floor);
    if (fl && typeof fl.geometryVerified === 'boolean') return fl.geometryVerified;
    return FLOOR_PLANS[floor]?.geometryVerified ?? false;
  }

  public getFloorVerificationNote(floor: number): string {
    return (
      FLOOR_PLANS[floor]?.verificationNote ||
      'Unverified map data — schematic coordinates pending official floor plan.'
    );
  }

  public saveFloorWalls(floor: number, walls: WallSegment[], verified = false): void {
    const updatedFloors = this.config.floors.map((f) =>
      f.floor === floor ? { ...f, walls, geometryVerified: verified } : f
    );
    this.saveConfig({ ...this.config, floors: updatedFloors });
  }

  public exportFloorPlanJson(floor: number): string {
    const fl = this.config.floors.find((f) => f.floor === floor);
    const rooms = Object.values(this.config.rooms).filter((r) => r.floor === floor);
    const nodes = Object.values(this.config.nodes).filter((n) => n.floor === floor);
    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = this.config.edges.filter((e) => nodeIds.has(e.from) || nodeIds.has(e.to));

    const payload: FloorPlanFile = {
      floor,
      name: fl?.name || `Floor ${floor}`,
      shortName: fl?.shortName || String(floor),
      elevation: fl?.elevation ?? floor * 4,
      geometryVerified: this.isFloorGeometryVerified(floor),
      verificationNote: this.getFloorVerificationNote(floor),
      walls: this.getFloorWalls(floor),
      rooms,
      nodes,
      edges,
    };
    return JSON.stringify(payload, null, 2);
  }

  public importFloorPlanJson(floor: number, jsonString: string): { success: boolean; error?: string } {
    try {
      const parsed = JSON.parse(jsonString);
      const validated = FloorPlanFileSchema.safeParse({ ...parsed, floor });
      if (!validated.success) {
        return {
          success: false,
          error: validated.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
        };
      }

      const data = validated.data;
      const nextRooms = { ...this.config.rooms };
      for (const id of Object.keys(nextRooms)) {
        if (nextRooms[id].floor === floor) delete nextRooms[id];
      }
      for (const r of data.rooms) nextRooms[r.id] = r;

      const nextNodes = { ...this.config.nodes };
      const removedNodeIds = new Set<string>();
      for (const id of Object.keys(nextNodes)) {
        if (nextNodes[id].floor === floor && !nextNodes[id].type.startsWith('outdoor')) {
          removedNodeIds.add(id);
          delete nextNodes[id];
        }
      }
      for (const n of data.nodes) nextNodes[n.id] = n;

      const incomingEdgeIds = new Set(data.edges.map((e) => e.id));
      const keptEdges = this.config.edges.filter(
        (e) => !incomingEdgeIds.has(e.id) && !(removedNodeIds.has(e.from) && removedNodeIds.has(e.to))
      );
      const nextEdges = [...keptEdges, ...data.edges];

      const nextFloors = this.config.floors.map((f) =>
        f.floor === floor
          ? { ...f, walls: data.walls, geometryVerified: data.geometryVerified }
          : f
      );

      this.saveConfig({
        ...this.config,
        floors: nextFloors,
        rooms: nextRooms,
        nodes: nextNodes,
        edges: nextEdges,
      });

      return { success: true };
    } catch (e: any) {
      return { success: false, error: e?.message || 'Invalid JSON floor file' };
    }
  }

  public validateTopology(): TopologyValidationReport {
    const wallsByFloor: Record<number, WallSegment[]> = {};
    for (const fl of this.config.floors) {
      wallsByFloor[fl.floor] = this.getFloorWalls(fl.floor);
    }
    return validateCampusTopology({
      rooms: Object.values(this.config.rooms),
      nodes: this.config.nodes,
      edges: this.config.edges,
      wallsByFloor,
      startNodeId: 'node_exit_north',
    });
  }
}

export const campusDataService = new CampusDataService();
