'use client';

import type { StyleSpecification } from 'maplibre-gl';
import { useEffect, useState } from 'react';
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre';
import {
  buildTacticalMapStyle,
  CYAN_TRAIL_INNER_LAYER,
  CYAN_TRAIL_OUTER_LAYER,
  FALLBACK_DARK_STYLE,
} from '@/lib/map/map-style';

const SHOWCASE_LONGITUDE = -122.4194;
const SHOWCASE_LATITUDE = 37.7749;

const LOGIN_CONVERGING_TRAILS: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: [
          [-122.435, 37.781],
          [-122.423, 37.783],
          [SHOWCASE_LONGITUDE, SHOWCASE_LATITUDE],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: [
          [-122.436, 37.762],
          [-122.426, 37.769],
          [SHOWCASE_LONGITUDE, SHOWCASE_LATITUDE],
          [-122.404, 37.788],
          [-122.399, 37.784],
          [SHOWCASE_LONGITUDE, SHOWCASE_LATITUDE],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: [
          [-122.418, 37.756],
          [SHOWCASE_LONGITUDE, SHOWCASE_LATITUDE],
        ],
      },
    },
  ],
};

export function LoginMapShowcase() {
  const [mapStyle, setMapStyle] =
    useState<StyleSpecification>(FALLBACK_DARK_STYLE);

  useEffect(() => {
    let mounted = true;
    void buildTacticalMapStyle({ enable3dBuildings: false }).then((style) => {
      if (mounted) setMapStyle(style);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 opacity-30 lg:pointer-events-auto lg:static lg:block lg:opacity-100">
      <div className="relative h-full w-full border-l border-zinc-900/90">
        <Map
          initialViewState={{
            longitude: SHOWCASE_LONGITUDE,
            latitude: SHOWCASE_LATITUDE,
            zoom: 13.4,
          }}
          mapStyle={mapStyle}
          interactive={false}
          attributionControl={false}
          style={{ width: '100%', height: '100%' }}
        >
          <Source
            id="login-trails"
            type="geojson"
            data={LOGIN_CONVERGING_TRAILS}
          >
            <Layer {...CYAN_TRAIL_OUTER_LAYER} />
            <Layer {...CYAN_TRAIL_INNER_LAYER} />
          </Source>

          <Marker
            longitude={SHOWCASE_LONGITUDE}
            latitude={SHOWCASE_LATITUDE}
            anchor="center"
          >
            <div className="relative flex items-center justify-center">
              <span className="animate-radar-ring absolute h-40 w-40 rounded-full border border-emerald-500/25 bg-emerald-500/5" />
              <span className="absolute h-28 w-28 rounded-full border border-emerald-500/35 bg-emerald-500/10" />
              <span className="absolute h-16 w-16 rounded-full border border-emerald-400/50 bg-emerald-500/15" />
              <svg
                width="36"
                height="46"
                viewBox="0 0 36 46"
                fill="none"
                className="relative -mt-4 drop-shadow-[0_0_16px_rgba(16,185,129,0.9)]"
              >
                <path
                  d="M18 2C9.716 2 3 8.716 3 17C3 28.25 18 44 18 44C18 44 33 28.25 33 17C33 8.716 26.284 2 18 2Z"
                  fill="#10b981"
                />
                <circle cx="18" cy="17" r="5.5" fill="#064e3b" />
              </svg>
            </div>
          </Marker>
        </Map>

        <div className="pointer-events-none absolute inset-x-0 bottom-6 hidden justify-center lg:flex">
          <div className="font-mono-tabular rounded-lg border border-zinc-800/90 bg-[#0d1117]/85 px-4 py-2 text-xs tracking-widest text-zinc-300 backdrop-blur-md">
            37.7749° N, 122.4194° W &bull; LIVE TELEMETRY
          </div>
        </div>
      </div>
    </div>
  );
}
