import type {
  LayerSpecification,
  LineLayerSpecification,
  StyleSpecification,
} from 'maplibre-gl';
import maplibregl from 'maplibre-gl';
import type { MapLayerMode } from '@/lib/api/types';

export type { MapLayerMode };

const RTL_TEXT_PLUGIN_URL =
  'https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.3.0/dist/mapbox-gl-rtl-text.js';

export function ensureRtlTextPlugin(): void {
  if (typeof window === 'undefined') return;
  try {
    if (maplibregl.getRTLTextPluginStatus() === 'unavailable') {
      void maplibregl.setRTLTextPlugin(RTL_TEXT_PLUGIN_URL, false).catch(() => {
        // Ignore duplicate or offline plugin registration errors
      });
    }
  } catch {
    // Ignore if plugin was already initialized
  }
}

ensureRtlTextPlugin();

export const FALLBACK_DARK_STYLE: StyleSpecification = {
  version: 8,
  name: 'GeoPulse Tactical Obsidian Fallback',
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#090b0f' },
    },
  ],
};

const CARTO_DARK_MATTER_URL =
  'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

const OPENFREEMAP_DARK_URL = 'https://tiles.openfreemap.org/styles/dark';

/**
 * Fetches and transforms a free vector tile style into GeoPulse's
 * Tactical Telemetry Dark palette (#06080b water, #0b0e12 land, #1c222b roads)
 * with crisp high-contrast labels and optional 3D extruded buildings.
 */
export async function buildTacticalMapStyle(options: {
  enable3dBuildings?: boolean;
}): Promise<StyleSpecification> {
  ensureRtlTextPlugin();
  const styleUrls = [OPENFREEMAP_DARK_URL, CARTO_DARK_MATTER_URL];

  for (const styleUrl of styleUrls) {
    try {
      const response = await fetch(styleUrl, { cache: 'force-cache' });
      if (!response.ok) continue;
      const baseStyle = (await response.json()) as StyleSpecification;

      const transformedLayers: LayerSpecification[] = baseStyle.layers.map(
        (layer) => {
          if (layer.type === 'background') {
            return {
              ...layer,
              paint: { ...layer.paint, 'background-color': '#0b0e12' },
            } as LayerSpecification;
          }
          if (layer.id.includes('water') && layer.type === 'fill') {
            return {
              ...layer,
              paint: { ...layer.paint, 'fill-color': '#06080b' },
            } as LayerSpecification;
          }
          if (
            (layer.id.includes('road') ||
              layer.id.includes('highway') ||
              layer.id.includes('street') ||
              layer.id.includes('transportation')) &&
            layer.type === 'line'
          ) {
            return {
              ...layer,
              paint: {
                ...layer.paint,
                'line-color': layer.id.includes('motorway')
                  ? '#262f3d'
                  : '#1b222c',
              },
            } as LayerSpecification;
          }
          if (layer.id.includes('building') && layer.type === 'fill') {
            return {
              ...layer,
              paint: {
                ...layer.paint,
                'fill-color': '#12161e',
                'fill-outline-color': '#1e2633',
              },
            } as LayerSpecification;
          }
          if (layer.type === 'symbol') {
            const isPlaceLabel =
              layer.id.includes('place') ||
              layer.id.includes('city') ||
              layer.id.includes('town') ||
              layer.id.includes('village');

            if (isPlaceLabel) {
              const isMajorPlace =
                layer.id.includes('city') || layer.id.includes('country');
              let nextTextSize = layer.layout?.['text-size'];
              if (layer.id === 'place_city_large') {
                nextTextSize = 16;
              } else if (layer.id === 'place_city') {
                nextTextSize = 14;
              } else if (layer.id === 'place_town') {
                nextTextSize = 13;
              } else if (
                layer.id === 'place_village' ||
                layer.id === 'place_suburb' ||
                layer.id === 'place_other' ||
                layer.id === 'place_state'
              ) {
                nextTextSize = 12;
              }

              return {
                ...layer,
                layout: {
                  ...layer.layout,
                  ...(nextTextSize !== undefined
                    ? { 'text-size': nextTextSize }
                    : {}),
                },
                paint: {
                  ...layer.paint,
                  'text-color': isMajorPlace ? '#f8fafc' : '#e2e8f0',
                  'text-halo-color': '#05070a',
                  'text-halo-width': 2.2,
                  'text-halo-blur': 0.5,
                },
              } as LayerSpecification;
            }

            if (layer.id.includes('name') || layer.id.includes('label')) {
              return {
                ...layer,
                paint: {
                  ...layer.paint,
                  'text-color': '#a1a1aa',
                  'text-halo-color': '#05070a',
                  'text-halo-width': 1.6,
                  'text-halo-blur': 0.4,
                },
              } as LayerSpecification;
            }
          }
          return layer;
        },
      );

      if (options.enable3dBuildings) {
        const vectorSourceKey = Object.keys(baseStyle.sources).find(
          (sourceKey) => baseStyle.sources[sourceKey]?.type === 'vector',
        );
        const hasExtrusion = transformedLayers.some(
          (existingLayer) => existingLayer.type === 'fill-extrusion',
        );
        if (vectorSourceKey && !hasExtrusion) {
          const buildingExtrusionLayer: LayerSpecification = {
            id: 'geopulse-3d-buildings',
            type: 'fill-extrusion',
            source: vectorSourceKey,
            'source-layer': 'building',
            minzoom: 13.5,
            paint: {
              'fill-extrusion-color': '#151a23',
              'fill-extrusion-height': [
                'coalesce',
                ['get', 'render_height'],
                ['get', 'height'],
                18,
              ],
              'fill-extrusion-base': [
                'coalesce',
                ['get', 'render_min_height'],
                ['get', 'min_height'],
                0,
              ],
              'fill-extrusion-opacity': 0.9,
            },
          };
          const firstSymbolIndex = transformedLayers.findIndex(
            (existingLayer) => existingLayer.type === 'symbol',
          );
          if (firstSymbolIndex >= 0) {
            transformedLayers.splice(firstSymbolIndex, 0, buildingExtrusionLayer);
          } else {
            transformedLayers.push(buildingExtrusionLayer);
          }
        }
      }

      return {
        ...baseStyle,
        layers: transformedLayers,
      };
    } catch {
      // Try next tile style source
    }
  }

  return FALLBACK_DARK_STYLE;
}

