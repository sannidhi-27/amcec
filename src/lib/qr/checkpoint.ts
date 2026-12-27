import { getPublicBaseUrl } from '../appUrl';
import {
  QrCheckpoint,
  getRegisteredCheckpoints,
  validateCheckpointId,
} from '../../data/qrCheckpoints';

export interface ParsedCheckpointPayload {
  valid: boolean;
  nodeId?: string;
  checkpoint?: QrCheckpoint;
  reason?: string;
}

/**
 * Builds a canonical room / indoor checkpoint QR URL:
 *   https://sannidhi-27.github.io/amcec/#/qr/<nodeId>
 * Never emits localhost URLs.
 */
export function buildCheckpointUrl(nodeIdOrCheckpointId: string): string {
  const base = getPublicBaseUrl().replace(/\/+$/, '');
  const trimmed = nodeIdOrCheckpointId.trim();
  return `${base}/#/qr/${encodeURIComponent(trimmed)}`;
}

/**
 * Parses a scanned QR string or hash URL (#/qr/<nodeId> or #/checkpoint/<id>).
 * Strictly rejects the public campus root URL as an indoor positioning source.
 */
export function parseCheckpointPayload(
  raw: string,
  registry: QrCheckpoint[] = getRegisteredCheckpoints()
): ParsedCheckpointPayload {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, reason: 'Empty QR content.' };
  }

  const normalizedUrl = trimmed.replace(/\/+$/, '').toLowerCase();
  const baseNorm = getPublicBaseUrl().replace(/\/+$/, '').toLowerCase();
  if (
    normalizedUrl === baseNorm ||
    normalizedUrl === `${baseNorm}/#` ||
    normalizedUrl === `${baseNorm}/#/`
  ) {
    return {
      valid: false,
      reason: 'Public campus entry QR opens the website root only and does not verify an indoor room location.',
    };
  }

  // Match canonical #/qr/<nodeId_or_checkpointId>
  const hashQrMatch = trimmed.match(/#\/qr\/([^/?#]+)/i);
  if (hashQrMatch) {
    const target = decodeURIComponent(hashQrMatch[1]).trim();
    const byNode = registry.find((c) => c.nodeId.toLowerCase() === target.toLowerCase());
    if (byNode) {
      const check = validateCheckpointId(byNode.id, registry);
      return check.valid
        ? { valid: true, nodeId: byNode.nodeId, checkpoint: byNode }
        : { valid: false, checkpoint: byNode, reason: check.reason };
    }
    const byId = validateCheckpointId(target, registry);
    if (byId.valid && byId.checkpoint) {
      return { valid: true, nodeId: byId.checkpoint.nodeId, checkpoint: byId.checkpoint };
    }
    return {
      valid: false,
      checkpoint: byId.checkpoint,
      reason: byId.reason || `Unknown QR node "${target}".`,
    };
  }

  // Match legacy #/checkpoint/<ID>
  const hashCpMatch = trimmed.match(/#\/checkpoint\/([^/?#]+)/i);
  if (hashCpMatch) {
    const id = decodeURIComponent(hashCpMatch[1]).trim();
    const check = validateCheckpointId(id, registry);
    return check.valid && check.checkpoint
      ? { valid: true, nodeId: check.checkpoint.nodeId, checkpoint: check.checkpoint }
      : { valid: false, checkpoint: check.checkpoint, reason: check.reason };
  }

  // Direct ID or nodeId fallback
  const stripped = trimmed.replace(/^amcwayfinder:/i, '').replace(/^campusnav:/i, '').trim();
  const byId = validateCheckpointId(stripped, registry);
  if (byId.valid && byId.checkpoint) {
    return { valid: true, nodeId: byId.checkpoint.nodeId, checkpoint: byId.checkpoint };
  }
  if (byId.checkpoint) {
    return { valid: false, checkpoint: byId.checkpoint, reason: byId.reason };
  }

  const byNode = registry.find((c) => c.nodeId.toLowerCase() === stripped.toLowerCase());
  if (byNode) {
    const nodeCheck = validateCheckpointId(byNode.id, registry);
    return nodeCheck.valid
      ? { valid: true, nodeId: byNode.nodeId, checkpoint: byNode }
      : { valid: false, checkpoint: byNode, reason: nodeCheck.reason };
  }

  return { valid: false, reason: `Unrecognized QR payload: "${trimmed}"` };
}
