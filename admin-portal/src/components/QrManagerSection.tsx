import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, FileCode, Printer, Power, RefreshCcw, UploadCloud, MapPin } from 'lucide-react';
import { AdminQrCheckpoint } from '../data/defaultCheckpoints';
import { USER_PORTAL_URL } from '../lib/firebase';
import { saveQrCheckpointDoc, syncAllDefaultCheckpointsToFirestore } from '../services/adminFirestore';

interface QrManagerSectionProps {
  adminUid: string;
  checkpoints: AdminQrCheckpoint[];
  onCheckpointsChanged: (next: AdminQrCheckpoint[]) => void;
}

export const QrManagerSection: React.FC<QrManagerSectionProps> = ({
  adminUid,
  checkpoints,
  onCheckpointsChanged,
}) => {
  const [pngMap, setPngMap] = useState<Record<string, string>>({});
  const [floorFilter, setFloorFilter] = useState<'all' | number>('all');
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const buildUrl = (cp: AdminQrCheckpoint) =>
    `${USER_PORTAL_URL}/#/checkpoint/${encodeURIComponent(cp.id)}`;

  useEffect(() => {
    let active = true;
    Promise.all(
      checkpoints.map(async (cp) => {
        const png = await QRCode.toDataURL(buildUrl(cp), {
          errorCorrectionLevel: 'M',
          margin: 4,
          width: 1200,
          color: { dark: '#000000', light: '#FFFFFF' },
        });
        return [cp.id, png] as const;
      })
    ).then((pairs) => {
      if (active) setPngMap(Object.fromEntries(pairs));
    });
    return () => {
      active = false;
    };
  }, [checkpoints]);

  const handleToggle = async (cp: AdminQrCheckpoint) => {
    const updated = { ...cp, enabled: !cp.enabled };
    await saveQrCheckpointDoc(adminUid, updated);
    onCheckpointsChanged(checkpoints.map((c) => (c.id === cp.id ? updated : c)));
    setFeedback(`Checkpoint ${cp.id} is now ${updated.enabled ? 'ENABLED' : 'DISABLED'} in Firestore.`);
  };

  const handleRegenerate = async (cp: AdminQrCheckpoint) => {
    const prefix = cp.id.split('-').slice(0, 2).join('-');
    const suffix = Math.random().toString(36).substring(2, 5).toUpperCase();
    const regenerated = { ...cp, id: `${prefix}-${suffix}` };
    await saveQrCheckpointDoc(adminUid, regenerated);
    onCheckpointsChanged(checkpoints.map((c) => (c.id === cp.id ? regenerated : c)));
    setFeedback(`Generated new checkpoint ID ${regenerated.id} for node ${cp.nodeId}.`);
  };

  const handleSyncDefaults = async () => {
    setSyncing(true);
    try {
      await syncAllDefaultCheckpointsToFirestore(adminUid);
      setFeedback('Published all verified floor checkpoints to Cloud Firestore qrCheckpoints.');
    } catch (err: unknown) {
      setFeedback((err as { message?: string })?.message || 'Sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleDownloadPng = (cp: AdminQrCheckpoint) => {
    const png = pngMap[cp.id];
    if (!png) return;
    const a = document.createElement('a');
    a.href = png;
    a.download = `${cp.id.toLowerCase()}-1200px.png`;
    a.click();
  };

  const handleDownloadSvg = async (cp: AdminQrCheckpoint) => {
    const svg = await QRCode.toString(buildUrl(cp), {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 4,
      color: { dark: '#000000', light: '#FFFFFF' },
    });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cp.id.toLowerCase()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPoster = (cp: AdminQrCheckpoint) => {
    const png = pngMap[cp.id];
    if (!png) return;
    const targetUrl = buildUrl(cp);
    const win = window.open('', '_blank', 'width=850,height=1050');
    if (!win) return;
    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>AMC WAYFINDER – ${cp.id}</title>
  <style>
    @page { size: A4 portrait; margin: 20mm; }
    body { margin: 0; font-family: Arial, sans-serif; color: #0B173D; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
    .poster { width: 165mm; border: 3px solid #0B173D; border-radius: 14px; padding: 16mm; text-align: center; }
    .floor { display: inline-block; background: #EDE9FE; color: #5B21B6; font-weight: 700; font-size: 12pt; padding: 5px 14px; border-radius: 999px; }
    h1 { font-size: 20pt; margin: 12px 0 6px; }
    .cpid { font-family: monospace; font-size: 16pt; font-weight: 700; color: #1E40AF; margin-bottom: 14px; }
    .qr { display: inline-block; padding: 5mm; border: 2px solid #0B173D; border-radius: 10px; background: #FFF; }
    .qr img { width: 85mm; height: 85mm; display: block; }
    .url { font-family: monospace; font-size: 9.5pt; color: #475569; margin-top: 12px; word-break: break-all; }
  </style>
</head>
<body>
  <div class="poster">
    <div class="floor">${cp.floorLabel.toUpperCase()}</div>
    <h1>${cp.label}</h1>
    <div class="cpid">CHECKPOINT ID: ${cp.id}</div>
    <div class="qr"><img src="${png}" alt="${cp.id}" /></div>
    <div class="url">${targetUrl}</div>
  </div>
  <script>window.onload = () => setTimeout(() => window.print(), 250);</script>
</body>
</html>`);
    win.document.close();
  };

  const filtered = checkpoints.filter((c) => (floorFilter === 'all' ? true : c.floor === floorFilter));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold text-[#0B173D]">QR Checkpoint Placards &amp; Posters</h2>
          <p className="text-xs text-slate-600">
            All generated QR codes point to <code className="font-mono text-indigo-700">{USER_PORTAL_URL}/#/checkpoint/&lt;ID&gt;</code>
          </p>
        </div>
        <button
          onClick={handleSyncDefaults}
          disabled={syncing}
          className="px-4 py-2.5 rounded-xl bg-[#0B173D] hover:bg-blue-900 text-white text-xs font-bold flex items-center gap-2 shrink-0"
        >
          <UploadCloud className="w-4 h-4" />
          <span>{syncing ? 'Publishing...' : 'Publish Defaults to Firestore'}</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setFloorFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
            floorFilter === 'all' ? 'bg-[#0B173D] text-white' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          All ({checkpoints.length})
        </button>
        {[0, 1, 2, 3, 4, 5, 6].map((f) => (
          <button
            key={f}
            onClick={() => setFloorFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
              floorFilter === f ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            {f === 0 ? 'Ground' : `Floor ${f}`}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((cp) => (
          <div
            key={cp.id}
            className={`bg-white rounded-2xl p-5 border shadow-sm flex flex-col justify-between gap-4 ${
              cp.enabled ? 'border-slate-200' : 'border-rose-200 opacity-75'
            }`}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 text-[10px] font-mono font-bold">
                  <MapPin className="w-3 h-3" />
                  {cp.floorLabel}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                    cp.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {cp.enabled ? 'ENABLED' : 'DISABLED'}
                </span>
              </div>
              <h3 className="font-bold text-sm text-[#0B173D]">{cp.label}</h3>
              <div className="text-[11px] font-mono text-indigo-700 font-semibold">
                {cp.id} → {cp.nodeId}
              </div>
            </div>

            <div className="flex flex-col items-center p-3 bg-slate-50 rounded-xl border border-slate-200">
              {pngMap[cp.id] ? (
                <img src={pngMap[cp.id]} alt={cp.id} className="w-36 h-36 object-contain" />
              ) : (
                <div className="w-36 h-36 flex items-center justify-center text-xs text-slate-400">
                  Generating...
                </div>
              )}
              <div className="text-[9px] font-mono text-slate-500 mt-2 text-center break-all">
                {buildUrl(cp)}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex gap-1.5">
                <button
                  onClick={() => handleDownloadPng(cp)}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-[#0B173D] text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                >
                  <Download className="w-3 h-3" /> PNG
                </button>
                <button
                  onClick={() => handleDownloadSvg(cp)}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                >
                  <FileCode className="w-3 h-3" /> SVG
                </button>
                <button
                  onClick={() => handlePrintPoster(cp)}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 text-[#0B173D] border border-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1"
                >
                  <Printer className="w-3 h-3" /> A4
                </button>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => handleToggle(cp)}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center justify-center gap-1"
                >
                  <Power className="w-3 h-3" /> {cp.enabled ? 'Disable' : 'Enable'}
                </button>
                <button
                  onClick={() => handleRegenerate(cp)}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center justify-center gap-1"
                >
                  <RefreshCcw className="w-3 h-3" /> Regenerate
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
