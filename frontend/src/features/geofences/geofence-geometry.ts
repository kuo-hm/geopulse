import * as turf from '@turf/turf';
import type { ApiGeofence } from '@/lib/api';
import { DEFAULT_LATITUDE, DEFAULT_LONGITUDE } from '@/lib/api';

export type DrawMode = 'polygon' | 'circle' | null;

export interface GeofenceViewModel {
  id: number;
  name: string;
  type: 'polygon' | 'circle';
  color: 'emerald' | 'cyan';
  coordinates?: [number, number][];
  center?: [number, number];
  radiusMeters?: number;
  alertOnEnter: boolean;
  alertOnExit: boolean;
}

export function stripClosingVertex(
  coordinates: [number, number][],
): [number, number][] {
  if (coordinates.length >= 4) {
    const firstVertex = coordinates[0];
    const lastVertex = coordinates[coordinates.length - 1];
    if (
      firstVertex[0] === lastVertex[0] &&
      firstVertex[1] === lastVertex[1]
    ) {
      return coordinates.slice(0, -1);
    }
  }
  return coordinates;
}

export function mapApiGeofenceToViewModel(
  geofence: ApiGeofence,
): GeofenceViewModel {
  return {
    id: geofence.id,
    name: geofence.name,
    type: geofence.fenceType,
    color: geofence.fenceType === 'polygon' ? 'emerald' : 'cyan',
    coordinates: geofence.polygonCoords
      ? stripClosingVertex(geofence.polygonCoords)
      : undefined,
    center:
      geofence.centerLon != null && geofence.centerLat != null
        ? [geofence.centerLon, geofence.centerLat]
        : undefined,
    radiusMeters: geofence.radiusM ?? undefined,
    alertOnEnter: geofence.alertOnEnter,
    alertOnExit: geofence.alertOnExit,
  };
}

export function getGeofenceCenter(
  geofence: GeofenceViewModel,
): [number, number] {
  if (geofence.type === 'circle') {
    return geofence.center ?? [DEFAULT_LONGITUDE, DEFAULT_LATITUDE];
  }
  const vertices = geofence.coordinates ?? [];
  if (vertices.length < 3) return [DEFAULT_LONGITUDE, DEFAULT_LATITUDE];
  return turf.centroid(turf.polygon([[...vertices, vertices[0]]])).geometry
    .coordinates as [number, number];
}

export function buildSavedGeofencesGeoJson(
  geofences: GeofenceViewModel[],
  editingId: number | null,
): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = geofences
    .filter((geofence) => geofence.id !== editingId)
    .map((geofence) => {
      const fillColor = geofence.color === 'emerald' ? '#10b981' : '#22d3ee';
      const strokeColor = geofence.color === 'emerald' ? '#34d399' : '#67e8f9';

      if (
        geofence.type === 'polygon' &&
        geofence.coordinates &&
        geofence.coordinates.length >= 3
      ) {
        return {
          type: 'Feature',
          properties: { fillColor, strokeColor },
          geometry: {
            type: 'Polygon',
            coordinates: [[...geofence.coordinates, geofence.coordinates[0]]],
          },
        };
      }

      const circleFeature = turf.circle(
        geofence.center ?? [DEFAULT_LONGITUDE, DEFAULT_LATITUDE],
        (geofence.radiusMeters ?? 340) / 1000,
        { steps: 64, units: 'kilometers' },
      );
      circleFeature.properties = { fillColor, strokeColor };
      return circleFeature;
    });

  return { type: 'FeatureCollection', features };
}

export function buildDraftGeofenceGeoJson(params: {
  drawMode: DrawMode;
  polygonVertices: [number, number][];
  hoverCoordinate: [number, number] | null;
  isShapeLocked: boolean;
  circleCenter: [number, number] | null;
  circleRadiusMeters: number;
}): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];

  if (params.drawMode === 'polygon') {
    const previewVertices =
      !params.isShapeLocked &&
      params.hoverCoordinate &&
      params.polygonVertices.length > 0
        ? [...params.polygonVertices, params.hoverCoordinate]
        : params.polygonVertices;

    if (previewVertices.length >= 3) {
      features.push({
        type: 'Feature',
        properties: { kind: 'polygon' },
        geometry: {
          type: 'Polygon',
          coordinates: [[...previewVertices, previewVertices[0]]],
        },
      });
    } else if (previewVertices.length === 2) {
      features.push({
        type: 'Feature',
        properties: { kind: 'line' },
        geometry: {
          type: 'LineString',
          coordinates: previewVertices,
        },
      });
    }
  }

  if (params.drawMode === 'circle' && params.circleCenter) {
    const circleFeature = turf.circle(
      params.circleCenter,
      params.circleRadiusMeters / 1000,
      { steps: 64, units: 'kilometers' },
    );
    circleFeature.properties = { kind: 'circle' };
    features.push(circleFeature);
  }

  return { type: 'FeatureCollection', features };
}

export function computePolygonCentroid(
  vertices: [number, number][],
): [number, number] | null {
  if (vertices.length < 3) return null;
  return turf.centroid(turf.polygon([[...vertices, vertices[0]]])).geometry
    .coordinates as [number, number];
}

export function computeCircleRimHandle(
  center: [number, number],
  radiusMeters: number,
): [number, number] {
  return turf.destination(center, radiusMeters / 1000, 90, {
    units: 'kilometers',
  }).geometry.coordinates as [number, number];
}

export function computeDistanceMeters(
  origin: [number, number],
  destination: [number, number],
  minimumMeters = 25,
): number {
  const distanceKm = turf.distance(origin, destination, {
    units: 'kilometers',
  });
  return Math.max(minimumMeters, Math.round(distanceKm * 1000));
}

export function getDrawingInstructionText(params: {
  drawMode: DrawMode;
  circleCenter: [number, number] | null;
  circleRadiusMeters: number;
  polygonVertexCount: number;
  isShapeLocked: boolean;
}): string {
  if (!params.drawMode) {
    return 'Pick Polygon or Circle to draw, or click Edit on any geofence below.';
  }
  if (params.drawMode === 'circle') {
    if (!params.circleCenter) {
      return 'Click once on the map to set the circle center.';
    }
    if (!params.isShapeLocked) {
      return `Move mouse to size radius (${params.circleRadiusMeters} m), then double-click to lock.`;
    }
    return 'Drag the center handle to move the circle, or drag the rim handle to resize.';
  }
  if (!params.isShapeLocked) {
    return `Click to add vertices (${params.polygonVertexCount} placed). Double-click to finish.`;
  }
  return 'Drag any vertex dot to reshape, or drag the center handle to move the polygon.';
}
