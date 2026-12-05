import type {
  ApiPosition,
  ApiTripSegment,
  PlaybackPoint,
  PlaybackSession,
} from '@/lib/api';
import { DEFAULT_LATITUDE, DEFAULT_LONGITUDE } from '@/lib/api';
import { formatShortTime } from '@/lib/utils/format';

export type PlaybackSpeedMultiplier = 1 | 2 | 5 | 10;

export const PLAYBACK_TRACK_COLORS = [
  '#22d3ee',
  '#a855f7',
  '#f59e0b',
  '#10b981',
  '#f43f5e',
  '#3b82f6',
] as const;

export function mapPositionsToPlaybackPoints(
  positions: ApiPosition[],
): PlaybackPoint[] {
  return positions.map((position, index) => ({
    time: formatShortTime(position.recordedAt, false),
    lng: position.lon,
    lat: position.lat,
    speedKmh: Math.round(position.speedKmh),
    fuelPct: position.fuelLevelPct ?? 0,
    isStop:
      position.speedKmh === 0 && index > 0 && index < positions.length - 1,
  }));
}

export function formatDurationMinutes(totalMin: number): string {
  const rounded = Math.round(totalMin);
  if (rounded < 1) return '<1m';
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hrs === 0) return `${mins}m`;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function mapTripToPlaybackSession(
  trip: ApiTripSegment,
  tripIndex: number,
): PlaybackSession {
  return {
    id: `trip-${tripIndex}-${trip.startTime}`,
    label: `Trip #${tripIndex + 1}`,
    startAt: trip.startTime,
    endAt: trip.endTime,
    durationMin: trip.durationMin,
    distanceKm: trip.distanceKm,
    avgSpeedKmh: trip.avgSpeedKmh,
    maxSpeedKmh: trip.maxSpeedKmh,
    fuelConsumedL: trip.estimatedFuelL,
    points: [
      {
        time: formatShortTime(trip.startTime, false),
        lng: trip.startLon,
        lat: trip.startLat,
        speedKmh: Math.round(trip.avgSpeedKmh),
        fuelPct: 0,
      },
      {
        time: formatShortTime(trip.endTime, false),
        lng: trip.endLon,
        lat: trip.endLat,
        speedKmh: Math.round(trip.avgSpeedKmh),
        fuelPct: 0,
      },
    ],
  };
}

export interface PlaybackCursor {
  lng: number;
  lat: number;
  speedKmh: number;
  time: string;
}

export function interpolatePlaybackCursor(
  points: PlaybackPoint[],
  progressIndex: number,
): PlaybackCursor {
  if (points.length === 0) {
    return {
      lng: DEFAULT_LONGITUDE,
      lat: DEFAULT_LATITUDE,
      speedKmh: 0,
      time: '--:--',
    };
  }
  const clampedIndex = Math.min(Math.max(progressIndex, 0), points.length - 1);
  const baseIndex = Math.floor(clampedIndex);
  const fraction = clampedIndex - baseIndex;
  const startPoint = points[baseIndex] ?? points[0];
  const nextPoint =
    points[Math.min(baseIndex + 1, points.length - 1)] ?? startPoint;

  return {
    lng: startPoint.lng + (nextPoint.lng - startPoint.lng) * fraction,
    lat: startPoint.lat + (nextPoint.lat - startPoint.lat) * fraction,
    speedKmh: Math.round(
      startPoint.speedKmh +
        (nextPoint.speedKmh - startPoint.speedKmh) * fraction,
    ),
    time: startPoint.time,
  };
}

export function buildSpeedSegmentedGeoJson(
  points: PlaybackPoint[],
): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (let index = 0; index < points.length - 1; index++) {
    const pointA = points[index];
    const pointB = points[index + 1];
    const averageSpeed = (pointA.speedKmh + pointB.speedKmh) / 2;
    const segmentColor =
      averageSpeed > 85
        ? '#f59e0b'
        : averageSpeed > 65
          ? '#22d3ee'
          : '#10b981';

    features.push({
      type: 'Feature',
      properties: { color: segmentColor },
      geometry: {
        type: 'LineString',
        coordinates: [
          [pointA.lng, pointA.lat],
          [pointB.lng, pointB.lat],
        ],
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

export function buildMultiTrackGeoJson(
  tracks: Array<{ id: string; color: string; points: PlaybackPoint[] }>,
): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  for (const track of tracks) {
    if (track.points.length < 2) continue;
    features.push({
      type: 'Feature',
      properties: { color: track.color, trackId: track.id },
      geometry: {
        type: 'LineString',
        coordinates: track.points.map((p) => [p.lng, p.lat]),
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

export function computePlaybackDisplayTime(
  session: PlaybackSession | null,
  progressIndex: number,
  maxIndex: number,
  fallbackTime: string,
): string {
  if (!session) return '--:--';
  const startMs = Date.parse(session.startAt);
  const endMs = Date.parse(session.endAt);
  if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs) {
    const ratio = Math.min(Math.max(progressIndex / maxIndex, 0), 1);
    const interpolatedDate = new Date(startMs + (endMs - startMs) * ratio);
    return interpolatedDate.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }
  return fallbackTime;
}
