'use client';

import type { StyleSpecification } from 'maplibre-gl';
import type { MapRef } from 'react-map-gl/maplibre';
import { useEffect, useMemo, useRef, useState } from 'react';
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre';
import { TacticalMapControls } from '@/components/map/tactical-map-controls';
import { VehicleMarker } from '@/components/map/vehicle-marker';
import type { CommandConsoleTab } from '@/features/commands/command-console-modal';
import { CommandConsoleModal } from '@/features/commands/command-console-modal';
import { FuelManagerModal } from '@/features/fuel/fuel-manager-modal';
import { MaintenanceModal } from '@/features/maintenance/maintenance-modal';
import type { CobanCommandType } from '@/lib/api';
import {
  DEFAULT_LATITUDE,
  DEFAULT_LONGITUDE,
  useSendCommandMutation,
} from '@/lib/api';
import {
  buildMapStyle,
  CYAN_TRAIL_INNER_LAYER,
  CYAN_TRAIL_OUTER_LAYER,
  FALLBACK_DARK_STYLE,
} from '@/lib/map/map-style';
import { useTelemetryStore } from '@/store/use-telemetry-store';
import { BindDeviceModal } from './components/bind-device-modal';
import { CommandDock } from './components/command-dock';
import { ConfirmCutOilModal } from './components/confirm-cut-oil-modal';
import { DeleteDeviceModal } from './components/delete-device-modal';
import { EditDeviceModal } from './components/edit-device-modal';
import { FleetSidebar } from './components/fleet-sidebar';
import { LiveAlertBanner } from './components/live-alert-banner';
import { MapStyleSwitcher } from './components/map-style-switcher';

type ActiveCockpitModal =
  | null
  | 'bind'
  | 'edit'
  | 'delete'
  | 'cut-oil'
  | 'fuel'
  | 'maintenance'
  | 'commands';