export function buildSatelliteStyle(hybrid: boolean): StyleSpecification {
  const sources: StyleSpecification['sources'] = {
    'esri-satellite': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Esri World Imagery',
    },
  };

  const layers: LayerSpecification[] = [
    {
      id: 'esri-satellite-layer',
      type: 'raster',
      source: 'esri-satellite',
      minzoom: 0,
      maxzoom: 22,
    },
  ];

  if (hybrid) {
    sources['carto-labels'] = {
      type: 'raster',
      tiles: [
        'https://basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}.png',
      ],
      tileSize: 256,
      maxzoom: 19,
    };
    layers.push({
      id: 'carto-labels-layer',
      type: 'raster',
      source: 'carto-labels',
      minzoom: 0,
      maxzoom: 22,
    });
  }

  return {
    version: 8,
    name: hybrid ? 'GeoPulse Satellite Hybrid' : 'GeoPulse Satellite',
    sources,
    layers,
  };
}

export async function buildMapStyle(
  mode: MapLayerMode,
  options: { enable3dBuildings?: boolean } = {},
): Promise<StyleSpecification> {
  if (mode === 'satellite') return buildSatelliteStyle(false);
  if (mode === 'hybrid') return buildSatelliteStyle(true);
  return buildTacticalMapStyle(options);
}

export const CYAN_TRAIL_OUTER_LAYER: Omit<LineLayerSpecification, 'source'> = {
  id: 'cyan-trail-outer',
  type: 'line',
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: {
    'line-color': '#06b6d4',
    'line-width': 10,
    'line-blur': 7,
    'line-opacity': 0.75,
  },
};

export const CYAN_TRAIL_INNER_LAYER: Omit<LineLayerSpecification, 'source'> = {
  id: 'cyan-trail-inner',
  type: 'line',
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: {
    'line-color': '#67e8f9',
    'line-width': 3.2,
    'line-opacity': 0.98,
  },
};
