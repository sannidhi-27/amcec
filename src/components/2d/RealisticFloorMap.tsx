import React, { useMemo, useState, useRef } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Crosshair,
  Compass,
  AlertTriangle,
  QrCode,
  Play,
} from 'lucide-react';
import { useNavStore } from '../../store/useNavStore';
import { campusDataService } from '../../services/campusDataService';
import { nodes } from '../../data/building';
import { QR_CHECKPOINTS } from '../../data/qrCheckpoints';
import { buildIndoorSegments } from '../3d/FirstPersonWalker';

interface RealisticFloorMapProps {
  className?: string;
}

const ROOM_FILL: Record<string, { bg: string; stroke: string; text: string }> = {
  hod: { bg: '#FEF3C7', stroke: '#D97706', text: '#92400E' },
  staff: { bg: '#EDE9FE', stroke: '#7C3AED', text: '#5B21B6' },
  lab: { bg: '#D1FAE5', stroke: '#059669', text: '#065F46' },
  library: { bg: '#DBEAFE', stroke: '#2563EB', text: '#1E40AF' },
  washroom: { bg: '#CCFBF1', stroke: '#0D9488', text: '#115E59' },
  seminar: { bg: '#FCE7F3', stroke: '#DB2777', text: '#9D174D' },
  classroom: { bg: '#F1F5F9', stroke: '#64748B', text: '#1E293B' },
  stairs: { bg: '#E0E7FF', stroke: '#4F46E5', text: '#3730A3' },
  lift: { bg: '#FFE4E6', stroke: '#E11D48', text: '#9F1239' },
  exit: { bg: '#DCFCE7', stroke: '#16A34A', text: '#166534' },
  facility: { bg: '#F3E8FF', stroke: '#9333EA', text: '#6B21A8' },
  office: { bg: '#E0F2FE', stroke: '#0284C7', text: '#075985' },
};

