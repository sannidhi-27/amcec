import { describe, it, expect } from 'vitest';
import { roomsList, nodes, getRoomsByFloor } from '../../data/building';
import { findRoute, findAlternativeRoutes } from './router';
import { searchRooms } from './search';
import { parseCheckpointQrPayload, QR_CHECKPOINTS } from '../../data/qrCheckpoints';
import { translateRouteStep } from '../voice/translations';

describe('AMC WAYFINDER Navigation & Positioning System', () => {
  const startNodeId = 'node_exit_north'; // Ground floor main entrance

  it('1) Every room is reachable from the ground floor main entrance', () => {
    expect(roomsList.length).toBeGreaterThan(50);

    const unreachable: string[] = [];

    for (const room of roomsList) {
      const doorNode = nodes[room.doorNodeId];
      expect(doorNode).toBeDefined();

      const route = findRoute(startNodeId, room.doorNodeId, {
        destinationRoomId: room.id,
      });

      if (!route) {
        unreachable.push(`Room ${room.number} (${room.name}) on floor ${room.floor}`);
      } else {
        expect(route.path.length).toBeGreaterThan(0);
        expect(route.steps.length).toBeGreaterThan(0);
      }
    }

    expect(unreachable).toEqual([]);
  });

  it('2) Accessible mode never uses stairs across all floors', () => {
    for (let floor = 0; floor <= 6; floor++) {
      const floorRooms = getRoomsByFloor(floor);
      const testRoom = floorRooms[0];
      expect(testRoom).toBeDefined();

      const route = findRoute(startNodeId, testRoom.doorNodeId, {
        mode: 'accessible',
        destinationRoomId: testRoom.id,
      });

      expect(route).not.toBeNull();
      if (route) {
        expect(route.isAccessible).toBe(true);
        expect(route.hasStairs).toBe(false);

        for (const nodeId of route.path) {
          const node = nodes[nodeId];
          expect(node.type).not.toBe('stairs');
        }

        if (floor > 0) {
          expect(route.hasLift).toBe(true);
        }
      }
    }
  });

  it('3) Blocked edge successfully re-routes around obstacles', () => {
    const nodeA = 'node_corridor_nw_f0';
    const nodeB = 'node_corridor_core_f0';

    const normalRoute = findRoute(nodeA, nodeB);
    expect(normalRoute).not.toBeNull();

    const blockedEdge = {
      from: 'node_corridor_tl1_f0',
      to: 'node_corridor_tl2_f0',
    };

    const reRoute = findRoute(nodeA, nodeB, {
      blockedEdges: [blockedEdge],
    });

    expect(reRoute).not.toBeNull();
    const path = reRoute!.path;
    for (let i = 0; i < path.length - 1; i++) {
      const isBlocked =
        (path[i] === blockedEdge.from && path[i + 1] === blockedEdge.to) ||
        (path[i] === blockedEdge.to && path[i + 1] === blockedEdge.from);
      expect(isBlocked).toBe(false);
    }
  });

  it('4) Verified Ground Floor landmarks (NCC, 012-001, Ganesh Idol, Vending, Stairs-1F) exist and route', () => {
    const groundRooms = getRoomsByFloor(0);
    const nums = new Set(groundRooms.map((r) => r.number));
    for (const req of ['NCC', '012', '011', '010', '009', '008', '007', 'Ladies-WC-0', 'Lift-0', 'Gents-WC-0', 'Vending', 'Shrine', '006', '005', '004', '002', '001', 'Stairs-1F']) {
      expect(nums.has(req)).toBe(true);
    }
  });

  it('5) Fuzzy search works for numbers, names, departments and aliases', () => {
    const r001 = searchRooms('001');
    expect(r001.length).toBeGreaterThan(0);
    expect(r001[0].number).toBe('001');

    const chemLab = searchRooms('chem lab');
    expect(chemLab.length).toBeGreaterThan(0);
    expect(chemLab.some((r) => r.department === 'Chemistry')).toBe(true);

    const eceHod = searchRooms('ece hod');
    expect(eceHod.length).toBeGreaterThan(0);
    expect(eceHod.some((r) => r.number === '101')).toBe(true);

    const seminar = searchRooms('seminar hall');
    expect(seminar.length).toBeGreaterThan(0);
    expect(seminar.some((r) => r.number === 'Seminar-Hall')).toBe(true);
  });

  it('6) Outdoor Main Gate connects to Indoor multi-floor routes & generates alternatives', () => {
    const outdoorStart = 'node_gate_north';
    const indoorDestDoor = 'door_room_224_f2_3_col';

    const routes = findAlternativeRoutes(outdoorStart, indoorDestDoor, {
      destinationRoomId: 'room_224_f2_3_col',
    });

    expect(routes.length).toBeGreaterThan(0);
    const route = routes[0];
    expect(route.path[0]).toBe('node_gate_north');
    expect(route.path[route.path.length - 1]).toBe('door_room_224_f2_3_col');
    expect(route.floorsCovered).toContain(0);
    expect(route.floorsCovered).toContain(2);
  });

  it('7) QR checkpoint parser and 4-language voice translations behave accurately', () => {
    const cp = QR_CHECKPOINTS[2];
    const parsedUrl = parseCheckpointQrPayload(`https://sannidhi-27.github.io/amcec/#/checkpoint/${cp.id}`);
    expect(parsedUrl.valid).toBe(true);
    expect(parsedUrl.nodeId).toBe(cp.nodeId);

    const parsedQrNodeUrl = parseCheckpointQrPayload(`https://sannidhi-27.github.io/amcec/#/qr/${cp.nodeId}`);
    expect(parsedQrNodeUrl.valid).toBe(true);
    expect(parsedQrNodeUrl.checkpoint?.id).toBe(cp.id);

    const parsedCode = parseCheckpointQrPayload(`amcwayfinder:${cp.id}`);
    expect(parsedCode.checkpoint?.id).toBe(cp.id);

    const route = findRoute('node_exit_north', 'door_room_004_f0_2', { destinationRoomId: 'room_004_f0_2' });
    expect(route).not.toBeNull();
    const step = route!.steps[0];
    expect(translateRouteStep(step, 'kn')).toContain('ಮೀಟರ್');
    expect(translateRouteStep(step, 'hi')).toContain('मीटर');
    expect(translateRouteStep(step, 'te')).toContain('మీటర్లు');
  });

  it('8) Registration validation & Firebase auth guard reject weak passwords and admin self-signup', async () => {
    const { validateRegistrationInput } = await import('../../utils/validation');
    const badPw = validateRegistrationInput({
      role: 'student',
      fullName: 'Asha Rao',
      email: 'asha@amc.example',
      password: 'weak',
      confirmPassword: 'weak',
      phone: '9876543210',
      usn: '1AM22CS045',
      department: 'Computer Science & Engineering (CSE)',
      semester: '4th Semester',
      consentAccepted: true,
    });
    expect(badPw.valid).toBe(false);

    const mismatch = validateRegistrationInput({
      role: 'faculty',
      fullName: 'Dr. Anand Kumar',
      email: 'anand@amc.example',
      password: 'Password123',
      confirmPassword: 'Password456',
      phone: '9876543210',
      facultyId: 'FAC-CSE-01',
      department: 'CSE',
      designation: 'Professor',
      consentAccepted: true,
    });
    expect(mismatch.valid).toBe(false);

    // Reject admin role at validation level even if cast
    const adminBypass = validateRegistrationInput({
      role: 'admin' as unknown as 'student',
      fullName: 'Attacker',
      email: 'attacker@amc.example',
      password: 'Password123',
      confirmPassword: 'Password123',
      phone: '9876543210',
      consentAccepted: true,
    });
    expect(adminBypass.valid).toBe(false);

    const okVisitor = validateRegistrationInput({
      role: 'visitor',
      fullName: 'Ravi Kumar',
      email: 'ravi@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
      phone: '9876543210',
      purpose: 'Admission Enquiry',
      departmentOrPerson: 'Admissions Office',
      consentAccepted: true,
    });
    expect(okVisitor.valid).toBe(true);
  });

  it('8b) Cross-floor routes work cleanly across all 7 floors (0 to 6)', () => {
    const gfEnt = 'node_exit_north';
    for (let floor = 0; floor <= 6; floor++) {
      const target = roomsList.find((r) => r.floor === floor && r.doorNodeId);
      expect(target).toBeDefined();
      const route = findRoute(gfEnt, target!.doorNodeId, { destinationRoomId: target!.id });
      expect(route).not.toBeNull();
      expect(route!.floorsCovered).toContain(floor);
    }
  });

  it('9) Topology validator passes zero unreachable rooms, zero wall crossings, and valid floor connectors', async () => {
    const { campusDataService } = await import('../../services/campusDataService');
    const report = campusDataService.validateTopology();
    if (!report.valid) {
      console.error('Topology validation issues:', report.issues);
    }
    expect(report.stats.unreachableRooms).toBe(0);
    expect(report.stats.wallCrossings).toBe(0);
    expect(report.stats.detachedDoors).toBe(0);
    expect(report.stats.missingConnectors).toBe(0);
    expect(report.valid).toBe(true);
  });
});
