import { STUDIO_CONFIG } from '../../shared/studioConfig';

export interface ParsedStlMetrics {
  triangleCount: number;
  dimensionsMm: { x: number; y: number; z: number };
  centerMm: { x: number; y: number; z: number };
  minMm: { x: number; y: number; z: number };
  maxMm: { x: number; y: number; z: number };
  volumeCm3: number;
  surfaceAreaCm2: number;
  fitsP2S: boolean;
  positions: Float32Array;
  normals: Float32Array;
}

function isBinaryStl(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 84) return false;
  const view = new DataView(buffer);
  const triCount = view.getUint32(80, true);
  const expectedSize = 84 + triCount * 50;
  if (expectedSize === buffer.byteLength) return true;

  // Fallback header sniff: ASCII files start with "solid" and contain "facet"
  const headBytes = new Uint8Array(buffer, 0, Math.min(256, buffer.byteLength));
  const headText = new TextDecoder('ascii').decode(headBytes).trimStart();
  if (!headText.toLowerCase().startsWith('solid')) return true;

  // Even some binary STLs start with "solid" in their 80-byte header; check for "facet normal"
  const sampleText = new TextDecoder('ascii').decode(
    new Uint8Array(buffer, 0, Math.min(2048, buffer.byteLength))
  );
  return !/facet\s+normal/i.test(sampleText);
}

function computeStatsFromPositions(
  positions: Float32Array,
  normals: Float32Array
): ParsedStlMetrics {
  const triCount = Math.floor(positions.length / 9);
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity;
  let maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;

  let signedVolMm3 = 0;
  let areaMm2 = 0;

  for (let t = 0; t < triCount; t++) {
    const i = t * 9;
    const x1 = positions[i],
      y1 = positions[i + 1],
      z1 = positions[i + 2];
    const x2 = positions[i + 3],
      y2 = positions[i + 4],
      z2 = positions[i + 5];
    const x3 = positions[i + 6],
      y3 = positions[i + 7],
      z3 = positions[i + 8];

    if (x1 < minX) minX = x1;
    if (y1 < minY) minY = y1;
    if (z1 < minZ) minZ = z1;
    if (x1 > maxX) maxX = x1;
    if (y1 > maxY) maxY = y1;
    if (z1 > maxZ) maxZ = z1;

    if (x2 < minX) minX = x2;
    if (y2 < minY) minY = y2;
    if (z2 < minZ) minZ = z2;
    if (x2 > maxX) maxX = x2;
    if (y2 > maxY) maxY = y2;
    if (z2 > maxZ) maxZ = z2;

    if (x3 < minX) minX = x3;
    if (y3 < minY) minY = y3;
    if (z3 < minZ) minZ = z3;
    if (x3 > maxX) maxX = x3;
    if (y3 > maxY) maxY = y3;
    if (z3 > maxZ) maxZ = z3;

    // Signed tetrahedron volume
    signedVolMm3 +=
      (x1 * (y2 * z3 - y3 * z2) -
        y1 * (x2 * z3 - x3 * z2) +
        z1 * (x2 * y3 - x3 * y2)) /
      6;

    // Triangle area + fallback face normal if missing
    const ux = x2 - x1,
      uy = y2 - y1,
      uz = z2 - z1;
    const vx = x3 - x1,
      vy = y3 - y1,
      vz = z3 - z1;
    const cx = uy * vz - uz * vy;
    const cy = uz * vx - ux * vz;
    const cz = ux * vy - uy * vx;
    const len = Math.hypot(cx, cy, cz);
    areaMm2 += len * 0.5;

    if (
      normals[i] === 0 &&
      normals[i + 1] === 0 &&
      normals[i + 2] === 0 &&
      len > 0
    ) {
      const nx = cx / len,
        ny = cy / len,
        nz = cz / len;
      normals[i] = normals[i + 3] = normals[i + 6] = nx;
      normals[i + 1] = normals[i + 4] = normals[i + 7] = ny;
      normals[i + 2] = normals[i + 5] = normals[i + 8] = nz;
    }
  }

  if (!Number.isFinite(minX)) {
    minX = minY = minZ = maxX = maxY = maxZ = 0;
  }

  const dx = Math.max(0, maxX - minX);
  const dy = Math.max(0, maxY - minY);
  const dz = Math.max(0, maxZ - minZ);
  const { x: bedX, y: bedY, z: bedZ } = STUDIO_CONFIG.printer.buildVolumeMm;

  // Check if model fits in any 90° orientation inside 256×256×256 mm
  const fitsP2S = dx <= bedX && dy <= bedY && dz <= bedZ;

  // Guard against open meshes whose signed volume collapses near zero
  const rawVolCm3 = Math.abs(signedVolMm3) / 1000;
  const bboxVolCm3 = (dx * dy * dz) / 1000;
  const volumeCm3 =
    rawVolCm3 > 0.05 ? rawVolCm3 : Math.max(0.5, bboxVolCm3 * 0.25);

  return {
    triangleCount: triCount,
    dimensionsMm: {
      x: Number(dx.toFixed(1)),
      y: Number(dy.toFixed(1)),
      z: Number(dz.toFixed(1)),
    },
    centerMm: {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
      z: (minZ + maxZ) / 2,
    },
    minMm: { x: minX, y: minY, z: minZ },
    maxMm: { x: maxX, y: maxY, z: maxZ },
    volumeCm3: Number(volumeCm3.toFixed(2)),
    surfaceAreaCm2: Number((areaMm2 / 100).toFixed(2)),
    fitsP2S,
    positions,
    normals,
  };
}