export const RealisticFloorMap: React.FC<RealisticFloorMapProps> = ({ className = '' }) => {
  const {
    selectedFloor,
    hoveredRoomId,
    setHoveredRoomId,
    selectedRoomId,
    setSelectedRoomId,
    destinationRoomId,
    startNodeId,
    route,
    navProgress,
    isNavigating,
    lastCheckpointId,
  } = useNavStore();

  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [rotationDeg, setRotationDeg] = useState(0);
  const draggingRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const floorRooms = useMemo(
    () => campusDataService.getRoomsList().filter((r) => r.floor === selectedFloor),
    [selectedFloor]
  );

  const floorWalls = useMemo(
    () => campusDataService.getFloorWalls(selectedFloor),
    [selectedFloor]
  );

  const isFloorVerified = useMemo(
    () => campusDataService.isFloorGeometryVerified(selectedFloor),
    [selectedFloor]
  );

  const floorCheckpoints = useMemo(
    () => QR_CHECKPOINTS.filter((cp) => cp.floor === selectedFloor && nodes[cp.nodeId] && cp.status === 'ready'),
    [selectedFloor]
  );

  // Coordinate system matching 3D engine identically: X = world X, SVG Y = -world Y (North up)
  const mapX = (x: number) => x;
  const mapY = (y: number) => -y;

  const { indoorNodes, segments, totalLength } = useMemo(() => {
    if (!route || route.nodes.length < 2) {
      return { indoorNodes: [], segments: [], totalLength: 0 };
    }
    return buildIndoorSegments(route.nodes, 0);
  }, [route]);

  const floorRouteNodes = useMemo(() => {
    return indoorNodes.filter((n) => n.floor === selectedFloor);
  }, [indoorNodes, selectedFloor]);

  const routePathD = useMemo(() => {
    if (floorRouteNodes.length < 2) return null;
    return floorRouteNodes
      .map((n, idx) => `${idx === 0 ? 'M' : 'L'} ${mapX(n.x)} ${mapY(n.y)}`)
      .join(' ');
  }, [floorRouteNodes]);

  // Turn & direction arrows along floor route segments
  const turnArrows = useMemo(() => {
    if (floorRouteNodes.length < 2) return [];
    const arrows: { x: number; y: number; angleDeg: number }[] = [];
    for (let i = 0; i < floorRouteNodes.length - 1; i++) {
      const a = floorRouteNodes[i];
      const b = floorRouteNodes[i + 1];
      const dx = mapX(b.x) - mapX(a.x);
      const dy = mapY(b.y) - mapY(a.y);
      const dist = Math.hypot(dx, dy);
      if (dist < 1.5) continue;
      const mx = (mapX(a.x) + mapX(b.x)) / 2;
      const my = (mapY(a.y) + mapY(b.y)) / 2;
      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      arrows.push({ x: mx, y: my, angleDeg });
    }
    return arrows;
  }, [floorRouteNodes]);

  // Live moving marker along computed polyline
  const walker2D = useMemo(() => {
    if (!route || !segments.length || totalLength <= 0) return null;
    if (!isNavigating && navProgress === 0) return null;
    const dist = Math.max(0, Math.min(totalLength, navProgress * totalLength));
    const seg = segments.find((s) => dist >= s.startDist && dist <= s.endDist) || segments[segments.length - 1];
    const t = seg.length > 0 ? (dist - seg.startDist) / seg.length : 0;
    const activeFloor = t > 0.5 ? seg.toNode.floor : seg.fromNode.floor;
    if (activeFloor !== selectedFloor) return null;
    return {
      x: mapX(seg.from.x + (seg.to.x - seg.from.x) * t),
      y: mapY(seg.from.z + (seg.to.z - seg.from.z) * t),
    };
  }, [route, segments, totalLength, navProgress, isNavigating, selectedFloor]);

  // Zoom-aware label collision suppression (keeps primary numbers always clear, shows full names when zoomed >= 1.25x)
  const showFullNames = zoom >= 1.25;
  const labelScale = Math.max(0.55, Math.min(1.15, 1 / Math.sqrt(zoom)));

  const handleRecenter = () => {
    if (walker2D) {
      setPan({ x: -walker2D.x * zoom * 5, y: -walker2D.y * zoom * 5 });
    } else {
      setPan({ x: 0, y: 0 });
    }
    setZoom(1.0);
  };

  const handleCompassReset = () => {
    setRotationDeg(0);
    setPan({ x: 0, y: 0 });
    setZoom(1.0);
  };

  return (
    <div className={`relative w-full h-full bg-slate-100 text-slate-900 overflow-hidden select-none ${className}`}>
      {/* Unverified Map Data Banner */}
      {!isFloorVerified && (
        <div className="absolute top-3 left-3 right-64 z-20 pointer-events-none">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50/95 border border-amber-300 text-amber-900 text-[11px] font-mono shadow-md backdrop-blur-sm">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>
              <strong>Unverified map data</strong> (Floor {selectedFloor === 0 ? 'Ground' : selectedFloor}) — schematic coordinates awaiting official CAD plan
            </span>
          </div>
        </div>
      )}

      {/* Positioning Source Truth Badge (Bottom-Left) */}
      <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-2 pointer-events-none">
        {lastCheckpointId ? (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-mono font-bold shadow-lg">
            <QrCode className="w-3.5 h-3.5" />
            <span>Verified Position ({lastCheckpointId})</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B173D]/90 text-amber-200 border border-amber-400/40 text-[11px] font-mono shadow-lg">
            <Play className="w-3 h-3 text-amber-300" />
            <span>
              {isNavigating ? 'Simulated preview — scan a checkpoint QR for verified position' : 'Manual start — scan checkpoint QR to verify position'}
            </span>
          </div>
        )}
      </div>

      {/* Smooth Zoom / Pan / Rotation / Compass / Recenter Controls (Bottom-Right) */}
      <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 bg-white/95 backdrop-blur-md p-1.5 rounded-xl border border-slate-300 shadow-lg">
        <button
          onClick={() => setZoom((z) => Math.min(3.5, Math.round((z + 0.25) * 100) / 100))}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <span className="text-[11px] font-mono font-bold text-slate-600 min-w-[38px] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setZoom((z) => Math.max(0.65, Math.round((z - 0.25) * 100) / 100))}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-slate-200 mx-0.5" />

        <button
          onClick={() => setRotationDeg((r) => (r - 15) % 360)}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700"
          title="Rotate Left 15°"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          onClick={() => setRotationDeg((r) => (r + 15) % 360)}
          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700"
          title="Rotate Right 15°"
        >
          <RotateCw className="w-4 h-4" />
        </button>

        <button
          onClick={handleCompassReset}
          className="px-2 py-1.5 rounded-lg hover:bg-blue-50 text-blue-700 flex items-center gap-1 text-[11px] font-mono font-bold"
          title="Compass Reset (North Up)"
        >
          <Compass
            className="w-4 h-4 transition-transform"
            style={{ transform: `rotate(${rotationDeg}deg)` }}
          />
          <span>N</span>
        </button>

        <button
          onClick={handleRecenter}
          className="p-1.5 rounded-lg bg-[#0B173D] text-white hover:bg-blue-900"
          title="Recenter Map"
        >
          <Crosshair className="w-4 h-4" />
        </button>
      </div>

      {/* Interactive SVG Map Viewport */}
      <svg
        viewBox="-44 -30 88 60"
        className="w-full h-full cursor-grab active:cursor-grabbing"
        onWheel={(e) => {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.15 : -0.15;
          setZoom((z) => Math.max(0.65, Math.min(3.5, Math.round((z + delta) * 100) / 100)));
        }}
        onPointerDown={(e) => {
          draggingRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            origX: pan.x,
            origY: pan.y,
          };
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current.active) return;
          const dx = (e.clientX - draggingRef.current.startX) / 9;
          const dy = (e.clientY - draggingRef.current.startY) / 9;
          setPan({
            x: draggingRef.current.origX + dx,
            y: draggingRef.current.origY + dy,
          });
        }}
        onPointerUp={() => {
          draggingRef.current.active = false;
        }}
        onPointerLeave={() => {
          draggingRef.current.active = false;
        }}
      >
        <defs>
          <pattern id="gmaps-grid" width="4" height="4" patternUnits="userSpaceOnUse">
            <path d="M 4 0 L 0 0 0 4" fill="none" stroke="#E2E8F0" strokeWidth="0.12" />
          </pattern>
        </defs>

        <rect x="-200" y="-200" width="400" height="400" fill="#F8FAFC" />
        <rect x="-200" y="-200" width="400" height="400" fill="url(#gmaps-grid)" />

        <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom}) rotate(${rotationDeg})`}>
          {/* Building Floor Slab */}
          <rect
            x="-37"
            y="-25"
            width="74"
            height="50"
            fill="#F1F5F9"
            stroke="#94A3B8"
            strokeWidth="0.4"
            rx="1"
          />

          {/* Walkable Corridor Strips (Google Maps white road styling) */}
          <rect x="-30" y={mapY(18)} width="60" height="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.2" />
          <rect x="-30" y={mapY(16)} width="4" height="38" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.2" />
          <rect x="26" y={mapY(16)} width="4" height="38" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.2" />
          <rect x="-28" y={mapY(-20)} width="56" height="4" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.2" />

          {/* Central Circular Core (Ground to 4th Floor) */}
          {selectedFloor <= 4 && (
            <g>
              <circle
                cx="0"
                cy={mapY(12)}
                r="3.2"
                fill="#EDE9FE"
                stroke="#7C3AED"
                strokeWidth="0.25"
                strokeDasharray="0.8,0.5"
              />
              <text
                x="0"
                y={mapY(11.6)}
                textAnchor="middle"
                fill="#5B21B6"
                fontSize={1.2 * labelScale}
                fontWeight="bold"
                fontFamily="sans-serif"
              >
                CORE
              </text>
            </g>
          )}

          {/* Rooms Polygons & Door Indicators */}
          {floorRooms.map((room) => {
            const palette = ROOM_FILL[room.type] || ROOM_FILL.classroom;
            const rx = mapX(room.bounds.x) - room.bounds.width / 2;
            const ry = mapY(room.bounds.y) - room.bounds.depth / 2;
            const rw = room.bounds.width;
            const rh = room.bounds.depth;

            const isHovered = hoveredRoomId === room.id;
            const isSelected = selectedRoomId === room.id;
            const isDest = destinationRoomId === room.id;
            const doorNode = nodes[room.doorNodeId];

            return (
              <g
                key={room.id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredRoomId(room.id)}
                onMouseLeave={() => hoveredRoomId === room.id && setHoveredRoomId(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedRoomId(room.id);
                }}
              >
                <rect
                  x={rx}
                  y={ry}
                  width={rw}
                  height={rh}
                  fill={isDest ? '#DBEAFE' : isSelected ? '#E0E7FF' : palette.bg}
                  stroke={isDest ? '#2563EB' : isHovered ? '#7C3AED' : palette.stroke}
                  strokeWidth={isDest || isSelected || isHovered ? 0.55 : 0.25}
                  rx="0.35"
                />

                {/* Doorway Marker connecting Room Boundary to Corridor */}
                {doorNode && doorNode.floor === selectedFloor && (
                  <circle
                    cx={mapX(doorNode.x)}
                    cy={mapY(doorNode.y)}
                    r="0.45"
                    fill="#10B981"
                    stroke="#FFFFFF"
                    strokeWidth="0.15"
                  />
                )}

                {/* Zoom-aware readable labels */}
                <text
                  x={rx + rw / 2}
                  y={ry + rh / 2 + (showFullNames ? -0.2 : 0.4)}
                  textAnchor="middle"
                  fill={isDest ? '#1D4ED8' : palette.text}
                  fontSize={Math.min(1.65, (rw / Math.max(2, room.number.length)) * 1.15) * labelScale}
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  pointerEvents="none"
                >
                  {room.number}
                </text>

                {showFullNames && (
                  <text
                    x={rx + rw / 2}
                    y={ry + rh / 2 + 1.1}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize={0.85 * labelScale}
                    fontFamily="Inter, sans-serif"
                    pointerEvents="none"
                  >
                    {room.name.slice(0, 14)}
                  </text>
                )}
              </g>
            );
          })}

          {/* Verified Wall Polygons from floor JSON */}
          {floorWalls.map((w) => (
            <line
              key={w.id}
              x1={mapX(w.x1)}
              y1={mapY(w.y1)}
              x2={mapX(w.x2)}
              y2={mapY(w.y2)}
              stroke="#0F172A"
              strokeWidth={w.kind === 'exterior' ? 0.55 : 0.35}
              strokeLinecap="round"
            />
          ))}

          {/* Verified QR Checkpoints on Floor */}
          {floorCheckpoints.map((cp) => {
            const n = nodes[cp.nodeId];
            if (!n || Math.abs(n.x) > 40 || Math.abs(n.y) > 28) return null;
            const isStart = startNodeId === cp.nodeId;
            return (
              <g key={cp.id} pointerEvents="none">
                <circle
                  cx={mapX(n.x)}
                  cy={mapY(n.y)}
                  r={isStart ? 1.15 : 0.75}
                  fill={isStart ? '#16A34A' : '#7C3AED'}
                  stroke="#FFFFFF"
                  strokeWidth="0.25"
                />
                {zoom >= 0.9 && (
                  <text
                    x={mapX(n.x)}
                    y={mapY(n.y) - 1.2}
                    textAnchor="middle"
                    fill="#4C1D95"
                    fontSize={1.0 * labelScale}
                    fontWeight="bold"
                    fontFamily="JetBrains Mono"
                  >
                    {cp.id}
                  </text>
                )}
              </g>
            );
          })}

          {/* Google Maps-style Route Polyline (Casing + Bright Blue Path + Turn Arrows) */}
          {routePathD && (
            <g>
              <path
                d={routePathD}
                fill="none"
                stroke="#1E3A8A"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={routePathD}
                fill="none"
                stroke="#3B82F6"
                strokeWidth="0.85"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {turnArrows.map((arr, idx) => (
                <g key={idx} transform={`translate(${arr.x} ${arr.y}) rotate(${arr.angleDeg})`}>
                  <path d="M -0.55 -0.45 L 0.55 0 L -0.55 0.45 Z" fill="#FFFFFF" />
                </g>
              ))}
            </g>
          )}

          {/* Start Door Pin & Destination Entrance Pin */}
          {floorRouteNodes.length >= 1 && (
            <>
              <circle
                cx={mapX(floorRouteNodes[0].x)}
                cy={mapY(floorRouteNodes[0].y)}
                r="0.9"
                fill="#16A34A"
                stroke="#FFFFFF"
                strokeWidth="0.3"
              />
              <circle
                cx={mapX(floorRouteNodes[floorRouteNodes.length - 1].x)}
                cy={mapY(floorRouteNodes[floorRouteNodes.length - 1].y)}
                r="1.0"
                fill="#E11D48"
                stroke="#FFFFFF"
                strokeWidth="0.3"
              />
            </>
          )}

          {/* Moving Route Marker */}
          {walker2D && (
            <g>
              <circle cx={walker2D.x} cy={walker2D.y} r="1.8" fill="#2563EB" fillOpacity="0.22" />
              <circle cx={walker2D.x} cy={walker2D.y} r="0.9" fill="#2563EB" stroke="#FFFFFF" strokeWidth="0.3" />
            </g>
          )}
        </g>
      </svg>
    </div>
  );
};
