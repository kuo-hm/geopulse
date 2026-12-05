export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  return haversineKm(lat1, lon1, lat2, lon2) * 1000;
}

export const MAX_REALISTIC_SPEED_KMH = 250;

export function isValidCoordinate(lat: number, lon: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return false;
  // Reject Null Island (0, 0) emitted by trackers before GPS lock
  if (Math.abs(lat) < 0.001 && Math.abs(lon) < 0.001) return false;
  return true;
}

export function isRealisticJump(
  prev: { lat: number; lon: number; recordedAt: Date },
  curr: { lat: number; lon: number; recordedAt: Date },
  maxSpeedKmh = MAX_REALISTIC_SPEED_KMH,
): boolean {
  const distKm = haversineKm(prev.lat, prev.lon, curr.lat, curr.lon);
  if (distKm <= 0.5) return true;
  const dtSec = (curr.recordedAt.getTime() - prev.recordedAt.getTime()) / 1000;
  if (!Number.isFinite(dtSec) || dtSec <= 0) return false;
  return (distKm / dtSec) * 3600 <= maxSpeedKmh;
}

export function sanitizePositionTrack<
  T extends { lat: number; lon: number; recordedAt: Date; gpsValid?: boolean },
>(pts: T[]): T[] {
  const valid = pts.filter((p) => p.gpsValid !== false && isValidCoordinate(p.lat, p.lon));
  if (valid.length <= 1) return valid;

  // If the very first point is an outlier spike while the next two agree, drop it.
  let startIdx = 0;
  if (
    valid.length >= 3 &&
    !isRealisticJump(valid[0], valid[1]) &&
    isRealisticJump(valid[1], valid[2])
  ) {
    startIdx = 1;
  }

  const out: T[] = [valid[startIdx]];
  for (let i = startIdx + 1; i < valid.length; i++) {
    const prev = out[out.length - 1];
    const curr = valid[i];
    if (isRealisticJump(prev, curr)) {
      out.push(curr);
    }
  }
  return out;
}

export function closeRing(coords: Array<[number, number]>): Array<[number, number]> {
  const first = coords[0];
  const last = coords[coords.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) return coords;
  return [...coords, first];
}

export function pointInPolygon(x: number, y: number, ring: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
