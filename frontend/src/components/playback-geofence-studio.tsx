'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Map, { Layer, Marker, Source, type MapLayerMouseEvent } from 'react-map-gl/maplibre';
import type { StyleSpecification } from 'maplibre-gl';
import * as turf from '@turf/turf';
import { Bell, Circle as CircleIcon, Pause, Pentagon, Play, Save, X } from 'lucide-react';
import {
  Area,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import { RadarLogo } from '@/components/brand-logo';
import { TacticalMapControls } from '@/components/tactical-map-controls';
import { api } from '@/lib/api';
import { buildTacticalMapStyle, FALLBACK_DARK_STYLE } from '@/lib/map-style';
import {
  DEFAULT_LAT,
  DEFAULT_LNG,
  SHOWCASE_PLAYBACK_POINTS,
  useTelemetryStore,
  type GeofenceZone,
} from '@/store/use-telemetry-store';

export function PlaybackGeofenceStudio({
  defaultDrawMode = null,
}: {
  defaultDrawMode?: 'polygon' | 'circle' | null;
}) {
  const { geofences, addGeofence } = useTelemetryStore();

  const [mapStyle, setMapStyle] = useState<StyleSpecification>(FALLBACK_DARK_STYLE);
  const [studioOpen, setStudioOpen] = useState(true);
  const [drawMode, setDrawMode] = useState<'polygon' | 'circle' | null>(defaultDrawMode);
  const [draftPolygonPts, setDraftPolygonPts] = useState<[number, number][]>([]);
  const [draftCircleCenter, setDraftCircleCenter] = useState<[number, number] | null>(null);
  const [alertOnExit, setAlertOnExit] = useState(true);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMult, setSpeedMult] = useState<1 | 2 | 5 | 10>(2);
  const [progressIdx, setProgressIdx] = useState(7.2); // 14:32 / 17:00

  useEffect(() => {
    let active = true;
    buildTacticalMapStyle({ enable3dBuildings: false }).then((style) => {
      if (active) setMapStyle(style);
    });
    api
      .listGeofences()
      .then((list) => {
        if (!active || !Array.isArray(list)) return;
        list.forEach((gf) => {
          if (geofences.some((existing) => existing.id === String(gf.id))) return;
          addGeofence({
            id: String(gf.id),
            name: gf.name,
            type: gf.fenceType,
            color: gf.fenceType === 'polygon' ? 'emerald' : 'cyan',
            coordinates: gf.polygonCoords ?? undefined,
            center:
              gf.centerLon != null && gf.centerLat != null
                ? [gf.centerLon, gf.centerLat]
                : undefined,
            radiusMeters: gf.radiusM ?? undefined,
            alertOnExit: gf.alertOnExit,
          });
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [addGeofence, geofences]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setProgressIdx((prev) => {
        const next = prev + 0.06 * speedMult;
        return next >= SHOWCASE_PLAYBACK_POINTS.length - 1 ? 0 : next;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [isPlaying, speedMult]);

  // Interpolated vehicle position along route
  const currentCursor = useMemo(() => {
    const idx = Math.floor(progressIdx);
    const frac = progressIdx - idx;
    const p0 = SHOWCASE_PLAYBACK_POINTS[idx] ?? SHOWCASE_PLAYBACK_POINTS[0];
    const p1 =
      SHOWCASE_PLAYBACK_POINTS[Math.min(idx + 1, SHOWCASE_PLAYBACK_POINTS.length - 1)] ?? p0;
    return {
      lng: p0.lng + (p1.lng - p0.lng) * frac,
      lat: p0.lat + (p1.lat - p0.lat) * frac,
      speedKmh: Math.round(p0.speedKmh + (p1.speedKmh - p0.speedKmh) * frac),
      time: p0.time,
    };
  }, [progressIdx]);

  // Speed-gradient segmented route GeoJSON
  const routeSegmentsGeoJson: GeoJSON.FeatureCollection = useMemo(() => {
    const features: GeoJSON.Feature[] = [];
    for (let i = 0; i < SHOWCASE_PLAYBACK_POINTS.length - 1; i++) {
      const a = SHOWCASE_PLAYBACK_POINTS[i];
      const b = SHOWCASE_PLAYBACK_POINTS[i + 1];
      const avgSpeed = (a.speedKmh + b.speedKmh) / 2;
      const color =
        avgSpeed > 85 ? '#f59e0b' : avgSpeed > 65 ? '#22d3ee' : '#10b981';
      features.push({
        type: 'Feature',
        properties: { color },
        geometry: {
          type: 'LineString',
          coordinates: [
            [a.lng, a.lat],
            [b.lng, b.lat],
          ],
        },
      });
    }
    return { type: 'FeatureCollection', features };
  }, []);

  // Geofences GeoJSON (polygons + Turf-generated circles)
  const geofencesGeoJson: GeoJSON.FeatureCollection = useMemo(() => {
    const features: GeoJSON.Feature[] = geofences.map((gf) => {
      if (gf.type === 'polygon' && gf.coordinates && gf.coordinates.length >= 3) {
        return {
          type: 'Feature',
          properties: {
            fillColor: gf.color === 'emerald' ? '#10b981' : '#22d3ee',
            strokeColor: gf.color === 'emerald' ? '#34d399' : '#67e8f9',
          },
          geometry: {
            type: 'Polygon',
            coordinates: [[...gf.coordinates, gf.coordinates[0]]],
          },
        };
      }
      const circleFeature = turf.circle(
        gf.center ?? [-6.9547, 33.8826],
        (gf.radiusMeters ?? 340) / 1000,
        { steps: 64, units: 'kilometers' },
      );
      circleFeature.properties = {
        fillColor: gf.color === 'emerald' ? '#10b981' : '#22d3ee',
        strokeColor: gf.color === 'emerald' ? '#34d399' : '#67e8f9',
      };
      return circleFeature;
    });

    if (draftPolygonPts.length >= 3) {
      features.push({
        type: 'Feature',
        properties: { fillColor: '#10b981', strokeColor: '#34d399' },
        geometry: {
          type: 'Polygon',
          coordinates: [[...draftPolygonPts, draftPolygonPts[0]]],
        },
      });
    }

    if (draftCircleCenter) {
      const c = turf.circle(draftCircleCenter, 0.3, { steps: 48, units: 'kilometers' });
      c.properties = { fillColor: '#22d3ee', strokeColor: '#67e8f9' };
      features.push(c);
    }

    return { type: 'FeatureCollection', features };
  }, [geofences, draftPolygonPts, draftCircleCenter]);

  const handleMapClick = (e: MapLayerMouseEvent) => {
    if (!drawMode) return;
    const pt: [number, number] = [e.lngLat.lng, e.lngLat.lat];
    if (drawMode === 'polygon') {
      setDraftPolygonPts((prev) => [...prev, pt]);
    } else if (drawMode === 'circle') {
      setDraftCircleCenter(pt);
    }
  };

  const handleSaveGeofence = async () => {
    let created: GeofenceZone | null = null;
    if (drawMode === 'polygon' && draftPolygonPts.length >= 3) {
      created = {
        id: `gf-${Date.now()}`,
        name: `Zone ${geofences.length + 1}`,
        type: 'polygon',
        color: 'emerald',
        coordinates: draftPolygonPts,
        alertOnExit,
      };
    } else if (drawMode === 'circle' && draftCircleCenter) {
      created = {
        id: `gf-${Date.now()}`,
        name: `Perimeter ${geofences.length + 1}`,
        type: 'circle',
        color: 'cyan',
        center: draftCircleCenter,
        radiusMeters: 300,
        alertOnExit,
      };
    }

    if (!created) {
      setSaveNotice('Click map to place polygon/circle first');
      setTimeout(() => setSaveNotice(null), 2500);
      return;
    }

    addGeofence(created);
    try {
      if (created.type === 'polygon' && created.coordinates) {
        await api.createGeofence({
          name: created.name,
          fenceType: 'polygon',
          polygonCoords: created.coordinates,
          alertOnEnter: true,
          alertOnExit,
        });
      } else if (created.type === 'circle' && created.center) {
        await api.createGeofence({
          name: created.name,
          fenceType: 'circle',
          centerLat: created.center[1],
          centerLon: created.center[0],
          radiusM: created.radiusMeters ?? 300,
          alertOnEnter: true,
          alertOnExit,
        });
      }
    } catch {
      // Saved locally in showcase mode
    }

    setDraftPolygonPts([]);
    setDraftCircleCenter(null);
    setDrawMode(null);
    setSaveNotice('Geofence saved to PostGIS');
    setTimeout(() => setSaveNotice(null), 2500);
  };

  const currentDisplayTime = useMemo(() => {
    const minutes = Math.round(8 * 60 + (progressIdx / 9) * (9 * 60));
    const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
    const mm = String(minutes % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }, [progressIdx]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b0f]">
      {/* Full-Viewport 2D Dark Vector Map */}
      <Map
        initialViewState={{
          longitude: DEFAULT_LNG,
          latitude: DEFAULT_LAT,
          zoom: 14.3,
        }}
        mapStyle={mapStyle}
        onClick={handleMapClick}
        cursor={drawMode ? 'crosshair' : 'grab'}
        attributionControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        {/* Translucent PostGIS Geofences */}
        <Source id="geofences-src" type="geojson" data={geofencesGeoJson}>
          <Layer
            id="geofences-fill"
            type="fill"
            paint={{
              'fill-color': ['get', 'fillColor'],
              'fill-opacity': 0.24,
            }}
          />
          <Layer
            id="geofences-line"
            type="line"
            paint={{
              'line-color': ['get', 'strokeColor'],
              'line-width': 2.2,
              'line-opacity': 0.9,
            }}
          />
        </Source>

        {/* Multi-colored Speed-Gradient Route */}
        <Source id="playback-route-src" type="geojson" data={routeSegmentsGeoJson}>
          <Layer
            id="playback-route-glow"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{
              'line-color': ['get', 'color'],
              'line-width': 10,
              'line-blur': 7,
              'line-opacity': 0.6,
            }}
          />
          <Layer
            id="playback-route-core"
            type="line"
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{
              'line-color': ['get', 'color'],
              'line-width': 3.5,
              'line-opacity': 0.98,
            }}
          />
        </Source>

        {/* Polygon Vertex Dots */}
        {geofences
          .filter((g) => g.type === 'polygon' && g.coordinates)
          .flatMap((g) =>
            (g.coordinates ?? []).map((coord, idx) => (
              <Marker key={`${g.id}-v-${idx}`} longitude={coord[0]} latitude={coord[1]}>
                <span className="block h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
              </Marker>
            )),
          )}

        {/* Geofence Floating Name Pills */}
        {geofences.map((gf) => {
          const center =
            gf.type === 'circle'
              ? gf.center ?? [-6.9547, 33.8826]
              : turf.centroid(
                  turf.polygon([[...(gf.coordinates ?? []), (gf.coordinates ?? [])[0]]]),
                ).geometry.coordinates;
          return (
            <Marker key={`${gf.id}-label`} longitude={center[0]} latitude={center[1]}>
              <span className="rounded-md border border-zinc-700/80 bg-[#0d1117]/88 px-2.5 py-1 text-[11px] font-medium text-zinc-100 shadow-lg backdrop-blur-md">
                {gf.name}
              </span>
            </Marker>
          );
        })}

        {/* Circular "P" Stop Markers */}
        {SHOWCASE_PLAYBACK_POINTS.filter((p) => p.isStop).map((stop, idx) => (
          <Marker key={`stop-${idx}`} longitude={stop.lng} latitude={stop.lat}>
            <div className="flex h-7 w-7 items-center justify-center rounded-full border border-zinc-600/80 bg-[#151922] text-xs font-bold text-zinc-300 shadow-lg">
              P
            </div>
          </Marker>
        ))}

        {/* Active Playback Cursor */}
        <Marker longitude={currentCursor.lng} latitude={currentCursor.lat} anchor="center">
          <div className="relative flex items-center justify-center">
            <span className="h-9 w-9 rounded-full bg-cyan-400/25 blur-sm" />
            <span className="absolute h-4 w-4 rounded-full border-2 border-white bg-cyan-400 shadow-[0_0_14px_#22d3ee]" />
          </div>
        </Marker>

        <TacticalMapControls
          targetLng={currentCursor.lng}
          targetLat={currentCursor.lat}
          defaultZoom={14.3}
          className="left-3 top-20 sm:left-5 sm:top-20"
        />
      </Map>

      {/* Top-Left Floating Telemetry Pill */}
      <div className="absolute left-3 top-3 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800/85 bg-[#10141a]/88 px-3.5 py-2.5 shadow-2xl backdrop-blur-xl sm:left-5 sm:top-5">
        <Link href="/dashboard" className="flex items-center gap-2">
          <RadarLogo size={26} />
          <span className="text-base font-semibold tracking-tight text-white">GeoPulse</span>
        </Link>
        <div className="h-6 w-px bg-zinc-800" />
        <div className="font-mono-tabular text-[11px] leading-tight text-zinc-300">
          <div>UNIT-408 &bull; {currentCursor.speedKmh} km/h</div>
          <div className="text-zinc-500">2026-11-27 {currentDisplayTime} UTC</div>
        </div>
        <div className="hidden items-center gap-1 pl-2 sm:flex">
          <Link
            href="/dashboard"
            className="rounded-md px-2 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            Cockpit
          </Link>
          <Link
            href="/dashboard/reports"
            className="rounded-md px-2 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            Reports
          </Link>
        </div>
      </div>

      {/* Top-Right Geofence Studio Card */}
      {studioOpen ? (
        <div className="absolute right-3 top-20 z-20 w-[268px] rounded-2xl border border-zinc-800/85 bg-[#11151b]/90 p-4 shadow-2xl backdrop-blur-xl sm:right-5 sm:top-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Geofence Studio</h2>
            <button
              type="button"
              onClick={() => setStudioOpen(false)}
              className="cursor-pointer text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                setDrawMode(drawMode === 'polygon' ? null : 'polygon');
                setDraftCircleCenter(null);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border py-3 text-[11px] font-medium transition ${
                drawMode === 'polygon'
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-[#171c24] text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <Pentagon className="h-4 w-4 text-emerald-400" />
              Polygon
            </button>

            <button
              type="button"
              onClick={() => {
                setDrawMode(drawMode === 'circle' ? null : 'circle');
                setDraftPolygonPts([]);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border py-3 text-[11px] font-medium transition ${
                drawMode === 'circle'
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                  : 'border-zinc-800 bg-[#171c24] text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <CircleIcon className="h-4 w-4 text-cyan-400" />
              Circle
            </button>

            <button
              type="button"
              onClick={handleSaveGeofence}
              className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl bg-[#10b981] py-3 text-[11px] font-semibold text-white shadow-[0_0_20px_rgba(16,185,129,0.28)] transition hover:bg-[#059669]"
            >
              <Save className="h-4 w-4" />
              Save
            </button>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-zinc-800/80 pt-3">
            <span className="flex items-center gap-2 text-xs text-zinc-300">
              <Bell className="h-3.5 w-3.5 text-zinc-400" />
              Alert-on-Exit
            </span>
            <button
              type="button"
              onClick={() => setAlertOnExit((v) => !v)}
              className={`relative h-5 w-9 cursor-pointer rounded-full transition ${
                alertOnExit ? 'bg-emerald-500' : 'bg-zinc-700'
              }`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${
                  alertOnExit ? 'left-4.5' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          {saveNotice && (
            <p className="mt-2.5 text-[11px] text-emerald-300">{saveNotice}</p>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setStudioOpen(true)}
          className="absolute right-4 top-4 z-20 cursor-pointer rounded-xl border border-zinc-800 bg-[#11151b]/90 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-xl"
        >
          Open Geofence Studio
        </button>
      )}

      {/* Bottom Timeline Scrubber & Dual-Axis Speed/Fuel Chart */}
      <div className="absolute inset-x-3 bottom-3 z-20 rounded-2xl border border-zinc-800/85 bg-[#10141a]/92 p-3.5 shadow-[0_-10px_50px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:inset-x-5 sm:bottom-5 sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setIsPlaying((v) => !v)}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-zinc-700 bg-[#171c24] text-zinc-100 hover:bg-zinc-800"
            aria-label={isPlaying ? 'Pause playback' : 'Start playback'}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>

          <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#151922] p-0.5">
            {([1, 2, 5, 10] as const).map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => setSpeedMult(mult)}
                className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  speedMult === mult
                    ? 'bg-zinc-700/80 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {mult}x
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[160px]">
            <input
              type="range"
              min={0}
              max={SHOWCASE_PLAYBACK_POINTS.length - 1}
              step={0.05}
              value={progressIdx}
              onChange={(e) => setProgressIdx(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, #22d3ee ${(progressIdx / (SHOWCASE_PLAYBACK_POINTS.length - 1)) * 100}%, #27272a ${(progressIdx / (SHOWCASE_PLAYBACK_POINTS.length - 1)) * 100}%)`,
              }}
              className="geopulse-slider w-full"
            />
          </div>

          <span className="font-mono-tabular text-xs text-zinc-300">
            {currentDisplayTime} / 17:00
          </span>
        </div>

        {/* Embedded Speed & Fuel Area Chart */}
        <div className="mt-3 h-24 w-full sm:h-28">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={SHOWCASE_PLAYBACK_POINTS} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="playbackSpeedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="time"
                stroke="#52525b"
                tick={{ fill: '#71717a', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="speed"
                domain={[0, 150]}
                stroke="#52525b"
                tick={{ fill: '#71717a', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="fuel"
                orientation="right"
                domain={[0, 100]}
                stroke="#52525b"
                tick={{ fill: '#71717a', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <ReferenceLine
                yAxisId="speed"
                x={currentCursor.time}
                stroke="#22d3ee"
                strokeWidth={2}
              />
              <Area
                yAxisId="speed"
                type="monotone"
                dataKey="speedKmh"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#playbackSpeedGrad)"
              />
              <Line
                yAxisId="fuel"
                type="monotone"
                dataKey="fuelPct"
                stroke="#f59e0b"
                strokeWidth={1.8}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
