import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Navigation,
  MapPin,
  Clock,
  Accessibility,
  ArrowUp,
  Volume2,
  VolumeX,
  RotateCcw,
  Compass,
  CheckCircle2,
  ChevronDown,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  CornerUpLeft,
  CornerUpRight,
  Play,
  Pause,
  Square,
  Crosshair,
  QrCode,
  Footprints,
  Map as MapIcon,
  Box,
  Sparkles,
  Camera,
} from 'lucide-react';
import { useNavStore, CameraViewMode } from '../store/useNavStore';
import { roomsList, nodes, getRoomById } from '../data/building';
import { findAlternativeRoutes } from '../lib/nav/router';
import { NavigationRoute, RouteStep } from '../data/types';
import { BuildingScene } from '../components/3d/BuildingScene';
import { QR_CHECKPOINTS, parseCheckpointQrPayload } from '../data/qrCheckpoints';
import { VOICE_LANGUAGES, translateRouteStep, speakInstruction, floorLabel } from '../lib/voice/translations';
import { QrScannerModal } from '../features/qr/QrScannerModal';
import { campusDataService } from '../services/campusDataService';
import { useAuthStore } from '../store/useAuthStore';
import { logNavHistory } from '../services/firestoreTelemetry';
import { LocationStatusBar } from '../components/location/LocationStatusBar';

