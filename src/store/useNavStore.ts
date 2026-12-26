import { create } from 'zustand';
import { NavigationMode, NavigationRoute } from '../data/types';
import { VoiceLang } from '../lib/voice/translations';

export interface BlockedEdge {
  from: string;
  to: string;
}

export type CameraViewMode = 'first-person' | 'overhead' | 'orbit-3d' | '2d-plan';

interface NavState {
  // Navigation Selection
  selectedFloor: number;
  isolateFloor: boolean;
  explode: number; // 0 (compact) to 1 (fully exploded)

  startNodeId: string | null;
  startRoomNumber: string | null;
  destinationRoomId: string | null;
  destinationRoomNumber: string | null;

  mode: NavigationMode;
  route: NavigationRoute | null;
  alternativeRoutes: NavigationRoute[];
  currentStepIndex: number;

  // Live Google-Maps-Style Navigation Playback
  cameraViewMode: CameraViewMode;
  isNavigating: boolean;
  isPaused: boolean;
  navProgress: number; // 0 to 1 along active indoor route
  walkSpeed: 1 | 1.5 | 2;
  remainingDistanceM: number;
  distanceToNextTurnM: number;
  recenterSignal: number;

  // QR Indoor Positioning
  lastCheckpointId: string | null;
  checkpointVerifiedAt: number | null;

  // Dynamic obstacles / corridor blocks
  blockedEdges: BlockedEdge[];

  // Selection & UI highlights
  hoveredRoomId: string | null;
  selectedRoomId: string | null;
  commandPaletteOpen: boolean;

  // Voice Navigation
  isVoiceGuidanceActive: boolean;
  isSpeechRecognitionActive: boolean;
  voiceLang: VoiceLang;

  // Actions
  setSelectedFloor: (floor: number) => void;
  setIsolateFloor: (isolate: boolean) => void;
  setExplode: (explode: number) => void;
  setStartNodeId: (nodeId: string | null, roomNumber?: string | null, fromQrCheckpointId?: string | null) => void;
  setDestinationRoomId: (roomId: string | null, roomNumber?: string | null) => void;
  setMode: (mode: NavigationMode) => void;
  setRoute: (route: NavigationRoute | null) => void;
  setAlternativeRoutes: (routes: NavigationRoute[]) => void;
  setCurrentStepIndex: (index: number) => void;

  setCameraViewMode: (mode: CameraViewMode) => void;
  startLiveNavigation: () => void;
  pauseLiveNavigation: () => void;
  resumeLiveNavigation: () => void;
  endLiveNavigation: () => void;
  setNavProgress: (progress: number, remainingM?: number, nextTurnM?: number) => void;
  setWalkSpeed: (speed: 1 | 1.5 | 2) => void;
  triggerRecenter: () => void;

  toggleEdgeBlock: (from: string, to: string) => void;
  clearBlockedEdges: () => void;
  isEdgeBlocked: (from: string, to: string) => boolean;
  setHoveredRoomId: (roomId: string | null) => void;
  setSelectedRoomId: (roomId: string | null) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setIsVoiceGuidanceActive: (active: boolean) => void;
  setIsSpeechRecognitionActive: (active: boolean) => void;
  setVoiceLang: (lang: VoiceLang) => void;
  resetNavigation: () => void;
}

