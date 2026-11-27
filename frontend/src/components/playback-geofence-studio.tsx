'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre';
import type { StyleSpecification } from 'maplibre-gl';
import {
  ChevronRight,
  Clock,
  Fuel,
  ListFilter,
  Pause,
  Play,
  Route,
  X,
} from 'lucide-react';
import {
  Area,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import { GeoPulseLogo } from '@/components/brand-logo';
import { TacticalMapControls } from '@/components/tactical-map-controls';
import { api, type ApiPosition, type ApiTripSegment } from '@/lib/api';
import { buildTacticalMapStyle, FALLBACK_DARK_STYLE } from '@/lib/map-style';
import {
  DEFAULT_LAT,
  DEFAULT_LNG,
  SHOWCASE_PLAYBACK_POINTS,
  SHOWCASE_PLAYBACK_SESSIONS,
  useTelemetryStore,
  type PlaybackPoint,
  type PlaybackSession,
} from '@/store/use-telemetry-store';

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function mapPositionsToPoints(items: ApiPosition[]): PlaybackPoint[] {
  return items.map((p, idx) => ({
    time: formatShortTime(p.recordedAt),
    lng: p.lon,
    lat: p.lat,
    speedKmh: Math.round(p.speedKmh),
    fuelPct: p.fuelLevelPct ?? 0,
    isStop: p.speedKmh === 0 && idx > 0 && idx < items.length - 1,
  }));
}

function mapTripToSession(trip: ApiTripSegment, idx: number): PlaybackSession {
  return {
    id: `trip-${idx}-${trip.startTime}`,
    label: `Trip #${idx + 1}`,
    startAt: trip.startTime,
    endAt: trip.endTime,
    distanceKm: trip.distanceKm,
    fuelConsumedL: trip.estimatedFuelL,
    points: [
      {
        time: formatShortTime(trip.startTime),
        lng: trip.startLon,
        lat: trip.startLat,
        speedKmh: Math.round(trip.avgSpeedKmh),
        fuelPct: 0,
      },
      {
        time: formatShortTime(trip.endTime),
        lng: trip.endLon,
        lat: trip.endLat,
        speedKmh: Math.round(trip.avgSpeedKmh),
        fuelPct: 0,
      },
    ],
  };
}

export function PlaybackGeofenceStudio() {
  const { devices, activeDeviceId, setActiveDeviceId } = useTelemetryStore();
  const activeDevice = devices.find((d) => d.id === activeDeviceId) ?? devices[0];

  const [mapStyle, setMapStyle] = useState<StyleSpecification>(FALLBACK_DARK_STYLE);
  const [sessions, setSessions] = useState<PlaybackSession[]>(SHOWCASE_PLAYBACK_SESSIONS);
  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    SHOWCASE_PLAYBACK_SESSIONS[0].id,
  );
  const [livePointsById, setLivePointsById] = useState<Record<string, PlaybackPoint[]>>({});
  const [isLiveSource, setIsLiveSource] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [listOpen, setListOpen] = useState(true);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMult, setSpeedMult] = useState<1 | 2 | 5 | 10>(2);
  const [progressIdx, setProgressIdx] = useState(0);

  useEffect(() => {
    let active = true;
    buildTacticalMapStyle({ enable3dBuildings: false }).then((style) => {
      if (active) setMapStyle(style);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load playback sessions for the active device (API with showcase fallback)
  useEffect(() => {
    if (!activeDevice) return;
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('geopulse_access_token') : null;
    if (!token) {
      setSessions(SHOWCASE_PLAYBACK_SESSIONS);
      setSelectedSessionId(SHOWCASE_PLAYBACK_SESSIONS[0].id);
      setIsLiveSource(false);
      setProgressIdx(0);
      return;
    }

    let cancelled = false;
    setLoadingList(true);
    const to = new Date().toISOString();
    const from = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();

    api
      .getTrips(activeDevice.id, from, to)
      .then((res) => {
        if (cancelled) return;
        if (res.trips.length > 0) {
          const mapped = res.trips.map(mapTripToSession);
          setSessions(mapped);
          setSelectedSessionId(mapped[0].id);
          setIsLiveSource(true);
          setProgressIdx(0);
        } else {
          setSessions(SHOWCASE_PLAYBACK_SESSIONS);
          setSelectedSessionId(SHOWCASE_PLAYBACK_SESSIONS[0].id);
          setIsLiveSource(false);
          setProgressIdx(0);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setSessions(SHOWCASE_PLAYBACK_SESSIONS);
        setSelectedSessionId(SHOWCASE_PLAYBACK_SESSIONS[0].id);
        setIsLiveSource(false);
        setProgressIdx(0);
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeDevice]);

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) ?? sessions[0] ?? SHOWCASE_PLAYBACK_SESSIONS[0],
    [sessions, selectedSessionId],
  );

  // Fetch detailed positions when a live trip is selected
  useEffect(() => {
    if (!isLiveSource || !activeDevice || !selectedSession) return;
    if (livePointsById[selectedSession.id]) return;

    let cancelled = false;
    setLoadingRoute(true);
    api
      .getPositions(activeDevice.id, selectedSession.startAt, selectedSession.endAt, 1000)
      .then((res) => {
        if (cancelled) return;
        const pts = mapPositionsToPoints(res.items);
        if (pts.length >= 2) {
          setLivePointsById((prev) => ({ ...prev, [selectedSession.id]: pts }));
        }
      })
      .catch(() => {
        // Keep trip endpoint fallback points
      })
      .finally(() => {
        if (!cancelled) setLoadingRoute(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isLiveSource, activeDevice, selectedSession, livePointsById]);

  const activePoints = useMemo(() => {
    const pts = livePointsById[selectedSession.id] ?? selectedSession.points;
    return pts.length > 0 ? pts : SHOWCASE_PLAYBACK_POINTS;
  }, [livePointsById, selectedSession]);

  const maxIdx = Math.max(activePoints.length - 1, 1);

  useEffect(() => {
    if (!isPlaying || activePoints.length < 2) return;
    const interval = setInterval(() => {
      setProgressIdx((prev) => {
        const next = prev + 0.06 * speedMult;
        return next >= activePoints.length - 1 ? 0 : next;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [isPlaying, speedMult, activePoints.length]);

  const handleSelectSession = (session: PlaybackSession) => {
    setSelectedSessionId(session.id);
    setProgressIdx(0);
    setIsPlaying(false);
  };

  // Interpolated vehicle position along route
  const currentCursor = useMemo(() => {
    const clamped = Math.min(Math.max(progressIdx, 0), activePoints.length - 1);
    const idx = Math.floor(clamped);
    const frac = clamped - idx;
    const p0 = activePoints[idx] ?? activePoints[0];
    const p1 = activePoints[Math.min(idx + 1, activePoints.length - 1)] ?? p0;
    return {
      lng: p0.lng + (p1.lng - p0.lng) * frac,
      lat: p0.lat + (p1.lat - p0.lat) * frac,
      speedKmh: Math.round(p0.speedKmh + (p1.speedKmh - p0.speedKmh) * frac),
      time: p0.time,
    };
  }, [progressIdx, activePoints]);

  // Speed-gradient segmented route GeoJSON
  const routeSegmentsGeoJson: GeoJSON.FeatureCollection = useMemo(() => {
    const features: GeoJSON.Feature[] = [];
    for (let i = 0; i < activePoints.length - 1; i++) {
      const a = activePoints[i];
      const b = activePoints[i + 1];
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
  }, [activePoints]);

  const currentDisplayTime = useMemo(() => {
    const startMs = Date.parse(selectedSession.startAt);
    const endMs = Date.parse(selectedSession.endAt);
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs) {
      const ratio = Math.min(Math.max(progressIdx / maxIdx, 0), 1);
      const cur = new Date(startMs + (endMs - startMs) * ratio);
      return cur.toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
    }
    return currentCursor.time;
  }, [selectedSession, progressIdx, maxIdx, currentCursor.time]);

  const endDisplayTime = formatShortTime(selectedSession.endAt);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b0f]">
      {/* Full-Viewport 2D Dark Vector Map */}
      <Map
        initialViewState={{
          longitude: activePoints[0]?.lng ?? DEFAULT_LNG,
          latitude: activePoints[0]?.lat ?? DEFAULT_LAT,
          zoom: 14.3,
        }}
        mapStyle={mapStyle}
        attributionControl={false}
        style={{ width: '100%', height: '100%' }}
      >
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

        {/* Circular "P" Stop Markers */}
        {activePoints
          .filter((p) => p.isStop)
          .map((stop, idx) => (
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
          <GeoPulseLogo size={26} />
          <span className="text-base font-semibold tracking-tight text-white">GeoPulse</span>
        </Link>
        <div className="h-6 w-px bg-zinc-800" />
        <div className="font-mono-tabular text-[11px] leading-tight text-zinc-300">
          <div className="flex items-center gap-1.5">
            <span>{activeDevice?.name ?? 'UNIT-408'}</span>
            <span className="text-zinc-500">&bull;</span>
            <span className="text-cyan-300">{currentCursor.speedKmh} km/h</span>
          </div>
          <div className="text-zinc-400">
            {selectedSession.distanceKm.toFixed(1)} km &bull;{' '}
            {selectedSession.fuelConsumedL.toFixed(1)} L fuel
          </div>
        </div>
        <div className="hidden items-center gap-1 pl-2 sm:flex">
          <Link
            href="/dashboard"
            className="rounded-md px-2 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            Live Map
          </Link>
          <Link
            href="/dashboard/geofences"
            className="rounded-md px-2 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            Geofences
          </Link>
          <Link
            href="/dashboard/reports"
            className="rounded-md px-2 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            Reports
          </Link>
        </div>
      </div>

      {/* Top-Right Playbacks Toggle Button (when collapsed) */}
      {!listOpen && (
        <button
          type="button"
          onClick={() => setListOpen(true)}
          className="absolute right-3 top-3 z-20 flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-800/85 bg-[#10141a]/90 px-3.5 py-2.5 text-xs font-medium text-zinc-200 shadow-2xl backdrop-blur-xl hover:border-cyan-500/50 hover:text-white sm:right-5 sm:top-5"
        >
          <ListFilter className="h-4 w-4 text-cyan-400" />
          <span>Playbacks ({sessions.length})</span>
        </button>
      )}

      {/* Right Floating Playback Selector List */}
      {listOpen && (
        <aside className="absolute right-3 top-3 z-20 flex max-h-[calc(100vh-14rem)] w-[calc(100vw-24px)] max-w-sm flex-col rounded-2xl border border-zinc-800/85 bg-[#10141a]/92 shadow-2xl backdrop-blur-xl sm:right-5 sm:top-5">
          <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Playback History</h2>
              <p className="text-[11px] text-zinc-400">
                {loadingList
                  ? 'Loading trips...'
                  : `${sessions.length} ${sessions.length === 1 ? 'playback' : 'playbacks'} available`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {devices.length > 1 && (
                <select
                  aria-label="Select vehicle"
                  value={activeDevice?.id ?? ''}
                  onChange={(e) => setActiveDeviceId(Number(e.target.value))}
                  className="max-w-[130px] rounded-lg border border-zinc-700/80 bg-[#151922] px-2 py-1 text-[11px] text-zinc-200 outline-none focus:border-cyan-500"
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => setListOpen(false)}
                aria-label="Close playback list"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {sessions.map((session) => {
              const selected = session.id === selectedSession.id;
              return (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => handleSelectSession(session)}
                  className={`w-full cursor-pointer rounded-xl border p-3 text-left transition ${
                    selected
                      ? 'border-cyan-500/60 bg-cyan-500/10 shadow-[0_0_20px_rgba(34,211,238,0.12)]'
                      : 'border-zinc-800/80 bg-[#151922]/75 hover:border-zinc-700 hover:bg-[#181d27]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-white">
                      {session.label}
                    </span>
                    <ChevronRight
                      className={`h-3.5 w-3.5 shrink-0 ${
                        selected ? 'text-cyan-400' : 'text-zinc-500'
                      }`}
                    />
                  </div>

                  <div className="mt-2 space-y-1 font-mono-tabular text-[11px] text-zinc-400">
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3 w-3 shrink-0 text-emerald-400" />
                      <span className="text-zinc-500">Start:</span>
                      <span className="text-zinc-200">{formatDateTime(session.startAt)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3 w-3 shrink-0 text-cyan-400" />
                      <span className="text-zinc-500">End:</span>
                      <span className="text-zinc-200">{formatDateTime(session.endAt)}</span>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-3 border-t border-zinc-800/70 pt-2 font-mono-tabular text-[11px]">
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <Route className="h-3 w-3" />
                      {session.distanceKm.toFixed(1)} km
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <Fuel className="h-3 w-3" />
                      {session.fuelConsumedL.toFixed(1)} L consumed
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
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

          <div className="relative min-w-[160px] flex-1">
            <input
              type="range"
              min={0}
              max={maxIdx}
              step={0.05}
              value={progressIdx}
              onChange={(e) => setProgressIdx(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, #22d3ee ${(progressIdx / maxIdx) * 100}%, #27272a ${(progressIdx / maxIdx) * 100}%)`,
              }}
              className="geopulse-slider w-full"
            />
          </div>

          <span className="font-mono-tabular text-xs text-zinc-300">
            {loadingRoute ? 'Loading route...' : `${currentDisplayTime} / ${endDisplayTime}`}
          </span>
        </div>

        {/* Embedded Speed & Fuel Area Chart */}
        <div className="mt-3 h-24 w-full sm:h-28">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={activePoints}
              margin={{ top: 6, right: 8, left: -16, bottom: 0 }}
            >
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
