import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useNavStore } from '../../store/useNavStore';
import { NavNode } from '../../data/types';

interface FirstPersonWalkerProps {
  explodeFactor: number;
  controlsRef: React.RefObject<OrbitControlsImpl>;
}

interface PolySegment {
  from: THREE.Vector3;
  to: THREE.Vector3;
  fromNode: NavNode;
  toNode: NavNode;
  length: number;
  startDist: number;
  endDist: number;
  isVertical: boolean;
  isLift: boolean;
}

const OUTDOOR_TYPES = new Set(['outdoor_gate', 'outdoor_path', 'outdoor_junction', 'building_entry']);

/**
 * Computes exact indoor polyline segments from an A* NavigationRoute.
 * Filters out outdoor approach nodes beyond building entrance so indoor camera
 * walks strictly along mapped indoor corridors, stairs, lifts, and doors.
 */
export function buildIndoorSegments(nodes: NavNode[], explodeFactor: number): {
  segments: PolySegment[];
  totalLength: number;
  indoorNodes: NavNode[];
} {
  const firstIndoorIdx = nodes.findIndex((n) => !OUTDOOR_TYPES.has(n.type));
  const indoorNodes = firstIndoorIdx >= 0 ? nodes.slice(firstIndoorIdx) : nodes;

  const segments: PolySegment[] = [];
  let accum = 0;

  for (let i = 0; i < indoorNodes.length - 1; i++) {
    const a = indoorNodes[i];
    const b = indoorNodes[i + 1];

    const ay = a.floor * 4.0 * (1 + explodeFactor * 2.5);
    const by = b.floor * 4.0 * (1 + explodeFactor * 2.5);
    const from = new THREE.Vector3(a.x, ay, a.y);
    const to = new THREE.Vector3(b.x, by, b.y);
    const len = Math.max(0.2, from.distanceTo(to));

    segments.push({
      from,
      to,
      fromNode: a,
      toNode: b,
      length: len,
      startDist: accum,
      endDist: accum + len,
      isVertical: a.floor !== b.floor,
      isLift: a.type === 'lift' || b.type === 'lift',
    });

    accum += len;
  }

  return { segments, totalLength: accum, indoorNodes };
}

