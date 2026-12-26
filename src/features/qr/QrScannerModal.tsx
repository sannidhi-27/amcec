import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import jsQR from 'jsqr';
import {
  QrCode,
  X,
  Camera,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ExternalLink,
  Upload,
  ShieldCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useNavStore } from '../../store/useNavStore';
import { useVisitorStore } from '../../store/useVisitorStore';
import { useAuthStore } from '../../store/useAuthStore';
import { nodes } from '../../data/building';
import { getRegisteredCheckpoints, parseCheckpointQrPayload, QrCheckpoint } from '../../data/qrCheckpoints';
import { fetchLiveCheckpoints } from '../../services/firestoreTelemetry';

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { setStartNodeId, setSelectedFloor } = useNavStore();
  const recordCheckpointScan = useVisitorStore((s) => s.recordCheckpointScan);

  const { user, isAuthenticated } = useAuthStore();
  const [cameraActive, setCameraActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const [manualId, setManualId] = useState('');
  const [registry, setRegistry] = useState<QrCheckpoint[]>(() => getRegisteredCheckpoints());
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    if (isOpen) {
      fetchLiveCheckpoints().then(setRegistry);
    }
  }, [isOpen, isAuthenticated]);
  const isSecure =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setScannedResult(null);
      setErrorMsg(null);
    }
  }, [isOpen]);

  const startCamera = async () => {
    setErrorMsg(null);
    if (!isSecure) {
      setErrorMsg('Camera QR scanning requires HTTPS. Please upload a QR photo or type the checkpoint ID below.');
      return;
    }

    try {
      const html5QrCode = new Html5Qrcode('qr-reader');
      scannerRef.current = html5QrCode;
      setCameraActive(true);

      await html5QrCode.start(
        { facingMode: 'environment' }, // Prefer rear camera
        {
          fps: 10,
          qrbox: { width: 240, height: 240 },
        },
        (decodedText) => {
          handleQrResult(decodedText);
        },
        () => {}
      );
    } catch (err) {
      console.warn('QR camera error:', err);
      setErrorMsg(
        'Camera permission was denied or unavailable on this device. Use "Upload QR Image" or enter the checkpoint ID manually below.'
      );
      setCameraActive(false);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current && scannerRef.current.isScanning) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch (e) {
        console.warn('Error stopping scanner:', e);
      }
    }
    setCameraActive(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);

    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setErrorMsg('Unable to process uploaded image.');
        return;
      }
      ctx.drawImage(bitmap, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imgData.data, imgData.width, imgData.height);
      if (decoded?.data) {
        handleQrResult(decoded.data);
      } else {
        setErrorMsg('Could not detect a valid QR code in the uploaded image. Try a clearer photo or type the Checkpoint ID.');
      }
    } catch {
      setErrorMsg('Failed to read image file for QR decoding.');
    }
  };

  const handleQrResult = async (rawText: string) => {
    const parsed = parseCheckpointQrPayload(rawText, registry);
    if (!parsed.valid || !parsed.nodeId || !parsed.checkpoint) {
      setErrorMsg(parsed.reason || 'Invalid or disabled checkpoint QR.');
      return;
    }

    const matchedNode = nodes[parsed.nodeId];
    if (!matchedNode) {
      setErrorMsg(`Checkpoint "${parsed.checkpoint.id}" points to an unmapped node.`);
      return;
    }

    // Never bypass auth via QR code
    if (!isAuthenticated || !user) {
      sessionStorage.setItem('amc_pending_qr_checkpoint', parsed.checkpoint.id);
      await stopCamera();
      onClose();
      navigate(`/checkpoint/${encodeURIComponent(parsed.checkpoint.id)}`);
      return;
    }

    setStartNodeId(parsed.nodeId, parsed.checkpoint.shortLabel, parsed.checkpoint.id);
    setSelectedFloor(matchedNode.floor);
    await recordCheckpointScan(parsed.checkpoint.id);
    setScannedResult(`Verified: ${parsed.checkpoint.label} (${parsed.checkpoint.floorLabel})`);
    await stopCamera();
    setTimeout(() => {
      onClose();
      navigate('/navigate');
    }, 1000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/85 backdrop-blur-md">
      <div className="bg-white text-slate-900 rounded-2xl p-6 border border-slate-200 shadow-2xl max-w-lg w-full space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-violet-100 text-violet-700">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-[#0B173D] text-base">
                Scan QR Code (Indoor Positioning)
              </h2>
              <p className="text-[11px] font-mono text-slate-500">
                Prefers rear camera • Verified checkpoints only
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Permission explanation */}
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <span>
            Camera video is decoded locally on your device strictly to read wall/floor checkpoint QR codes. Public campus entry QRs cannot set your indoor room location.
          </span>
        </div>

        {/* Viewfinder */}
        <div className="relative aspect-[4/3] w-full rounded-xl bg-[#0B173D] border border-slate-200 overflow-hidden flex flex-col items-center justify-center">
          <div id="qr-reader" className="w-full h-full" />

          {!cameraActive && !scannedResult && (
            <div className="text-center p-6 space-y-3">
              <Camera className="w-10 h-10 text-blue-300 mx-auto" />
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  onClick={startCamera}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white font-bold text-xs shadow-lg"
                >
                  Enable Rear Camera
                </button>
                <label className="px-4 py-2.5 rounded-xl bg-white text-[#0B173D] font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload QR Image</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              </div>
            </div>
          )}

          {scannedResult && (
            <div className="absolute inset-0 bg-[#0B173D]/95 flex flex-col items-center justify-center p-4 text-center space-y-2">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 animate-bounce" />
              <div className="text-sm font-heading font-bold text-white">
                Checkpoint Confirmed!
              </div>
              <div className="text-xs font-mono text-emerald-300">{scannedResult}</div>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-mono text-amber-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Fallback: Type Checkpoint ID or choose verified checkpoint */}
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-600">
            <span className="flex items-center gap-1 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-violet-600" />
              TYPE CHECKPOINT ID OR PICK VERIFIED LANDMARK:
            </span>
            <button
              onClick={() => {
                onClose();
                navigate('/qr');
              }}
              className="text-blue-600 hover:underline flex items-center gap-1 font-semibold"
            >
              <span>All QRs</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (manualId.trim()) handleQrResult(manualId);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={manualId}
              onChange={(e) => setManualId(e.target.value)}
              placeholder="e.g. GF-ENT-01, GF-GN-01, F1-LOB-01"
              className="flex-1 bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0B173D] text-white text-xs font-bold hover:bg-blue-900"
            >
              Verify ID
            </button>
          </form>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs font-mono">
            {registry
              .filter((c) => c.status === 'ready' && c.enabled)
              .slice(0, 6)
              .map((cp) => (
                <button
                  key={cp.id}
                  onClick={() => handleQrResult(cp.id)}
                  className="py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 text-[10px] font-semibold truncate text-left"
                  title={cp.label}
                >
                  {cp.id}: {cp.shortLabel}
                </button>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};