export function CockpitView() {
  const mapRef = useRef<MapRef | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const devices = useTelemetryStore((state) => state.devices);
  const activeDeviceId = useTelemetryStore((state) => state.activeDeviceId);
  const setActiveDeviceId = useTelemetryStore(
    (state) => state.setActiveDeviceId,
  );
  const addOrUpdateDevice = useTelemetryStore(
    (state) => state.addOrUpdateDevice,
  );
  const removeDevice = useTelemetryStore((state) => state.removeDevice);
  const setDeviceCommandState = useTelemetryStore(
    (state) => state.setDeviceCommandState,
  );
  const alerts = useTelemetryStore((state) => state.alerts);
  const dismissAlert = useTelemetryStore((state) => state.dismissAlert);
  const lastReceivedEvent = useTelemetryStore(
    (state) => state.lastReceivedEvent,
  );
  const markerStyle = useTelemetryStore((state) => state.markerStyle);
  const setMarkerStyle = useTelemetryStore((state) => state.setMarkerStyle);
  const mapLayer = useTelemetryStore((state) => state.mapLayer);
  const setMapLayer = useTelemetryStore((state) => state.setMapLayer);

  const sendCommandMutation = useSendCommandMutation();

  const activeDevice = useMemo(
    () =>
      devices.find((device) => device.id === activeDeviceId) ?? devices[0],
    [devices, activeDeviceId],
  );

  const [mapStyle, setMapStyle] =
    useState<StyleSpecification>(FALLBACK_DARK_STYLE);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [openModal, setOpenModal] = useState<ActiveCockpitModal>(null);
  const [commandConsoleTab, setCommandConsoleTab] =
    useState<CommandConsoleTab>('presets');
  const [commandToast, setCommandToast] = useState<{
    kind: 'info' | 'error';
    text: string;
  } | null>(null);
  const hasAutoZoomedRef = useRef(false);

  useEffect(() => {
    if (hasAutoZoomedRef.current || !activeDevice || !mapRef.current) return;
    hasAutoZoomedRef.current = true;
    mapRef.current.flyTo({
      center: [activeDevice.lng, activeDevice.lat],
      zoom: 16.1,
      duration: 600,
    });
  }, [activeDevice]);

  useEffect(() => {
    let mounted = true;
    void buildMapStyle(mapLayer, { enable3dBuildings: true }).then((style) => {
      if (mounted) setMapStyle(style);
    });
    return () => {
      mounted = false;
    };
  }, [mapLayer]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const targetLongitude = activeDevice?.lng ?? DEFAULT_LONGITUDE;
  const targetLatitude = activeDevice?.lat ?? DEFAULT_LATITUDE;

  const handleSelectDevice = (deviceId: number) => {
    setActiveDeviceId(deviceId);
    const targetVehicle = devices.find((device) => device.id === deviceId);
    if (targetVehicle) {
      mapRef.current?.flyTo({
        center: [targetVehicle.lng, targetVehicle.lat],
        zoom: 16.1,
        duration: 600,
      });
    }
  };

  const showTimedToast = (kind: 'info' | 'error', text: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setCommandToast({ kind, text });
    toastTimerRef.current = setTimeout(() => {
      setCommandToast(null);
      toastTimerRef.current = null;
    }, 3500);
  };

  const handleTriggerCommand = async (
    commandType: CobanCommandType,
    params?: Record<string, unknown>,
  ) => {
    if (!activeDevice) return;
    const readableCommand = commandType.replace(/_/g, ' ').toUpperCase();
    setCommandToast({ kind: 'info', text: `Dispatching ${readableCommand}...` });

    try {
      await sendCommandMutation.mutateAsync({
        deviceId: activeDevice.id,
        commandType,
        params,
      });
      if (commandType === 'cut_oil') {
        setDeviceCommandState(activeDevice.id, { oilCut: true });
      } else if (commandType === 'resume_oil') {
        setDeviceCommandState(activeDevice.id, { oilCut: false });
      } else if (commandType === 'arm') {
        setDeviceCommandState(activeDevice.id, { armed: true });
      } else if (commandType === 'disarm') {
        setDeviceCommandState(activeDevice.id, { armed: false });
      }
      showTimedToast('info', `Command queued: ${readableCommand}`);
    } catch (error) {
      showTimedToast(
        'error',
        error instanceof Error
          ? error.message
          : `Failed to queue ${readableCommand}`,
      );
    }
  };

  const openCommandConsole = (tab: CommandConsoleTab) => {
    setCommandConsoleTab(tab);
    setOpenModal('commands');
  };

  const trailGeoJson: GeoJSON.FeatureCollection = useMemo(
    () => ({
      type: 'FeatureCollection',
      features: activeDevice
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'LineString',
                coordinates: activeDevice.trail,
              },
            },
          ]
        : [],
    }),
    [activeDevice],
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090b0f]">
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: targetLongitude,
          latitude: targetLatitude,
          zoom: 16.1,
          pitch: 55,
          bearing: -24,
        }}
        mapStyle={mapStyle}
        attributionControl={false}
        style={{ width: '100%', height: '100%' }}
        onLoad={() => {
          if (!hasAutoZoomedRef.current && activeDevice && mapRef.current) {
            hasAutoZoomedRef.current = true;
            mapRef.current.flyTo({
              center: [activeDevice.lng, activeDevice.lat],
              zoom: 16.1,
              duration: 600,
            });
          }
        }}
      >
        <Source id="live-vehicle-trail" type="geojson" data={trailGeoJson}>
          <Layer {...CYAN_TRAIL_OUTER_LAYER} />
          <Layer {...CYAN_TRAIL_INNER_LAYER} />
        </Source>

        {activeDevice && (
          <Marker
            longitude={activeDevice.lng}
            latitude={activeDevice.lat}
            anchor="center"
          >
            <VehicleMarker
              heading={activeDevice.heading}
              online={activeDevice.online}
              vehicleType={activeDevice.vehicleType}
              markerStyle={markerStyle}
              label={activeDevice.name}
            />
          </Marker>
        )}

        <TacticalMapControls
          targetLng={targetLongitude}
          targetLat={targetLatitude}
          defaultZoom={16.1}
          className="bottom-4 left-3 sm:bottom-5 sm:left-5"
        />
      </Map>

      <MapStyleSwitcher
        mapLayer={mapLayer}
        markerStyle={markerStyle}
        onSelectMapLayer={setMapLayer}
        onSelectMarkerStyle={setMarkerStyle}
      />

      <LiveAlertBanner alerts={alerts} onDismiss={dismissAlert} />

      <FleetSidebar
        devices={devices}
        activeDevice={activeDevice}
        isOpen={isSidebarOpen}
        onOpenSidebar={() => setIsSidebarOpen(true)}
        onCloseSidebar={() => setIsSidebarOpen(false)}
        onSelectDevice={handleSelectDevice}
        onOpenBindModal={() => setOpenModal('bind')}
        onOpenEditModal={() => setOpenModal('edit')}
        onOpenDeleteModal={() => setOpenModal('delete')}
        onOpenFuelModal={() => setOpenModal('fuel')}
        onOpenPresetsModal={() => openCommandConsole('presets')}
        onOpenMaintenanceModal={() => setOpenModal('maintenance')}
      />

      {activeDevice && (
        <CommandDock
          device={activeDevice}
          commandToast={commandToast}
          lastReceivedEvent={lastReceivedEvent}
          onOpenConsoleTab={openCommandConsole}
          onRequestCutOil={() => setOpenModal('cut-oil')}
          onTriggerCommand={(commandType) =>
            void handleTriggerCommand(commandType)
          }
        />
      )}

      {openModal === 'commands' && activeDevice && (
        <CommandConsoleModal
          deviceId={activeDevice.id}
          deviceName={activeDevice.name}
          imei={activeDevice.imei}
          initialTab={commandConsoleTab}
          onClose={() => setOpenModal(null)}
          onSend={(commandType, params) =>
            handleTriggerCommand(commandType, params)
          }
        />
      )}

      {openModal === 'cut-oil' && activeDevice && (
        <ConfirmCutOilModal
          device={activeDevice}
          onClose={() => setOpenModal(null)}
          onConfirm={() => {
            setOpenModal(null);
            void handleTriggerCommand('cut_oil');
          }}
        />
      )}

      {openModal === 'bind' && (
        <BindDeviceModal
          onClose={() => setOpenModal(null)}
          onBound={(createdVehicle) => {
            addOrUpdateDevice(createdVehicle);
            setActiveDeviceId(createdVehicle.id);
          }}
        />
      )}

      {openModal === 'edit' && activeDevice && (
        <EditDeviceModal
          device={activeDevice}
          onClose={() => setOpenModal(null)}
          onUpdated={addOrUpdateDevice}
        />
      )}

      {openModal === 'delete' && activeDevice && (
        <DeleteDeviceModal
          device={activeDevice}
          onClose={() => setOpenModal(null)}
          onDeleted={removeDevice}
        />
      )}

      {openModal === 'fuel' && activeDevice && (
        <FuelManagerModal
          device={activeDevice}
          onClose={() => setOpenModal(null)}
        />
      )}

      {openModal === 'maintenance' && activeDevice && (
        <MaintenanceModal
          device={activeDevice}
          onClose={() => setOpenModal(null)}
        />
      )}
    </div>
  );
}
