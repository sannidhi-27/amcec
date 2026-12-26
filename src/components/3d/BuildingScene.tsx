import React, { useRef, useState, useEffect, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { floors } from '../../data/building';
import { useNavStore } from '../../store/useNavStore';
import { FloorMesh } from './FloorMesh';
import { CoreMesh } from './CoreMesh';
import { RouteMesh } from './RouteMesh';
import { BeaconMesh } from './BeaconMesh';
import { GaneshaShrineMesh } from './GaneshaShrineMesh';
import { FirstPersonWalker } from './FirstPersonWalker';
import { SceneControls } from './SceneControls';
import { SvgBlueprintFallback } from './SvgBlueprintFallback';

interface BuildingSceneProps {
  className?: string;
  force2D?: boolean;
}

class WebGLErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('WebGL Rendering Error, falling back to 2D SVG Blueprint:', error);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export const BuildingScene: React.FC<BuildingSceneProps> = ({
  className = '',
  force2D = false,
}) => {
  const { explode, selectedFloor, isolateFloor, cameraViewMode, setCameraViewMode } = useNavStore();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const [webglSupported, setWebglSupported] = useState(true);

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) {
        setWebglSupported(false);
      }
    } catch {
      setWebglSupported(false);
    }
  }, []);

  const handleResetCamera = () => {
    setCameraViewMode('orbit-3d');
    if (controlsRef.current) {
      const targetY = isolateFloor ? selectedFloor * 4.0 * (1 + explode * 2.5) : 10;
      controlsRef.current.target.set(0, targetY, 0);
      controlsRef.current.object.position.set(48, 42, 54);
      controlsRef.current.update();
    }
  };

  const handleTopDownView = () => {
    setCameraViewMode('overhead');
    if (controlsRef.current) {
      const targetY = selectedFloor * 4.0 * (1 + explode * 2.5);
      controlsRef.current.target.set(0, targetY, 0);
      controlsRef.current.object.position.set(0, targetY + 65, 0.1);
      controlsRef.current.update();
    }
  };

  const is2DMode = !webglSupported || force2D || cameraViewMode === '2d-plan';

  if (is2DMode) {
    return (
      <div className={`relative w-full h-full min-h-[450px] ${className}`}>
        <SvgBlueprintFallback />
        <SceneControls
          is2DMode={true}
          onToggle2DMode={() => setCameraViewMode('orbit-3d')}
        />
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full min-h-[450px] bg-navy-900 select-none overflow-hidden ${className}`}>
      <div className="absolute inset-0 bg-blueprint-grid opacity-30 pointer-events-none" />

      <SceneControls
        onResetCamera={handleResetCamera}
        onTopDownView={handleTopDownView}
        is2DMode={false}
        onToggle2DMode={() => setCameraViewMode('2d-plan')}
      />

      <WebGLErrorBoundary fallback={<SvgBlueprintFallback />}>
        <Canvas
          shadows
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          className="w-full h-full cursor-grab active:cursor-grabbing"
        >
          <PerspectiveCamera
            makeDefault
            position={[34, 22, 38]}
            fov={cameraViewMode === 'first-person' ? 58 : 42}
            near={0.2}
            far={1000}
          />
          <OrbitControls
            ref={controlsRef}
            enabled={cameraViewMode !== 'first-person'}
            enableDamping
            dampingFactor={0.08}
            minDistance={6}
            maxDistance={180}
            maxPolarAngle={Math.PI / 2 + 0.05}
            target={[0, isolateFloor ? selectedFloor * 4.0 * (1 + explode * 2.5) : 10, 0]}
          />

          <ambientLight intensity={cameraViewMode === 'first-person' ? 1.15 : 0.85} color="#DBEAFE" />
          <directionalLight
            position={[40, 60, 30]}
            intensity={1.2}
            color="#E0F2FE"
            castShadow
          />
          <directionalLight position={[-40, 50, -30]} intensity={0.65} color="#38BDF8" />
          <pointLight position={[0, 30, 0]} intensity={0.55} color="#8B5CF6" />

          <gridHelper args={[120, 60, '#0284C7', '#0A173B']} position={[0, -0.2, 0]} />

          <Suspense fallback={null}>
            <group position={[0, 0, 0]}>
              {floors.map((floor) => (
                <FloorMesh key={floor.floor} floor={floor} explodeFactor={explode} />
              ))}

              <CoreMesh explodeFactor={explode} />
              <RouteMesh explodeFactor={explode} />
              <BeaconMesh explodeFactor={explode} />
              <GaneshaShrineMesh explodeFactor={explode} />
              <FirstPersonWalker explodeFactor={explode} controlsRef={controlsRef} />
            </group>
          </Suspense>
        </Canvas>
      </WebGLErrorBoundary>

      <div className="absolute bottom-4 left-4 pointer-events-none flex items-center gap-2 text-slate-300 font-mono text-[11px] bg-navy-950/85 px-3 py-1.5 rounded-lg border border-cyan/30 backdrop-blur-md">
        <span className="w-2 h-2 rounded-full bg-cyan animate-ping" />
        <span>
          {cameraViewMode === 'first-person'
            ? 'FIRST-PERSON CORRIDOR WALK • LIVE ROUTE'
            : cameraViewMode === 'overhead'
            ? 'OVERHEAD TRACKING VIEW • LIVE ROUTE'
            : 'NORTH ↑ • 7 FLOORS (G - 6) • LIVE 3D'}
        </span>
      </div>
    </div>
  );
};
