import { create } from 'zustand';
import { logQrScan } from '../services/firestoreTelemetry';
import { useAuthStore } from './useAuthStore';
import { QR_CHECKPOINTS } from '../data/qrCheckpoints';

interface VisitorTelemetryState {
  lastCheckpointId: string | null;
  recordCheckpointScan: (checkpointIdOrLabel: string) => Promise<void>;
}

export const useVisitorStore = create<VisitorTelemetryState>()((set) => ({
  lastCheckpointId: null,

  recordCheckpointScan: async (checkpointIdOrLabel) => {
    const cp =
      QR_CHECKPOINTS.find(
        (c) =>
          c.id.toUpperCase() === checkpointIdOrLabel.trim().toUpperCase() ||
          c.shortLabel.toLowerCase() === checkpointIdOrLabel.trim().toLowerCase()
      ) || null;

    set({ lastCheckpointId: cp?.id || checkpointIdOrLabel });

    const user = useAuthStore.getState().user;
    if (!user?.id) return;

    const normalizedRole =
      user.role === 'teacher'
        ? 'faculty'
        : user.role === 'student' || user.role === 'faculty' || user.role === 'visitor'
        ? user.role
        : 'visitor';

    await logQrScan({
      uid: user.id,
      checkpointId: cp?.id || checkpointIdOrLabel.slice(0, 40) || 'MANUAL-SCAN',
      nodeId: cp?.nodeId || 'node_exit_north',
      label: cp?.label || checkpointIdOrLabel,
      floor: cp?.floor ?? 0,
      role: normalizedRole,
    });
  },
}));
