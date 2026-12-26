import QRCode from 'qrcode';

export interface QrRenderOptions {
  size?: number; // >= 1200 for printable PNGs
  errorCorrectionLevel?: 'M' | 'Q' | 'H';
  margin?: number; // quiet zone >= 4 modules
}

const DEFAULT_OPTS: Required<QrRenderOptions> = {
  size: 1200,
  errorCorrectionLevel: 'M',
  margin: 4,
};

/**
 * Generates a pure black-on-white high-resolution PNG Data URL (>= 1200x1200)
 * using `qrcode` with ECC Level M and quiet zone >= 4 modules.
 */
export async function generateQrPngDataUrl(
  payload: string,
  options: QrRenderOptions = {}
): Promise<string> {
  const opts = { ...DEFAULT_OPTS, ...options };
  return QRCode.toDataURL(payload, {
    width: opts.size,
    margin: Math.max(4, opts.margin),
    errorCorrectionLevel: opts.errorCorrectionLevel,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
}

/**
 * Generates a raw PNG Buffer (for Node / Vitest CI verification with jsQR).
 */
export async function generateQrPngBuffer(
  payload: string,
  options: QrRenderOptions = {}
): Promise<Buffer> {
  const opts = { ...DEFAULT_OPTS, ...options };
  return QRCode.toBuffer(payload, {
    type: 'png',
    width: opts.size,
    margin: Math.max(4, opts.margin),
    errorCorrectionLevel: opts.errorCorrectionLevel,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
}

/**
 * Generates a true crisp vector SVG string with black modules on white background
 * and quiet zone >= 4 modules.
 */
export async function generateQrSvgString(
  payload: string,
  options: Omit<QrRenderOptions, 'size'> = {}
): Promise<string> {
  const margin = Math.max(4, options.margin ?? 4);
  const errorCorrectionLevel = options.errorCorrectionLevel ?? 'M';
  return QRCode.toString(payload, {
    type: 'svg',
    margin,
    errorCorrectionLevel,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
}
