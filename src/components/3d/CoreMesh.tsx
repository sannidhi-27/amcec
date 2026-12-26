import React from 'react';
import * as THREE from 'three';
import { useNavStore } from '../../store/useNavStore';

interface CoreMeshProps {
  explodeFactor: number;
}

export const CoreMesh: React.FC<CoreMeshProps> = ({ explodeFactor }) => {
  const { isolateFloor, selectedFloor } = useNavStore();

  const totalHeight = 24.0 * (1 + explodeFactor * 2.5) + 3.0;
  const centerY = totalHeight / 2;
  const circularCoreHeight = 16.0 * (1 + explodeFactor * 2.5) + 3.0; // Ground Floor to 4th Floor

  if (isolateFloor) {
    const curY = selectedFloor * 4.0 * (1 + explodeFactor * 2.5);
    return (
      <group>
        {/* Central Circular Core Landing Ring (Ground to 4th Floor) */}
        {selectedFloor <= 4 && (
          <mesh position={[0, curY + 0.08, 12]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[2.2, 3.1, 32]} />
            <meshBasicMaterial color="#8B5CF6" transparent opacity={0.45} side={THREE.DoubleSide} />
          </mesh>
        )}

        {/* Isolated Lift Cabin at selected floor */}
        <mesh position={[0, curY + 1.5, 14]}>
          <boxGeometry args={[3.2, 3.0, 3.2]} />
          <meshStandardMaterial color="#F43F5E" transparent opacity={0.3} roughness={0.2} />
        </mesh>
        <lineSegments position={[0, curY + 1.5, 14]}>
          <edgesGeometry args={[new THREE.BoxGeometry(3.2, 3.0, 3.2)]} />
          <lineBasicMaterial color="#FB7185" />
        </lineSegments>
      </group>
    );
  }

  return (
    <group>
      {/* 0. Central Circular Core Atrium (Ground Floor to 4th Floor) */}
      <group position={[0, 0, 12]}>
        <mesh position={[0, circularCoreHeight / 2, 0]}>
          <cylinderGeometry args={[3.4, 3.4, circularCoreHeight, 28, 1, true]} />
          <meshStandardMaterial
            color="#6366F1"
            transparent
            opacity={0.08}
            side={THREE.DoubleSide}
            roughness={0.2}
          />
        </mesh>
        {[0, 1, 2, 3, 4].map((f) => {
          const y = f * 4.0 * (1 + explodeFactor * 2.5) + 0.06;
          return (
            <mesh key={`circ-ring-${f}`} position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[2.8, 3.4, 32]} />
              <meshBasicMaterial color="#8B5CF6" transparent opacity={0.35} side={THREE.DoubleSide} />
            </mesh>
          );
        })}
      </group>

      {/* 1. Central Lift Glass Shaft (Floors 0 to 6) at (0, 14) near washrooms */}
      <group position={[0, 0, 14]}>
        <mesh position={[0, centerY, 0]}>
          <boxGeometry args={[3.6, totalHeight, 3.6]} />
          <meshStandardMaterial color="#0E7490" transparent opacity={0.14} roughness={0.1} metalness={0.8} />
        </mesh>
        <lineSegments position={[0, centerY, 0]}>
          <edgesGeometry args={[new THREE.BoxGeometry(3.6, totalHeight, 3.6)]} />
          <lineBasicMaterial color="#22D3EE" transparent opacity={0.4} />
        </lineSegments>

        {[0, 1, 2, 3, 4, 5, 6].map((f) => {
          const y = f * 4.0 * (1 + explodeFactor * 2.5) + 1.5;
          return (
            <group key={f} position={[0, y, 0]}>
              <mesh>
                <boxGeometry args={[3.0, 2.6, 3.0]} />
                <meshStandardMaterial color="#F43F5E" transparent opacity={0.22} roughness={0.3} />
              </mesh>
              <lineSegments>
                <edgesGeometry args={[new THREE.BoxGeometry(3.0, 2.6, 3.0)]} />
                <lineBasicMaterial color="#FDA4AF" transparent opacity={0.65} />
              </lineSegments>
            </group>
          );
        })}
      </group>

      {/* 2. Central Core Stairs Tower at (0, 20) (Floors 0 to 5) */}
      <group position={[0, 0, 20]}>
        <lineSegments position={[0, (20.0 * (1 + explodeFactor * 2.5)) / 2, 0]}>
          <edgesGeometry args={[new THREE.BoxGeometry(4.2, 20.0 * (1 + explodeFactor * 2.5) + 2.5, 4.2)]} />
          <lineBasicMaterial color="#6366F1" transparent opacity={0.35} />
        </lineSegments>
        {[0, 1, 2, 3, 4, 5].map((f) => {
          const y = f * 4.0 * (1 + explodeFactor * 2.5) + 1.2;
          return (
            <mesh key={f} position={[0, y, 0]}>
              <boxGeometry args={[3.8, 2.2, 3.8]} />
              <meshStandardMaterial color="#6366F1" transparent opacity={0.16} roughness={0.5} />
            </mesh>
          );
        })}
      </group>

      {/* 3. Direct Ground-to-First-Floor West Spiral/Front Staircase at (-28, 14) */}
      <group position={[-28, 0, 14]}>
        <mesh position={[0, 2.2 * (1 + explodeFactor * 2.5), 0]}>
          <cylinderGeometry args={[1.6, 1.6, 4.4 * (1 + explodeFactor * 2.5), 18]} />
          <meshStandardMaterial color="#8B5CF6" transparent opacity={0.25} roughness={0.4} />
        </mesh>
        <lineSegments position={[0, 2.2 * (1 + explodeFactor * 2.5), 0]}>
          <edgesGeometry args={[new THREE.BoxGeometry(3.4, 4.4 * (1 + explodeFactor * 2.5), 3.4)]} />
          <lineBasicMaterial color="#A78BFA" transparent opacity={0.6} />
        </lineSegments>
      </group>

      {/* 4. Left / South-West Corner Stairs Tower at (-28, -22) (Floors 0 to 5) */}
      <group position={[-28, 0, -22]}>
        <lineSegments position={[0, (20.0 * (1 + explodeFactor * 2.5)) / 2, 0]}>
          <edgesGeometry args={[new THREE.BoxGeometry(4.0, 20.0 * (1 + explodeFactor * 2.5) + 2.5, 4.0)]} />
          <lineBasicMaterial color="#818CF8" transparent opacity={0.35} />
        </lineSegments>
      </group>

      {/* 5. Right / South-East Corner Stairs Tower at (28, -22) (Floors 0 to 5) */}
      <group position={[28, 0, -22]}>
        <lineSegments position={[0, (20.0 * (1 + explodeFactor * 2.5)) / 2, 0]}>
          <edgesGeometry args={[new THREE.BoxGeometry(4.0, 20.0 * (1 + explodeFactor * 2.5) + 2.5, 4.0)]} />
          <lineBasicMaterial color="#818CF8" transparent opacity={0.35} />
        </lineSegments>
      </group>
    </group>
  );
};
