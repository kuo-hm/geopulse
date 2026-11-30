'use client';

import type { StyleSpecification } from 'maplibre-gl';
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Move } from 'lucide-react';
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre';
import { TacticalMapControls } from '@/components/map/tactical-map-controls';
import {
  DEFAULT_LATITUDE,
  DEFAULT_LONGITUDE,
  useCreateGeofenceMutation,
  useDeleteGeofenceMutation,
  useGeofencesQuery,
  useUpdateGeofenceMutation,
} from '@/lib/api';
import {
  buildTacticalMapStyle,
  FALLBACK_DARK_STYLE,
} from '@/lib/map/map-style';
import { useTelemetryStore } from '@/store/use-telemetry-store';
import { GeofenceStudioPanel } from './components/geofence-studio-panel';
import type { DrawMode, GeofenceViewModel } from './geofence-geometry';
import {
  buildDraftGeofenceGeoJson,
  buildSavedGeofencesGeoJson,
  computeCircleRimHandle,
  computeDistanceMeters,
  computePolygonCentroid,
  getDrawingInstructionText,
  getGeofenceCenter,
  mapApiGeofenceToViewModel,
  stripClosingVertex,
} from './geofence-geometry';

export function GeofenceStudioView() {
  const mapRef = useRef<MapRef | null>(null);
  const lastClickRef = useRef<{
    timestamp: number;
    lng: number;
    lat: number;
  } | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const devices = useTelemetryStore((state) => state.devices);
  const activeDeviceId = useTelemetryStore((state) => state.activeDeviceId);
  const activeDevice = useMemo(
    () =>
      devices.find((device) => device.id === activeDeviceId) ?? devices[0],
    [devices, activeDeviceId],
  );

  const { data: apiGeofences = [], isLoading: isGeofencesLoading } =
    useGeofencesQuery();
  const createGeofenceMutation = useCreateGeofenceMutation();
  const updateGeofenceMutation = useUpdateGeofenceMutation();
  const deleteGeofenceMutation = useDeleteGeofenceMutation();

  const geofences = useMemo(
    () => apiGeofences.map(mapApiGeofenceToViewModel),
    [apiGeofences],
  );

  const [mapStyle, setMapStyle] =
    useState<StyleSpecification>(FALLBACK_DARK_STYLE);
  const [isStudioOpen, setIsStudioOpen] = useState(true);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [drawMode, setDrawMode] = useState<DrawMode>('polygon');
  const [isShapeLocked, setIsShapeLocked] = useState(false);

  const [draftName, setDraftName] = useState('');
  const [draftPolygonVertices, setDraftPolygonVertices] = useState<
    [number, number][]
  >([]);
  const [draftCircleCenter, setDraftCircleCenter] = useState<
    [number, number] | null
  >(null);
  const [draftCircleRadiusMeters, setDraftCircleRadiusMeters] = useState(250);
  const [hoverCoordinate, setHoverCoordinate] = useState<
    [number, number] | null
  >(null);

  const [alertOnEnter, setAlertOnEnter] = useState(true);
  const [alertOnExit, setAlertOnExit] = useState(true);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    void buildTacticalMapStyle({ enable3dBuildings: false }).then((style) => {
      if (mounted) setMapStyle(style);
    });
    return () => {
      mounted = false;
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const showBanner = (kind: 'success' | 'error', text: string) => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
    setFeedbackBanner({ kind, text });
    noticeTimerRef.current = setTimeout(() => {
      setFeedbackBanner(null);
      noticeTimerRef.current = null;
    }, 3200);
  };

  const resetDraft = (nextMode: DrawMode = null) => {
    setEditingId(null);
    setDrawMode(nextMode);
    setIsShapeLocked(false);
    setDraftName('');
    setDraftPolygonVertices([]);
    setDraftCircleCenter(null);
    setDraftCircleRadiusMeters(250);
    setHoverCoordinate(null);
    setAlertOnEnter(true);
    setAlertOnExit(true);
  };

  const handleSelectShapeMode = (mode: 'polygon' | 'circle') => {
    if (editingId === null && drawMode === mode && !isShapeLocked) {
      resetDraft(null);
      return;
    }
    resetDraft(mode);
  };

  const handleStartEditGeofence = (geofence: GeofenceViewModel) => {
    setIsStudioOpen(true);
    setEditingId(geofence.id);
    setDrawMode(geofence.type);
    setIsShapeLocked(true);
    setDraftName(geofence.name);
    setAlertOnEnter(geofence.alertOnEnter);
    setAlertOnExit(geofence.alertOnExit);
    setHoverCoordinate(null);

    if (geofence.type === 'polygon') {
      setDraftPolygonVertices(stripClosingVertex(geofence.coordinates ?? []));
      setDraftCircleCenter(null);
    } else {
      setDraftPolygonVertices([]);
      setDraftCircleCenter(
        geofence.center ?? [DEFAULT_LONGITUDE, DEFAULT_LATITUDE],
      );
      setDraftCircleRadiusMeters(geofence.radiusMeters ?? 300);
    }

    mapRef.current?.flyTo({
      center: getGeofenceCenter(geofence),
      zoom: 15,
      duration: 550,
    });
  };

  const handleDeleteGeofence = async (geofence: GeofenceViewModel) => {
    try {
      await deleteGeofenceMutation.mutateAsync(geofence.id);
      if (editingId === geofence.id) {
        resetDraft(null);
      }
      showBanner('success', `Deleted "${geofence.name}"`);
    } catch (error) {
      showBanner(
        'error',
        error instanceof Error ? error.message : 'Failed to delete geofence',
      );
    }
  };

  const handleMapClick = (event: MapLayerMouseEvent) => {
    if (!drawMode || isShapeLocked) return;

    const lng = event.lngLat.lng;
    const lat = event.lngLat.lat;
    const now = Date.now();

    if (drawMode === 'polygon') {
      const previousClick = lastClickRef.current;
      const isDoubleClickTail =
        previousClick &&
        now - previousClick.timestamp < 280 &&
        Math.abs(lng - previousClick.lng) < 0.00005 &&
        Math.abs(lat - previousClick.lat) < 0.00005;
      lastClickRef.current = { timestamp: now, lng, lat };
      if (isDoubleClickTail) return;

      setDraftPolygonVertices((vertices) => [...vertices, [lng, lat]]);
    } else if (drawMode === 'circle' && !draftCircleCenter) {
      setDraftCircleCenter([lng, lat]);
      setDraftCircleRadiusMeters(250);
    }
  };

  const handleMapMouseMove = (event: MapLayerMouseEvent) => {
    if (!drawMode || isShapeLocked) return;
    const cursorPoint: [number, number] = [event.lngLat.lng, event.lngLat.lat];

    if (drawMode === 'polygon' && draftPolygonVertices.length > 0) {
      setHoverCoordinate(cursorPoint);
    } else if (drawMode === 'circle' && draftCircleCenter) {
      setDraftCircleRadiusMeters(
        computeDistanceMeters(draftCircleCenter, cursorPoint),
      );
    }
  };

  const handleMapDoubleClick = (event: MapLayerMouseEvent) => {
    if (!drawMode || isShapeLocked) return;
    event.preventDefault();

    if (drawMode === 'polygon') {
      if (draftPolygonVertices.length >= 3) {
        setIsShapeLocked(true);
        setHoverCoordinate(null);
      } else {
        showBanner('error', 'Click at least 3 points before double-clicking.');
      }
    } else if (drawMode === 'circle' && draftCircleCenter) {
      setDraftCircleRadiusMeters(
        computeDistanceMeters(draftCircleCenter, [
          event.lngLat.lng,
          event.lngLat.lat,
        ]),
      );
      setIsShapeLocked(true);
    }
  };

  const handleSaveOrUpdate = async () => {
    if (!drawMode) {
      showBanner('error', 'Select Polygon or Circle first.');
      return;
    }
    if (drawMode === 'polygon' && draftPolygonVertices.length < 3) {
      showBanner('error', 'Click at least 3 points for a polygon.');
      return;
    }
    if (drawMode === 'circle' && !draftCircleCenter) {
      showBanner('error', 'Click on the map to place the circle center.');
      return;
    }

    const resolvedName =
      draftName.trim() ||
      (drawMode === 'polygon'
        ? `Zone ${geofences.length + 1}`
        : `Perimeter ${geofences.length + 1}`);

    try {
      if (editingId !== null) {
        await updateGeofenceMutation.mutateAsync({
          id: editingId,
          payload:
            drawMode === 'polygon'
              ? {
                  name: resolvedName,
                  polygonCoords: draftPolygonVertices,
                  alertOnEnter,
                  alertOnExit,
                }
              : {
                  name: resolvedName,
                  centerLat: draftCircleCenter![1],
                  centerLon: draftCircleCenter![0],
                  radiusM: draftCircleRadiusMeters,
                  alertOnEnter,
                  alertOnExit,
                },
        });
        resetDraft(null);
        showBanner('success', `Updated "${resolvedName}"`);
        return;
      }

      if (drawMode === 'polygon') {
        await createGeofenceMutation.mutateAsync({
          name: resolvedName,
          fenceType: 'polygon',
          polygonCoords: draftPolygonVertices,
          alertOnEnter,
          alertOnExit,
        });
      } else {
        await createGeofenceMutation.mutateAsync({
          name: resolvedName,
          fenceType: 'circle',
          centerLat: draftCircleCenter![1],
          centerLon: draftCircleCenter![0],
          radiusM: draftCircleRadiusMeters,
          alertOnEnter,
          alertOnExit,
        });
      }

      resetDraft(null);
      showBanner('success', `Saved "${resolvedName}"`);
    } catch (error) {
      showBanner(
        'error',
        error instanceof Error ? error.message : 'Failed to save geofence',
      );
    }
  };

  const savedGeofencesGeoJson = useMemo(
    () => buildSavedGeofencesGeoJson(geofences, editingId),
    [geofences, editingId],
  );

  const draftGeofenceGeoJson = useMemo(
    () =>
      buildDraftGeofenceGeoJson({
        drawMode,
        polygonVertices: draftPolygonVertices,
        hoverCoordinate,
        isShapeLocked,
        circleCenter: draftCircleCenter,
        circleRadiusMeters: draftCircleRadiusMeters,
      }),
    [
      drawMode,
      draftPolygonVertices,
      hoverCoordinate,
      isShapeLocked,
      draftCircleCenter,
      draftCircleRadiusMeters,
    ],
  );

  const draftPolygonCentroid = useMemo(
    () =>
      drawMode === 'polygon'
        ? computePolygonCentroid(draftPolygonVertices)
        : null,
    [drawMode, draftPolygonVertices],
  );

  const draftCircleRimHandle = useMemo(
    () =>
      drawMode === 'circle' && draftCircleCenter && isShapeLocked
        ? computeCircleRimHandle(draftCircleCenter, draftCircleRadiusMeters)
        : null,
    [drawMode, draftCircleCenter, draftCircleRadiusMeters, isShapeLocked],
  );

  const instructionText = useMemo(
    () =>
      getDrawingInstructionText({
        drawMode,
        circleCenter: draftCircleCenter,
        circleRadiusMeters: draftCircleRadiusMeters,
        polygonVertexCount: draftPolygonVertices.length,
        isShapeLocked,
      }),
    [
      drawMode,
      draftCircleCenter,
      draftCircleRadiusMeters,
      draftPolygonVertices.length,
      isShapeLocked,
    ],
  );

  const isActivelyDrawing = Boolean(drawMode && !isShapeLocked);
  const defaultTargetLongitude = activeDevice?.lng ?? DEFAULT_LONGITUDE;
  const defaultTargetLatitude = activeDevice?.lat ?? DEFAULT_LATITUDE;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b0f]">
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: defaultTargetLongitude,
          latitude: defaultTargetLatitude,
          zoom: 14.3,
        }}
        mapStyle={mapStyle}
        doubleClickZoom={!isActivelyDrawing}
        onClick={handleMapClick}
        onMouseMove={handleMapMouseMove}
        onDblClick={handleMapDoubleClick}
        cursor={isActivelyDrawing ? 'crosshair' : 'grab'}
        attributionControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        <Source id="geofences-src" type="geojson" data={savedGeofencesGeoJson}>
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

        <Source
          id="draft-geofence-src"
          type="geojson"
          data={draftGeofenceGeoJson}
        >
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

        {geofences
          .filter((geofence) => geofence.id !== editingId)
          .map((geofence) => {
            const center = getGeofenceCenter(geofence);
            return (
              <Marker
                key={`${geofence.id}-label`}
                longitude={center[0]}
                latitude={center[1]}
              >
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    handleStartEditGeofence(geofence);
                  }}
                  title="Click to edit geofence"
                  className="cursor-pointer rounded-md border border-zinc-700/80 bg-[#0d1117]/90 px-2.5 py-1 text-[11px] font-medium text-zinc-100 shadow-lg backdrop-blur-md transition hover:border-cyan-400/60"
                >
                  {geofence.name}
                </button>
              </Marker>
            );
          })}

        {drawMode === 'polygon' &&
          draftPolygonVertices.map((vertex, vertexIndex) => (
            <Marker
              key={`draft-vertex-${vertexIndex}`}
              longitude={vertex[0]}
              latitude={vertex[1]}
              anchor="center"
              draggable={isShapeLocked}
              onDrag={(dragEvent) => {
                const movedPoint: [number, number] = [
                  dragEvent.lngLat.lng,
                  dragEvent.lngLat.lat,
                ];
                setDraftPolygonVertices((vertices) =>
                  vertices.map((existingVertex, idx) =>
                    idx === vertexIndex ? movedPoint : existingVertex,
                  ),
                );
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

        {drawMode === 'polygon' && isShapeLocked && draftPolygonCentroid && (
          <Marker
            longitude={draftPolygonCentroid[0]}
            latitude={draftPolygonCentroid[1]}
            anchor="center"
            draggable
            onDrag={(dragEvent) => {
              const deltaLng = dragEvent.lngLat.lng - draftPolygonCentroid[0];
              const deltaLat = dragEvent.lngLat.lat - draftPolygonCentroid[1];
              setDraftPolygonVertices((vertices) =>
                vertices.map(([lng, lat]) => [lng + deltaLng, lat + deltaLat]),
              );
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

        {drawMode === 'circle' && draftCircleCenter && (
          <Marker
            longitude={draftCircleCenter[0]}
            latitude={draftCircleCenter[1]}
            anchor="center"
            draggable={isShapeLocked}
            onDrag={(dragEvent) => {
              setDraftCircleCenter([
                dragEvent.lngLat.lng,
                dragEvent.lngLat.lat,
              ]);
            }}
          >
            <div
              title={isShapeLocked ? 'Drag to move circle' : undefined}
              className={`flex items-center justify-center rounded-full border border-cyan-300 bg-[#0d1117]/95 text-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.6)] ${
                isShapeLocked
                  ? 'h-7 w-7 cursor-grab active:cursor-grabbing'
                  : 'h-3 w-3 bg-cyan-400'
              }`}
            >
              {isShapeLocked && <Move className="h-3.5 w-3.5" />}
            </div>
          </Marker>
        )}

        {drawMode === 'circle' &&
          isShapeLocked &&
          draftCircleCenter &&
          draftCircleRimHandle && (
            <Marker
              longitude={draftCircleRimHandle[0]}
              latitude={draftCircleRimHandle[1]}
              anchor="center"
              draggable
              onDrag={(dragEvent) => {
                setDraftCircleRadiusMeters(
                  computeDistanceMeters(draftCircleCenter, [
                    dragEvent.lngLat.lng,
                    dragEvent.lngLat.lat,
                  ]),
                );
              }}
            >
              <div
                title={`Drag to resize radius (${draftCircleRadiusMeters} m)`}
                className="flex h-6 w-6 cursor-ew-resize items-center justify-center rounded-full border-2 border-white bg-cyan-400 text-[#090b0f] shadow-[0_0_14px_#22d3ee]"
              />
            </Marker>
          )}

        <TacticalMapControls
          targetLng={defaultTargetLongitude}
          targetLat={defaultTargetLatitude}
          defaultZoom={14.3}
          className="bottom-4 left-3 sm:bottom-5 sm:left-5"
        />
      </Map>

      <GeofenceStudioPanel
        isOpen={isStudioOpen}
        editingId={editingId}
        drawMode={drawMode}
        instructionText={instructionText}
        draftName={draftName}
        alertOnEnter={alertOnEnter}
        alertOnExit={alertOnExit}
        isSaving={
          createGeofenceMutation.isPending || updateGeofenceMutation.isPending
        }
        feedbackBanner={feedbackBanner}
        geofences={geofences}
        isLoading={isGeofencesLoading}
        onOpen={() => setIsStudioOpen(true)}
        onClose={() => setIsStudioOpen(false)}
        onSelectShapeMode={handleSelectShapeMode}
        onDraftNameChange={setDraftName}
        onAlertOnEnterChange={setAlertOnEnter}
        onAlertOnExitChange={setAlertOnExit}
        onSave={() => void handleSaveOrUpdate()}
        onCancelDraft={() => resetDraft(null)}
        onFocusGeofence={(geofence) => {
          mapRef.current?.flyTo({
            center: getGeofenceCenter(geofence),
            zoom: 15,
            duration: 550,
          });
        }}
        onEditGeofence={handleStartEditGeofence}
        onDeleteGeofence={(geofence) => void handleDeleteGeofence(geofence)}
      />
    </div>
  );
}
