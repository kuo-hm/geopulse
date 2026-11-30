'use client';

import { Globe, Layers } from 'lucide-react';
import type { MapLayerMode, MarkerStyleMode } from '@/lib/api';

const MAP_LAYER_OPTIONS: readonly MapLayerMode[] = [
  'dark',
  'satellite',
  'hybrid',
];

const MARKER_STYLE_OPTIONS: ReadonlyArray<
  readonly [MarkerStyleMode, string]
> = [
  ['auto-3d', 'Auto 3D'],
  ['motorcycle', 'Moto 3D'],
  ['car', 'Car 3D'],
  ['truck', 'Truck 3D'],
  ['arrow', 'Arrow'],
];

interface MapStyleSwitcherProps {
  mapLayer: MapLayerMode;
  markerStyle: MarkerStyleMode;
  onSelectMapLayer: (layer: MapLayerMode) => void;
  onSelectMarkerStyle: (style: MarkerStyleMode) => void;
}

export function MapStyleSwitcher({
  mapLayer,
  markerStyle,
  onSelectMapLayer,
  onSelectMarkerStyle,
}: MapStyleSwitcherProps) {
  return (
    <div className="pointer-events-auto absolute bottom-16 left-3 z-20 flex flex-wrap items-center gap-2 sm:bottom-16 sm:left-5">
      <div className="flex items-center gap-1 rounded-xl border border-zinc-800/85 bg-[#11151b]/90 p-1 shadow-xl backdrop-blur-xl">
        <Globe className="ml-1.5 h-3.5 w-3.5 text-cyan-400" />
        {MAP_LAYER_OPTIONS.map((layerMode) => (
          <button
            key={layerMode}
            type="button"
            onClick={() => onSelectMapLayer(layerMode)}
            className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-medium capitalize transition ${
              mapLayer === layerMode
                ? 'border border-cyan-400/40 bg-cyan-500/20 text-cyan-200'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {layerMode}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1 rounded-xl border border-zinc-800/85 bg-[#11151b]/90 p-1 shadow-xl backdrop-blur-xl">
        <Layers className="ml-1.5 h-3.5 w-3.5 text-emerald-400" />
        {MARKER_STYLE_OPTIONS.map(([styleMode, label]) => (
          <button
            key={styleMode}
            type="button"
            onClick={() => onSelectMarkerStyle(styleMode)}
            className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-medium transition ${
              markerStyle === styleMode
                ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
