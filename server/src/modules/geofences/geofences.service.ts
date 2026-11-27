import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { Database } from '../../db/database.js';
import { deviceGeofences, geofences } from '../../db/schema.js';
import { DevicesService } from '../devices/devices.service.js';
import type { CreateGeofenceInput, UpdateGeofenceInput } from './geofences.schemas.js';

export interface GeofenceTransition {
  geofenceId: number;
  geofenceName: string;
  event: 'geofence_enter' | 'geofence_exit';
}

@Injectable()
export class GeofencesService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly authContext: AuthenticationContext,
    private readonly devicesService: DevicesService,
  ) {}

  list() {
    const user = this.authContext.requireUser();
    return this.db.select().from(geofences).where(eq(geofences.userId, user.id)).orderBy(desc(geofences.id));
  }

  async create(input: CreateGeofenceInput) {
    const user = this.authContext.requireUser();
    const [created] = await this.db
      .insert(geofences)
      .values({
        userId: user.id,
        name: input.name,
        fenceType: input.fenceType,
        centerLat: input.fenceType === 'circle' ? input.centerLat : null,
        centerLon: input.fenceType === 'circle' ? input.centerLon : null,
        radiusM: input.fenceType === 'circle' ? input.radiusM : null,
        polygonCoords: input.fenceType === 'polygon' ? closeRing(input.polygonCoords) : null,
        alertOnEnter: input.alertOnEnter,
        alertOnExit: input.alertOnExit,
        active: input.active,
      })
      .returning();
    return created;
  }

  async update(id: number, input: UpdateGeofenceInput) {
    const user = this.authContext.requireUser();
    const patch = {
      ...input,
      ...(input.polygonCoords ? { polygonCoords: closeRing(input.polygonCoords) } : {}),
    };
    const [updated] = await this.db
      .update(geofences)
      .set(patch)
      .where(and(eq(geofences.id, id), eq(geofences.userId, user.id)))
      .returning();
    if (!updated) throw new NotFoundException('Geofence not found');
    return updated;
  }

  async remove(id: number): Promise<void> {
    const user = this.authContext.requireUser();
    const deleted = await this.db
      .delete(geofences)
      .where(and(eq(geofences.id, id), eq(geofences.userId, user.id)))
      .returning({ id: geofences.id });
    if (deleted.length === 0) throw new NotFoundException('Geofence not found');
  }

  async bindToDevice(deviceId: number, geofenceId: number) {
    const user = this.authContext.requireUser();
    await this.devicesService.findAccessible(deviceId, 'manage');
    const [fence] = await this.db
      .select()
      .from(geofences)
      .where(and(eq(geofences.id, geofenceId), eq(geofences.userId, user.id)));
    if (!fence) throw new NotFoundException('Geofence not found');

    const [binding] = await this.db
      .insert(deviceGeofences)
      .values({ deviceId, geofenceId, lastState: 'unknown' })
      .onConflictDoNothing()
      .returning();
    return binding ?? { deviceId, geofenceId, lastState: 'unknown' };
  }

  async unbindFromDevice(deviceId: number, geofenceId: number): Promise<void> {
    await this.devicesService.findAccessible(deviceId, 'manage');
    await this.db
      .delete(deviceGeofences)
      .where(and(eq(deviceGeofences.deviceId, deviceId), eq(deviceGeofences.geofenceId, geofenceId)));
  }

  /**
   * Evaluates all active geofences bound to a device using PostgreSQL + PostGIS.
   */
  async evaluateDeviceGeofences(deviceId: number, lat: number, lon: number): Promise<GeofenceTransition[]> {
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

      if (fence.fenceType === 'circle' && fence.centerLat != null && fence.centerLon != null && fence.radiusM != null) {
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
      } else if (fence.fenceType === 'polygon' && fence.polygonCoords && fence.polygonCoords.length >= 4) {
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
          transitions.push({ geofenceId: fence.id, geofenceName: fence.name, event: 'geofence_enter' });
        } else if (row.lastState === 'inside' && nextState === 'outside' && fence.alertOnExit) {
          transitions.push({ geofenceId: fence.id, geofenceName: fence.name, event: 'geofence_exit' });
        }
      }
    }

    return transitions;
  }
}

function closeRing(coords: Array<[number, number]>): Array<[number, number]> {
  const first = coords[0];
  const last = coords[coords.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) return coords;
  return [...coords, first];
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function pointInPolygon(x: number, y: number, ring: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
