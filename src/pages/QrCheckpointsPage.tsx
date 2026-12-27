import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  QrCode,
  Download,
  FileCode,
  Printer,
  MapPin,
  ShieldAlert,
  Clock,
} from 'lucide-react';
import {
  getRegisteredCheckpoints,
  buildCheckpointQrUrl,
  QrCheckpoint,
} from '../data/qrCheckpoints';
import { fetchLiveCheckpoints } from '../services/firestoreTelemetry';
import { generateQrPngDataUrl, generateQrSvgString } from '../lib/qr/qrGenerator';
import { CampusQrCard } from '../components/qr/CampusQrCard';

export const QrCheckpointsPage: React.FC = () => {
  const [checkpoints, setCheckpoints] = useState<QrCheckpoint[]>(() => getRegisteredCheckpoints());
  const [floorFilter, setFloorFilter] = useState<'all' | number>('all');
  const [pngMap, setPngMap] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchLiveCheckpoints().then(setCheckpoints);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all(
      checkpoints
        .filter((cp) => cp.status === 'ready')
        .map(async (cp) => {
          const url = buildCheckpointQrUrl(cp);
          const png = await generateQrPngDataUrl(url, { size: 1200, errorCorrectionLevel: 'M', margin: 4 });
          return [cp.id, png] as const;
        })
    ).then((pairs) => {
      if (active) setPngMap(Object.fromEntries(pairs));
    });
    return () => {
      active = false;
    };
  }, [checkpoints]);

  const filtered = checkpoints.filter((cp) =>
    floorFilter === 'all' ? true : cp.floor === floorFilter
  );

  const handleDownloadPng = (cp: QrCheckpoint) => {
    const png = pngMap[cp.id];
    if (!png) return;
    const a = document.createElement('a');
    a.href = png;
    a.download = `${cp.id.toLowerCase()}-1200px.png`;
    a.click();
  };

  const handleDownloadSvg = async (cp: QrCheckpoint) => {
    const svg = await generateQrSvgString(buildCheckpointQrUrl(cp), {
      errorCorrectionLevel: 'M',
      margin: 4,
    });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cp.id.toLowerCase()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPoster = (cp: QrCheckpoint) => {
    const png = pngMap[cp.id];
    if (!png) return;
    const url = buildCheckpointQrUrl(cp);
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
    <div class="url">${url}</div>
  </div>
  <script>window.onload = () => setTimeout(() => window.print(), 250);</script>
</body>
</html>`);
    win.document.close();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      <div className="bg-[#0B173D] text-white px-4 lg:px-8 py-8 border-b border-blue-900/50">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-violet-300" />
              <span>AMC WAYFINDER • VERIFIED QR CHECKPOINTS (PNG &gt;=1200px, SVG &amp; A4 POSTER)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold mt-1">
              Campus Entry & Indoor Checkpoint QR System
            </h1>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              Public QR launches the site root (<code className="text-cyan-300">https://sannidhi-27.github.io/amcec/</code>). Room &amp; indoor checkpoint QRs lock verified coordinates via GitHub Pages-compatible hash links (<code className="text-cyan-300">#/qr/&lt;nodeId&gt;</code>).
            </p>
          </div>

          <button
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-xl bg-white text-[#0B173D] font-heading font-bold text-xs flex items-center gap-2 shadow-md hover:bg-slate-100 self-start"
          >
            <Printer className="w-4 h-4" />
            <span>Print Page</span>
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-8 space-y-8">
        <CampusQrCard />

        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-blue-900">
          <ShieldAlert className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
          <div>
            <strong>Strict Positioning Rule:</strong> Public-site QR encodes{' '}
            <span className="font-mono font-semibold">https://sannidhi-27.github.io/amcec/</span> and is rejected as an indoor location. Only enabled checkpoint placards set verified indoor coordinates. Unconfirmed zones remain marked <em>pending plan</em>.
          </div>
        </div>

        {/* Floor Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFloorFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
              floorFilter === 'all' ? 'bg-[#0B173D] text-white' : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            All ({checkpoints.length})
          </button>
          {[0, 1, 2, 3, 4, 5, 6].map((f) => (
            <button
              key={f}
              onClick={() => setFloorFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                floorFilter === f ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              {f === 0 ? 'Ground' : `Floor ${f}`}
            </button>
          ))}
        </div>

        {/* Checkpoint Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((cp) => {
            const url = buildCheckpointQrUrl(cp);
            const png = pngMap[cp.id];
            const isPending = cp.status === 'pending_plan';

            return (
              <div
                key={cp.id}
                className={`bg-white rounded-2xl p-5 border shadow-sm flex flex-col justify-between gap-4 print:break-inside-avoid ${
                  isPending
                    ? 'border-amber-300 bg-amber-50/40'
                    : cp.enabled
                    ? 'border-slate-200'
                    : 'border-rose-200 opacity-75'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[10px] font-mono font-bold">
                      <MapPin className="w-3 h-3" />
                      {cp.floorLabel}
                    </span>

                    {isPending ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-mono font-bold">
                        <Clock className="w-3 h-3" />
                        Pending Plan
                      </span>
                    ) : (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                          cp.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {cp.enabled ? 'ENABLED' : 'DISABLED'}
                      </span>
                    )}
                  </div>

                  <h3 className="font-heading font-bold text-sm text-[#0B173D]">{cp.label}</h3>
                  <div className="text-[11px] font-mono font-bold text-blue-700">ID: {cp.id}</div>
                  <p className="text-[11px] text-slate-600">{cp.description}</p>
                </div>

                {isPending ? (
                  <div className="p-6 rounded-xl bg-amber-100/60 border border-amber-300 text-center text-xs text-amber-900 font-mono">
                    QR withheld — pending verified floor plan coordinates
                  </div>
                ) : (
                  <div className="flex flex-col items-center p-4 bg-white rounded-xl border border-slate-200">
                    {png ? (
                      <img src={png} alt={cp.id} className="w-40 h-40 object-contain block" />
                    ) : (
                      <div className="w-40 h-40 bg-slate-100 flex items-center justify-center text-xs font-mono text-slate-400">
                        Rendering...
                      </div>
                    )}
                    <div className="text-[9px] font-mono text-slate-500 mt-2 text-center break-all">{url}</div>
                  </div>
                )}

                {!isPending && (
                  <div className="space-y-2 print:hidden">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleDownloadPng(cp)}
                        className="flex-1 py-1.5 px-2 rounded-lg bg-[#0B173D] hover:bg-blue-900 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        <span>PNG</span>
                      </button>
                      <button
                        onClick={() => handleDownloadSvg(cp)}
                        className="flex-1 py-1.5 px-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                      >
                        <FileCode className="w-3 h-3" />
                        <span>SVG</span>
                      </button>
                      <button
                        onClick={() => handlePrintPoster(cp)}
                        className="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B173D] text-[11px] font-semibold flex items-center justify-center gap-1 border border-slate-200"
                      >
                        <Printer className="w-3 h-3" />
                        <span>Poster</span>
                      </button>
                      <Link
                        to={`/qr/${cp.nodeId}`}
                        className="py-1.5 px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold border border-blue-200"
                      >
                        Open
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
