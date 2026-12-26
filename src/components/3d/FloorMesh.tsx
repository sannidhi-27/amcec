import React, { useMemo } from 'react';
import * as THREE from 'three';
import { FloorInfo } from '../../data/types';
import { getRoomsByFloor } from '../../data/building';
import { RoomMesh } from './RoomMesh';
import { useNavStore } from '../../store/useNavStore';

interface FloorMeshProps {
  floor: FloorInfo;
  explodeFactor: number;
}

export const FloorMesh: React.FC<FloorMeshProps> = ({ floor, explodeFactor }) => {
  const { selectedFloor, isolateFloor, cameraViewMode } = useNavStore();

  const isFloorActive = selectedFloor === floor.floor;
  const isFirstPerson = cameraViewMode === 'first-person';

  if (isolateFloor && !isFloorActive) {
    return null;
  }

  const opacity = isFloorActive ? 1.0 : isolateFloor ? 0.0 : isFirstPerson ? 0.65 : 0.4;
  const currentY = floor.elevation * (1 + explodeFactor * 2.5);

  const floorRooms = useMemo(() => {
    return getRoomsByFloor(floor.floor);
  }, [floor.floor]);

  return (
    <group position={[0, 0, 0]}>
      {/* Structural Floor Slab */}
      <mesh position={[0, currentY - 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[76, 52]} />
        <meshStandardMaterial
          color={isFloorActive ? '#0B173D' : '#070E28'}
          transparent
          opacity={opacity * 0.85}
          roughness={0.65}
          metalness={0.12}
        />
      </mesh>

      {/* Blueprint Floor Grid Lines */}
      <gridHelper
        args={[76, 38, isFloorActive ? '#22D3EE' : '#1E293B', '#0B1536']}
        position={[0, currentY - 0.05, 0]}
      />

      {/* U-Shaped Corridor Floor Strips & Architectural Corridor Framing */}
      <group position={[0, currentY + 0.02, 0]}>
        {/* North Corridor Slab (-28..28 at Z=16) */}
        <mesh position={[0, 0, 16]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[58, 4.2]} />
          <meshStandardMaterial color="#162244" transparent opacity={opacity * 0.85} roughness={0.5} />
        </mesh>
        {/* West Corridor Slab (X=-28, Z=-22..16) */}
        <mesh position={[-28, 0, -3]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.2, 38]} />
          <meshStandardMaterial color="#162244" transparent opacity={opacity * 0.85} roughness={0.5} />
        </mesh>
        {/* East Corridor Slab (X=28, Z=-22..16) */}
        <mesh position={[28, 0, -3]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.2, 38]} />
          <meshStandardMaterial color="#162244" transparent opacity={opacity * 0.85} roughness={0.5} />
        </mesh>

        {/* Corridor Ceiling Light Fixtures (visible especially in First-Person Walking View!) */}
        {isFloorActive && (
          <group>
            {[-22, -14, -6, 6, 14, 22].map((lx) => (
              <mesh key={`clight-n-${lx}`} position={[lx, 2.95, 16]}>
                <boxGeometry args={[2.4, 0.08, 0.35]} />
                <meshStandardMaterial
                  color="#E0F2FE"
                  emissive="#38BDF8"
                  emissiveIntensity={isFirstPerson ? 1.1 : 0.45}
                />
              </mesh>
            ))}
            {[-16, -8, 0, 8].map((lz) => (
              <React.Fragment key={`clight-we-${lz}`}>
                <mesh position={[-28, 2.95, lz]}>
                  <boxGeometry args={[0.35, 0.08, 2.4]} />
                  <meshStandardMaterial
                    color="#E0F2FE"
                    emissive="#38BDF8"
                    emissiveIntensity={isFirstPerson ? 1.1 : 0.45}
                  />
                </mesh>
                <mesh position={[28, 2.95, lz]}>
                  <boxGeometry args={[0.35, 0.08, 2.4]} />
                  <meshStandardMaterial
                    color="#E0F2FE"
                    emissive="#38BDF8"
                    emissiveIntensity={isFirstPerson ? 1.1 : 0.45}
                  />
                </mesh>
              </React.Fragment>
            ))}

            {/* Corridor Structural Columns / Pilasters for depth in first-person camera */}
            {[-26, -18, -10, 10, 18, 26].map((px) => (
              <mesh key={`pillar-n-${px}`} position={[px, 1.4, 13.8]}>
                <boxGeometry args={[0.35, 2.8, 0.35]} />
                <meshStandardMaterial color="#CBD5E1" roughness={0.5} />
              </mesh>
            ))}
          </group>
        )}

        {/* Corridor Centerline Guide */}
        <lineSegments>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={6}
              array={
                new Float32Array([
                  -28, 0.05, 16, 28, 0.05, 16,
                  -28, 0.05, 16, -28, 0.05, -22,
                  28, 0.05, 16, 28, 0.05, -22,
                ])
              }
              itemSize={3}
            />
          </bufferGeometry>
          <lineDashedMaterial
            color={isFloorActive ? '#22D3EE' : '#334155'}
            dashSize={1.5}
            gapSize={0.8}
            transparent
            opacity={opacity * 0.75}
          />
        </lineSegments>
      </group>

      {/* Floor Rooms */}
      {floorRooms.map((room) => (
        <RoomMesh
          key={room.id}
          room={room}
          floorY={currentY}
          isFloorActive={isFloorActive}
          opacity={opacity}
        />
      ))}
    </group>
  );
};
