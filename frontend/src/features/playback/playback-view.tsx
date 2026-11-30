'use client';

import type { StyleSpecification } from 'maplibre-gl';
import type { MapRef } from 'react-map-gl/maplibre';
import { useEffect, useMemo, useRef, useState } from 'react';
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre';
import { TacticalMapControls } from '@/components/map/tactical-map-controls';
import type { PlaybackSession } from '@/lib/api';
import {
  DEFAULT_LATITUDE,
  DEFAULT_LONGITUDE,
  usePositionsQuery,
  useTripsQuery,
} from '@/lib/api';
import {
  buildTacticalMapStyle,
  FALLBACK_DARK_STYLE,
} from '@/lib/map/map-style';
import { formatShortTime } from '@/lib/utils/format';
import { useTelemetryStore } from '@/store/use-telemetry-store';
import { PlaybackSessionList } from './components/playback-session-list';
import { PlaybackTimelineBar } from './components/playback-timeline-bar';
import type { PlaybackSpeedMultiplier } from './playback-utils';
import {
  buildSpeedSegmentedGeoJson,
  computePlaybackDisplayTime,
  interpolatePlaybackCursor,
  mapPositionsToPlaybackPoints,
  mapTripToPlaybackSession,
} from './playback-utils';

const PLAYBACK_LOOKBACK_DAYS = 30;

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
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [isListOpen, setIsListOpen] = useState(true);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] =
    useState<PlaybackSpeedMultiplier>(2);
  const [progressIndex, setProgressIndex] = useState(0);

  const queryWindow = useMemo(() => {
    const nowMs = Date.now();
    return {
      from: new Date(
        nowMs - PLAYBACK_LOOKBACK_DAYS * 24 * 3600 * 1000,
      ).toISOString(),
      to: new Date(nowMs).toISOString(),
    };
  }, []);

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
    () => (tripsResponse?.trips ?? []).map(mapTripToPlaybackSession),
    [tripsResponse],
  );

  const selectedSession: PlaybackSession | null = useMemo(
    () =>
      sessions.find((session) => session.id === selectedSessionId) ??
      sessions[0] ??
      null,
    [sessions, selectedSessionId],
  );

  const { data: positionsResponse, isLoading: isPositionsLoading } =
    usePositionsQuery(
      activeDevice?.id,
      selectedSession?.startAt ?? '',
      selectedSession?.endAt ?? '',
      1000,
    );

  const activePoints = useMemo(() => {
    if (!selectedSession) return [];
    const detailedPoints = positionsResponse?.items
      ? mapPositionsToPlaybackPoints(positionsResponse.items)
      : [];
    return detailedPoints.length >= 2 ? detailedPoints : selectedSession.points;
  }, [positionsResponse, selectedSession]);

  const firstPointLng = activePoints[0]?.lng;
  const firstPointLat = activePoints[0]?.lat;

  useEffect(() => {
    if (firstPointLng !== undefined && firstPointLat !== undefined) {
      mapRef.current?.flyTo({
        center: [firstPointLng, firstPointLat],
        zoom: 14.3,
        duration: 600,
      });
    }
  }, [selectedSession?.id, firstPointLng, firstPointLat]);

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

  const handleSelectSession = (session: PlaybackSession) => {
    setSelectedSessionId(session.id);
    setProgressIndex(0);
    setIsPlaying(false);
  };

  const handleSelectDevice = (deviceId: number) => {
    setActiveDeviceId(deviceId);
    setSelectedSessionId('');
    setProgressIndex(0);
    setIsPlaying(false);
  };

  const currentCursor = useMemo(
    () => interpolatePlaybackCursor(activePoints, progressIndex),
    [activePoints, progressIndex],
  );

  const routeSegmentsGeoJson = useMemo(
    () => buildSpeedSegmentedGeoJson(activePoints),
    [activePoints],
  );

  const currentDisplayTime = useMemo(
    () =>
      computePlaybackDisplayTime(
        selectedSession,
        progressIndex,
        maxPointIndex,
        currentCursor.time,
      ),
    [selectedSession, progressIndex, maxPointIndex, currentCursor.time],
  );

  const endDisplayTime = selectedSession
    ? formatShortTime(selectedSession.endAt, false)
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
          </div>
          <div className="text-zinc-400">
            {(selectedSession?.distanceKm ?? 0).toFixed(1)} km &bull;{' '}
            {(selectedSession?.fuelConsumedL ?? 0).toFixed(1)} L fuel
          </div>
        </div>
      </div>

      <PlaybackSessionList
        isOpen={isListOpen}
        isLoading={isTripsLoading}
        sessions={sessions}
        selectedSessionId={selectedSession?.id}
        devices={devices}
        activeDeviceId={activeDevice?.id}
        onOpen={() => setIsListOpen(true)}
        onClose={() => setIsListOpen(false)}
        onSelectDevice={handleSelectDevice}
        onSelectSession={handleSelectSession}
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
