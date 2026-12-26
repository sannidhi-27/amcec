import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useNavStore } from '../../store/useNavStore';

interface RouteMeshProps {
  explodeFactor: number;
}

const OUTDOOR_TYPES = new Set(['outdoor_gate', 'outdoor_path', 'outdoor_junction', 'building_entry']);

export const RouteMesh: React.FC<RouteMeshProps> = ({ explodeFactor }) => {
  const { route, isolateFloor, selectedFloor } = useNavStore();

  // Compute 3D points (skip pre-building outdoor approach nodes so indoor ribbon aligns strictly with corridors)
  const points = useMemo(() => {
    if (!route || route.nodes.length < 2) return [];
    const firstIndoorIdx = route.nodes.findIndex((n) => !OUTDOOR_TYPES.has(n.type));
    const displayNodes = firstIndoorIdx >= 0 ? route.nodes.slice(firstIndoorIdx) : route.nodes;

    return displayNodes.map((node) => {
      const y = node.floor * 4.0 * (1 + explodeFactor * 2.5) + 0.35;
      return new THREE.Vector3(node.x, y, node.y);
    });
  }, [route, explodeFactor]);

  const solidLine = useMemo(() => {
    if (points.length < 2) return null;
    const geom = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color: '#22D3EE',
      linewidth: 3,
      transparent: true,
      opacity: 0.95,
    });
    return new THREE.Line(geom, mat);
  }, [points]);

  const dashedLine = useMemo(() => {
    if (points.length < 2) return null;
    const geom = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineDashedMaterial({
      color: '#A5F3FC',
      dashSize: 1.2,
      gapSize: 0.6,
      linewidth: 4,
      transparent: true,
      opacity: 0.85,
    });
    const line = new THREE.Line(geom, mat);
    line.computeLineDistances();
    return line;
  }, [points]);

  useFrame(() => {
    if (dashedLine && dashedLine.material instanceof THREE.LineDashedMaterial) {
      dashedLine.material.dashSize = 1.2 + Math.sin(Date.now() * 0.005) * 0.3;
    }
  });

  if (!route || points.length < 2 || !solidLine || !dashedLine) {
    return null;
  }

  if (isolateFloor && !route.floorsCovered.includes(selectedFloor)) {
    return null;
  }

  return (
    <group>
      {/* Base Solid Glowing Line */}
      <primitive object={solidLine} />

      {/* Pulsing Dashed Overlay */}
      <primitive object={dashedLine} />

      {/* Elevated Navigation Ribbon Strip on Floor for First-Person Visibility */}
      {points.slice(0, -1).map((pt, idx) => {
        const next = points[idx + 1];
        const segVec = new THREE.Vector3().subVectors(next, pt);
        const len = segVec.length();
        if (len < 0.1) return null;
        const mid = new THREE.Vector3().addVectors(pt, next).multiplyScalar(0.5);
        const isVertical = Math.abs(next.y - pt.y) > 0.5;
        if (isVertical) return null;
        const yaw = Math.atan2(segVec.x, segVec.z);

        return (
          <mesh
            key={`ribbon-${idx}`}
            position={[mid.x, mid.y - 0.15, mid.z]}
            rotation={[0, yaw, 0]}
          >
            <boxGeometry args={[0.45, 0.06, len]} />
            <meshStandardMaterial
              color="#38BDF8"
              emissive="#0EA5E9"
              emissiveIntensity={0.8}
              transparent
              opacity={0.7}
            />
          </mesh>
        );
      })}

      {/* Waypoint spheres at path turns */}
      {points.map((pt, idx) => (
        <mesh key={idx} position={pt}>
          <sphereGeometry args={[0.24, 12, 12]} />
          <meshBasicMaterial
            color={idx === 0 ? '#10B981' : idx === points.length - 1 ? '#F43F5E' : '#22D3EE'}
          />
        </mesh>
      ))}
    </group>
  );
};
