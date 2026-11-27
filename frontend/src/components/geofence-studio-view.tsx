'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Map, {
  Layer,
  Marker,
  Source,
  type MapLayerMouseEvent,
  type MapRef,
} from 'react-map-gl/maplibre';
import type { StyleSpecification } from 'maplibre-gl';
import * as turf from '@turf/turf';
import {
  Bell,
  Circle as CircleIcon,
  Crosshair,
  Move,
  Pencil,
  Pentagon,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { PulseWaveLogo } from '@/components/brand-logo';
import { TacticalMapControls } from '@/components/tactical-map-controls';
import { api } from '@/lib/api';
import { buildTacticalMapStyle, FALLBACK_DARK_STYLE } from '@/lib/map-style';
import {
  DEFAULT_LAT,
  DEFAULT_LNG,
  useTelemetryStore,
  type GeofenceZone,
} from '@/store/use-telemetry-store';

type DrawMode = 'polygon' | 'circle' | null;

function stripClosingVertex(coords: [number, number][]): [number, number][] {
  if (coords.length >= 4) {
    const first = coords[0];
    const last = coords[coords.length - 1];
    if (first[0] === last[0] && first[1] === last[1]) {
      return coords.slice(0, -1);
    }
  }
  return coords;
}

function getGeofenceCenter(gf: GeofenceZone): [number, number] {
  if (gf.type === 'circle') {
    return gf.center ?? [DEFAULT_LNG, DEFAULT_LAT];
  }
  const pts = gf.coordinates ?? [];
  if (pts.length < 3) return [DEFAULT_LNG, DEFAULT_LAT];
  return turf.centroid(turf.polygon([[...pts, pts[0]]])).geometry.coordinates as [
    number,
    number,
  ];
}

export function GeofenceStudioView() {
  const { geofences, addGeofence, updateGeofence, removeGeofence } = useTelemetryStore();
  const mapRef = useRef<MapRef | null>(null);
  const lastClickRef = useRef<{ ts: number; lng: number; lat: number } | null>(null);

  const [mapStyle, setMapStyle] = useState<StyleSpecification>(FALLBACK_DARK_STYLE);
  const [studioOpen, setStudioOpen] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [drawMode, setDrawMode] = useState<DrawMode>('polygon');
  const [isShapeLocked, setIsShapeLocked] = useState(false);

  const [draftName, setDraftName] = useState('');
  const [draftPolygonPts, setDraftPolygonPts] = useState<[number, number][]>([]);
  const [draftCircleCenter, setDraftCircleCenter] = useState<[number, number] | null>(null);
  const [draftCircleRadiusM, setDraftCircleRadiusM] = useState(250);
  const [hoverCoord, setHoverCoord] = useState<[number, number] | null>(null);

  const [alertOnEnter, setAlertOnEnter] = useState(true);
  const [alertOnExit, setAlertOnExit] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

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
            coordinates: gf.polygonCoords ? stripClosingVertex(gf.polygonCoords) : undefined,
            center:
              gf.centerLon != null && gf.centerLat != null
                ? [gf.centerLon, gf.centerLat]
                : undefined,
            radiusMeters: gf.radiusM ?? undefined,
            alertOnEnter: gf.alertOnEnter,
            alertOnExit: gf.alertOnExit,
          });
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [addGeofence, geofences]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2600);
  };

  const resetDraft = (nextMode: DrawMode = null) => {
    setEditingId(null);
    setDrawMode(nextMode);
    setIsShapeLocked(false);
    setDraftName('');
    setDraftPolygonPts([]);
    setDraftCircleCenter(null);
    setDraftCircleRadiusM(250);
    setHoverCoord(null);
    setAlertOnEnter(true);
    setAlertOnExit(true);
  };

  const startNewShape = (mode: 'polygon' | 'circle') => {
    if (editingId === null && drawMode === mode && !isShapeLocked) {
      resetDraft(null);
      return;
    }
    resetDraft(mode);
  };

  const startEditGeofence = (gf: GeofenceZone) => {
    setStudioOpen(true);
    setEditingId(gf.id);
    setDrawMode(gf.type);
    setIsShapeLocked(true);
    setDraftName(gf.name);
    setAlertOnEnter(gf.alertOnEnter ?? true);
    setAlertOnExit(gf.alertOnExit);
    setHoverCoord(null);

    if (gf.type === 'polygon') {
      setDraftPolygonPts(stripClosingVertex(gf.coordinates ?? []));
      setDraftCircleCenter(null);
    } else {
      setDraftPolygonPts([]);
      setDraftCircleCenter(gf.center ?? [DEFAULT_LNG, DEFAULT_LAT]);
      setDraftCircleRadiusM(gf.radiusMeters ?? 300);
    }

    const center = getGeofenceCenter(gf);
    mapRef.current?.flyTo({ center, zoom: 15, duration: 550 });
  };

  const handleDeleteGeofence = async (gf: GeofenceZone) => {
    removeGeofence(gf.id);
    if (editingId === gf.id) {
      resetDraft(null);
    }
    const numId = Number(gf.id);
    if (Number.isInteger(numId) && numId > 0) {
      try {
        await api.deleteGeofence(numId);
      } catch {
        // Removed locally in offline showcase mode
      }
    }
    showNotice(`Deleted "${gf.name}"`);
  };

  const handleMapClick = (e: MapLayerMouseEvent) => {
    if (!drawMode || isShapeLocked) return;

    const lng = e.lngLat.lng;
    const lat = e.lngLat.lat;
    const now = Date.now();

    if (drawMode === 'polygon') {
      const prev = lastClickRef.current;
      const isDoubleClickTail =
        prev &&
        now - prev.ts < 280 &&
        Math.abs(lng - prev.lng) < 0.00005 &&
        Math.abs(lat - prev.lat) < 0.00005;
      lastClickRef.current = { ts: now, lng, lat };
      if (isDoubleClickTail) return;

      setDraftPolygonPts((pts) => [...pts, [lng, lat]]);
    } else if (drawMode === 'circle') {
      if (!draftCircleCenter) {
        setDraftCircleCenter([lng, lat]);
        setDraftCircleRadiusM(250);
      }
    }
  };

  const handleMapMouseMove = (e: MapLayerMouseEvent) => {
    if (!drawMode || isShapeLocked) return;
    const pt: [number, number] = [e.lngLat.lng, e.lngLat.lat];

    if (drawMode === 'polygon' && draftPolygonPts.length > 0) {
      setHoverCoord(pt);
    } else if (drawMode === 'circle' && draftCircleCenter) {
      const distMeters = Math.max(
        25,
        Math.round(turf.distance(draftCircleCenter, pt, { units: 'kilometers' }) * 1000),
      );
      setDraftCircleRadiusM(distMeters);
    }
  };

  const handleMapDblClick = (e: MapLayerMouseEvent) => {
    if (!drawMode || isShapeLocked) return;
    e.preventDefault();

    if (drawMode === 'polygon') {
      if (draftPolygonPts.length >= 3) {
        setIsShapeLocked(true);
        setHoverCoord(null);
      } else {
        showNotice('Click at least 3 points before double-clicking');
      }
    } else if (drawMode === 'circle' && draftCircleCenter) {
      const distMeters = Math.max(
        25,
        Math.round(
          turf.distance(draftCircleCenter, [e.lngLat.lng, e.lngLat.lat], {
            units: 'kilometers',
          }) * 1000,
        ),
      );
      setDraftCircleRadiusM(distMeters);
      setIsShapeLocked(true);
    }
  };

  const handleSaveOrUpdate = async () => {
    if (!drawMode) {
      showNotice('Select Polygon or Circle first');
      return;
    }

    if (drawMode === 'polygon' && draftPolygonPts.length < 3) {
      showNotice('Click at least 3 points for a polygon');
      return;
    }

    if (drawMode === 'circle' && !draftCircleCenter) {
      showNotice('Click on the map to place the circle center');
      return;
    }

    const finalName =
      draftName.trim() ||
      (drawMode === 'polygon'
        ? `Zone ${geofences.length + 1}`
        : `Perimeter ${geofences.length + 1}`);

    if (editingId) {
      const patch: Partial<GeofenceZone> =
        drawMode === 'polygon'
          ? {
              name: finalName,
              coordinates: draftPolygonPts,
              alertOnEnter,
              alertOnExit,
            }
          : {
              name: finalName,
              center: draftCircleCenter!,
              radiusMeters: draftCircleRadiusM,
              alertOnEnter,
              alertOnExit,
            };

      updateGeofence(editingId, patch);
      const numId = Number(editingId);
      if (Number.isInteger(numId) && numId > 0) {
        try {
          await api.updateGeofence(
            numId,
            drawMode === 'polygon'
              ? {
                  name: finalName,
                  polygonCoords: draftPolygonPts,
                  alertOnEnter,
                  alertOnExit,
                }
              : {
                  name: finalName,
                  centerLat: draftCircleCenter![1],
                  centerLon: draftCircleCenter![0],
                  radiusM: draftCircleRadiusM,
                  alertOnEnter,
                  alertOnExit,
                },
          );
        } catch {
          // Updated locally in showcase mode
        }
      }
      resetDraft(null);
      showNotice(`Updated "${finalName}"`);
      return;
    }

    const tempId = `gf-${Date.now()}`;
    const created: GeofenceZone =
      drawMode === 'polygon'
        ? {
            id: tempId,
            name: finalName,
            type: 'polygon',
            color: 'emerald',
            coordinates: draftPolygonPts,
            alertOnEnter,
            alertOnExit,
          }
        : {
            id: tempId,
            name: finalName,
            type: 'circle',
            color: 'cyan',
            center: draftCircleCenter!,
            radiusMeters: draftCircleRadiusM,
            alertOnEnter,
            alertOnExit,
          };

    addGeofence(created);
    try {
      const saved =
        created.type === 'polygon' && created.coordinates
          ? await api.createGeofence({
              name: created.name,
              fenceType: 'polygon',
              polygonCoords: created.coordinates,
              alertOnEnter,
              alertOnExit,
            })
          : await api.createGeofence({
              name: created.name,
              fenceType: 'circle',
              centerLat: created.center![1],
              centerLon: created.center![0],
              radiusM: created.radiusMeters ?? 250,
              alertOnEnter,
              alertOnExit,
            });
      if (saved?.id) {
        updateGeofence(tempId, { id: String(saved.id) });
      }
    } catch {
      // Saved locally in showcase mode
    }

    resetDraft(null);
    showNotice(`Saved "${finalName}"`);
  };

  // Existing geofences GeoJSON (exclude the one currently being edited so draft replaces it live)
  const geofencesGeoJson: GeoJSON.FeatureCollection = useMemo(() => {
    const features: GeoJSON.Feature[] = geofences
      .filter((gf) => gf.id !== editingId)
      .map((gf) => {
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
          gf.center ?? [DEFAULT_LNG, DEFAULT_LAT],
          (gf.radiusMeters ?? 340) / 1000,
          { steps: 64, units: 'kilometers' },
        );
        circleFeature.properties = {
          fillColor: gf.color === 'emerald' ? '#10b981' : '#22d3ee',
          strokeColor: gf.color === 'emerald' ? '#34d399' : '#67e8f9',
        };
        return circleFeature;
      });
    return { type: 'FeatureCollection', features };
  }, [geofences, editingId]);

  // Active draft GeoJSON (polygon preview + rubber-band, or circle preview)
  const draftGeoJson: GeoJSON.FeatureCollection = useMemo(() => {
    const features: GeoJSON.Feature[] = [];

    if (drawMode === 'polygon') {
      const previewPts =
        !isShapeLocked && hoverCoord && draftPolygonPts.length > 0
          ? [...draftPolygonPts, hoverCoord]
          : draftPolygonPts;

      if (previewPts.length >= 3) {
        features.push({
          type: 'Feature',
          properties: { kind: 'polygon' },
          geometry: {
            type: 'Polygon',
            coordinates: [[...previewPts, previewPts[0]]],
          },
        });
      } else if (previewPts.length === 2) {
        features.push({
          type: 'Feature',
          properties: { kind: 'line' },
          geometry: {
            type: 'LineString',
            coordinates: previewPts,
          },
        });
      }
    }

    if (drawMode === 'circle' && draftCircleCenter) {
      const c = turf.circle(draftCircleCenter, draftCircleRadiusM / 1000, {
        steps: 64,
        units: 'kilometers',
      });
      c.properties = { kind: 'circle' };
      features.push(c);
    }

    return { type: 'FeatureCollection', features };
  }, [drawMode, draftPolygonPts, hoverCoord, isShapeLocked, draftCircleCenter, draftCircleRadiusM]);

  const draftPolygonCentroid = useMemo<[number, number] | null>(() => {
    if (drawMode !== 'polygon' || draftPolygonPts.length < 3) return null;
    return turf.centroid(turf.polygon([[...draftPolygonPts, draftPolygonPts[0]]]))
      .geometry.coordinates as [number, number];
  }, [drawMode, draftPolygonPts]);

  const draftCircleRimHandle = useMemo<[number, number] | null>(() => {
    if (drawMode !== 'circle' || !draftCircleCenter || !isShapeLocked) return null;
    return turf.destination(draftCircleCenter, draftCircleRadiusM / 1000, 90, {
      units: 'kilometers',
    }).geometry.coordinates as [number, number];
  }, [drawMode, draftCircleCenter, draftCircleRadiusM, isShapeLocked]);

  const isActivelyDrawing = Boolean(drawMode && !isShapeLocked);

  const instructionText = useMemo(() => {
    if (!drawMode) {
      return 'Pick Polygon or Circle to draw, or click Edit on any geofence below.';
    }
    if (drawMode === 'circle') {
      if (!draftCircleCenter) return 'Click once on the map to set the circle center.';
      if (!isShapeLocked) {
        return `Move mouse to size radius (${draftCircleRadiusM} m), then double-click to lock.`;
      }
      return 'Drag the center handle to move the circle, or drag the rim handle to resize.';
    }
    if (!isShapeLocked) {
      return `Click to add vertices (${draftPolygonPts.length} placed). Double-click to finish.`;
    }
    return 'Drag any vertex dot to reshape, or drag the center handle to move the polygon.';
  }, [drawMode, draftCircleCenter, draftCircleRadiusM, draftPolygonPts.length, isShapeLocked]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b0f]">
      {/* Full-Viewport Dark Vector Map */}
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: DEFAULT_LNG,
          latitude: DEFAULT_LAT,
          zoom: 14.3,
        }}
        mapStyle={mapStyle}
        doubleClickZoom={!isActivelyDrawing}
        onClick={handleMapClick}
        onMouseMove={handleMapMouseMove}
        onDblClick={handleMapDblClick}
        cursor={isActivelyDrawing ? 'crosshair' : 'grab'}
        attributionControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        {/* Saved Geofences */}
        <Source id="geofences-src" type="geojson" data={geofencesGeoJson}>
          <Layer
            id="geofences-fill"
            type="fill"
            paint={{
              'fill-color': ['get', 'fillColor'],
              'fill-opacity': 0.22,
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

        {/* Active Draft / Edited Geofence */}
        <Source id="draft-geofence-src" type="geojson" data={draftGeoJson}>
          <Layer
            id="draft-geofence-fill"
            type="fill"
            filter={['!=', ['get', 'kind'], 'line']}
            paint={{
              'fill-color': drawMode === 'circle' ? '#22d3ee' : '#10b981',
              'fill-opacity': 0.3,
            }}
          />
          <Layer
            id="draft-geofence-line"
            type="line"
            paint={{
              'line-color': drawMode === 'circle' ? '#67e8f9' : '#34d399',
              'line-width': 2.6,
              'line-dasharray': isShapeLocked ? [1, 0] : [2, 2],
            }}
          />
        </Source>

        {/* Saved Geofence Labels */}
        {geofences
          .filter((gf) => gf.id !== editingId)
          .map((gf) => {
            const center = getGeofenceCenter(gf);
            return (
              <Marker key={`${gf.id}-label`} longitude={center[0]} latitude={center[1]}>
                <button
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    startEditGeofence(gf);
                  }}
                  title="Click to edit geofence"
                  className="cursor-pointer rounded-md border border-zinc-700/80 bg-[#0d1117]/90 px-2.5 py-1 text-[11px] font-medium text-zinc-100 shadow-lg backdrop-blur-md transition hover:border-cyan-400/60"
                >
                  {gf.name}
                </button>
              </Marker>
            );
          })}

        {/* Draft Polygon Vertex Handles (draggable once locked) */}
        {drawMode === 'polygon' &&
          draftPolygonPts.map((coord, idx) => (
            <Marker
              key={`draft-v-${idx}`}
              longitude={coord[0]}
              latitude={coord[1]}
              anchor="center"
              draggable={isShapeLocked}
              onDrag={(ev) => {
                const nextPt: [number, number] = [ev.lngLat.lng, ev.lngLat.lat];
                setDraftPolygonPts((pts) => pts.map((p, i) => (i === idx ? nextPt : p)));
              }}
            >
              <span
                title={isShapeLocked ? 'Drag vertex to reshape' : undefined}
                className={`block rounded-full border-2 border-white bg-emerald-400 shadow-[0_0_10px_#10b981] ${
                  isShapeLocked ? 'h-3.5 w-3.5 cursor-move' : 'h-2.5 w-2.5'
                }`}
              />
            </Marker>
          ))}

        {/* Whole-Polygon Move Handle (Centroid) */}
        {drawMode === 'polygon' && isShapeLocked && draftPolygonCentroid && (
          <Marker
            longitude={draftPolygonCentroid[0]}
            latitude={draftPolygonCentroid[1]}
            anchor="center"
            draggable
            onDrag={(ev) => {
              const dLng = ev.lngLat.lng - draftPolygonCentroid[0];
              const dLat = ev.lngLat.lat - draftPolygonCentroid[1];
              setDraftPolygonPts((pts) => pts.map(([x, y]) => [x + dLng, y + dLat]));
            }}
          >
            <div
              title="Drag to move entire polygon"
              className="flex h-7 w-7 cursor-grab items-center justify-center rounded-full border border-emerald-300 bg-[#0d1117]/95 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.55)] active:cursor-grabbing"
            >
              <Move className="h-3.5 w-3.5" />
            </div>
          </Marker>
        )}

        {/* Circle Center Handle (draggable once locked to move whole circle) */}
        {drawMode === 'circle' && draftCircleCenter && (
          <Marker
            longitude={draftCircleCenter[0]}
            latitude={draftCircleCenter[1]}
            anchor="center"
            draggable={isShapeLocked}
            onDrag={(ev) => {
              setDraftCircleCenter([ev.lngLat.lng, ev.lngLat.lat]);
            }}
          >
            <div
              title={isShapeLocked ? 'Drag to move circle' : undefined}
              className={`flex items-center justify-center rounded-full border border-cyan-300 bg-[#0d1117]/95 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.6)] ${
                isShapeLocked ? 'h-7 w-7 cursor-grab active:cursor-grabbing' : 'h-3 w-3 bg-cyan-400'
              }`}
            >
              {isShapeLocked && <Move className="h-3.5 w-3.5" />}
            </div>
          </Marker>
        )}

        {/* Circle Radius Rim Handle (draggable once locked to resize radius) */}
        {drawMode === 'circle' && isShapeLocked && draftCircleCenter && draftCircleRimHandle && (
          <Marker
            longitude={draftCircleRimHandle[0]}
            latitude={draftCircleRimHandle[1]}
            anchor="center"
            draggable
            onDrag={(ev) => {
              const nextRadius = Math.max(
                25,
                Math.round(
                  turf.distance(draftCircleCenter, [ev.lngLat.lng, ev.lngLat.lat], {
                    units: 'kilometers',
                  }) * 1000,
                ),
              );
              setDraftCircleRadiusM(nextRadius);
            }}
          >
            <div
              title={`Drag to resize radius (${draftCircleRadiusM} m)`}
              className="flex h-6 w-6 cursor-ew-resize items-center justify-center rounded-full border-2 border-white bg-cyan-400 text-[#090b0f] shadow-[0_0_14px_#22d3ee]"
            />
          </Marker>
        )}

        <TacticalMapControls
          targetLng={DEFAULT_LNG}
          targetLat={DEFAULT_LAT}
          defaultZoom={14.3}
          className="bottom-4 left-3 sm:bottom-5 sm:left-5"
        />
      </Map>

      {/* Top Navigation Header Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 p-3 sm:p-4">
        <div className="pointer-events-auto mx-auto flex max-w-[1440px] items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-[#0d1117]/82 px-3 py-2.5 shadow-2xl backdrop-blur-xl sm:px-5">
          <div className="flex items-center gap-2.5">
            <PulseWaveLogo size={26} />
            <span className="text-base font-semibold tracking-tight text-white sm:text-lg">
              GeoPulse
            </span>
          </div>

          <nav className="hidden items-center gap-1.5 md:flex">
            <Link
              href="/dashboard"
              className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800/60 hover:text-zinc-100"
            >
              Live Map
            </Link>
            <Link
              href="/dashboard/playback"
              className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800/60 hover:text-zinc-100"
            >
              Playback
            </Link>
            <Link
              href="/dashboard/geofences"
              className="rounded-lg border border-cyan-400/70 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-medium text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.2)]"
            >
              Geofences
            </Link>
            <Link
              href="/dashboard/reports"
              className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800/60 hover:text-zinc-100"
            >
              Reports
            </Link>
          </nav>

          <button
            type="button"
            onClick={() => setStudioOpen((v) => !v)}
            className="cursor-pointer rounded-lg border border-zinc-700/80 bg-zinc-900/80 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-600"
          >
            {studioOpen ? 'Hide Studio' : 'Open Studio'}
          </button>
        </div>

        {/* Mobile Quick Nav Pills */}
        <div className="pointer-events-auto mt-2 flex items-center justify-center gap-1.5 md:hidden">
          <Link
            href="/dashboard"
            className="rounded-md border border-zinc-800 bg-[#0d1117]/85 px-2.5 py-1 text-[11px] text-zinc-300 backdrop-blur-md"
          >
            Live Map
          </Link>
          <Link
            href="/dashboard/playback"
            className="rounded-md border border-zinc-800 bg-[#0d1117]/85 px-2.5 py-1 text-[11px] text-zinc-300 backdrop-blur-md"
          >
            Playback
          </Link>
          <Link
            href="/dashboard/geofences"
            className="rounded-md border border-cyan-400/60 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-medium text-cyan-200 backdrop-blur-md"
          >
            Geofences
          </Link>
          <Link
            href="/dashboard/reports"
            className="rounded-md border border-zinc-800 bg-[#0d1117]/85 px-2.5 py-1 text-[11px] text-zinc-300 backdrop-blur-md"
          >
            Reports
          </Link>
        </div>
      </header>

      {/* Geofence Studio & List Panel */}
      {studioOpen && (
        <aside className="absolute right-3 top-28 z-20 flex max-h-[calc(100vh-128px)] w-[calc(100vw-24px)] max-w-[336px] flex-col rounded-2xl border border-zinc-800/85 bg-[#11151b]/92 p-4 shadow-2xl backdrop-blur-xl sm:right-5 sm:top-20 sm:max-h-[calc(100vh-100px)]">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              {editingId ? 'Edit Geofence' : 'Geofence Studio'}
            </h2>
            <button
              type="button"
              onClick={() => setStudioOpen(false)}
              className="cursor-pointer text-zinc-400 hover:text-white"
              aria-label="Close Geofence Studio"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Draw Mode Buttons */}
          {!editingId && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => startNewShape('polygon')}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-medium transition ${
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
                onClick={() => startNewShape('circle')}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-medium transition ${
                  drawMode === 'circle'
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                    : 'border-zinc-800 bg-[#171c24] text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <CircleIcon className="h-4 w-4 text-cyan-400" />
                Circle
              </button>
            </div>
          )}

          {/* Contextual Drawing / Dragging Hint */}
          <p className="mt-2.5 rounded-lg border border-zinc-800/80 bg-[#0c1016]/80 px-2.5 py-2 text-[11px] leading-relaxed text-zinc-300">
            {instructionText}
          </p>

          {/* Name & Alert Controls */}
          {drawMode && (
            <div className="mt-3 space-y-2.5">
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder={
                  drawMode === 'polygon'
                    ? `Zone ${geofences.length + 1}`
                    : `Perimeter ${geofences.length + 1}`
                }
                className="w-full rounded-lg border border-zinc-700/80 bg-[#161b23] px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
              />

              <div className="flex items-center justify-between gap-2 text-xs text-zinc-300">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={alertOnEnter}
                    onChange={(e) => setAlertOnEnter(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Alert Enter</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={alertOnExit}
                    onChange={(e) => setAlertOnExit(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  <Bell className="h-3 w-3 text-zinc-400" />
                  <span>Alert Exit</span>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveOrUpdate}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#10b981] py-2 text-xs font-semibold text-white shadow-[0_0_18px_rgba(16,185,129,0.28)] transition hover:bg-[#059669]"
                >
                  <Save className="h-3.5 w-3.5" />
                  {editingId ? 'Update Geofence' : 'Save Geofence'}
                </button>
                <button
                  type="button"
                  onClick={() => resetDraft(null)}
                  className="cursor-pointer rounded-xl border border-zinc-700 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {notice && <p className="mt-2 text-[11px] font-medium text-emerald-300">{notice}</p>}

          {/* Created Geofences List */}
          <div className="mt-4 flex min-h-0 flex-1 flex-col border-t border-zinc-800/80 pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                Created Geofences ({geofences.length})
              </span>
            </div>

            <div className="space-y-2 overflow-y-auto pr-0.5">
              {geofences.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-800 p-4 text-center text-xs text-zinc-500">
                  No geofences yet. Choose Polygon or Circle above to create one.
                </div>
              ) : (
                geofences.map((gf) => {
                  const isEditing = editingId === gf.id;
                  return (
                    <div
                      key={gf.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                        isEditing
                          ? 'border-cyan-400/60 bg-cyan-500/10'
                          : 'border-zinc-800/85 bg-[#151a22]/85 hover:border-zinc-700'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              gf.type === 'polygon' ? 'bg-emerald-400' : 'bg-cyan-400'
                            }`}
                          />
                          <span className="truncate text-xs font-medium text-white">
                            {gf.name}
                          </span>
                        </div>
                        <div className="font-mono-tabular mt-0.5 text-[10px] text-zinc-400">
                          {gf.type === 'polygon'
                            ? `Polygon · ${gf.coordinates?.length ?? 0} pts`
                            : `Circle · ${gf.radiusMeters ?? 300} m`}
                          {gf.alertOnExit ? ' · Exit' : ''}
                          {gf.alertOnEnter ? ' · Enter' : ''}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            mapRef.current?.flyTo({
                              center: getGeofenceCenter(gf),
                              zoom: 15,
                              duration: 550,
                            });
                          }}
                          title="Focus on map"
                          aria-label={`Focus ${gf.name}`}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
                        >
                          <Crosshair className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditGeofence(gf)}
                          title="Update geofence"
                          aria-label={`Update ${gf.name}`}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-800 hover:text-cyan-300"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGeofence(gf)}
                          title="Delete geofence"
                          aria-label={`Delete ${gf.name}`}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition hover:bg-rose-500/15 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
