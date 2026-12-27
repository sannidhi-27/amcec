import React, { useState } from 'react';
import { MapPin, LocateFixed, Navigation, Compass, QrCode, AlertCircle } from 'lucide-react';
import { useNavStore } from '../../store/useNavStore';
import { nodes } from '../../data/building';

// Official AMC Engineering College (Bannerghatta Road, Kalkere, Bengaluru 560083)
export const AMC_CAMPUS_COORDS = {
  lat: 12.8399,
  lng: 77.5973,
  address: '18th Km, Bannerghatta Rd, Kalkere, Bengaluru 560083',
};

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

interface LocationStatusBarProps {
  compact?: boolean;
  onScanQrClick?: () => void;
}

export const LocationStatusBar: React.FC<LocationStatusBarProps> = ({
  compact = false,
  onScanQrClick,
}) => {
  const { startNodeId, startRoomNumber, selectedFloor, destinationRoomNumber, lastCheckpointId } =
    useNavStore();

  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'ready' | 'error'>('idle');
  const [gpsDetail, setGpsDetail] = useState<string>('');

  const activeNode = startNodeId ? nodes[startNodeId] : nodes.node_exit_north;
  const currentFloor = activeNode?.floor ?? selectedFloor ?? 0;
  const floorName = currentFloor === 0 ? 'Ground Floor' : `Floor ${currentFloor}`;

  const handleDetectGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('error');
      setGpsDetail('GPS geolocation is not supported on this browser.');
      return;
    }
    setGpsStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const dist = haversineMeters(
          pos.coords.latitude,
          pos.coords.longitude,
          AMC_CAMPUS_COORDS.lat,
          AMC_CAMPUS_COORDS.lng
        );
        const latStr = pos.coords.latitude.toFixed(4);
        const lngStr = pos.coords.longitude.toFixed(4);
        if (dist <= 350) {
          setGpsDetail(`On Campus (${latStr}°N, ${lngStr}°E • ~${dist}m from Main Block, ±${Math.round(pos.coords.accuracy)}m)`);
        } else {
          const km = (dist / 1000).toFixed(1);
          setGpsDetail(`Remote (${latStr}°N, ${lngStr}°E • ${km} km from AMC Campus)`);
        }
        setGpsStatus('ready');
      },
      (err) => {
        setGpsStatus('error');
        setGpsDetail(
          err.code === 1
            ? 'Location permission denied. Use QR Checkpoint or Start selector.'
            : 'Unable to acquire GPS signal.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
    );
  };

  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm ${
        compact ? 'p-3' : 'p-4'
      } flex flex-col lg:flex-row lg:items-center justify-between gap-3`}
    >
      <div className="flex items-start sm:items-center gap-3">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            lastCheckpointId
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-blue-100 text-blue-700'
          }`}
        >
          <MapPin className="w-5 h-5" />
        </div>
        <div className="space-y-0.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-bold text-[#0B173D] uppercase">
              Current Position: {startRoomNumber || activeNode?.name || 'Ground Floor Entrance'}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-mono text-[10px] font-bold">
              {floorName}
            </span>
            {lastCheckpointId ? (
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">
                QR VERIFIED ({lastCheckpointId})
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono text-[10px]">
                MANUAL / SIMULATED START
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1">
              <Compass className="w-3 h-3 text-blue-600" />
              AMC Engineering College ({AMC_CAMPUS_COORDS.lat}° N, {AMC_CAMPUS_COORDS.lng}° E)
            </span>
            {destinationRoomNumber && (
              <span className="font-semibold text-emerald-700 flex items-center gap-1">
                <Navigation className="w-3 h-3" /> Heading to: Room {destinationRoomNumber}
              </span>
            )}
          </div>
          {gpsStatus !== 'idle' && (
            <div
              className={`text-[11px] font-mono flex items-center gap-1 pt-0.5 ${
                gpsStatus === 'error' ? 'text-amber-700' : 'text-blue-700'
              }`}
            >
              {gpsStatus === 'error' && <AlertCircle className="w-3 h-3 shrink-0" />}
              <span>{gpsStatus === 'locating' ? 'Checking GPS coordinates...' : gpsDetail}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleDetectGps}
          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-blue-50 text-[#0B173D] border border-slate-200 hover:border-blue-300 text-xs font-bold flex items-center gap-1.5 transition-all"
        >
          <LocateFixed className="w-3.5 h-3.5 text-blue-600" />
          <span>{gpsStatus === 'locating' ? 'Locating...' : 'Locate Me (GPS)'}</span>
        </button>

        {onScanQrClick && (
          <button
            type="button"
            onClick={onScanQrClick}
            className="px-3 py-2 rounded-xl bg-[#0B173D] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
          >
            <QrCode className="w-3.5 h-3.5 text-cyan-300" />
            <span>Scan Checkpoint QR</span>
          </button>
        )}
      </div>
    </div>
  );
};