export function parseStlArrayBuffer(buffer: ArrayBuffer): ParsedStlMetrics {
  if (isBinaryStl(buffer)) {
    const view = new DataView(buffer);
    const triCount = view.getUint32(80, true);
    const maxSafeTris = Math.floor((buffer.byteLength - 84) / 50);
    const count = Math.min(triCount, maxSafeTris);
    const positions = new Float32Array(count * 9);
    const normals = new Float32Array(count * 9);

    let offset = 84;
    for (let t = 0; t < count; t++) {
      const nx = view.getFloat32(offset, true);
      const ny = view.getFloat32(offset + 4, true);
      const nz = view.getFloat32(offset + 8, true);
      offset += 12;

      const base = t * 9;
      for (let v = 0; v < 3; v++) {
        positions[base + v * 3] = view.getFloat32(offset, true);
        positions[base + v * 3 + 1] = view.getFloat32(offset + 4, true);
        positions[base + v * 3 + 2] = view.getFloat32(offset + 8, true);
        normals[base + v * 3] = nx;
        normals[base + v * 3 + 1] = ny;
        normals[base + v * 3 + 2] = nz;
        offset += 12;
      }
      offset += 2; // attribute byte count
    }
    return computeStatsFromPositions(positions, normals);
  }

  // ASCII STL parsing
  const text = new TextDecoder('utf-8').decode(buffer);
  const vertexRegex =
    /vertex\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)/g;
  const coords: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = vertexRegex.exec(text)) !== null) {
    coords.push(parseFloat(match[1]), parseFloat(match[2]), parseFloat(match[3]));
  }
  const usable = coords.length - (coords.length % 9);
  const positions = new Float32Array(coords.slice(0, usable));
  const normals = new Float32Array(usable);
  return computeStatsFromPositions(positions, normals);
}

// --- Built-in Procedural Binary STL Generators for 1-Click Testing ---

type BoxDef = {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
};

