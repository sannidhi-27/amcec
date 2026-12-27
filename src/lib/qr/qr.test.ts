import { describe, it, expect, beforeAll } from 'vitest';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_QR_CHECKPOINTS,
  PUBLIC_SITE_URL,
  buildCheckpointQrUrl,
  validateCheckpointId,
} from '../../data/qrCheckpoints';
import { DEPLOYED_APP_URL, getPublicBaseUrl } from '../appUrl';
import { buildCheckpointUrl, parseCheckpointPayload } from './checkpoint';
import { generateQrPngBuffer, generateQrSvgString } from './qrGenerator';

function decodePngBufferWithJsQr(pngBuffer: Buffer): string | null {
  const png = PNG.sync.read(pngBuffer);
  const decoded = jsQR(
    new Uint8ClampedArray(png.data),
    png.width,
    png.height
  );
  return decoded ? decoded.data : null;
}

describe('AMC WAYFINDER 3.0 Automated QR Verification Suite', () => {
  beforeAll(async () => {
    const wasmPath = path.resolve(
      process.cwd(),
      'node_modules/@resvg/resvg-wasm/index_bg.wasm'
    );
    const wasmBuf = fs.readFileSync(wasmPath);
    await initWasm(wasmBuf);
  });

  it('C1.1) Public site QR opens deployed site root, never localhost, and decodes at 1200px & 300px', async () => {
    const publicUrl = getPublicBaseUrl();
    expect(publicUrl).toBe(DEPLOYED_APP_URL);
    expect(publicUrl.startsWith('https://sannidhi-27.github.io/amcec/')).toBe(true);
    expect(publicUrl.toLowerCase()).not.toContain('localhost');

    const png1200 = await generateQrPngBuffer(publicUrl, { size: 1200, errorCorrectionLevel: 'M', margin: 4 });
    const parsed1200 = PNG.sync.read(png1200);
    expect(parsed1200.width).toBeGreaterThanOrEqual(1200);
    expect(parsed1200.height).toBeGreaterThanOrEqual(1200);
    expect(decodePngBufferWithJsQr(png1200)).toBe(publicUrl);

    const png300 = await generateQrPngBuffer(publicUrl, { size: 300, errorCorrectionLevel: 'M', margin: 4 });
    expect(decodePngBufferWithJsQr(png300)).toBe(publicUrl);
  });

  it('C1.2) Public site QR vector SVG renders cleanly and decodes after rasterisation', async () => {
    const svg = await generateQrSvgString(PUBLIC_SITE_URL, { errorCorrectionLevel: 'M', margin: 4 });
    expect(svg).toContain('<svg');
    expect(svg).toContain('#000000');

    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 600 } });
    const pngData = resvg.render().asPng();
    const decoded = decodePngBufferWithJsQr(Buffer.from(pngData));
    expect(decoded).toBe(PUBLIC_SITE_URL);
  });

  it('C2.1) Every checkpoint URL starts with deployed address (#/qr/<nodeId>), round-trips parseCheckpointPayload, and decodes PNG/SVG', async () => {
    const readyCheckpoints = DEFAULT_QR_CHECKPOINTS.filter((cp) => cp.status === 'ready' && cp.enabled);
    expect(readyCheckpoints.length).toBeGreaterThanOrEqual(10);

    for (const cp of readyCheckpoints) {
      const expectedUrl = buildCheckpointQrUrl(cp);
      const fromHelper = buildCheckpointUrl(cp.nodeId);
      expect(expectedUrl).toBe(fromHelper);
      expect(expectedUrl.startsWith('https://sannidhi-27.github.io/amcec/')).toBe(true);
      expect(expectedUrl).toBe(`${PUBLIC_SITE_URL}#/qr/${cp.nodeId}`);
      expect(expectedUrl.toLowerCase()).not.toContain('localhost');

      const parsed = parseCheckpointPayload(expectedUrl);
      expect(parsed.valid).toBe(true);
      expect(parsed.nodeId).toBe(cp.nodeId);
      expect(parsed.checkpoint?.id).toBe(cp.id);

      const png1200 = await generateQrPngBuffer(expectedUrl, { size: 1200, errorCorrectionLevel: 'M', margin: 4 });
      expect(decodePngBufferWithJsQr(png1200)).toBe(expectedUrl);

      const png300 = await generateQrPngBuffer(expectedUrl, { size: 300, errorCorrectionLevel: 'M', margin: 4 });
      expect(decodePngBufferWithJsQr(png300)).toBe(expectedUrl);

      if (readyCheckpoints.indexOf(cp) < 3) {
        const svg = await generateQrSvgString(expectedUrl);
        const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 500 } });
        const decodedSvg = decodePngBufferWithJsQr(Buffer.from(resvg.render().asPng()));
        expect(decodedSvg).toBe(expectedUrl);
      }
    }
  }, 30000);

  it('C3/C4) Rejects unknown IDs, disabled IDs, pending-plan IDs, and public-site root QR as indoor position', () => {
    const unknown = validateCheckpointId('NON-EXISTENT-99');
    expect(unknown.valid).toBe(false);

    const pending = validateCheckpointId('GF-003-PENDING');
    expect(pending.valid).toBe(false);

    const modifiedRegistry = DEFAULT_QR_CHECKPOINTS.map((c) =>
      c.id === 'GF-ENT-01' ? { ...c, enabled: false } : c
    );
    const disabledRes = validateCheckpointId('GF-ENT-01', modifiedRegistry);
    expect(disabledRes.valid).toBe(false);
    expect(disabledRes.reason).toContain('disabled');

    const rootQrParse = parseCheckpointPayload(PUBLIC_SITE_URL);
    expect(rootQrParse.valid).toBe(false);
    expect(rootQrParse.nodeId).toBeUndefined();
  });
});
