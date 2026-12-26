import React, { useState } from 'react';
import {
  Layers,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Info,
  ShieldCheck,
  Upload,
  Download,
  Sliders,
} from 'lucide-react';
import { useNavStore } from '../../store/useNavStore';
import { floors } from '../../data/building';
import { campusDataService } from '../../services/campusDataService';
import { NavNode, NavEdge, WallSegment } from '../../data/types';
import { TopologyValidationReport } from '../../lib/nav/validator';

export const FloorPlanEditor: React.FC = () => {
  const { selectedFloor, setSelectedFloor, blockedEdges, toggleEdgeBlock } = useNavStore();
  const [zoom, setZoom] = useState(1.0);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<string | null>(null);
  const [validationReport, setValidationReport] = useState<TopologyValidationReport | null>(null);
  const [editorMsg, setEditorMsg] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const forceRefresh = () => setRefreshTick((t) => t + 1);

  const allNodes = campusDataService.getNodes();
  const allEdges = campusDataService.getEdges();
  const floorRooms = campusDataService.getRoomsList().filter((r) => r.floor === selectedFloor);
  const floorWalls = campusDataService.getFloorWalls(selectedFloor);
  const isVerified = campusDataService.isFloorGeometryVerified(selectedFloor);

  const floorNodes = Object.values(allNodes).filter(
    (n) => n.floor === selectedFloor && !n.type.startsWith('outdoor')
  );
  const floorEdges = allEdges.filter((e) => {
    const nodeA = allNodes[e.from];
    const nodeB = allNodes[e.to];
    return (
      nodeA?.floor === selectedFloor &&
      nodeB?.floor === selectedFloor &&
      !nodeA.type.startsWith('outdoor') &&
      !nodeB.type.startsWith('outdoor')
    );
  });

  const canvasWidth = 840;
  const canvasHeight = 600;

  const toSvgX = (x: number) => ((x + 42) / 84) * (canvasWidth - 80) + 40;
  const toSvgY = (y: number) => ((30 - y) / 60) * (canvasHeight - 80) + 40;
  const toWorldX = (svgX: number) => ((svgX - 40) / (canvasWidth - 80)) * 84 - 42;
  const toWorldY = (svgY: number) => 30 - ((svgY - 40) / (canvasHeight - 80)) * 60;

  const handleSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = (e.clientX - rect.left) / zoom;
    const svgY = (e.clientY - rect.top) / zoom;

    const node = allNodes[isDragging];
    if (node) {
      campusDataService.saveNode({
        ...node,
        x: Math.round(toWorldX(svgX) * 10) / 10,
        y: Math.round(toWorldY(svgY) * 10) / 10,
      });
      forceRefresh();
    }
  };

  const handleNodeClick = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (connectingFromId && connectingFromId !== nodeId) {
      const nA = allNodes[connectingFromId];
      const nB = allNodes[nodeId];
      const dist = nA && nB ? Math.round(Math.hypot(nA.x - nB.x, nA.y - nB.y) * 10) / 10 : 5.0;
      const newEdge: NavEdge = {
        id: `edge_${connectingFromId}_${nodeId}_${Date.now().toString().slice(-3)}`,
        from: connectingFromId,
        to: nodeId,
        distance: Math.max(1, dist),
        isApproximate: true,
        type: 'corridor',
        accessible: true,
        bidirectional: true,
      };
      campusDataService.saveEdge(newEdge);
      setConnectingFromId(null);
      forceRefresh();
    } else {
      setSelectedNodeId(nodeId);
    }
  };

  const handleAddNode = () => {
    const id = `node_f${selectedFloor}_custom_${Date.now().toString().slice(-4)}`;
    campusDataService.saveNode({
      id,
      floor: selectedFloor,
      x: 0,
      y: 16,
      type: 'corridor',
      accessible: true,
      isExit: false,
      name: `Corridor Node F${selectedFloor}`,
    });
    setSelectedNodeId(id);
    forceRefresh();
  };

  const handleAddWall = () => {
    const newWall: WallSegment = {
      id: `w-custom-f${selectedFloor}-${Date.now().toString().slice(-4)}`,
      x1: -10,
      y1: 12,
      x2: 10,
      y2: 12,
      thickness: 0.25,
      kind: 'partition',
      verified: false,
    };
    campusDataService.saveFloorWalls(selectedFloor, [...floorWalls, newWall], isVerified);
    setEditorMsg('Added wall segment. Export JSON to inspect or edit exact coordinates.');
    forceRefresh();
  };

  const handleDeleteSelectedNode = () => {
    if (selectedNodeId) {
      campusDataService.deleteNode(selectedNodeId);
      setSelectedNodeId(null);
      forceRefresh();
    }
  };

  const handleRunValidator = () => {
    const report = campusDataService.validateTopology();
    setValidationReport(report);
  };

  const handleToggleFloorVerified = () => {
    campusDataService.saveFloorWalls(selectedFloor, floorWalls, !isVerified);
    setEditorMsg(
      !isVerified
        ? `Floor ${selectedFloor} marked Verified.`
        : `Floor ${selectedFloor} marked Unverified.`
    );
    forceRefresh();
  };

  const handleExportFloorJson = () => {
    const json = campusDataService.exportFloorPlanJson(selectedFloor);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `floor-${selectedFloor}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFloorJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = campusDataService.importFloorPlanJson(selectedFloor, text);
    if (res.success) {
      setEditorMsg(`Imported traced JSON into Floor ${selectedFloor} successfully.`);
      setValidationReport(campusDataService.validateTopology());
      forceRefresh();
    } else {
      setEditorMsg(`Import failed: ${res.error}`);
    }
  };

  const getNodeColor = (type: NavNode['type']) => {
    switch (type) {
      case 'door':
        return '#10B981';
      case 'stairs':
        return '#F59E0B';
      case 'lift':
        return '#A855F7';
      case 'exit':
        return '#EF4444';
      default:
        return '#22D3EE';
    }
  };

  const selectedNode = selectedNodeId ? allNodes[selectedNodeId] : null;

  return (
    <div className="space-y-4" key={refreshTick}>
      {/* Unverified Floor Alert */}
      {!isVerified && (
        <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>Unverified Map Data (Floor {selectedFloor}):</strong> Coordinates are schematic until traced CAD/photo JSON is dropped in.
            </span>
          </div>
          <button
            onClick={handleToggleFloorVerified}
            className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold text-[11px]"
          >
            Mark Floor Verified
          </button>
        </div>
      )}

      {/* Top Toolbar */}
      <div className="bg-[#050B1F]/90 backdrop-blur-xl border border-cyan-500/30 rounded-2xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-cyan-400 font-bold flex items-center gap-1.5">
            <Layers className="w-4 h-4" />
            <span>FLOOR:</span>
          </span>
          <div className="flex gap-1">
            {floors.map((f) => (
              <button
                key={f.floor}
                onClick={() => setSelectedFloor(f.floor)}
                className={`px-3 py-1 text-xs font-mono rounded-lg transition-all ${
                  selectedFloor === f.floor
                    ? 'bg-cyan-500 text-slate-950 font-bold shadow-md'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/5'
                }`}
              >
                {f.shortName}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleRunValidator}
            className="py-1.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold font-mono flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Validate Map</span>
          </button>

          <button
            onClick={handleAddNode}
            className="py-1.5 px-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 text-xs font-bold font-mono flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Node</span>
          </button>

          <button
            onClick={handleAddWall}
            className="py-1.5 px-3 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-violet-200 text-xs font-bold font-mono flex items-center gap-1.5"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>+ Wall</span>
          </button>

          <label className="py-1.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Drop-In JSON</span>
            <input type="file" accept="application/json" onChange={handleImportFloorJson} className="hidden" />
          </label>

          <button
            onClick={handleExportFloorJson}
            className="py-1.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-mono font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>

          {selectedNodeId && (
            <>
              <button
                onClick={() => setConnectingFromId(connectingFromId ? null : selectedNodeId)}
                className={`py-1.5 px-3 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 ${
                  connectingFromId
                    ? 'bg-amber-500 text-slate-950 animate-pulse'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <span>{connectingFromId ? 'Click target node...' : 'Connect Edge'}</span>
              </button>
              <button
                onClick={handleDeleteSelectedNode}
                className="p-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-400"
                title="Delete Node"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}

          <div className="flex items-center gap-1 bg-white/5 rounded-xl p-1 border border-white/10">
            <button onClick={() => setZoom((z) => Math.max(0.6, z - 0.15))} className="p-1 text-slate-300">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono text-slate-400 px-1">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom((z) => Math.min(2.0, z + 0.15))} className="p-1 text-slate-300">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => setZoom(1.0)} className="p-1 text-slate-300">
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {editorMsg && (
        <div className="p-3 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-xs font-mono text-cyan-200">
          {editorMsg}
        </div>
      )}

      {/* Topology Validation Results Panel */}
      {validationReport && (
        <div
          className={`rounded-2xl p-4 border space-y-3 ${
            validationReport.valid
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-heading font-bold text-sm">
              {validationReport.valid ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              )}
              <span>
                Topology Check:{' '}
                {validationReport.valid
                  ? 'ALL CHECKS PASSED (0 wall crossings, 0 unreachable rooms)'
                  : `${validationReport.issues.length} Issues Detected`}
              </span>
            </div>
            <div className="flex gap-3 text-[11px] font-mono">
              <span>Unreachable: {validationReport.stats.unreachableRooms}</span>
              <span>Wall Crossings: {validationReport.stats.wallCrossings}</span>
              <span>Detached Doors: {validationReport.stats.detachedDoors}</span>
              <span>Missing Connectors: {validationReport.stats.missingConnectors}</span>
            </div>
          </div>

          {validationReport.issues.length > 0 && (
            <div className="max-h-40 overflow-y-auto space-y-1 text-xs font-mono">
              {validationReport.issues.map((iss) => (
                <div key={iss.id} className="p-2 rounded bg-black/40 border border-white/10">
                  [{iss.code}] Floor {iss.floor}: {iss.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Selected Node Coordinate Precision Box */}
      {selectedNode && (
        <div className="bg-slate-900 border border-cyan-500/30 rounded-xl p-3 flex flex-wrap items-center gap-3 text-xs font-mono">
          <span className="text-cyan-400 font-bold">{selectedNode.id}</span>
          <label className="flex items-center gap-1">
            X:
            <input
              type="number"
              step="0.5"
              value={selectedNode.x}
              onChange={(e) => {
                campusDataService.saveNode({ ...selectedNode, x: Number(e.target.value) });
                forceRefresh();
              }}
              className="w-20 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white"
            />
          </label>
          <label className="flex items-center gap-1">
            Y:
            <input
              type="number"
              step="0.5"
              value={selectedNode.y}
              onChange={(e) => {
                campusDataService.saveNode({ ...selectedNode, y: Number(e.target.value) });
                forceRefresh();
              }}
              className="w-20 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white"
            />
          </label>
          <span className="text-slate-400">Type: {selectedNode.type}</span>
        </div>
      )}

      {/* Interactive 2D SVG Canvas */}
      <div className="relative bg-[#030712] rounded-2xl border border-cyan-500/30 overflow-hidden shadow-2xl p-4 select-none">
        <div className="mb-2 flex items-center gap-2 text-[11px] font-mono text-slate-300">
          <Info className="w-3.5 h-3.5 text-cyan-400" />
          <span>
            Map Editor • Level {selectedFloor} • Drag nodes to move • White lines = Walls ({floorWalls.length}) • Emerald = Doors
          </span>
        </div>

        <div className="overflow-auto max-h-[560px] flex justify-center">
          <svg
            width={canvasWidth * zoom}
            height={canvasHeight * zoom}
            viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
            onMouseMove={handleSvgMouseMove}
            onMouseUp={() => setIsDragging(null)}
            className="cursor-crosshair bg-slate-950 rounded-xl"
          >
            {/* Walls */}
            {floorWalls.map((w) => (
              <line
                key={w.id}
                x1={toSvgX(w.x1)}
                y1={toSvgY(w.y1)}
                x2={toSvgX(w.x2)}
                y2={toSvgY(w.y2)}
                stroke={w.kind === 'exterior' ? '#E2E8F0' : '#94A3B8'}
                strokeWidth={w.kind === 'exterior' ? 3 : 2}
              />
            ))}

            {/* Rooms */}
            {floorRooms.map((room) => {
              const rx = toSvgX(room.bounds.x - room.bounds.width / 2);
              const ry = toSvgY(room.bounds.y + room.bounds.depth / 2);
              const rw = Math.max(14, toSvgX(room.bounds.x + room.bounds.width / 2) - rx);
              const rh = Math.max(14, toSvgY(room.bounds.y - room.bounds.depth / 2) - ry);
              return (
                <g key={room.id}>
                  <rect
                    x={rx}
                    y={ry}
                    width={rw}
                    height={rh}
                    fill="#0F172A"
                    stroke="#38BDF8"
                    strokeWidth="1"
                    opacity={0.75}
                  />
                  <text
                    x={rx + rw / 2}
                    y={ry + rh / 2 + 3}
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="8"
                    fontFamily="monospace"
                  >
                    {room.number}
                  </text>
                </g>
              );
            })}

            {/* Edges */}
            {floorEdges.map((edge) => {
              const nA = allNodes[edge.from];
              const nB = allNodes[edge.to];
              if (!nA || !nB) return null;
              const isBlocked = blockedEdges.some(
                (b) =>
                  (b.from === edge.from && b.to === edge.to) ||
                  (b.from === edge.to && b.to === edge.from)
              );
              return (
                <line
                  key={edge.id}
                  onClick={() => toggleEdgeBlock(edge.from, edge.to)}
                  x1={toSvgX(nA.x)}
                  y1={toSvgY(nA.y)}
                  x2={toSvgX(nB.x)}
                  y2={toSvgY(nB.y)}
                  stroke={isBlocked ? '#EF4444' : '#22D3EE'}
                  strokeWidth={isBlocked ? 3 : 1.5}
                  strokeDasharray={isBlocked ? '4 4' : undefined}
                  opacity={0.75}
                  className="cursor-pointer"
                />
              );
            })}

            {/* Nodes */}
            {floorNodes.map((node) => {
              const cx = toSvgX(node.x);
              const cy = toSvgY(node.y);
              const isSelected = selectedNodeId === node.id;
              return (
                <g
                  key={node.id}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setIsDragging(node.id);
                  }}
                  onClick={(e) => handleNodeClick(node.id, e)}
                  className="cursor-move"
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 7 : 4.5}
                    fill={getNodeColor(node.type)}
                    stroke="#050B1F"
                    strokeWidth={1.5}
                  />
                  {isSelected && (
                    <text
                      x={cx}
                      y={cy - 10}
                      textAnchor="middle"
                      fill="#38BDF8"
                      fontSize="9"
                      fontFamily="monospace"
                      fontWeight="bold"
                    >
                      {node.name || node.id}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
};
