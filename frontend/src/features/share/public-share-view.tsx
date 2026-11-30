'use client';

import type { StyleSpecification } from 'maplibre-gl';
import type { MapRef } from 'react-map-gl/maplibre';
import { useEffect, useRef, useState } from 'react';
import Map, { Marker } from 'react-map-gl/maplibre';
import { TacticalMapControls } from '@/components/map/tactical-map-controls';
import { PulseWaveLogo } from '@/components/ui/brand-logo';
import {
  DEFAULT_LATITUDE,
  DEFAULT_LONGITUDE,
  usePublicShareQuery,
} from '@/lib/api';
import {
  buildTacticalMapStyle,
  FALLBACK_DARK_STYLE,
} from '@/lib/map/map-style';

export function PublicShareView({ token }: { token: string }) {
  const mapRef = useRef<MapRef | null>(null);
  const [mapStyle, setMapStyle] =
    useState<StyleSpecification>(FALLBACK_DARK_STYLE);

  const {
    data: shareData,
    isLoading,
    error,
  } = usePublicShareQuery(token, {
    refetchInterval: 15_000,
  });

  useEffect(() => {
    let mounted = true;
    void buildTacticalMapStyle({ enable3dBuildings: true }).then((style) => {
      if (mounted) setMapStyle(style);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const targetLatitude = shareData?.lastLat ?? DEFAULT_LATITUDE;
  const targetLongitude = shareData?.lastLon ?? DEFAULT_LONGITUDE;
  const isOnline = shareData?.status === 'online';
  const isIgnitionActive =
    shareData?.motionState === 'moving' || shareData?.motionState === 'idle';

  useEffect(() => {
    if (shareData?.lastLat != null && shareData?.lastLon != null) {
      mapRef.current?.flyTo({
        center: [shareData.lastLon, shareData.lastLat],
        zoom: 15.2,
        duration: 650,
      });
    }
  }, [shareData?.lastLat, shareData?.lastLon]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b0f]">
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: targetLongitude,
          latitude: targetLatitude,
          zoom: 15.2,
          pitch: 45,
        }}
        mapStyle={mapStyle}
        attributionControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        {shareData && (
          <Marker
            longitude={targetLongitude}
            latitude={targetLatitude}
            anchor="center"
          >
            <div className="relative flex items-center justify-center">
              {isOnline && (
                <span className="animate-radar-ring absolute h-12 w-12 rounded-full border border-emerald-400/60 bg-emerald-500/20" />
              )}
              <span
                className={`h-4 w-4 rounded-full border-2 border-white ${
                  isOnline
                    ? 'bg-emerald-400 shadow-[0_0_16px_#10b981]'
                    : 'bg-zinc-500'
                }`}
              />
            </div>
          </Marker>
        )}

        <TacticalMapControls
          targetLng={targetLongitude}
          targetLat={targetLatitude}
          defaultZoom={15.2}
          className="bottom-4 left-4"
        />
      </Map>

      <div className="absolute left-4 top-4 z-20 w-[calc(100vw-32px)] max-w-xs rounded-2xl border border-zinc-800 bg-[#11151b]/90 p-4 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PulseWaveLogo size={22} />
            <span className="text-sm font-semibold text-white">
              GeoPulse Live Share
            </span>
          </div>
          <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
            READ-ONLY
          </span>
        </div>

        {isLoading ? (
          <p className="mt-3 text-xs text-zinc-400">
            Loading shared telemetry...
          </p>
        ) : error || !shareData ? (
          <p className="mt-3 text-xs text-rose-300">
            {error instanceof Error
              ? error.message
              : 'Share link expired or unavailable.'}
          </p>
        ) : (
          <>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-white">
                {shareData.name}
              </span>
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                  isOnline
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-700 bg-zinc-800 text-zinc-400'
                }`}
              >
                {shareData.status}
              </span>
            </div>
            <div className="font-mono-tabular mt-1 text-xs text-zinc-400">
              {shareData.plateNumber
                ? `${shareData.plateNumber} · `
                : `${shareData.vehicleType} · `}
              {Math.round(shareData.lastSpeedKmh ?? 0)} km/h &bull;{' '}
              {isIgnitionActive ? 'ACC ON' : 'ACC OFF'}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