export const NavigatePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    startNodeId,
    setStartNodeId,
    destinationRoomId,
    setDestinationRoomId,
    mode,
    setMode,
    route,
    setRoute,
    alternativeRoutes,
    setAlternativeRoutes,
    currentStepIndex,
    setCurrentStepIndex,
    blockedEdges,
    selectedFloor,
    setSelectedFloor,
    isVoiceGuidanceActive,
    setIsVoiceGuidanceActive,
    voiceLang,
    setVoiceLang,
    cameraViewMode,
    setCameraViewMode,
    isNavigating,
    isPaused,
    navProgress,
    walkSpeed,
    remainingDistanceM,
    distanceToNextTurnM,
    lastCheckpointId,
    startLiveNavigation,
    pauseLiveNavigation,
    resumeLiveNavigation,
    endLiveNavigation,
    setNavProgress,
    setWalkSpeed,
    triggerRecenter,
  } = useNavStore();

  const [startSearch, setStartSearch] = useState('');
  const [destSearch, setDestSearch] = useState('');
  const [startDropdownOpen, setStartDropdownOpen] = useState(false);
  const [destDropdownOpen, setDestDropdownOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const liveRegionRef = useRef<HTMLDivElement>(null);

  // Handle QR checkpoint URL query (?checkpoint=node_xxx&cp=AMC-CP-xxx&dest=room_xxx)
  useEffect(() => {
    const cpNode = searchParams.get('checkpoint');
    const cpCode = searchParams.get('cp');
    const destParam = searchParams.get('dest');

    if (cpNode || cpCode) {
      const parsed = parseCheckpointQrPayload(cpCode || cpNode || '');
      if (parsed.valid && parsed.nodeId && nodes[parsed.nodeId]) {
        setStartNodeId(
          parsed.nodeId,
          parsed.checkpoint?.shortLabel || nodes[parsed.nodeId].name || parsed.nodeId,
          parsed.checkpoint?.id || parsed.nodeId
        );
        setSelectedFloor(nodes[parsed.nodeId].floor);
      }
    }

    if (destParam) {
      const dest = getRoomById(destParam) || roomsList.find((r) => r.number.toLowerCase() === destParam.toLowerCase());
      if (dest) {
        setDestinationRoomId(dest.id, dest.number);
      }
    }
  }, [searchParams, setStartNodeId, setSelectedFloor, setDestinationRoomId]);

  // Default start fallback if unset
  useEffect(() => {
    if (!startNodeId) {
      setStartNodeId('node_exit_north', 'Ground Floor Entrance', null);
    }
  }, [startNodeId, setStartNodeId]);

  const lastLoggedRouteRef = useRef<string | null>(null);

  // Recalculate primary + alternative routes whenever origin, destination, mode, or obstacles change
  useEffect(() => {
    if (!startNodeId || !destinationRoomId) {
      setRoute(null);
      setAlternativeRoutes([]);
      return;
    }

    const destRoom = getRoomById(destinationRoomId);
    const destNodeFallback = !destRoom ? nodes[destinationRoomId] : null;
    const targetNodeId = destRoom ? destRoom.doorNodeId : destNodeFallback?.id;
    if (!targetNodeId) return;

    const routes = findAlternativeRoutes(startNodeId, targetNodeId, {
      mode,
      blockedEdges,
      destinationRoomId: destRoom ? destinationRoomId : undefined,
    });

    if (routes.length > 0) {
      setRoute(routes[0]);
      setAlternativeRoutes(routes);
      if (routes[0].floorsCovered.length > 0) {
        setSelectedFloor(routes[0].floorsCovered[0]);
      }

      // Log active destination selection to Firestore so Admin Console sees where signed-in user is going
      const uid = useAuthStore.getState().user?.id;
      const destId = destRoom ? destRoom.id : targetNodeId;
      const destLabel = destRoom
        ? `${destRoom.number} — ${destRoom.name}`
        : destNodeFallback?.name || targetNodeId;
      const destFloorNum = destRoom ? destRoom.floor : destNodeFallback?.floor ?? 0;

      const routeSig = `${startNodeId}->${destId}`;
      if (uid && lastLoggedRouteRef.current !== routeSig) {
        lastLoggedRouteRef.current = routeSig;
        logNavHistory({
          uid,
          startNodeId,
          startLabel: nodes[startNodeId]?.name || startNodeId,
          destinationRoomId: destId,
          destinationName: destLabel,
          floorFrom: nodes[startNodeId]?.floor ?? 0,
          floorTo: destFloorNum,
          distanceM: routes[0].totalDistance,
        });
      }
    } else {
      setRoute(null);
      setAlternativeRoutes([]);
    }
  }, [startNodeId, destinationRoomId, mode, blockedEdges, setRoute, setAlternativeRoutes, setSelectedFloor]);

  // Speak turn-by-turn instruction in active language when active step changes
  useEffect(() => {
    if (isVoiceGuidanceActive && route && route.steps[currentStepIndex]) {
      const text = translateRouteStep(route.steps[currentStepIndex], voiceLang);
      speakInstruction(text, voiceLang);
    }
  }, [currentStepIndex, isVoiceGuidanceActive, voiceLang, route]);

  // Filter start locations: verified QR Checkpoints first, then rooms
  const startOptions = useMemo(() => {
    const q = startSearch.trim().toLowerCase();
    const checkpointOpts = QR_CHECKPOINTS.map((cp) => ({
      id: cp.nodeId,
      name: `${cp.shortLabel} — ${cp.floorLabel}`,
      floor: cp.floor,
      number: cp.id,
      isCheckpoint: true,
      cpId: cp.id,
    }));

    const matchedRooms = roomsList.map((r) => ({
      id: r.doorNodeId,
      name: `${r.number} — ${r.name}`,
      floor: r.floor,
      number: r.number,
      isCheckpoint: false,
      cpId: null as string | null,
    }));

    const all = [...checkpointOpts, ...matchedRooms];
    if (!q) return all.slice(0, 10);
    return all
      .filter((item) => item.name.toLowerCase().includes(q) || item.number.toLowerCase().includes(q))
      .slice(0, 12);
  }, [startSearch]);

  const destOptions = useMemo(() => {
    const q = destSearch.trim().toLowerCase();
    if (!q) return roomsList.slice(0, 12);
    return roomsList
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.number.toLowerCase().includes(q) ||
          r.department?.toLowerCase().includes(q) ||
          r.aliases?.some((a) => a.toLowerCase().includes(q))
      )
      .slice(0, 14);
  }, [destSearch]);

  const currentStartName = useMemo(() => {
    if (!startNodeId) return 'Select starting location';
    const cp = QR_CHECKPOINTS.find((c) => c.nodeId === startNodeId);
    if (cp) return `${cp.shortLabel} (${cp.floorLabel})`;
    const room = roomsList.find((r) => r.doorNodeId === startNodeId);
    return room ? `${room.number} — ${room.name}` : nodes[startNodeId]?.name || startNodeId;
  }, [startNodeId]);

  const currentDestRoom = destinationRoomId ? getRoomById(destinationRoomId) : null;
  const currentDestName = currentDestRoom
    ? `${currentDestRoom.number} — ${currentDestRoom.name}`
    : 'Select destination room or lab';

  const activeStep = route?.steps[currentStepIndex] || null;
  const activeStepText = activeStep ? translateRouteStep(activeStep, voiceLang) : '';
  const isArrived = Boolean(route && (navProgress >= 0.99 || currentStepIndex === route.steps.length - 1));
  const destFloor = currentDestRoom ? currentDestRoom.floor : route?.floorsCovered[route.floorsCovered.length - 1] ?? 0;

  const handleStepClick = (index: number, step: RouteStep) => {
    setCurrentStepIndex(index);
    setSelectedFloor(step.floor);
    if (route && route.steps.length > 1) {
      const approxProgress = index / (route.steps.length - 1);
      const rem = Math.round(route.totalDistance * (1 - approxProgress) * 10) / 10;
      setNavProgress(approxProgress, rem, step.distance);
    }
  };

  const handleSelectAlternative = (altRoute: NavigationRoute) => {
    setRoute(altRoute);
    if (altRoute.floorsCovered.length > 0) {
      setSelectedFloor(altRoute.floorsCovered[0]);
    }
  };

  const handleStartWithLog = () => {
    startLiveNavigation();
    const uid = useAuthStore.getState().user?.id;
    if (uid && route && currentDestRoom && startNodeId) {
      logNavHistory({
        uid,
        startNodeId,
        startLabel: currentStartName,
        destinationRoomId: currentDestRoom.id,
        destinationName: `${currentDestRoom.number} — ${currentDestRoom.name}`,
        floorFrom: nodes[startNodeId]?.floor ?? 0,
        floorTo: currentDestRoom.floor,
        distanceM: route.totalDistance,
      });
    }
  };

  const handleRecordNavigationVisit = () => {
    if (!route || !currentDestRoom || !startNodeId) return;
    campusDataService.logSearch(currentDestRoom.number, currentDestRoom.id);
  };

  const getStepArrow = (direction: RouteStep['direction'], large = false) => {
    const cls = large ? 'w-8 h-8' : 'w-4 h-4';
    switch (direction) {
      case 'left':
        return <CornerUpLeft className={`${cls} text-cyan-300`} />;
      case 'right':
        return <CornerUpRight className={`${cls} text-cyan-300`} />;
      case 'lift-up':
      case 'up-stairs':
        return <ArrowUpRight className={`${cls} text-emerald-300`} />;
      case 'lift-down':
      case 'down-stairs':
        return <ArrowDownRight className={`${cls} text-violet-300`} />;
      case 'arrive':
        return <CheckCircle2 className={`${cls} text-emerald-400`} />;
      default:
        return <ArrowUp className={`${cls} text-cyan-300`} />;
    }
  };

  const viewTabs: Array<{ id: CameraViewMode; label: string; icon: any }> = [
    { id: 'first-person', label: 'First-Person Walk', icon: Footprints },
    { id: 'overhead', label: 'Overhead Route', icon: Compass },
    { id: 'orbit-3d', label: '3D Building', icon: Box },
    { id: '2d-plan', label: '2D Floor Plan', icon: MapIcon },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-12">
      {/* Top Navy Institutional Header Bar */}
      <div className="bg-[#0B173D] text-white border-b border-blue-900/60 px-4 lg:px-8 py-5 shadow-md">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono text-blue-300 tracking-wider uppercase flex items-center gap-2">
              <Navigation className="w-3.5 h-3.5 text-violet-300 animate-pulse" />
              <span>AMC ENGINEERING COLLEGE • GOOGLE MAPS-STYLE INDOOR ENGINE</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold mt-0.5 tracking-tight">
              Indoor Turn-by-Turn Navigation
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* QR Positioning Status Pill */}
            <button
              onClick={() => setQrModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold flex items-center gap-2 shadow-sm transition-all"
            >
              <QrCode className="w-4 h-4" />
              <span>{lastCheckpointId ? 'Rescan QR Checkpoint' : 'Scan QR Location'}</span>
            </button>

            <Link
              to="/camera-explore"
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-semibold flex items-center gap-2 transition-all"
            >
              <Camera className="w-4 h-4 text-blue-300" />
              <span>Explore with Camera</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-6 space-y-5">
        <LocationStatusBar compact onScanQrClick={() => setQrModalOpen(true)} />
        {/* Origin / Destination / Options Card */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            {/* Start Point */}
            <div className="md:col-span-5 relative">
              <label className="text-xs font-mono font-semibold text-slate-600 flex items-center justify-between mb-1.5">
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                  <span>START LOCATION {lastCheckpointId ? '(QR VERIFIED)' : '(MANUAL / CHECKPOINT)'}</span>
                </span>
                {lastCheckpointId && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                    ✓ QR LOCKED
                  </span>
                )}
              </label>
              <div
                onClick={() => {
                  setStartDropdownOpen(!startDropdownOpen);
                  setDestDropdownOpen(false);
                }}
                className="w-full bg-slate-50 border border-slate-300 hover:border-blue-500 rounded-xl px-4 py-3 text-sm text-slate-900 font-medium flex items-center justify-between cursor-pointer"
              >
                <span className="truncate">{currentStartName}</span>
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
              </div>

              {startDropdownOpen && (
                <div className="absolute top-full left-0 right-0 z-30 mt-1 bg-white rounded-xl shadow-2xl p-2 border border-slate-200 max-h-72 overflow-y-auto divide-y divide-slate-100">
                  <input
                    type="text"
                    placeholder="Search QR checkpoint, entrance, or room..."
                    value={startSearch}
                    onChange={(e) => setStartSearch(e.target.value)}
                    className="w-full bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 rounded-lg border border-slate-300 mb-2 focus:outline-none focus:border-blue-500"
                    autoFocus
                  />
                  {startOptions.map((opt) => (
                    <div
                      key={opt.id + (opt.cpId || '')}
                      onClick={() => {
                        setStartNodeId(opt.id, opt.number, opt.cpId || null);
                        setSelectedFloor(opt.floor);
                        setStartDropdownOpen(false);
                      }}
                      className="p-2.5 text-xs hover:bg-blue-50 rounded-lg cursor-pointer flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {opt.isCheckpoint && (
                          <span className="px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 font-mono text-[9px] font-bold shrink-0">
                            QR
                          </span>
                        )}
                        <span className="text-slate-800 font-medium truncate">{opt.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-blue-700 shrink-0 ml-2">
                        {opt.floor === 0 ? 'Ground' : `F${opt.floor}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Swap Button */}
            <div className="md:col-span-2 flex justify-center pb-1">
              <button
                onClick={() => {
                  if (currentDestRoom && startNodeId) {
                    const oldStart = startNodeId;
                    const oldStartRoom = roomsList.find((r) => r.doorNodeId === oldStart);
                    setStartNodeId(currentDestRoom.doorNodeId, currentDestRoom.number, null);
                    if (oldStartRoom) {
                      setDestinationRoomId(oldStartRoom.id, oldStartRoom.number);
                    }
                  }
                }}
                className="p-2.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-blue-700 border border-slate-300 hover:border-blue-400 transition-all"
                title="Swap Origin and Destination"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* Destination */}
            <div className="md:col-span-5 relative">
              <label className="text-xs font-mono font-semibold text-slate-600 flex items-center gap-1.5 mb-1.5">
                <Navigation className="w-3.5 h-3.5 text-violet-600" />
                <span>DESTINATION ROOM / FACILITY</span>
              </label>
              <div
                onClick={() => {
                  setDestDropdownOpen(!destDropdownOpen);
                  setStartDropdownOpen(false);
                }}
                className="w-full bg-slate-50 border border-slate-300 hover:border-violet-500 rounded-xl px-4 py-3 text-sm text-slate-900 font-medium flex items-center justify-between cursor-pointer"
              >
                <span className="truncate">{currentDestName}</span>
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
              </div>

              {destDropdownOpen && (
                <div className="absolute top-full left-0 right-0 z-30 mt-1 bg-white rounded-xl shadow-2xl p-2 border border-slate-200 max-h-72 overflow-y-auto divide-y divide-slate-100">
                  <input
                    type="text"
                    placeholder="Search e.g. 004, Library, 012, CSE HOD, Washroom..."
                    value={destSearch}
                    onChange={(e) => setDestSearch(e.target.value)}
                    className="w-full bg-slate-50 px-3 py-2 text-xs font-mono text-slate-900 rounded-lg border border-slate-300 mb-2 focus:outline-none focus:border-violet-500"
                    autoFocus
                  />
                  {destOptions.map((opt) => (
                    <div
                      key={opt.id}
                      onClick={() => {
                        setDestinationRoomId(opt.id, opt.number);
                        setDestDropdownOpen(false);
                        handleRecordNavigationVisit();
                      }}
                      className="p-2.5 text-xs hover:bg-violet-50 rounded-lg cursor-pointer flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded shrink-0">
                          {opt.number}
                        </span>
                        <span className="text-slate-800 font-medium truncate">{opt.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 shrink-0 ml-2">
                        {opt.floor === 0 ? 'Ground' : `Floor ${opt.floor}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Routing Preference & Voice Language Toolbar */}
          <div className="flex flex-wrap items-center justify-between pt-3 border-t border-slate-100 gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="text-slate-500 font-semibold">MODE:</span>
              <button
                onClick={() => setMode('fastest')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 border transition-all ${
                  mode === 'fastest'
                    ? 'bg-blue-600 text-white font-bold border-blue-600 shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Fastest</span>
              </button>

              <button
                onClick={() => setMode('accessible')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 border transition-all ${
                  mode === 'accessible'
                    ? 'bg-emerald-600 text-white font-bold border-emerald-600 shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Accessibility className="w-3.5 h-3.5" />
                <span>Accessible (Lift Only)</span>
              </button>

              <button
                onClick={() => setMode('avoid-stairs')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 border transition-all ${
                  mode === 'avoid-stairs'
                    ? 'bg-violet-600 text-white font-bold border-violet-600 shadow-sm'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Prefer Lift</span>
              </button>
            </div>

            {/* 4-Language Voice Selector */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200">
                {VOICE_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => setVoiceLang(l.code)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                      voiceLang === l.code
                        ? 'bg-[#0B173D] text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    title={`Voice directions in ${l.label}`}
                  >
                    {l.nativeLabel}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setIsVoiceGuidanceActive(!isVoiceGuidanceActive)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-mono flex items-center gap-1.5 transition-all ${
                  isVoiceGuidanceActive
                    ? 'bg-blue-50 text-blue-700 border-blue-300 font-bold'
                    : 'bg-slate-50 text-slate-500 border-slate-200'
                }`}
              >
                {isVoiceGuidanceActive ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>{isVoiceGuidanceActive ? 'Voice ON' : 'Muted'}</span>
              </button>
            </div>
          </div>

          {/* Alternative Routes Comparison Pills */}
          {alternativeRoutes.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
              <span className="font-mono text-slate-500 font-semibold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                Route Options:
              </span>
              {alternativeRoutes.map((alt, idx) => {
                const isSelected = route?.path.join('->') === alt.path.join('->');
                return (
                  <button
                    key={idx}
                    onClick={() => handleSelectAlternative(alt)}
                    className={`px-3 py-1.5 rounded-lg font-mono border transition-all ${
                      isSelected
                        ? 'bg-[#0B173D] text-white border-[#0B173D] font-bold'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-400'
                    }`}
                  >
                    {idx === 0 ? 'Primary' : `Option ${idx + 1}`}: {alt.totalDistance}m •{' '}
                    {alt.isAccessible ? 'Lift / Step-Free' : 'Includes Stairs'}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* GOOGLE MAPS-STYLE LARGE LIVE DIRECTION BANNER */}
        {route && activeStep && (
          <div className="rounded-2xl overflow-hidden shadow-xl border border-blue-900/30 bg-gradient-to-r from-[#091538] via-[#0F2154] to-[#1D1B59] text-white">
            <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Primary Arrow + Large Instruction */}
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-white/10 border border-cyan-400/40 flex flex-col items-center justify-center shrink-0 shadow-inner">
                  {getStepArrow(activeStep.direction, true)}
                  {distanceToNextTurnM > 0 && !isArrived && (
                    <span className="text-[11px] font-mono font-bold text-cyan-300 mt-0.5">
                      {Math.round(distanceToNextTurnM)}m
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-blue-200">
                    <span className="px-2 py-0.5 rounded bg-blue-500/30 border border-blue-400/40 font-bold text-white">
                      {floorLabel(selectedFloor, voiceLang)} → {floorLabel(destFloor, voiceLang)}
                    </span>
                    <span>•</span>
                    <span>
                      Step {currentStepIndex + 1} of {route.steps.length}
                    </span>
                    {isNavigating && !isPaused && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/30 text-emerald-200 font-bold animate-pulse">
                        LIVE WALKING
                      </span>
                    )}
                  </div>

                  <div className="text-lg sm:text-2xl font-heading font-extrabold tracking-tight text-white">
                    {activeStepText}
                  </div>
                </div>
              </div>

              {/* Metrics + Playback Buttons */}
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div className="px-3.5 py-2 rounded-xl bg-black/30 border border-white/15 text-center">
                  <div className="text-[10px] font-mono text-blue-200">REMAINING</div>
                  <div className="text-base font-heading font-extrabold text-cyan-300">
                    {remainingDistanceM}m • {Math.max(1, Math.ceil(remainingDistanceM / 1.2 / 60))} min
                  </div>
                </div>

                {!isNavigating ? (
                  <button
                    onClick={handleStartWithLog}
                    className="px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-heading font-extrabold text-sm flex items-center gap-2 shadow-lg transition-all"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Start Navigation</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    {isPaused ? (
                      <button
                        onClick={resumeLiveNavigation}
                        className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Resume</span>
                      </button>
                    ) : (
                      <button
                        onClick={pauseLiveNavigation}
                        className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                      >
                        <Pause className="w-4 h-4 fill-current" />
                        <span>Pause</span>
                      </button>
                    )}

                    <button
                      onClick={triggerRecenter}
                      className="px-3 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center gap-1.5 border border-white/20"
                      title="Recenter camera on route"
                    >
                      <Crosshair className="w-4 h-4" />
                      <span className="hidden sm:inline">Recenter</span>
                    </button>

                    <button
                      onClick={() => setWalkSpeed(walkSpeed === 1 ? 1.5 : walkSpeed === 1.5 ? 2 : 1)}
                      className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-cyan-300 font-mono font-bold text-xs border border-white/15"
                      title="Adjust walking simulation speed"
                    >
                      {walkSpeed}x
                    </button>

                    <button
                      onClick={endLiveNavigation}
                      className="px-3.5 py-2.5 rounded-xl bg-rose-500/80 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>End</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Linear Progress Bar */}
            <div className="h-1.5 w-full bg-black/40">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 via-blue-400 to-violet-400 transition-all duration-200"
                style={{ width: `${Math.round(navProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Camera / Map View Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-2.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {viewTabs.map((tab) => {
              const Icon = tab.icon;
              const disabled = tab.id === 'first-person' && !route;
              const active = cameraViewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  disabled={disabled}
                  onClick={() => setCameraViewMode(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all disabled:opacity-40 ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {currentDestRoom?.imageUrl && (
            <div className="text-xs font-mono text-slate-600 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Verified AMC Room Photo Ready</span>
            </div>
          )}
        </div>

        {/* Main Viewport: Map Prioritized (8 cols) + Turn-by-Turn Steps & Arrival Card (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Map / 3D First-Person Viewport */}
          <div className="lg:col-span-8 h-[560px] rounded-2xl overflow-hidden border border-slate-300 shadow-xl relative bg-navy-900">
            <BuildingScene className="w-full h-full" />

            {/* Arrival Confirmation & Real Room Photo Overlay */}
            {route && isArrived && currentDestRoom && (
              <div className="absolute bottom-14 left-4 right-4 sm:right-auto sm:max-w-sm bg-white/95 backdrop-blur-md text-slate-900 rounded-2xl p-4 shadow-2xl border-2 border-emerald-500 flex items-center gap-3.5 z-30">
                {currentDestRoom.imageUrl ? (
                  <img
                    src={`${import.meta.env.BASE_URL}${currentDestRoom.imageUrl.replace(/^\/+/, '')}`}
                    alt={currentDestRoom.name}
                    className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-[10px] font-mono font-bold text-emerald-700 uppercase">
                    ✓ ARRIVED AT DESTINATION
                  </div>
                  <div className="font-heading font-bold text-sm truncate">
                    {currentDestRoom.number} — {currentDestRoom.name}
                  </div>
                  <div className="text-xs text-slate-600">
                    Floor {currentDestRoom.floor === 0 ? 'Ground' : currentDestRoom.floor} • {route.totalDistance}m total
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Turn-by-Turn Checklist & Step Controls */}
          <div className="lg:col-span-4 space-y-4">
            {route ? (
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4 h-[560px] flex flex-col">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <div className="text-xl font-heading font-extrabold text-[#0B173D]">
                      {route.totalDistance} m
                    </div>
                    <div className="text-xs font-mono text-slate-500">
                      Est. {Math.max(1, Math.ceil(route.estimatedSeconds / 60))} min walk • Floors:{' '}
                      {route.floorsCovered.map((f) => (f === 0 ? 'G' : f)).join(' → ')}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                      route.isAccessible
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-violet-100 text-violet-800'
                    }`}
                  >
                    {route.isAccessible ? 'Step-Free' : 'Stairs Route'}
                  </span>
                </div>

                {/* Real Photo Preview Card for Destination if available */}
                {currentDestRoom?.imageUrl && (
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center gap-3 p-2">
                    <img
                      src={`${import.meta.env.BASE_URL}${currentDestRoom.imageUrl.replace(/^\/+/, '')}`}
                      alt={currentDestRoom.name}
                      className="w-14 h-12 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono text-blue-700 font-bold">DESTINATION PREVIEW</div>
                      <div className="text-xs font-semibold text-slate-800 truncate">{currentDestRoom.name}</div>
                    </div>
                  </div>
                )}

                {/* Steps List */}
                <div
                  ref={liveRegionRef}
                  aria-live="polite"
                  className="flex-1 overflow-y-auto space-y-2 pr-1"
                >
                  {route.steps.map((step, idx) => {
                    const isCurrent = idx === currentStepIndex;
                    return (
                      <div
                        key={step.id}
                        onClick={() => handleStepClick(idx, step)}
                        className={`p-3 rounded-xl cursor-pointer border transition-all flex items-start gap-3 ${
                          isCurrent
                            ? 'bg-blue-50 border-blue-500 shadow-sm'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                        }`}
                      >
                        <div className="p-2 rounded-lg bg-[#0B173D] shrink-0 mt-0.5">
                          {getStepArrow(step.direction)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 mb-0.5">
                            <span>Step {idx + 1}</span>
                            <span>{step.floor === 0 ? 'Ground' : `Floor ${step.floor}`}</span>
                          </div>
                          <div className="text-xs font-semibold text-slate-800 leading-snug">
                            {translateRouteStep(step, voiceLang)}
                          </div>
                          {step.distance > 0 && (
                            <div className="text-[10px] font-mono text-blue-700 mt-1 font-semibold">
                              {step.distance} meters
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Manual Step Footer */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <button
                    disabled={currentStepIndex === 0}
                    onClick={() => handleStepClick(Math.max(0, currentStepIndex - 1), route.steps[Math.max(0, currentStepIndex - 1)])}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-xs font-mono font-semibold text-slate-700"
                  >
                    ← Prev
                  </button>
                  <span className="text-xs font-mono text-slate-500">
                    {currentStepIndex + 1} / {route.steps.length}
                  </span>
                  <button
                    disabled={currentStepIndex === route.steps.length - 1}
                    onClick={() =>
                      handleStepClick(
                        Math.min(route.steps.length - 1, currentStepIndex + 1),
                        route.steps[Math.min(route.steps.length - 1, currentStepIndex + 1)]
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#0B173D] hover:bg-blue-900 disabled:opacity-40 text-xs font-mono font-bold text-white"
                  >
                    Next →
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-3 h-[560px] flex flex-col justify-center">
                <Compass className="w-10 h-10 text-blue-600 mx-auto animate-pulse" />
                <h3 className="font-heading font-bold text-slate-800 text-base">
                  Select Start & Destination
                </h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Scan a verified QR checkpoint or pick a room above to compute the A* route and walk it in First-Person 3D.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <QrScannerModal isOpen={qrModalOpen} onClose={() => setQrModalOpen(false)} />
    </div>
  );
};
