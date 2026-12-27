import React from 'react';
import { MapPin, Navigation, QrCode, Layers } from 'lucide-react';
import { LiveUserJourneyRow } from '../services/adminFirestore';

interface LiveLocationBoardProps {
  journeys: LiveUserJourneyRow[];
}

const FLOOR_BANDS = [
  { floor: 6, label: 'Floor 6 • Seminar Hall & Auditorium' },
  { floor: 5, label: 'Floor 5 • Academic Block' },
  { floor: 4, label: 'Floor 4 • Central Circular Core Top' },
  { floor: 3, label: 'Floor 3 • Engineering Classrooms' },
  { floor: 2, label: 'Floor 2 • CSE & ISE Wings (Room 224 / 201)' },
  { floor: 1, label: 'Floor 1 • ECE Wing (Room 101)' },
  { floor: 0, label: 'Ground Floor & Outdoor Campus (Lobby, Ganesh Idol, Gate, Admin Block)' },
];

function extractFloorNumber(routeFloors?: string, fallback?: number): number {
  if (typeof fallback === 'number') return fallback;
  if (!routeFloors) return 0;
  const parts = routeFloors.split('→').map((s) => s.trim());
  const dest = parts[parts.length - 1] || '';
  if (dest === 'G') return 0;
  const n = parseInt(dest, 10);
  return isNaN(n) ? 0 : Math.max(0, Math.min(6, n));
}

export const LiveLocationBoard: React.FC<LiveLocationBoardProps> = ({ journeys }) => {
  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="font-bold text-sm text-[#0B173D] flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-600" />
            <span>AMC Campus &amp; 7-Floor Live Location Distribution</span>
          </h3>
          <p className="text-[11px] text-slate-500">
            Shows exact floor and destination location for logged-in Students, Faculty, and Visitors across Bannerghatta Road Campus (12.8399° N, 77.5973° E).
          </p>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold self-start">
          {journeys.filter((j) => j.currentDestination || j.latestCheckpointLabel).length} Positioned Users
        </span>
      </div>

      <div className="space-y-2">
        {FLOOR_BANDS.map((band) => {
          const usersOnFloor = journeys.filter((j) => {
            if (!j.currentDestination && !j.latestCheckpointLabel) return false;
            const destFloor = extractFloorNumber(j.routeFloors, j.latestCheckpointFloor);
            return destFloor === band.floor;
          });

          return (
            <div
              key={band.floor}
              className={`rounded-xl p-3 border transition-all flex flex-col md:flex-row md:items-center justify-between gap-2 ${
                usersOnFloor.length > 0
                  ? 'bg-indigo-50/60 border-indigo-200'
                  : 'bg-slate-50/70 border-slate-200'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-8 h-8 rounded-lg font-mono font-bold text-xs flex items-center justify-center shrink-0 ${
                    usersOnFloor.length > 0
                      ? 'bg-[#0B173D] text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {band.floor === 0 ? 'G' : `F${band.floor}`}
                </div>
                <div>
                  <div className="font-bold text-xs text-[#0B173D]">{band.label}</div>
                  <div className="text-[10px] font-mono text-slate-500">
                    {usersOnFloor.length === 0
                      ? 'No active tracked routes on this floor'
                      : `${usersOnFloor.length} active user(s) here / heading here`}
                  </div>
                </div>
              </div>

              {usersOnFloor.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {usersOnFloor.slice(0, 6).map((u) => (
                    <div
                      key={u.uid}
                      className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-[11px] flex items-center gap-1.5 shadow-sm"
                    >
                      <MapPin className="w-3 h-3 text-emerald-600 shrink-0" />
                      <span className="font-bold text-[#0B173D]">{u.fullName}</span>
                      <span className="font-mono text-[10px] text-slate-500">({u.officialId})</span>
                      {u.currentDestination ? (
                        <span className="text-emerald-700 font-semibold flex items-center gap-0.5">
                          <Navigation className="w-3 h-3" /> {u.currentDestination}
                        </span>
                      ) : (
                        <span className="text-violet-700 font-semibold flex items-center gap-0.5">
                          <QrCode className="w-3 h-3" /> {u.latestCheckpointLabel}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
