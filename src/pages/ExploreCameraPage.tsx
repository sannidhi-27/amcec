import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  QrCode,
  Navigation,
  Compass,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  ArrowUp,
  Sparkles,
  ExternalLink,
  RefreshCcw,
} from 'lucide-react';
import { QR_CHECKPOINTS, parseCheckpointQrPayload, QrCheckpoint } from '../data/qrCheckpoints';
import { nodes, roomsList } from '../data/building';
import { useNavStore } from '../store/useNavStore';
import { useVisitorStore } from '../store/useVisitorStore';

export const ExploreCameraPage: React.FC = () => {
  const navigate = useNavigate();
  const { setStartNodeId, setDestinationRoomId, setSelectedFloor } = useNavStore();
  const recordCheckpointScan = useVisitorStore((s) => s.recordCheckpointScan);

  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const [cameraStatus, setCameraStatus] = useState<'idle' | 'active' | 'denied'>('idle');
  const [qrScanMode, setQrScanMode] = useState(false);
  const [verifiedCheckpoint, setVerifiedCheckpoint] = useState<QrCheckpoint | null>(null);
  const [selectedDestId, setSelectedDestId] = useState<string>('room_004_f0_2');
  const [scanMsg, setScanMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      stopStreams();
    };
  }, []);

  const stopStreams = async () => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    if (scannerRef.current && scannerRef.current.isScanning) {
      await scannerRef.current.stop().catch(() => {});
    }
  };

  const handleStartCamera = async () => {
    setScanMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      setCameraStatus('active');
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch (err) {
      console.warn('Camera permission unavailable:', err);
      setCameraStatus('denied');
    }
  };

  const handleToggleQrScan = async () => {
    if (qrScanMode) {
      if (scannerRef.current?.isScanning) {
        await scannerRef.current.stop().catch(() => {});
      }
      setQrScanMode(false);
      await handleStartCamera();
      return;
    }

    await stopStreams();
    setQrScanMode(true);
    try {
      const qr = new Html5Qrcode('camera-explore-qr');
      scannerRef.current = qr;
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (text) => handleDetectedQr(text),
        () => {}
      );
    } catch {
      setQrScanMode(false);
      setScanMsg('Live QR decoder unavailable on this camera device; select a nearby placard manually below.');
    }
  };

  const handleDetectedQr = async (payload: string) => {
    const parsed = parseCheckpointQrPayload(payload);
    if (!parsed.valid || !parsed.nodeId || !nodes[parsed.nodeId]) {
      setScanMsg(parsed.reason || 'Scanned QR is not an indoor AMC checkpoint placard.');
      return;
    }
    const cp = parsed.checkpoint || QR_CHECKPOINTS.find((c) => c.nodeId === parsed.nodeId) || QR_CHECKPOINTS[1];
    setVerifiedCheckpoint(cp);
    setStartNodeId(cp.nodeId, cp.shortLabel, cp.id);
    setSelectedFloor(cp.floor);
    await recordCheckpointScan(cp.shortLabel);
    setScanMsg(`Verified Location: ${cp.label}`);
    if (qrScanMode && scannerRef.current?.isScanning) {
      await scannerRef.current.stop().catch(() => {});
      setQrScanMode(false);
      await handleStartCamera();
    }
  };

  // Compute nearby campus locations & relative AR directional angle from verified checkpoint
  const nearbyLocations = useMemo(() => {
    const cpNode = verifiedCheckpoint ? nodes[verifiedCheckpoint.nodeId] : nodes.node_exit_north;
    if (!cpNode) return [];

    return roomsList
      .filter((r) => r.floor === cpNode.floor)
      .map((r) => {
        const dx = r.bounds.x - cpNode.x;
        const dy = r.bounds.y - cpNode.y;
        const dist = Math.round(Math.hypot(dx, dy));
        const angleDeg = Math.round((Math.atan2(dx, dy) * 180) / Math.PI);
        return { room: r, dist, angleDeg };
      })
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 8);
  }, [verifiedCheckpoint]);

  const activeTarget = nearbyLocations.find((n) => n.room.id === selectedDestId) || nearbyLocations[0];

  const handleStartNavigation = () => {
    const targetId = activeTarget?.room.id || selectedDestId;
    const room = roomsList.find((r) => r.id === targetId);
    if (verifiedCheckpoint) {
      setStartNodeId(verifiedCheckpoint.nodeId, verifiedCheckpoint.shortLabel, verifiedCheckpoint.id);
    }
    if (room) {
      setDestinationRoomId(room.id, room.number);
      setSelectedFloor(room.floor);
    }
    navigate('/navigate');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      <div className="bg-[#0B173D] text-white px-4 lg:px-8 py-6 border-b border-blue-900/50">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-blue-300 uppercase flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-violet-300" />
              <span>REAL CAMPUS CAMERA & QR CHECKPOINT EXPERIENCE</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold mt-1">
              Explore AMC Campus with Camera
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              Point your phone camera around campus, scan a verified QR placard to lock your exact location, and view directional guidance.
            </p>
          </div>

          <div className="flex gap-2">
            <Link
              to="/tour"
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/20"
            >
              Virtual Tour
            </Link>
            <Link
              to="/navigate"
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold"
            >
              Indoor Map
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 lg:px-8 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Live Camera Feed + AR Directional Overlay */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative aspect-[4/3] sm:aspect-video w-full rounded-3xl overflow-hidden bg-[#0B173D] border-2 border-slate-300 shadow-2xl flex items-center justify-center">
            {cameraStatus === 'active' && !qrScanMode && (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            )}

            <div id="camera-explore-qr" className={qrScanMode ? 'w-full h-full' : 'hidden'} />

            {cameraStatus === 'idle' && !qrScanMode && (
              <div className="text-center p-8 space-y-4 max-w-md">
                <div className="w-16 h-16 rounded-2xl bg-blue-500/20 border border-blue-400/40 text-blue-300 flex items-center justify-center mx-auto">
                  <Camera className="w-8 h-8" />
                </div>
                <h2 className="text-lg font-heading font-bold text-white">
                  Camera Permission Required
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  AMC WAYFINDER requests camera access strictly on your device to preview real campus surroundings and decode QR checkpoint placards.
                </p>
                <button
                  onClick={handleStartCamera}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white font-heading font-bold text-sm shadow-lg"
                >
                  Open Live Camera View
                </button>
              </div>
            )}

            {cameraStatus === 'denied' && (
              <div className="text-center p-8 space-y-4 max-w-md">
                <AlertTriangle className="w-12 h-12 text-amber-400 mx-auto" />
                <h2 className="text-lg font-heading font-bold text-white">
                  Camera Access Unavailable
                </h2>
                <p className="text-xs text-slate-300">
                  Camera permission was denied or no rear camera was detected. Continue seamlessly with our Virtual Campus Tour or 2D/3D Indoor Navigation.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Link
                    to="/tour"
                    className="px-4 py-2.5 rounded-xl bg-violet-600 text-white font-bold text-xs"
                  >
                    Launch Virtual Campus Tour
                  </Link>
                  <Link
                    to="/navigate"
                    className="px-4 py-2.5 rounded-xl bg-white text-[#0B173D] font-bold text-xs"
                  >
                    Open Indoor Map
                  </Link>
                </div>
              </div>
            )}

            {/* AR Directional Arrow Overlay when Verified Checkpoint & Camera are active */}
            {verifiedCheckpoint && cameraStatus === 'active' && !qrScanMode && activeTarget && (
              <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4">
                <div className="self-start px-3 py-1.5 rounded-xl bg-[#0B173D]/90 border border-emerald-400/60 text-white text-xs font-mono flex items-center gap-2 backdrop-blur-md">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Verified: {verifiedCheckpoint.shortLabel}</span>
                </div>

                <div className="self-center flex flex-col items-center bg-[#0B173D]/85 border border-cyan-400/60 px-5 py-3 rounded-2xl backdrop-blur-md shadow-2xl">
                  <div
                    style={{ transform: `rotate(${activeTarget.angleDeg}deg)` }}
                    className="transition-transform duration-300 text-cyan-300"
                  >
                    <ArrowUp className="w-10 h-10 stroke-[3]" />
                  </div>
                  <div className="text-xs font-heading font-bold text-white mt-1">
                    Towards {activeTarget.room.number} — {activeTarget.room.name}
                  </div>
                  <div className="text-[10px] font-mono text-cyan-300">
                    Approx. {activeTarget.dist}m from checkpoint
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Camera Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex flex-wrap gap-2">
              {cameraStatus !== 'active' && (
                <button
                  onClick={handleStartCamera}
                  className="px-4 py-2 rounded-xl bg-[#0B173D] text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <RefreshCcw className="w-3.5 h-3.5" />
                  <span>Retry Camera</span>
                </button>
              )}
              <button
                onClick={handleToggleQrScan}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <QrCode className="w-4 h-4" />
                <span>{qrScanMode ? 'Back to Camera View' : 'Scan QR Checkpoint'}</span>
              </button>
            </div>

            {scanMsg && (
              <span className="text-xs font-mono text-blue-700 font-semibold">{scanMsg}</span>
            )}
          </div>
        </div>

        {/* Right: Checkpoint Identifier & Nearby Locations */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
            <h2 className="font-heading font-bold text-base text-[#0B173D] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-600" />
              <span>Select Nearby QR Checkpoint</span>
            </h2>
            <p className="text-xs text-slate-600">
              Simulate or confirm the QR checkpoint you are standing beside to calibrate AR arrows and nearby destinations:
            </p>
            <div className="grid grid-cols-2 gap-2">
              {QR_CHECKPOINTS.slice(0, 6).map((cp) => {
                const active = verifiedCheckpoint?.id === cp.id;
                return (
                  <button
                    key={cp.id}
                    onClick={() => handleDetectedQr(cp.id)}
                    className={`p-2.5 rounded-xl border text-left text-xs transition-all ${
                      active
                        ? 'bg-[#0B173D] text-white border-[#0B173D] font-bold'
                        : 'bg-slate-50 hover:bg-blue-50 text-slate-800 border-slate-200'
                    }`}
                  >
                    <div className="font-mono text-[10px] opacity-75">{cp.floorLabel}</div>
                    <div className="truncate">{cp.shortLabel}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-bold text-base text-[#0B173D]">
                Nearby Campus Locations
              </h3>
              <span className="text-[11px] font-mono text-slate-500">
                {verifiedCheckpoint ? verifiedCheckpoint.floorLabel : 'Ground Floor'}
              </span>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {nearbyLocations.map(({ room, dist }) => {
                const isSelected = activeTarget?.room.id === room.id;
                return (
                  <button
                    key={room.id}
                    onClick={() => setSelectedDestId(room.id)}
                    className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                      isSelected
                        ? 'bg-blue-50 border-blue-500'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0B173D] truncate">
                        {room.number} — {room.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 capitalize">
                        {room.type}
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-blue-700 shrink-0 ml-2">
                      ~{dist}m
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              onClick={handleStartNavigation}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#0B173D] via-blue-700 to-violet-700 text-white font-heading font-bold text-xs flex items-center justify-center gap-2 shadow-lg"
            >
              <Navigation className="w-4 h-4" />
              <span>Start Indoor Turn-by-Turn Navigation</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