export const useNavStore = create<NavState>()((set, get) => ({
  selectedFloor: 0,
  isolateFloor: false,
  explode: 0,

  startNodeId: null,
  startRoomNumber: null,
  destinationRoomId: null,
  destinationRoomNumber: null,

  mode: 'fastest',
  route: null,
  alternativeRoutes: [],
  currentStepIndex: 0,

  cameraViewMode: '2d-plan',
  isNavigating: false,
  isPaused: false,
  navProgress: 0,
  walkSpeed: 1,
  remainingDistanceM: 0,
  distanceToNextTurnM: 0,
  recenterSignal: 0,

  lastCheckpointId: null,
  checkpointVerifiedAt: null,

  blockedEdges: [],

  hoveredRoomId: null,
  selectedRoomId: null,
  commandPaletteOpen: false,

  isVoiceGuidanceActive: true,
  isSpeechRecognitionActive: false,
  voiceLang: 'en',

  setSelectedFloor: (floor: number) => set({ selectedFloor: Math.max(0, Math.min(6, floor)) }),
  setIsolateFloor: (isolate: boolean) => set({ isolateFloor: isolate }),
  setExplode: (explode: number) => set({ explode: Math.max(0, Math.min(1, explode)) }),

  setStartNodeId: (nodeId: string | null, roomNumber: string | null = null, fromQrCheckpointId: string | null = null) =>
    set({
      startNodeId: nodeId,
      startRoomNumber: roomNumber,
      lastCheckpointId: fromQrCheckpointId !== undefined ? fromQrCheckpointId : get().lastCheckpointId,
      checkpointVerifiedAt: fromQrCheckpointId ? Date.now() : get().checkpointVerifiedAt,
      navProgress: 0,
    }),

  setDestinationRoomId: (roomId: string | null, roomNumber: string | null = null) =>
    set({ destinationRoomId: roomId, destinationRoomNumber: roomNumber, navProgress: 0 }),

  setMode: (mode: NavigationMode) => set({ mode }),
  setRoute: (route: NavigationRoute | null) =>
    set({
      route,
      currentStepIndex: 0,
      navProgress: 0,
      remainingDistanceM: route?.totalDistance || 0,
      distanceToNextTurnM: route?.steps[0]?.distance || 0,
    }),
  setAlternativeRoutes: (alternativeRoutes: NavigationRoute[]) => set({ alternativeRoutes }),
  setCurrentStepIndex: (index: number) => set({ currentStepIndex: index }),

  setCameraViewMode: (cameraViewMode: CameraViewMode) => set({ cameraViewMode }),

  startLiveNavigation: () => {
    const { route, cameraViewMode } = get();
    if (!route) return;
    set({
      isNavigating: true,
      isPaused: false,
      navProgress: 0,
      currentStepIndex: 0,
      remainingDistanceM: route.totalDistance,
      distanceToNextTurnM: route.steps[0]?.distance || 0,
      cameraViewMode: cameraViewMode === '2d-plan' ? '2d-plan' : 'first-person',
      isolateFloor: false,
      explode: 0,
    });
  },

  pauseLiveNavigation: () => set({ isPaused: true }),
  resumeLiveNavigation: () => set({ isPaused: false }),
  endLiveNavigation: () =>
    set({
      isNavigating: false,
      isPaused: false,
      navProgress: 0,
      cameraViewMode: '2d-plan',
    }),

  setNavProgress: (navProgress: number, remainingM?: number, nextTurnM?: number) =>
    set((state) => ({
      navProgress: Math.max(0, Math.min(1, navProgress)),
      remainingDistanceM: remainingM !== undefined ? remainingM : state.remainingDistanceM,
      distanceToNextTurnM: nextTurnM !== undefined ? nextTurnM : state.distanceToNextTurnM,
    })),

  setWalkSpeed: (walkSpeed: 1 | 1.5 | 2) => set({ walkSpeed }),
  triggerRecenter: () => set((state) => ({ recenterSignal: state.recenterSignal + 1 })),

  toggleEdgeBlock: (from: string, to: string) => {
    const { blockedEdges } = get();
    const exists = blockedEdges.some(
      (e) => (e.from === from && e.to === to) || (e.from === to && e.to === from)
    );
    if (exists) {
      set({
        blockedEdges: blockedEdges.filter(
          (e) => !(e.from === from && e.to === to) && !(e.from === to && e.to === from)
        ),
      });
    } else {
      set({ blockedEdges: [...blockedEdges, { from, to }] });
    }
  },

  clearBlockedEdges: () => set({ blockedEdges: [] }),

  isEdgeBlocked: (from: string, to: string) => {
    const { blockedEdges } = get();
    return blockedEdges.some(
      (e) => (e.from === from && e.to === to) || (e.from === to && e.to === from)
    );
  },

  setHoveredRoomId: (roomId: string | null) => set({ hoveredRoomId: roomId }),
  setSelectedRoomId: (roomId: string | null) => set({ selectedRoomId: roomId }),
  setCommandPaletteOpen: (open: boolean) => set({ commandPaletteOpen: open }),
  setIsVoiceGuidanceActive: (active: boolean) => set({ isVoiceGuidanceActive: active }),
  setIsSpeechRecognitionActive: (active: boolean) => set({ isSpeechRecognitionActive: active }),
  setVoiceLang: (voiceLang: VoiceLang) => set({ voiceLang }),

  resetNavigation: () =>
    set({
      startNodeId: null,
      startRoomNumber: null,
      destinationRoomId: null,
      destinationRoomNumber: null,
      route: null,
      alternativeRoutes: [],
      currentStepIndex: 0,
      isNavigating: false,
      isPaused: false,
      navProgress: 0,
      hoveredRoomId: null,
      selectedRoomId: null,
      cameraViewMode: 'orbit-3d',
    }),
}));
