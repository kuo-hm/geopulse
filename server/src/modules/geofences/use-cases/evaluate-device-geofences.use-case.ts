import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, sql } from 'drizzle-orm';
import { haversineMeters, pointInPolygon } from '../../../common/geo.js';
import type { Database } from '../../../db/database.js';
import { deviceGeofences, geofences } from '../../../db/schema.js';

export interface GeofenceTransition {
  geofenceId: number;
  geofenceName: string;
  event: 'geofence_enter' | 'geofence_exit';
}

@Injectable()
export class EvaluateDeviceGeofencesUseCase {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async execute(deviceId: number, lat: number, lon: number): Promise<GeofenceTransition[]> {
    const bindings = await this.db
      .select({
        bindingId: deviceGeofences.id,
        lastState: deviceGeofences.lastState,
        geofence: geofences,
      })
      .from(deviceGeofences)
      .innerJoin(geofences, eq(deviceGeofences.geofenceId, geofences.id))
      .where(and(eq(deviceGeofences.deviceId, deviceId), eq(geofences.active, true)));

    const transitions: GeofenceTransition[] = [];

    for (const row of bindings) {
      const fence = row.geofence;
      let isInside = false;

      if (
        fence.fenceType === 'circle' &&
        fence.centerLat != null &&
        fence.centerLon != null &&
        fence.radiusM != null
      ) {
        try {
          const res = await this.db.execute<{ inside: boolean }>(sql`
            SELECT ST_DWithin(
              ST_SetSRID(ST_MakePoint(${fence.centerLon}, ${fence.centerLat}), 4326)::geography,
              ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)::geography,
              ${fence.radiusM}
            ) AS inside
          `);
          isInside = Boolean(res.rows[0]?.inside);
        } catch {
          isInside = haversineMeters(fence.centerLat, fence.centerLon, lat, lon) <= fence.radiusM;
        }
      } else if (
        fence.fenceType === 'polygon' &&
        fence.polygonCoords &&
        fence.polygonCoords.length >= 4
      ) {
        try {
          const wktRing = fence.polygonCoords.map(([x, y]) => `${x} ${y}`).join(', ');
          const wkt = `POLYGON((${wktRing}))`;
          const res = await this.db.execute<{ inside: boolean }>(sql`
            SELECT ST_Covers(
              ST_GeogFromText(${wkt}),
              ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)::geography
            ) AS inside
          `);
          isInside = Boolean(res.rows[0]?.inside);
        } catch {
          isInside = pointInPolygon(lon, lat, fence.polygonCoords);
        }
      }

      const nextState: 'inside' | 'outside' = isInside ? 'inside' : 'outside';
      if (row.lastState !== nextState) {
        await this.db
          .update(deviceGeofences)
          .set({ lastState: nextState })
          .where(eq(deviceGeofences.id, row.bindingId));

        if (row.lastState === 'outside' && nextState === 'inside' && fence.alertOnEnter) {
          transitions.push({
            geofenceId: fence.id,
            geofenceName: fence.name,
            event: 'geofence_enter',
          });
        } else if (row.lastState === 'inside' && nextState === 'outside' && fence.alertOnExit) {
          transitions.push({
            geofenceId: fence.id,
            geofenceName: fence.name,
            event: 'geofence_exit',
          });
        }
      }
    }

    return transitions;
  }
}
