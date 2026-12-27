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
  Compass,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useNavStore } from '../../store/useNavStore';
import { useVisitorStore } from '../../store/useVisitorStore';
import { useAuthStore } from '../../store/useAuthStore';
import { isFirebaseConfigured } from '../../lib/firebase';
import { nodes } from '../../data/building';
import {
  getRegisteredCheckpoints,
  parseCheckpointQrPayload,
  getPublicBaseUrl,
  QrCheckpoint,
} from '../../data/qrCheckpoints';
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
  const [isPublicCampusQr, setIsPublicCampusQr] = useState(false);
  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const [manualId, setManualId] = useState('');
  const [registry, setRegistry] = useState<QrCheckpoint[]>(() => getRegisteredCheckpoints());
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const processingRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      processingRef.current = false;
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
      setIsPublicCampusQr(false);
      processingRef.current = false;
    }
  }, [isOpen]);

  const startCamera = async () => {
    setErrorMsg(null);
    setIsPublicCampusQr(false);
    if (!isSecure) {
      setErrorMsg('Camera QR scanning requires HTTPS. Please upload a QR photo or type the checkpoint ID below.');
      return;
    }

    setCameraActive(true);
    // Allow React to reveal the #qr-reader container before Html5Qrcode initializes
    setTimeout(async () => {
      try {
        const html5QrCode = new Html5Qrcode('qr-reader');
        scannerRef.current = html5QrCode;

        await html5QrCode.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 220, height: 220 },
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
    }, 60);
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch (e) {
        console.warn('Error stopping scanner:', e);
      }
    }
    setCameraActive(false);
  };

  const decodeFileViaImageElement = (file: File): Promise<ImageData> =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        URL.revokeObjectURL(url);
        if (!ctx) return reject(new Error('No 2D canvas context'));
        ctx.drawImage(img, 0, 0);
        resolve(ctx.getImageData(0, 0, canvas.width, canvas.height));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Could not load QR image'));
      };
      img.src = url;
    });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setIsPublicCampusQr(false);
    processingRef.current = false;

    try {
      let imgData: ImageData;
      if (typeof createImageBitmap === 'function') {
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
        imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      } else {
        imgData = await decodeFileViaImageElement(file);
      }

      const decoded = jsQR(imgData.data, imgData.width, imgData.height);
      if (decoded?.data) {
        await handleQrResult(decoded.data);
      } else {
        setErrorMsg('Could not detect a valid QR code in that image. Try a clearer crop or enter the Checkpoint ID below.');
      }
    } catch {
      setErrorMsg('Failed to read image file for QR decoding.');
    }
  };

  const handleQrResult = async (rawText: string) => {
    if (processingRef.current) return;

    const normalized = rawText.trim().replace(/\/+$/, '').toLowerCase();
    const publicBase = getPublicBaseUrl().replace(/\/+$/, '').toLowerCase();
    if (
      normalized === publicBase ||
      normalized === `${publicBase}/#` ||
      normalized === `${publicBase}/#/`
    ) {
      setIsPublicCampusQr(true);
      setErrorMsg(
        'Detected Public Campus Website QR. Public site QRs launch the portal and do not lock an indoor room position — select a floor checkpoint QR placard inside the building, or open the Campus Overview below.'
      );
      await stopCamera();
      return;
    }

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

    processingRef.current = true;

    // Enforce authentication gate when Firebase is active
    if (isFirebaseConfigured && (!isAuthenticated || !user)) {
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
    }, 900);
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

        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <span>
            Camera video is decoded locally on your device to read wall/floor checkpoint QR codes. Public website QRs open the portal only and do not set an indoor room position.
          </span>
        </div>

        {/* Viewfinder */}
        <div className="relative aspect-[4/3] w-full rounded-xl bg-[#0B173D] border border-slate-200 overflow-hidden">
          <div id="qr-reader" className={cameraActive ? 'w-full h-full' : 'hidden'} />

          {!cameraActive && !scannedResult && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 space-y-3">
              <Camera className="w-10 h-10 text-blue-300 mx-auto" />
              <div className="text-xs text-blue-100">
                Point your rear camera at an AMC checkpoint QR placard or upload a QR photo
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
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

          {cameraActive && !scannedResult && (
            <button
              type="button"
              onClick={stopCamera}
              className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold shadow-lg"
            >
              Stop Camera
            </button>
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
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-mono text-amber-900 space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{errorMsg}</span>
            </div>
            {isPublicCampusQr && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/campus');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#0B173D] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Compass className="w-3.5 h-3.5 text-cyan-300" />
                <span>Open 3D Campus Overview</span>
              </button>
            )}
          </div>
        )}

        {/* Manual Checkpoint ID & Quick Placard Picker */}
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-600">
            <span className="flex items-center gap-1 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-violet-600" />
              TYPE CHECKPOINT ID OR PICK VERIFIED LANDMARK:
            </span>
            <button
              type="button"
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
                  type="button"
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