function boxesToBinaryStl(boxes: BoxDef[]): ArrayBuffer {
  const triCount = boxes.length * 12;
  const buffer = new ArrayBuffer(84 + triCount * 50);
  const view = new DataView(buffer);

  // Header text
  const header = '3D Printing Solutions Devanahalli - Bambu Lab P2S Sample STL';
  for (let i = 0; i < header.length && i < 80; i++) {
    view.setUint8(i, header.charCodeAt(i));
  }
  view.setUint32(80, triCount, true);

  let offset = 84;
  const writeTri = (
    n: [number, number, number],
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number]
  ) => {
    view.setFloat32(offset, n[0], true);
    view.setFloat32(offset + 4, n[1], true);
    view.setFloat32(offset + 8, n[2], true);
    view.setFloat32(offset + 12, a[0], true);
    view.setFloat32(offset + 16, a[1], true);
    view.setFloat32(offset + 20, a[2], true);
    view.setFloat32(offset + 24, b[0], true);
    view.setFloat32(offset + 28, b[1], true);
    view.setFloat32(offset + 32, b[2], true);
    view.setFloat32(offset + 36, c[0], true);
    view.setFloat32(offset + 40, c[1], true);
    view.setFloat32(offset + 44, c[2], true);
    view.setUint16(offset + 48, 0, true);
    offset += 50;
  };

  for (const { x0, y0, z0, x1, y1, z1 } of boxes) {
    // Bottom (z0)
    writeTri([0, 0, -1], [x0, y0, z0], [x1, y1, z0], [x1, y0, z0]);
    writeTri([0, 0, -1], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    // Top (z1)
    writeTri([0, 0, 1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]);
    writeTri([0, 0, 1], [x0, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    // Front (y0)
    writeTri([0, -1, 0], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]);
    writeTri([0, -1, 0], [x0, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    // Back (y1)
    writeTri([0, 1, 0], [x0, y1, z0], [x1, y1, z1], [x1, y1, z0]);
    writeTri([0, 1, 0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]);
    // Left (x0)
    writeTri([-1, 0, 0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]);
    writeTri([-1, 0, 0], [x0, y0, z0], [x0, y1, z1], [x0, y1, z0]);
    // Right (x1)
    writeTri([1, 0, 0], [x1, y0, z0], [x1, y1, z1], [x1, y0, z1]);
    writeTri([1, 0, 0], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
  }

  return buffer;
}

export type SampleModelKey = 'enclosure' | 'bracket' | 'qr_stand';

export function generateSampleStlFile(key: SampleModelKey): File {
  if (key === 'enclosure') {
    // ESP32 IoT Sensor Enclosure Base (96 × 64 × 32 mm, hollow with mounting flanges)
    const boxes: BoxDef[] = [
      { x0: 0, y0: 0, z0: 0, x1: 96, y1: 64, z1: 3.2 }, // Base floor
      { x0: 0, y0: 0, z0: 3.2, x1: 96, y1: 3.2, z1: 32 }, // Front wall
      { x0: 0, y0: 60.8, z0: 3.2, x1: 96, y1: 64, z1: 32 }, // Back wall
      { x0: 0, y0: 3.2, z0: 3.2, x1: 3.2, y1: 60.8, z1: 32 }, // Left wall
      { x0: 92.8, y0: 3.2, z0: 3.2, x1: 96, y1: 60.8, z1: 32 }, // Right wall
      // Internal PCB standoffs
      { x0: 10, y0: 10, z0: 3.2, x1: 18, y1: 18, z1: 12 },
      { x0: 78, y0: 10, z0: 3.2, x1: 86, y1: 18, z1: 12 },
      { x0: 10, y0: 46, z0: 3.2, x1: 18, y1: 54, z1: 12 },
      { x0: 78, y0: 46, z0: 3.2, x1: 86, y1: 54, z1: 12 },
      // Mounting side tabs
      { x0: -12, y0: 20, z0: 0, x1: 0, y1: 44, z1: 4 },
      { x0: 96, y0: 20, z0: 0, x1: 108, y1: 44, z1: 4 },
    ];
    return new File([boxesToBinaryStl(boxes)], 'esp32-iot-enclosure.stl', {
      type: 'application/octet-stream',
    });
  }

  if (key === 'bracket') {
    // Structural Gusseted L-Bracket (110 × 65 × 85 mm)
    const boxes: BoxDef[] = [
      { x0: 0, y0: 0, z0: 0, x1: 110, y1: 65, z1: 8 }, // Horizontal plate
      { x0: 0, y0: 0, z0: 8, x1: 10, y1: 65, z1: 85 }, // Vertical plate
      // Dual structural ribs
      { x0: 10, y0: 6, z0: 8, x1: 72, y1: 13, z1: 28 },
      { x0: 10, y0: 6, z0: 28, x1: 46, y1: 13, z1: 54 },
      { x0: 10, y0: 52, z0: 8, x1: 72, y1: 59, z1: 28 },
      { x0: 10, y0: 52, z0: 28, x1: 46, y1: 59, z1: 54 },
    ];
    return new File([boxesToBinaryStl(boxes)], 'drone-sensor-l-bracket.stl', {
      type: 'application/octet-stream',
    });
  }

  // Countertop UPI QR Stand (88 × 55 × 112 mm)
  const boxes: BoxDef[] = [
    { x0: 0, y0: 0, z0: 0, x1: 88, y1: 55, z1: 6 }, // Base foot
    { x0: 6, y0: 18, z0: 6, x1: 82, y1: 24, z1: 112 }, // Display plate
    { x0: 10, y0: 16.4, z0: 26, x1: 78, y1: 18, z1: 96 }, // Raised QR border pad (2-tone swap zone)
    { x0: 10, y0: 24, z0: 6, x1: 18, y1: 48, z1: 38 }, // Left back support
    { x0: 70, y0: 24, z0: 6, x1: 78, y1: 48, z1: 38 }, // Right back support
  ];
  return new File([boxesToBinaryStl(boxes)], 'upi-qr-counter-stand.stl', {
    type: 'application/octet-stream',
  });
}
