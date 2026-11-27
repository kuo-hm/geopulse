'use client';

import { use, useEffect, useState } from 'react';
import Map, { Marker } from 'react-map-gl/maplibre';
import type { StyleSpecification } from 'maplibre-gl';
import { PulseWaveLogo } from '@/components/brand-logo';
import { TacticalMapControls } from '@/components/tactical-map-controls';
import { api } from '@/lib/api';
import { buildTacticalMapStyle, FALLBACK_DARK_STYLE } from '@/lib/map-style';
import { DEFAULT_LAT, DEFAULT_LNG } from '@/store/use-telemetry-store';

export default function PublicSharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [mapStyle, setMapStyle] = useState<StyleSpecification>(FALLBACK_DARK_STYLE);
  const [shareData, setShareData] = useState({
    deviceName: 'Toyota Hilux · GPS-311',
    imei: '864290041289311',
    online: true,
    lastLat: DEFAULT_LAT,
    lastLng: DEFAULT_LNG,
    lastSpeedKmh: 64,
    accOn: true,
  });

  useEffect(() => {
    buildTacticalMapStyle({ enable3dBuildings: true }).then(setMapStyle);
    api
      .getPublicShare(token)
      .then((res) =>
        setShareData({
          deviceName: res.name,
          imei: res.plateNumber ?? 'GPS-311',
          online: res.status === 'online',
          lastLat: res.lastLat ?? DEFAULT_LAT,
          lastLng: res.lastLon ?? DEFAULT_LNG,
          lastSpeedKmh: Math.round(res.lastSpeedKmh ?? 0),
          accOn: res.motionState === 'moving' || res.motionState === 'idle',
        }),
      )
      .catch(() => {
        // Fallback showcase coordinates when offline
      });
  }, [token]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b0f]">
      <Map
        initialViewState={{
          longitude: shareData.lastLng,
          latitude: shareData.lastLat,
          zoom: 15.2,
          pitch: 45,
        }}
        mapStyle={mapStyle}
        attributionControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        <Marker longitude={shareData.lastLng} latitude={shareData.lastLat} anchor="center">
          <div className="relative flex items-center justify-center">
            <span className="animate-radar-ring absolute h-12 w-12 rounded-full border border-emerald-400/60 bg-emerald-500/20" />
            <span className="h-4 w-4 rounded-full border-2 border-white bg-emerald-400 shadow-[0_0_16px_#10b981]" />
          </div>
        </Marker>

        <TacticalMapControls
          targetLng={shareData.lastLng}
          targetLat={shareData.lastLat}
          defaultZoom={15.2}
          className="bottom-4 left-4"
        />
      </Map>

      <div className="absolute left-4 top-4 z-20 w-[calc(100vw-32px)] max-w-xs rounded-2xl border border-zinc-800 bg-[#11151b]/90 p-4 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PulseWaveLogo size={22} />
            <span className="text-sm font-semibold text-white">GeoPulse Live Share</span>
          </div>
          <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
            READ-ONLY
          </span>
        </div>
        <div className="mt-3 text-sm font-medium text-white">{shareData.deviceName}</div>
        <div className="font-mono-tabular mt-1 text-xs text-zinc-400">
          IMEI {shareData.imei} &bull; {shareData.lastSpeedKmh} km/h &bull;{' '}
          {shareData.accOn ? 'ACC ON' : 'ACC OFF'}
        </div>
      </div>
    </div>
  );
}
