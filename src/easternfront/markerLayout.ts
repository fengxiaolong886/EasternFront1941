import type { Point } from "./history";

export interface MarkerBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

function offsetsWithin(radius: number, preferredY: number) {
  const offsets: Point[] = [];
  const step = 8;
  for (let x = -radius; x <= radius; x += step) {
    for (let y = -radius; y <= radius; y += step) {
      if (Math.hypot(x, y) <= radius) offsets.push([x, y]);
    }
  }
  const rank = ([x, y]: Point) => Math.hypot(x, y - preferredY) + Math.abs(x) * 0.15;
  return offsets.sort((a, b) => rank(a) - rank(b));
}

const unitOffsets = offsetsWithin(72, 0);
const estimateOffsets = offsetsWithin(80, 16);

function overlap(a: MarkerBounds, b: MarkerBounds) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return Math.max(0, width) * Math.max(0, height);
}

export function placeMapMarker(
  center: { x: number; y: number },
  width: number,
  height: number,
  occupied: MarkerBounds[],
  estimate: boolean,
  viewport: MarkerBounds,
) {
  const candidates = estimate ? estimateOffsets : unitOffsets;
  const padding = 2;
  const size = { width: width + padding * 2, height: height + padding * 2 };
  const isOnMap =
    center.x >= 0 &&
    center.x <= viewport.width &&
    center.y >= 0 &&
    center.y <= viewport.height;
  let closest = { offset: candidates[0]!, bounds: { ...size, ...center } };
  let smallestOverlap = Infinity;
  for (const offset of candidates) {
    const x = center.x + offset[0] - size.width / 2;
    const y = center.y + offset[1] - size.height / 2;
    const bounds = { ...size, x, y };
    const clipped = isOnMap ? size.width * size.height - overlap(bounds, viewport) : 0;
    const conflict = occupied.reduce(
      (total, item) => total + overlap(bounds, item),
      clipped,
    );
    if (conflict < smallestOverlap) {
      closest = { offset, bounds };
      smallestOverlap = conflict;
    }
    if (!conflict) break;
  }
  occupied.push(closest.bounds);
  return closest.offset;
}