export const FirstPersonWalker: React.FC<FirstPersonWalkerProps> = ({ explodeFactor, controlsRef }) => {
  const { camera } = useThree();
  const {
    route,
    cameraViewMode,
    isNavigating,
    isPaused,
    navProgress,
    walkSpeed,
    currentStepIndex,
    recenterSignal,
    setNavProgress,
    setCurrentStepIndex,
    setSelectedFloor,
  } = useNavStore();

  const walkerRef = useRef<THREE.Group>(null);
  const progressRef = useRef(navProgress);
  const smoothLookAtRef = useRef(new THREE.Vector3(0, 1.65, 16));
  const smoothHeadingRef = useRef(new THREE.Vector3(0, 0, 1));

  // Keep ref in sync if user manually jumps steps or resets
  useEffect(() => {
    progressRef.current = navProgress;
  }, [navProgress]);

  const { segments, totalLength, indoorNodes } = useMemo(() => {
    if (!route || route.nodes.length < 2) {
      return { segments: [], totalLength: 0, indoorNodes: [] };
    }
    return buildIndoorSegments(route.nodes, explodeFactor);
  }, [route, explodeFactor]);

  // Recenter camera cleanly onto current progress position
  useEffect(() => {
    if (!segments.length || totalLength <= 0) return;
    const dist = progressRef.current * totalLength;
    const seg = segments.find((s) => dist >= s.startDist && dist <= s.endDist) || segments[segments.length - 1];
    const t = seg.length > 0 ? (dist - seg.startDist) / seg.length : 0;
    const pos = new THREE.Vector3().lerpVectors(seg.from, seg.to, THREE.MathUtils.clamp(t, 0, 1));

    if (cameraViewMode === 'first-person') {
      const dir = new THREE.Vector3().subVectors(seg.to, seg.from);
      if (dir.lengthSq() > 0.001) dir.normalize();
      else dir.set(0, 0, 1);

      camera.position.set(pos.x, pos.y + 1.68, pos.z);
      const look = new THREE.Vector3(pos.x + dir.x * 4, pos.y + 1.62, pos.z + dir.z * 4);
      smoothLookAtRef.current.copy(look);
      camera.lookAt(look);
    } else if (cameraViewMode === 'overhead') {
      camera.position.set(pos.x, pos.y + 28, pos.z + 10);
      if (controlsRef.current) {
        controlsRef.current.target.copy(pos);
        controlsRef.current.update();
      } else {
        camera.lookAt(pos);
      }
    }
  }, [recenterSignal, cameraViewMode]);

  // Compute exact 3D position & forward direction at given distance s
  const sampleAtDistance = (dist: number) => {
    const clamped = THREE.MathUtils.clamp(dist, 0, totalLength);
    const seg =
      segments.find((s) => clamped >= s.startDist && clamped <= s.endDist) ||
      segments[segments.length - 1];

    const t = seg.length > 0 ? (clamped - seg.startDist) / seg.length : 0;
    const pos = new THREE.Vector3().lerpVectors(seg.from, seg.to, THREE.MathUtils.clamp(t, 0, 1));

    // Gentle stair step bounce when climbing stairs
    if (seg.isVertical && !seg.isLift) {
      pos.y += Math.abs(Math.sin(t * Math.PI * 10)) * 0.08;
    }

    // Look ahead slightly further along polyline for natural turning before corners
    const lookDist = Math.min(totalLength, clamped + 3.2);
    const lookSeg =
      segments.find((s) => lookDist >= s.startDist && lookDist <= s.endDist) ||
      segments[segments.length - 1];
    const lookT = lookSeg.length > 0 ? (lookDist - lookSeg.startDist) / lookSeg.length : 1;
    const lookPos = new THREE.Vector3().lerpVectors(
      lookSeg.from,
      lookSeg.to,
      THREE.MathUtils.clamp(lookT, 0, 1)
    );

    const forward = new THREE.Vector3().subVectors(seg.to, seg.from);
    // Keep horizontal gaze clean during level corridors; tilt gently during stairs
    if (forward.lengthSq() > 0.0001) {
      if (seg.isLift) {
        // Inside lift, look toward corridor exit on arrival floor
        const nextHoriz = segments.find((s) => s.startDist >= seg.endDist && !s.isVertical);
        if (nextHoriz) {
          forward.subVectors(nextHoriz.to, nextHoriz.from);
        } else {
          forward.set(0, 0, -1);
        }
      }
      forward.normalize();
    } else {
      forward.set(0, 0, 1);
    }

    return { pos, lookPos, forward, seg, t };
  };

  useFrame((_, delta) => {
    if (!route || segments.length === 0 || totalLength <= 0) return;

    const dt = Math.min(delta, 0.1);

    // Advance walking progress when active
    if (isNavigating && !isPaused) {
      const metersPerSec = 2.4 * walkSpeed; // realistic brisk interactive indoor walk
      const nextDist = Math.min(totalLength, progressRef.current * totalLength + metersPerSec * dt);
      const nextProgress = nextDist / totalLength;
      progressRef.current = nextProgress;

      const remainingM = Math.max(0, Math.round((totalLength - nextDist) * 10) / 10);
      const { seg, t: segT } = sampleAtDistance(nextDist);
      const activeFloor = segT > 0.5 ? seg.toNode.floor : seg.fromNode.floor;

      // Sync currentStepIndex to match exact node we are traversing
      const matchedStepIdx = route.steps.findIndex(
        (st) => st.fromNodeId === seg.fromNode.id || st.toNodeId === seg.toNode.id
      );

      let distToTurn = Math.max(0, Math.round((seg.endDist - nextDist) * 10) / 10);
      if (matchedStepIdx >= 0 && matchedStepIdx !== currentStepIndex) {
        setCurrentStepIndex(matchedStepIdx);
      }
      if (route.steps[currentStepIndex]) {
        const stepEndNodeId = route.steps[currentStepIndex].toNodeId;
        const stepEndSeg = segments.find((s) => s.toNode.id === stepEndNodeId);
        if (stepEndSeg) {
          distToTurn = Math.max(0, Math.round((stepEndSeg.endDist - nextDist) * 10) / 10);
        }
      }

      setNavProgress(nextProgress, remainingM, distToTurn);
      setSelectedFloor(activeFloor);

      if (nextProgress >= 0.999) {
        setCurrentStepIndex(Math.max(0, route.steps.length - 1));
        setNavProgress(1, 0, 0);
        // Pause upon arrival so user sees destination clearly!
        useNavStore.getState().pauseLiveNavigation();
      }
    }

    const currentDist = progressRef.current * totalLength;
    const { pos, lookPos, forward, seg } = sampleAtDistance(currentDist);

    // Update 3D Walker Avatar position/rotation (hidden in first-person so it doesn't block lens)
    if (walkerRef.current) {
      walkerRef.current.visible = cameraViewMode !== 'first-person';
      walkerRef.current.position.set(pos.x, pos.y + 0.55, pos.z);
      const horizDir = new THREE.Vector3(forward.x, 0, forward.z);
      if (horizDir.lengthSq() > 0.001) {
        horizDir.normalize();
        const yaw = Math.atan2(horizDir.x, horizDir.z);
        walkerRef.current.rotation.y = yaw;
      }
    }

    // Apply camera tracking strictly in First-Person or Overhead modes
    if (cameraViewMode === 'first-person') {
      const eyeTargetPos = new THREE.Vector3(pos.x, pos.y + 1.68, pos.z);
      camera.position.lerp(eyeTargetPos, 0.18);

      // Smoothly aim gaze down upcoming corridor
      smoothHeadingRef.current.lerp(forward, 0.12).normalize();
      const targetGaze = new THREE.Vector3(
        lookPos.x,
        lookPos.y + (seg.isVertical && !seg.isLift ? 1.55 : 1.6),
        lookPos.z
      );

      // If near end of route (< 1.5m), aim smoothly toward destination door/room
      if (totalLength - currentDist < 2.0 && indoorNodes.length >= 2) {
        const last = indoorNodes[indoorNodes.length - 1];
        targetGaze.set(last.x, last.floor * 4.0 * (1 + explodeFactor * 2.5) + 1.45, last.y);
      }

      smoothLookAtRef.current.lerp(targetGaze, 0.14);
      camera.lookAt(smoothLookAtRef.current);
    } else if (cameraViewMode === 'overhead' && isNavigating) {
      const overheadTarget = new THREE.Vector3(pos.x, pos.y + 26, pos.z + 12);
      camera.position.lerp(overheadTarget, 0.08);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(pos, 0.12);
        controlsRef.current.update();
      }
    }
  });

  if (!route || indoorNodes.length < 2) return null;

  return (
    <group ref={walkerRef}>
      {/* Live Navigator Beacon Sphere */}
      <mesh castShadow>
        <sphereGeometry args={[0.42, 16, 16]} />
        <meshStandardMaterial
          color="#22D3EE"
          emissive="#0EA5E9"
          emissiveIntensity={0.85}
          roughness={0.2}
        />
      </mesh>
      {/* Forward Heading Cone */}
      <mesh position={[0, 0.05, 0.65]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.28, 0.6, 12]} />
        <meshBasicMaterial color="#F59E0B" />
      </mesh>
      {/* Ground Pulse Ring */}
      <mesh position={[0, -0.45, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.78, 24]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.7} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};
