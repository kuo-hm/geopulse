'use client';

import type { StyleSpecification } from 'maplibre-gl';
import type { MapRef } from 'react-map-gl/maplibre';
import { useEffect, useMemo, useRef, useState } from 'react';
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre';
import { TacticalMapControls } from '@/components/map/tactical-map-controls';
import type { PlaybackPoint, PlaybackSession } from '@/lib/api';
import {
  DEFAULT_LATITUDE,
  DEFAULT_LONGITUDE,
  usePositionsBatchQuery,
  useTripsQuery,
} from '@/lib/api';
import {
  buildTacticalMapStyle,
  FALLBACK_DARK_STYLE,
} from '@/lib/map/map-style';
import { formatShortTime } from '@/lib/utils/format';
import { useTelemetryStore } from '@/store/use-telemetry-store';
import {
  type PlaybackRangePreset,
  PlaybackSessionList,
} from './components/playback-session-list';
import { PlaybackTimelineBar } from './components/playback-timeline-bar';
import type { PlaybackSpeedMultiplier } from './playback-utils';
import {
  buildMultiTrackGeoJson,
  buildSpeedSegmentedGeoJson,
  computePlaybackDisplayTime,
  formatDurationMinutes,
  interpolatePlaybackCursor,
  mapPositionsToPlaybackPoints,
  mapTripToPlaybackSession,
  PLAYBACK_TRACK_COLORS,
} from './playback-utils';

function formatLocalDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function PlaybackView() {
  const mapRef = useRef<MapRef | null>(null);

  const devices = useTelemetryStore((state) => state.devices);
  const activeDeviceId = useTelemetryStore((state) => state.activeDeviceId);
  const setActiveDeviceId = useTelemetryStore(
    (state) => state.setActiveDeviceId,
  );

  const activeDevice = useMemo(
    () =>
      devices.find((device) => device.id === activeDeviceId) ?? devices[0],
    [devices, activeDeviceId],
  );

  const [mapStyle, setMapStyle] =
    useState<StyleSpecification>(FALLBACK_DARK_STYLE);
  const [rangePreset, setRangePreset] = useState<PlaybackRangePreset>('30d');
  const [customFromDate, setCustomFromDate] = useState(() =>
    formatLocalDateInput(new Date(Date.now() - 7 * 24 * 3600 * 1000)),
  );
  const [customToDate, setCustomToDate] = useState(() =>
    formatLocalDateInput(new Date()),
  );
  const [selectedSessionIds, setSelectedSessionIds] = useState<string[]>([]);
  const [isListOpen, setIsListOpen] = useState(true);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] =
    useState<PlaybackSpeedMultiplier>(2);
  const [progressIndex, setProgressIndex] = useState(0);

  const queryWindow = useMemo(() => {
    if (rangePreset === 'custom') {
      const start = new Date(`${customFromDate}T00:00:00`);
      const end = new Date(`${customToDate}T23:59:59.999`);
      const safeStart = Number.isNaN(start.getTime())
        ? new Date(Date.now() - 7 * 24 * 3600 * 1000)
        : start;
      const safeEnd = Number.isNaN(end.getTime()) ? new Date() : end;
      return {
        from: (safeStart <= safeEnd ? safeStart : safeEnd).toISOString(),
        to: (safeStart <= safeEnd ? safeEnd : safeStart).toISOString(),
      };
    }

    const hours =
      rangePreset === '24h' ? 24 : rangePreset === '7d' ? 7 * 24 : 30 * 24;
    const nowMs = Date.now();
    return {
      from: new Date(nowMs - hours * 3600 * 1000).toISOString(),
      to: new Date(nowMs).toISOString(),
    };
  }, [rangePreset, customFromDate, customToDate]);

  useEffect(() => {
    let mounted = true;
    void buildTacticalMapStyle({ enable3dBuildings: false }).then((style) => {
      if (mounted) setMapStyle(style);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const { data: tripsResponse, isLoading: isTripsLoading } = useTripsQuery(
    activeDevice?.id,
    queryWindow.from,
    queryWindow.to,
  );

  const sessions = useMemo(
    () => (tripsResponse?.trips ?? []).map(mapTripToPlaybackSession).reverse(),
    [tripsResponse],
  );

  useEffect(() => {
    setSelectedSessionIds((prev) => {
      const validPrev = prev.filter((id) => sessions.some((s) => s.id === id));
      if (validPrev.length > 0) return validPrev;
      return sessions[0] ? [sessions[0].id] : [];
    });
    setProgressIndex(0);
    setIsPlaying(false);
  }, [sessions]);

  const selectedSessions = useMemo(
    () => sessions.filter((s) => selectedSessionIds.includes(s.id)),
    [sessions, selectedSessionIds],
  );

  const sessionColors = useMemo(() => {
    const map: Record<string, string> = {};
    selectedSessions.forEach((s, idx) => {
      map[s.id] = PLAYBACK_TRACK_COLORS[idx % PLAYBACK_TRACK_COLORS.length];
    });
    return map;
  }, [selectedSessions]);

  const batchRanges = useMemo(
    () =>
      selectedSessions.slice(0, 15).map((s) => ({
        id: s.id,
        from: s.startAt,
        to: s.endAt,
      })),
    [selectedSessions],
  );

  const { data: batchResponse, isLoading: isPositionsLoading } =
    usePositionsBatchQuery(activeDevice?.id, batchRanges, 1000);

  const selectedTracks = useMemo(() => {
    const byId = new globalThis.Map(
      (batchResponse?.tracks ?? []).map((t) => [t.id, t.items]),
    );
    return selectedSessions.map((session, idx) => {
      const rawItems = byId.get(session.id);
      const detailed = rawItems ? mapPositionsToPlaybackPoints(rawItems) : [];
      const points = detailed.length >= 2 ? detailed : session.points;
      return {
        session,
        color: PLAYBACK_TRACK_COLORS[idx % PLAYBACK_TRACK_COLORS.length],
        points,
      };
    });
  }, [batchResponse, selectedSessions]);

  const activePoints = useMemo<PlaybackPoint[]>(() => {
    if (selectedTracks.length === 0) return [];
    if (selectedTracks.length === 1) return selectedTracks[0].points;
    // Combine chronologically by session order
    return selectedTracks.flatMap((t) => t.points);
  }, [selectedTracks]);

  const firstPointLng = activePoints[0]?.lng;
  const firstPointLat = activePoints[0]?.lat;

  useEffect(() => {
    if (activePoints.length === 0 || !mapRef.current) return;
    if (activePoints.length === 1 && firstPointLng !== undefined && firstPointLat !== undefined) {
      mapRef.current.flyTo({
        center: [firstPointLng, firstPointLat],
        zoom: 14.3,
        duration: 600,
      });
      return;
    }
    let minLng = Infinity;
    let maxLng = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const pt of activePoints) {
      if (pt.lng < minLng) minLng = pt.lng;
      if (pt.lng > maxLng) maxLng = pt.lng;
      if (pt.lat < minLat) minLat = pt.lat;
      if (pt.lat > maxLat) maxLat = pt.lat;
    }
    if (Number.isFinite(minLng) && Number.isFinite(minLat)) {
      if (Math.abs(maxLng - minLng) < 0.0005 && Math.abs(maxLat - minLat) < 0.0005) {
        mapRef.current.flyTo({
          center: [minLng, minLat],
          zoom: 14.3,
          duration: 600,
        });
      } else {
        mapRef.current.fitBounds(
          [
            [minLng, minLat],
            [maxLng, maxLat],
          ],
          { padding: 70, duration: 600 },
        );
      }
    }
  }, [selectedSessionIds, firstPointLng, firstPointLat, activePoints.length]);

  const maxPointIndex = Math.max(activePoints.length - 1, 1);

  useEffect(() => {
    if (!isPlaying || activePoints.length < 2) return;
    const playbackTimer = setInterval(() => {
      setProgressIndex((previous) => {
        const nextIndex = previous + 0.06 * speedMultiplier;
        return nextIndex >= activePoints.length - 1 ? 0 : nextIndex;
      });
    }, 100);
    return () => clearInterval(playbackTimer);
  }, [isPlaying, speedMultiplier, activePoints.length]);

  const handleToggleSession = (session: PlaybackSession) => {
    setSelectedSessionIds((prev) =>
      prev.includes(session.id)
        ? prev.filter((id) => id !== session.id)
        : [...prev, session.id].slice(0, 15),
    );
    setProgressIndex(0);
    setIsPlaying(false);
  };

  const handleSelectAll = () => {
    setSelectedSessionIds(sessions.slice(0, 15).map((s) => s.id));
    setProgressIndex(0);
    setIsPlaying(false);
  };

  const handleClearSelection = () => {
    setSelectedSessionIds([]);
    setProgressIndex(0);
    setIsPlaying(false);
  };

  const handleSelectDevice = (deviceId: number) => {
    setActiveDeviceId(deviceId);
    setSelectedSessionIds([]);
    setProgressIndex(0);
    setIsPlaying(false);
  };

  const currentCursor = useMemo(
    () => interpolatePlaybackCursor(activePoints, progressIndex),
    [activePoints, progressIndex],
  );

  const routeSegmentsGeoJson = useMemo(() => {
    if (selectedTracks.length === 1) {
      return buildSpeedSegmentedGeoJson(selectedTracks[0].points);
    }
    return buildMultiTrackGeoJson(
      selectedTracks.map((t) => ({
        id: t.session.id,
        color: t.color,
        points: t.points,
      })),
    );
  }, [selectedTracks]);

  const totals = useMemo(() => {
    if (selectedSessions.length === 0) {
      return {
        distanceKm: 0,
        fuelConsumedL: 0,
        durationMin: 0,
        avgSpeedKmh: 0,
        maxSpeedKmh: 0,
      };
    }
    let distanceKm = 0;
    let fuelConsumedL = 0;
    let durationMin = 0;
    let weightedSpeed = 0;
    let maxSpeedKmh = 0;

    for (const s of selectedSessions) {
      distanceKm += s.distanceKm;
      fuelConsumedL += s.fuelConsumedL;
      durationMin += s.durationMin;
      weightedSpeed += s.avgSpeedKmh * Math.max(s.durationMin, 0);
      if (s.maxSpeedKmh > maxSpeedKmh) maxSpeedKmh = s.maxSpeedKmh;
    }

    const avgSpeedKmh =
      durationMin > 0
        ? weightedSpeed / durationMin
        : selectedSessions.reduce((acc, s) => acc + s.avgSpeedKmh, 0) /
          selectedSessions.length;

    return {
      distanceKm,
      fuelConsumedL,
      durationMin,
      avgSpeedKmh,
      maxSpeedKmh,
    };
  }, [selectedSessions]);

  const primarySession = selectedSessions[0] ?? null;
  const lastSession = selectedSessions[selectedSessions.length - 1] ?? null;

  const currentDisplayTime = useMemo(
    () =>
      computePlaybackDisplayTime(
        primarySession,
        progressIndex,
        maxPointIndex,
        currentCursor.time,
      ),
    [primarySession, progressIndex, maxPointIndex, currentCursor.time],
  );

  const endDisplayTime = lastSession
    ? formatShortTime(lastSession.endAt, false)
    : '--:--';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b0f]">
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: activeDevice?.lng ?? DEFAULT_LONGITUDE,
          latitude: activeDevice?.lat ?? DEFAULT_LATITUDE,
          zoom: 14.3,
        }}
        mapStyle={mapStyle}
        attributionControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        <Source
          id="playback-route-src"
          type="geojson"
          data={routeSegmentsGeoJson}
        >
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

        {selectedTracks.map((track) => {
          const startPt = track.points[0];
          if (!startPt) return null;
          return (
            <Marker
              key={`start-${track.session.id}`}
              longitude={startPt.lng}
              latitude={startPt.lat}
              anchor="center"
            >
              <span
                className="block h-3 w-3 rounded-full border-2 border-[#090b0f] shadow"
                style={{ backgroundColor: track.color }}
                title={`${track.session.label} start`}
              />
            </Marker>
          );
        })}

        {activePoints
          .filter((point) => point.isStop)
          .map((stopPoint, stopIndex) => (
            <Marker
              key={`stop-${stopIndex}`}
              longitude={stopPoint.lng}
              latitude={stopPoint.lat}
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full border border-zinc-600/80 bg-[#151922] text-xs font-bold text-zinc-300 shadow-lg">
                P
              </div>
            </Marker>
          ))}

        {activePoints.length > 0 && (
          <Marker
            longitude={currentCursor.lng}
            latitude={currentCursor.lat}
            anchor="center"
          >
            <div className="relative flex items-center justify-center">
              <span className="h-9 w-9 rounded-full bg-cyan-400/25 blur-sm" />
              <span className="absolute h-4 w-4 rounded-full border-2 border-white bg-cyan-400 shadow-[0_0_14px_#22d3ee]" />
            </div>
          </Marker>
        )}

        <TacticalMapControls
          targetLng={currentCursor.lng}
          targetLat={currentCursor.lat}
          defaultZoom={14.3}
          className="left-3 top-44 sm:left-5 sm:top-36"
        />
      </Map>

      <div className="absolute left-3 top-28 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800/85 bg-[#10141a]/88 px-3.5 py-2.5 shadow-2xl backdrop-blur-xl sm:left-5 sm:top-20">
        <div className="font-mono-tabular text-[11px] leading-tight text-zinc-300">
          <div className="flex items-center gap-1.5">
            <span>{activeDevice?.name ?? 'No vehicle selected'}</span>
            <span className="text-zinc-500">&bull;</span>
            <span className="text-cyan-300">{currentCursor.speedKmh} km/h</span>
            {selectedSessions.length > 1 && (
              <>
                <span className="text-zinc-500">&bull;</span>
                <span className="text-emerald-300">
                  {selectedSessions.length} tracks
                </span>
              </>
            )}
          </div>
          <div className="text-zinc-400">
            {totals.distanceKm.toFixed(1)} km &bull;{' '}
            {formatDurationMinutes(totals.durationMin)} &bull;{' '}
            {totals.fuelConsumedL.toFixed(1)} L fuel
          </div>
          <div className="text-zinc-400">
            Avg {Math.round(totals.avgSpeedKmh)} km/h &bull; Max{' '}
            {Math.round(totals.maxSpeedKmh)} km/h
          </div>
        </div>
      </div>

      <PlaybackSessionList
        isOpen={isListOpen}
        isLoading={isTripsLoading}
        sessions={sessions}
        selectedSessionIds={selectedSessionIds}
        sessionColors={sessionColors}
        devices={devices}
        activeDeviceId={activeDevice?.id}
        rangePreset={rangePreset}
        customFromDate={customFromDate}
        customToDate={customToDate}
        onSelectRangePreset={setRangePreset}
        onChangeCustomFromDate={setCustomFromDate}
        onChangeCustomToDate={setCustomToDate}
        onOpen={() => setIsListOpen(true)}
        onClose={() => setIsListOpen(false)}
        onSelectDevice={handleSelectDevice}
        onToggleSession={handleToggleSession}
        onSelectAll={handleSelectAll}
        onClearSelection={handleClearSelection}
      />

      <PlaybackTimelineBar
        isPlaying={isPlaying}
        isLoadingRoute={isPositionsLoading}
        speedMultiplier={speedMultiplier}
        progressIndex={progressIndex}
        maxIndex={maxPointIndex}
        currentDisplayTime={currentDisplayTime}
        endDisplayTime={endDisplayTime}
        cursorTime={currentCursor.time}
        points={activePoints}
        onTogglePlay={() => setIsPlaying((playing) => !playing)}
        onSelectSpeedMultiplier={setSpeedMultiplier}
        onScrubProgress={setProgressIndex}
      />
    </div>
  );
}
