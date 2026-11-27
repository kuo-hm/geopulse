import type {
  LayerSpecification,
  LineLayerSpecification,
  StyleSpecification,
} from 'maplibre-gl';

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
  'https://basemaps.cartocdn.com/gl/dark-matter-nolabels-gl-style/style.json';

const OPENFREEMAP_DARK_URL = 'https://tiles.openfreemap.org/styles/dark';

/**
 * Fetches and transforms a free vector tile style into GeoPulse's
 * Tactical Telemetry Dark palette (#06080b water, #0b0e12 land, #1c222b roads)
 * and optionally injects 3D extruded city blocks.
 */
export async function buildTacticalMapStyle(options: {
  enable3dBuildings?: boolean;
}): Promise<StyleSpecification> {
  const urls = options.enable3dBuildings
    ? [OPENFREEMAP_DARK_URL, CARTO_DARK_MATTER_URL]
    : [CARTO_DARK_MATTER_URL, OPENFREEMAP_DARK_URL];

  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: 'force-cache' });
      if (!res.ok) continue;
      const style = (await res.json()) as StyleSpecification;

      const transformedLayers: LayerSpecification[] = style.layers.map((layer) => {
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
              'line-color': layer.id.includes('motorway') ? '#262f3d' : '#1b222c',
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
        return layer;
      });

      if (options.enable3dBuildings) {
        const vectorSourceKey = Object.keys(style.sources).find(
          (k) => style.sources[k]?.type === 'vector',
        );
        if (vectorSourceKey && !transformedLayers.some((l) => l.type === 'fill-extrusion')) {
          transformedLayers.push({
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
          });
        }
      }

      return {
        ...style,
        layers: transformedLayers,
      };
    } catch {
      // Try next tile style source
    }
  }

  return FALLBACK_DARK_STYLE;
}

/**
 * Procedural 3D city blocks around downtown San Francisco (used as an instant
 * architectural backdrop layer so 3D extruded blocks always render crisply).
 */
export function getProcedural3DBlocksGeoJson(): GeoJSON.FeatureCollection {
  const blocks: GeoJSON.Feature[] = [];
  const baseLng = -122.4235;
  const baseLat = 37.7715;
  const cols = 7;
  const rows = 6;
  const stepLng = 0.00145;
  const stepLat = 0.00112;
  const padLng = 0.00024;
  const padLat = 0.00018;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = baseLng + c * stepLng + padLng;
      const x1 = baseLng + (c + 1) * stepLng - padLng;
      const y0 = baseLat + r * stepLat + padLat;
      const y1 = baseLat + (r + 1) * stepLat - padLat;
      const height = 16 + ((r * 13 + c * 29) % 42);
      blocks.push({
        type: 'Feature',
        properties: { height },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [x0, y0],
              [x1, y0],
              [x1, y1],
              [x0, y1],
              [x0, y0],
            ],
          ],
        },
      });
    }
  }

  return { type: 'FeatureCollection', features: blocks };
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
