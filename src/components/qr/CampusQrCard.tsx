import React, { useState, useEffect } from 'react';
import { Download, Copy, Check, Printer, FileCode, QrCode, ExternalLink } from 'lucide-react';
import { getPublicBaseUrl } from '../../data/qrCheckpoints';
import { generateQrPngDataUrl, generateQrSvgString } from '../../lib/qr/qrGenerator';

interface CampusQrCardProps {
  className?: string;
  targetPath?: string;
  title?: string;
  description?: string;
}

export const CampusQrCard: React.FC<CampusQrCardProps> = ({
  className = '',
  targetPath = '',
  title = 'AMC WAYFINDER – SCAN TO EXPLORE CAMPUS',
  description = 'Official public campus website QR (ECC Level M, 1200px PNG & vector SVG). Note: Opening this QR launches the campus app and does not verify an indoor room location.',
}) => {
  const [copied, setCopied] = useState(false);
  const [pngUrl, setPngUrl] = useState<string>('');
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  const baseUrl = getPublicBaseUrl();
  const fullUrl = targetPath
    ? `${baseUrl.replace(/\/+$/, '')}/${targetPath.replace(/^\/+/, '')}`
    : baseUrl;

  useEffect(() => {
    let active = true;
    generateQrPngDataUrl(fullUrl, { size: 1200, errorCorrectionLevel: 'M', margin: 4 }).then(
      (url) => {
        if (active) setPngUrl(url);
      }
    );
    generateQrSvgString(fullUrl, { errorCorrectionLevel: 'M', margin: 4 }).then((svg) => {
      if (active) setSvgMarkup(svg);
    });
    return () => {
      active = false;
    };
  }, [fullUrl]);

  const handleCopy = () => {
    navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadPng = () => {
    if (!pngUrl) return;
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = 'amc-wayfinder-public-1200px.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'amc-wayfinder-public-vector.svg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintA4Poster = () => {
    if (!pngUrl) return;
    const win = window.open('', '_blank', 'width=900,height=1100');
    if (!win) return;
    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>AMC WAYFINDER – SCAN TO EXPLORE CAMPUS</title>
  <style>
    @page { size: A4 portrait; margin: 18mm; }
    body {
      margin: 0;
      font-family: 'Inter', Arial, sans-serif;
      color: #0B173D;
      background: #FFFFFF;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
    }
    .poster {
      width: 170mm;
      border: 3px solid #0B173D;
      border-radius: 14px;
      padding: 18mm 14mm;
      text-align: center;
      box-sizing: border-box;
    }
    .badge {
      display: inline-block;
      background: #0B173D;
      color: #FFFFFF;
      font-size: 11pt;
      font-weight: 700;
      letter-spacing: 1.5px;
      padding: 6px 16px;
      border-radius: 999px;
      margin-bottom: 12px;
    }
    h1 {
      font-size: 22pt;
      margin: 8px 0 6px;
      letter-spacing: -0.5px;
    }
    .sub {
      font-size: 11pt;
      color: #334155;
      margin-bottom: 18px;
    }
    .qr-box {
      display: inline-block;
      background: #FFFFFF;
      padding: 6mm;
      border: 2px solid #0B173D;
      border-radius: 10px;
      margin: 10px 0 18px;
    }
    .qr-box img {
      width: 90mm;
      height: 90mm;
      display: block;
    }
    .url {
      font-family: monospace;
      font-size: 11pt;
      font-weight: 700;
      color: #1E40AF;
      margin-top: 8px;
    }
    .note {
      margin-top: 14px;
      font-size: 9.5pt;
      color: #475569;
    }
  </style>
</head>
<body>
  <div class="poster">
    <div class="badge">AMC ENGINEERING COLLEGE • BANGALORE</div>
    <h1>AMC WAYFINDER – SCAN TO EXPLORE CAMPUS</h1>
    <div class="sub">Smart 3D Campus Overview &amp; Floor-by-Floor Indoor Directions</div>
    <div class="qr-box">
      <img src="${pngUrl}" alt="AMC WAYFINDER QR Code" />
    </div>
    <div class="url">${fullUrl}</div>
    <div class="note">Point your phone camera at this QR code to open AMC WAYFINDER. Once inside the building, scan any floor or corridor checkpoint QR for exact indoor positioning.</div>
  </div>
  <script>window.onload = () => setTimeout(() => window.print(), 250);</script>
</body>
</html>`);
    win.document.close();
  };

  return (
    <div
      className={`relative overflow-hidden rounded-3xl bg-white text-slate-900 border border-slate-200 p-6 shadow-xl ${className}`}
    >
      <div className="flex flex-col sm:flex-row items-center gap-6">
        {/* Strict Black-on-White Quiet Zone >= 4 modules */}
        <div className="p-3 bg-white rounded-2xl border-2 border-slate-200 shadow-sm shrink-0">
          {pngUrl ? (
            <img
              src={pngUrl}
              alt="AMC WAYFINDER Public Website QR"
              className="w-40 h-40 object-contain block"
            />
          ) : (
            <div className="w-40 h-40 bg-slate-100 rounded flex items-center justify-center text-xs font-mono text-slate-400">
              Generating QR...
            </div>
          )}
        </div>

        <div className="flex-1 space-y-3 text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-[11px] font-mono font-bold">
            <QrCode className="w-3.5 h-3.5" />
            <span>PUBLIC CAMPUS QR • ECC LEVEL M</span>
          </div>

          <h3 className="text-lg font-heading font-extrabold text-[#0B173D] leading-tight">
            {title}
          </h3>

          <p className="text-xs text-slate-600 leading-relaxed font-sans">{description}</p>

          <a
            href={fullUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-blue-700 hover:underline break-all"
          >
            <span>{fullUrl}</span>
            <ExternalLink className="w-3 h-3 shrink-0" />
          </a>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
            <button
              onClick={handleDownloadPng}
              disabled={!pngUrl}
              className="py-2 px-3 rounded-xl bg-[#0B173D] hover:bg-blue-900 text-white font-bold text-xs flex items-center gap-1.5 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PNG (1200px)</span>
            </button>

            <button
              onClick={handleDownloadSvg}
              disabled={!svgMarkup}
              className="py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all"
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>Vector SVG</span>
            </button>

            <button
              onClick={handlePrintA4Poster}
              disabled={!pngUrl}
              className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B173D] border border-slate-300 font-bold text-xs flex items-center gap-1.5 transition-all"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print A4 Poster</span>
            </button>

            <button
              onClick={handleCopy}
              className="py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-xs flex items-center gap-1.5 transition-all"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy URL'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
