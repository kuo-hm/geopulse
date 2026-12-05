import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFeedback } from '../../src/components/FeedbackProvider';
import { MaintenanceModal } from '../../src/components/MaintenanceModal';
import { type MapLayerType, TacticalMap } from '../../src/components/TacticalMap';
import { api, type ApiFuelLog, type ApiMaintenanceSummary } from '../../src/lib/api';
import { authenticateWithBiometrics } from '../../src/lib/biometrics';
import { useTelemetry } from '../../src/store/TelemetryProvider';
import { COLORS, MONO_FONT, TABULAR_NUMS } from '../../src/theme/tokens';
import { syncMaintenanceWidget } from '../../src/widgets/widget-sync';

export default function CockpitScreen() {
  const router = useRouter();
  const { showToast, showDialog } = useFeedback();
  const {
    devices,
    activeDevice,
    activeDeviceId,
    setActiveDeviceId,
    geofences,
    alerts,
    socketConnected,
    lastEventText,
    biometricCmdGuard,
    refreshAll,
    setDeviceCommandPatch,
    applyDeviceSettingsPatch,
  } = useTelemetry();

  const unreadAlertCount = useMemo(
    () => alerts.filter((a) => !a.acknowledgedAt).length,
    [alerts],
  );

  const [mapLayer, setMapLayer] = useState<MapLayerType>('standard');
  const [recenterTrigger, setRecenterTrigger] = useState(0);
  const [sendingCmd, setSendingCmd] = useState<string | null>(null);
  const [bindModalOpen, setBindModalOpen] = useState(false);
  const [bindImei, setBindImei] = useState('');
  const [bindName, setBindName] = useState('');
  const [bindPlate, setBindPlate] = useState('');
  const [binding, setBinding] = useState(false);

  const [fuelModalOpen, setFuelModalOpen] = useState(false);
  const [fuelMode, setFuelMode] = useState<'full_tank' | 'add_liters' | 'set_level'>('add_liters');
  const [fuelLitersInput, setFuelLitersInput] = useState('5');
  const [fuelPriceInput, setFuelPriceInput] = useState('1.5');
  const [fuelAlertInput, setFuelAlertInput] = useState('20');
  const [fuelSaving, setFuelSaving] = useState(false);
  const [fuelLogs, setFuelLogs] = useState<ApiFuelLog[]>([]);
  const [odoModalOpen, setOdoModalOpen] = useState(false);
  const [odoInput, setOdoInput] = useState('');
  const [odoSaving, setOdoSaving] = useState(false);
  const [maintenanceModalOpen, setMaintenanceModalOpen] = useState(false);
  const [maintenanceBadge, setMaintenanceBadge] = useState<{ overdue: number; dueSoon: number } | null>(null);

  const cycleLayer = () => {
    setMapLayer((prev) =>
      prev === 'standard' ? 'satellite' : prev === 'satellite' ? 'hybrid' : 'standard',
    );
  };

  const centerOnBike = () => {
    if (!activeDevice) return;
    setRecenterTrigger((n) => n + 1);
  };

  const sendQuickCommand = async (
    commandType: 'locate' | 'arm' | 'disarm' | 'cut_oil' | 'resume_oil',
    label: string,
  ) => {
    if (!activeDevice) return;

    if (commandType === 'cut_oil') {
      if (biometricCmdGuard) {
        const bio = await authenticateWithBiometrics(
          `Confirm Cut Oil & Engine for ${activeDevice.name}`,
        );
        if (!bio.success) return;
      }
      const confirmed = await showDialog({
        title: 'Cut Oil & Engine?',
        message: `This will immobilize ${activeDevice.name} (${activeDevice.imei}).`,
        tone: 'error',
        confirmLabel: 'Cut Oil',
        destructive: true,
      });
      if (!confirmed) return;
    }

    setSendingCmd(commandType);
    try {
      await api.sendCommand(activeDevice.id, commandType);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (commandType === 'arm') setDeviceCommandPatch(activeDevice.id, { armed: true });
      if (commandType === 'disarm') setDeviceCommandPatch(activeDevice.id, { armed: false });
      if (commandType === 'cut_oil') setDeviceCommandPatch(activeDevice.id, { immobilized: true });
      if (commandType === 'resume_oil') setDeviceCommandPatch(activeDevice.id, { immobilized: false });
      showToast({
        title: 'Command Queued',
        message: `${label} sent to ${activeDevice.name}.`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Command Failed',
        message: err instanceof Error ? err.message : 'Unable to send command',
        tone: 'error',
      });
    } finally {
      setSendingCmd(null);
    }
  };

  const openDirections = () => {
    if (!activeDevice) return;
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${activeDevice.lat},${activeDevice.lng}`
        : `https://www.google.com/maps/dir/?api=1&destination=${activeDevice.lat},${activeDevice.lng}`;
    void Linking.openURL(url);
  };

  const copyCoordinates = async () => {
    if (!activeDevice) return;
    await Clipboard.setStringAsync(`${activeDevice.lat.toFixed(6)}, ${activeDevice.lng.toFixed(6)}`);
    await Haptics.selectionAsync();
    showToast({
      title: 'Coordinates Copied',
      message: `${activeDevice.lat.toFixed(5)}, ${activeDevice.lng.toFixed(5)}`,
      tone: 'info',
    });
  };

  const handleBindDevice = async () => {
    if (!bindImei.trim() || !bindName.trim()) {
      showToast({
        title: 'Missing Fields',
        message: 'Enter both IMEI and vehicle name.',
        tone: 'warning',
      });
      return;
    }
    setBinding(true);
    try {
      const created = await api.bindDevice({
        imei: bindImei.trim(),
        name: bindName.trim(),
        plateNumber: bindPlate.trim() || undefined,
      });
      setBindModalOpen(false);
      setBindImei('');
      setBindName('');
      setBindPlate('');
      await refreshAll();
      setActiveDeviceId(created.id);
      showToast({ title: 'Tracker Bound', message: `${created.name} added to fleet.`, tone: 'success' });
    } catch (err) {
      showToast({
        title: 'Bind Failed',
        message: err instanceof Error ? err.message : 'Unable to bind tracker',
        tone: 'error',
      });
    } finally {
      setBinding(false);
    }
  };

  const openFuelModal = () => {
    if (!activeDevice) return;
    setFuelPriceInput(String(activeDevice.fuelPricePerLiter ?? 1.5));
    setFuelAlertInput(String(activeDevice.lowFuelThresholdPct ?? 20));
    setFuelModalOpen(true);
    void api
      .listFuelLogs(activeDevice.id, 10)
      .then((res) => setFuelLogs(res.items ?? []))
      .catch(() => setFuelLogs([]));
  };

  const handleLogFuel = async () => {
    if (!activeDevice) return;
    setFuelSaving(true);
    try {
      const price = Number(fuelPriceInput);
      const res = await api.logFuel(activeDevice.id, {
        mode: fuelMode,
        ...(fuelMode !== 'full_tank' ? { liters: Number(fuelLitersInput) } : {}),
        ...(Number.isFinite(price) && price > 0 ? { pricePerLiter: price } : {}),
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      applyDeviceSettingsPatch(activeDevice.id, {
        fuelRemainingL: res.device.fuelRemainingL ?? null,
        fuelTankCapacityL: res.device.fuelTankCapacityL ?? 15,
        fuelPct: res.device.fuelPct ?? 0,
        fuelPricePerLiter: res.device.fuelPricePerLiter ?? price,
        lowFuelAlertState: res.device.lowFuelAlertState ?? 'ok',
      });
      const logsRes = await api.listFuelLogs(activeDevice.id, 10).catch(() => ({ items: [] }));
      setFuelLogs(logsRes.items);
      showToast({
        title: 'Fuel Updated',
        message: `Tank: ${res.device.fuelRemainingL?.toFixed(1)}L (${res.device.fuelPct}%)`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Fuel Error',
        message: err instanceof Error ? err.message : 'Failed to update fuel',
        tone: 'error',
      });
    } finally {
      setFuelSaving(false);
    }
  };

  const handleApplyVogeSpecs = async () => {
    if (!activeDevice) return;
    setFuelSaving(true);
    try {
      const threshold = Math.max(5, Math.min(50, Math.round(Number(fuelAlertInput) || 20)));
      const updated = await api.updateDevice(activeDevice.id, {
        fuelProfile: 'voge_cu525',
        fuelTankCapacityL: 15,
        fuelLPer100Km: 4.2,
        riderCargoKg: activeDevice.riderCargoKg ?? 145,
        lowFuelThresholdPct: threshold,
      });
      applyDeviceSettingsPatch(activeDevice.id, {
        fuelProfile: updated.fuelProfile ?? 'voge_cu525',
        fuelTankCapacityL: updated.fuelTankCapacityL ?? 15,
        fuelLPer100Km: updated.fuelLPer100Km ?? 4.2,
        riderCargoKg: updated.riderCargoKg ?? 145,
        lowFuelThresholdPct: updated.lowFuelThresholdPct ?? threshold,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast({
        title: 'Voge CU525 Applied',
        message: `15.0L tank · 4.2 L/100km · ${updated.riderCargoKg ?? 145}kg load · Low alert ${threshold}%`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Error',
        message: err instanceof Error ? err.message : 'Failed to save specs',
        tone: 'error',
      });
    } finally {
      setFuelSaving(false);
    }
  };

  const openOdoModal = () => {
    if (!activeDevice) return;
    setOdoInput(String(Math.round((activeDevice.odometerKm ?? 0) * 10) / 10));
    setOdoModalOpen(true);
  };

  const handleSaveOdometer = async () => {
    if (!activeDevice) return;
    const km = Number(odoInput.trim());
    if (!Number.isFinite(km) || km < 0) {
      showToast({
        title: 'Invalid Odometer',
        message: 'Enter a valid non-negative KM value.',
        tone: 'warning',
      });
      return;
    }
    setOdoSaving(true);
    try {
      const updated = await api.updateDevice(activeDevice.id, { odometerKm: km });
      applyDeviceSettingsPatch(activeDevice.id, {
        odometerKm: updated.odometerKm ?? km,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setOdoModalOpen(false);
      showToast({
        title: 'Odometer Updated',
        message: `Set to ${Math.round(updated.odometerKm ?? km).toLocaleString()} km.`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Error',
        message: err instanceof Error ? err.message : 'Failed to save odometer',
        tone: 'error',
      });
    } finally {
      setOdoSaving(false);
    }
  };

  const mapMarkers = useMemo(
    () =>
      devices.map((d) => ({
        id: String(d.id),
        latitude: d.lat,
        longitude: d.lng,
        title: d.name,
        snippet: `${d.speedKmh} km/h · ${d.online ? 'Online' : 'Offline'}`,
        tintColor: d.immobilized
          ? COLORS.rose
          : d.online
            ? d.speedKmh > 2
              ? COLORS.cyan
              : COLORS.emerald
            : COLORS.textDim,
      })),
    [devices],
  );

  const mapCircles = useMemo(
    () =>
      geofences
        .filter((g) => g.active && g.fenceType === 'circle' && g.centerLat != null && g.centerLon != null)
        .map((g) => ({
          id: `gf-c-${g.id}`,
          center: { latitude: g.centerLat!, longitude: g.centerLon! },
          radius: g.radiusM ?? 250,
          fillColor: 'rgba(34, 211, 238, 0.14)',
          strokeColor: COLORS.cyan,
          strokeWidth: 2,
        })),
    [geofences],
  );

  const mapPolygons = useMemo(
    () =>
      geofences
        .filter((g) => g.active && g.fenceType === 'polygon' && (g.polygonCoords?.length ?? 0) >= 3)
        .map((g) => ({
          id: `gf-p-${g.id}`,
          coordinates: g.polygonCoords!.map(([lon, lat]) => ({ latitude: lat, longitude: lon })),
          fillColor: 'rgba(16, 185, 129, 0.14)',
          strokeColor: COLORS.emerald,
          strokeWidth: 2,
        })),
    [geofences],
  );

  const centerLat = activeDevice?.lat ?? 33.88355;
  const centerLng = activeDevice?.lng ?? -6.96633;

  return (
    <View style={styles.root}>
      <TacticalMap
        latitude={centerLat}
        longitude={centerLng}
        zoom={15}
        recenterTrigger={recenterTrigger}
        layer={mapLayer}
        showUserLocation={false}
        markers={mapMarkers}
        polylines={
          activeDevice && activeDevice.trail.length >= 2
            ? [
                {
                  id: `trail-${activeDevice.id}`,
                  coordinates: activeDevice.trail,
                  color: COLORS.cyan,
                  width: 4,
                },
              ]
            : []
        }
        circles={mapCircles}
        polygons={mapPolygons}
        onMarkerClick={(id) => {
          const parsed = Number(id);
          if (Number.isFinite(parsed)) setActiveDeviceId(parsed);
        }}
      />

      {/* Top HUD */}
      <SafeAreaView pointerEvents="box-none" style={styles.topOverlay}>
        <View style={styles.topBar}>
          <View style={styles.socketPill}>
            <View
              style={[
                styles.socketDot,
                { backgroundColor: socketConnected ? COLORS.emerald : COLORS.amber },
              ]}
            />
            <Text style={styles.socketText}>
              {socketConnected ? 'WS LIVE' : 'RECONNECTING'}
            </Text>
          </View>

          <View style={styles.mapActions}>
            <Pressable onPress={cycleLayer} style={styles.iconBtn}>
              <Ionicons name="layers-outline" size={18} color={COLORS.text} />
            </Pressable>
            <Pressable onPress={centerOnBike} style={styles.iconBtn}>
              <Ionicons name="locate-outline" size={18} color={COLORS.cyan} />
            </Pressable>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/controls',
                  params: { tab: 'alerts' },
                })
              }
              style={styles.iconBtn}
            >
              <Ionicons
                name="notifications-outline"
                size={18}
                color={unreadAlertCount > 0 ? COLORS.rose : COLORS.text}
              />
              {unreadAlertCount > 0 ? (
                <View style={styles.alertBadge}>
                  <Text style={styles.alertBadgeText}>
                    {unreadAlertCount > 99 ? '99+' : String(unreadAlertCount)}
                  </Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable onPress={() => setBindModalOpen(true)} style={styles.iconBtn}>
              <Ionicons name="add" size={20} color={COLORS.cyan} />
            </Pressable>
          </View>
        </View>

        {devices.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.fleetScroll}
          >
            {devices.map((d) => {
              const selected = d.id === activeDeviceId;
              return (
                <Pressable
                  key={d.id}
                  onPress={() => setActiveDeviceId(d.id)}
                  style={[styles.fleetPill, selected && styles.fleetPillActive]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: d.online ? COLORS.emerald : COLORS.textDim },
                    ]}
                  />
                  <Text style={styles.fleetPillText}>{d.name}</Text>
                  <Text style={[styles.fleetSpeed, TABULAR_NUMS]}>{d.speedKmh} km/h</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </SafeAreaView>

      {/* Bottom Telemetry Card */}
      <View style={styles.bottomCard}>
        {activeDevice ? (
          <>
            <View style={styles.cardHeader}>
              <View style={{ flex: 1 }}>
                <View style={styles.titleRow}>
                  <Text style={styles.vehicleName}>{activeDevice.name}</Text>
                  {activeDevice.plateNumber ? (
                    <Text style={styles.plateBadge}>{activeDevice.plateNumber}</Text>
                  ) : null}
                </View>
                <Text style={styles.imeiText}>
                  IMEI {activeDevice.imei} · {lastEventText ?? 'Ready'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable onPress={openOdoModal} style={styles.coordChip}>
                  <Ionicons name="speedometer-outline" size={13} color={COLORS.cyan} />
                  <Text style={styles.coordText}>
                    {Math.round(activeDevice.odometerKm ?? 0).toLocaleString()} km
                  </Text>
                </Pressable>
                <Pressable onPress={copyCoordinates} style={styles.coordChip}>
                  <Ionicons name="copy-outline" size={13} color={COLORS.cyan} />
                  <Text style={styles.coordText}>GPS</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.metricsGrid}>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>SPEED</Text>
                <Text style={[styles.metricValue, TABULAR_NUMS]}>
                  {activeDevice.speedKmh}
                  <Text style={styles.metricUnit}> km/h</Text>
                </Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>IGNITION</Text>
                <Text
                  style={[
                    styles.metricValue,
                    { color: activeDevice.accOn ? COLORS.emerald : COLORS.textMuted },
                  ]}
                >
                  {activeDevice.accOn ? 'ACC ON' : 'PARKED'}
                </Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>TRACKER BAT</Text>
                <Text style={[styles.metricValue, TABULAR_NUMS]}>{activeDevice.batteryPct}%</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricLabel}>BIKE 12V</Text>
                <Text
                  style={[
                    styles.metricValue,
                    TABULAR_NUMS,
                    {
                      fontSize: 13,
                      color:
                        activeDevice.externalPowerConnected === false
                          ? COLORS.rose
                          : COLORS.emerald,
                    },
                  ]}
                >
                  {activeDevice.externalVoltageV != null
                    ? `${activeDevice.externalVoltageV.toFixed(1)}V`
                    : activeDevice.externalPowerConnected === false
                      ? 'CUT'
                      : '12V OK'}
                </Text>
              </View>
            </View>

            <Pressable onPress={openFuelModal} style={styles.fuelBarBox}>
              <View style={styles.fuelBarTop}>
                <Text style={styles.fuelBarLabel}>
                  FUEL ·{' '}
                  <Text
                    style={{
                      color:
                        activeDevice.lowFuelAlertState === 'critical'
                          ? COLORS.rose
                          : activeDevice.lowFuelAlertState === 'low'
                            ? COLORS.amber
                            : COLORS.cyanBright,
                    }}
                  >
                    {activeDevice.fuelRemainingL != null
                      ? `${activeDevice.fuelRemainingL.toFixed(1)}L / ${activeDevice.fuelTankCapacityL ?? 15}L (${activeDevice.fuelPct}%)`
                      : `${activeDevice.fuelPct}% · Tap to set tank`}
                  </Text>
                </Text>
                <Text style={styles.fuelBarRange}>
                  {activeDevice.fuelRemainingL != null && (activeDevice.fuelLPer100Km ?? 4.2) > 0
                    ? `~${Math.round((activeDevice.fuelRemainingL / (activeDevice.fuelLPer100Km ?? 4.2)) * 100)} km · Refill`
                    : '+ Refill'}
                </Text>
              </View>
              <View style={styles.fuelTrack}>
                <View
                  style={[
                    styles.fuelFill,
                    {
                      width: `${Math.max(0, Math.min(100, activeDevice.fuelPct))}%`,
                      backgroundColor:
                        activeDevice.lowFuelAlertState === 'critical'
                          ? COLORS.rose
                          : activeDevice.lowFuelAlertState === 'low'
                            ? COLORS.amber
                            : COLORS.cyan,
                    },
                  ]}
                />
              </View>
            </Pressable>

            <Pressable
              onPress={() => router.push('/(tabs)/controls?tab=presets')}
              style={styles.presetPillRow}
            >
              <Text style={styles.presetPillMode}>
                {(activeDevice.activePreset ?? 'balanced').replace('_', ' ').toUpperCase()}
              </Text>
              <Text style={styles.presetPillMeta}>
                {activeDevice.reportIntervalS ?? 30}s · {activeDevice.sleepMode ?? 'shock'} · Guard &lt;
                {(activeDevice.lowVoltageAlarmV ?? 11.8).toFixed(1)}V
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setMaintenanceModalOpen(true)}
              style={styles.presetPillRow}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="build-outline" size={14} color={COLORS.cyan} />
                <Text style={styles.presetPillMode}>MAINTENANCE &amp; CU525 SPECS</Text>
              </View>
              <Text
                style={[
                  styles.presetPillMeta,
                  maintenanceBadge && maintenanceBadge.overdue > 0
                    ? { color: COLORS.rose, fontWeight: '700' }
                    : maintenanceBadge && maintenanceBadge.dueSoon > 0
                      ? { color: COLORS.amber, fontWeight: '700' }
                      : undefined,
                ]}
              >
                {maintenanceBadge && maintenanceBadge.overdue > 0
                  ? `${maintenanceBadge.overdue} OVERDUE`
                  : maintenanceBadge && maintenanceBadge.dueSoon > 0
                    ? `${maintenanceBadge.dueSoon} DUE SOON`
                    : `${Math.round(activeDevice.odometerKm ?? 0).toLocaleString()} km`}
              </Text>
            </Pressable>

            <View style={styles.quickGrid}>
              <View style={styles.quickRow}>
                <Pressable
                  disabled={sendingCmd !== null}
                  onPress={() => void sendQuickCommand('locate', 'Locate Now')}
                  style={styles.quickBtn}
                >
                  {sendingCmd === 'locate' ? (
                    <ActivityIndicator size="small" color={COLORS.cyan} />
                  ) : (
                    <Ionicons name="radio-outline" size={16} color={COLORS.cyan} />
                  )}
                  <Text style={styles.quickBtnText} numberOfLines={1} ellipsizeMode="tail">
                    Locate
                  </Text>
                </Pressable>

                <Pressable
                  disabled={sendingCmd !== null}
                  onPress={() =>
                    void sendQuickCommand(
                      activeDevice.armed ? 'disarm' : 'arm',
                      activeDevice.armed ? 'Disable Alarm' : 'Enable Alarm',
                    )
                  }
                  style={styles.quickBtn}
                >
                  <Ionicons
                    name={activeDevice.armed ? 'lock-open-outline' : 'lock-closed-outline'}
                    size={16}
                    color={activeDevice.armed ? COLORS.amber : COLORS.emerald}
                  />
                  <Text style={styles.quickBtnText} numberOfLines={1} ellipsizeMode="tail">
                    {activeDevice.armed ? 'Disable Alarm' : 'Enable Alarm'}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.quickRow}>
                <Pressable
                  disabled={sendingCmd !== null}
                  onPress={() =>
                    void sendQuickCommand(
                      activeDevice.immobilized ? 'resume_oil' : 'cut_oil',
                      activeDevice.immobilized ? 'Resume Oil' : 'Cut Oil',
                    )
                  }
                  style={[styles.quickBtn, !activeDevice.immobilized && styles.quickBtnDanger]}
                >
                  <Ionicons
                    name="flash-off-outline"
                    size={16}
                    color={activeDevice.immobilized ? COLORS.emerald : COLORS.rose}
                  />
                  <Text
                    style={[
                      styles.quickBtnText,
                      { color: activeDevice.immobilized ? COLORS.emerald : COLORS.rose },
                    ]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {activeDevice.immobilized ? 'Resume Oil' : 'Cut Oil'}
                  </Text>
                </Pressable>

                <Pressable onPress={openDirections} style={styles.quickBtn}>
                  <Ionicons name="navigate-outline" size={16} color={COLORS.text} />
                  <Text style={styles.quickBtnText} numberOfLines={1} ellipsizeMode="tail">
                    Route
                  </Text>
                </Pressable>
              </View>
            </View>
          </>
        ) : (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No Trackers Bound</Text>
            <Text style={styles.emptySub}>
              Tap + at the top right to bind a Baanool GPS-311 tracker by IMEI.
            </Text>
          </View>
        )}
      </View>

      {/* Bind Tracker Modal */}
      <Modal visible={bindModalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Bind Baanool GPS-311</Text>
            <TextInput
              value={bindImei}
              onChangeText={setBindImei}
              placeholder="15-digit IMEI"
              placeholderTextColor={COLORS.textDim}
              keyboardType="number-pad"
              style={styles.modalInput}
            />
            <TextInput
              value={bindName}
              onChangeText={setBindName}
              placeholder="Vehicle Name (e.g. Fleet Van 01)"
              placeholderTextColor={COLORS.textDim}
              style={styles.modalInput}
            />
            <TextInput
              value={bindPlate}
              onChangeText={setBindPlate}
              placeholder="Plate Number (optional)"
              placeholderTextColor={COLORS.textDim}
              style={styles.modalInput}
            />
            <View style={styles.modalActions}>
              <Pressable onPress={() => setBindModalOpen(false)} style={styles.modalCancel}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                disabled={binding}
                onPress={() => void handleBindDevice()}
                style={styles.modalSave}
              >
                {binding ? (
                  <ActivityIndicator color={COLORS.bg} />
                ) : (
                  <Text style={styles.modalSaveText}>Bind Tracker</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Fuel & Voge CU525 Tank Modal */}
      <Modal visible={fuelModalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Fuel &amp; Voge CU525 Tank</Text>
            <View style={styles.fuelModeRow}>
              {(
                [
                  { id: 'full_tank', label: 'Full Tank' },
                  { id: 'add_liters', label: 'Add (+L)' },
                  { id: 'set_level', label: 'Set (L)' },
                ] as const
              ).map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => setFuelMode(m.id)}
                  style={[
                    styles.fuelModeBtn,
                    fuelMode === m.id && styles.fuelModeBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.fuelModeText,
                      fuelMode === m.id && { color: COLORS.cyanBright },
                    ]}
                  >
                    {m.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {fuelMode !== 'full_tank' ? (
              <TextInput
                value={fuelLitersInput}
                onChangeText={setFuelLitersInput}
                placeholder={fuelMode === 'add_liters' ? 'Liters added (e.g. 5)' : 'Current liters (e.g. 10)'}
                placeholderTextColor={COLORS.textDim}
                keyboardType="decimal-pad"
                style={styles.modalInput}
              />
            ) : null}

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={fuelPriceInput}
                onChangeText={setFuelPriceInput}
                placeholder="Price / L"
                placeholderTextColor={COLORS.textDim}
                keyboardType="decimal-pad"
                style={[styles.modalInput, { flex: 1 }]}
              />
              <TextInput
                value={fuelAlertInput}
                onChangeText={setFuelAlertInput}
                placeholder="Low Alert %"
                placeholderTextColor={COLORS.textDim}
                keyboardType="numeric"
                style={[styles.modalInput, { flex: 1 }]}
              />
            </View>

            <Pressable
              disabled={fuelSaving}
              onPress={() => void handleApplyVogeSpecs()}
              style={styles.vogeBtn}
            >
              <Text style={styles.vogeBtnText}>
                Apply Voge CU525 Specs (15L · 4.2 L/100km)
              </Text>
            </Pressable>

            {fuelLogs.length > 0 ? (
              <Text style={styles.fuelLogLine} numberOfLines={2}>
                Last: {fuelLogs[0].eventType.replace('_', ' ').toUpperCase()} →{' '}
                {fuelLogs[0].tankLevelAfterL.toFixed(1)}L (
                {new Date(fuelLogs[0].recordedAt).toLocaleDateString()})
              </Text>
            ) : null}

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setFuelModalOpen(false)}
                style={styles.modalCancel}
              >
                <Text style={styles.modalCancelText}>Close</Text>
              </Pressable>
              <Pressable
                disabled={fuelSaving}
                onPress={() => void handleLogFuel()}
                style={styles.modalSave}
              >
                <Text style={styles.modalSaveText}>
                  {fuelSaving ? 'Saving...' : 'Update Tank'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Odometer Calibration Modal */}
      <Modal visible={odoModalOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Bike Odometer (KM)</Text>
            <Text style={styles.emptySub}>
              Enter your current dashboard KM. GeoPulse will keep counting automatically as you ride.
            </Text>
            <TextInput
              value={odoInput}
              onChangeText={setOdoInput}
              placeholder="e.g. 12450"
              placeholderTextColor={COLORS.textDim}
              keyboardType="decimal-pad"
              style={styles.modalInput}
            />
            <View style={styles.modalActions}>
              <Pressable onPress={() => setOdoModalOpen(false)} style={styles.modalCancel}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                disabled={odoSaving}
                onPress={() => void handleSaveOdometer()}
                style={styles.modalSave}
              >
                <Text style={styles.modalSaveText}>{odoSaving ? 'Saving...' : 'Save KM'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <MaintenanceModal
        visible={maintenanceModalOpen}
        device={activeDevice}
        onClose={() => setMaintenanceModalOpen(false)}
        onUpdated={(s: ApiMaintenanceSummary) => {
          setMaintenanceBadge({ overdue: s.overdueCount, dueSoon: s.dueSoonCount });
          if (activeDevice) {
            void syncMaintenanceWidget(activeDevice.name, s);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  topOverlay: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 14 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  socketPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  socketDot: { width: 8, height: 8, borderRadius: 4 },
  socketText: { color: COLORS.text, fontSize: 11, fontFamily: MONO_FONT, fontWeight: '700' },
  mapActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.rose,
    borderWidth: 1.5,
    borderColor: COLORS.bg,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
    fontFamily: MONO_FONT,
  },
  fleetScroll: { gap: 8, paddingVertical: 10 },
  fleetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surfaceGlass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  fleetPillActive: {
    borderColor: COLORS.cyan,
    backgroundColor: 'rgba(9, 9, 11, 0.92)',
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  fleetPillText: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
  fleetSpeed: { color: COLORS.cyan, fontSize: 11, fontFamily: MONO_FONT },
  bottomCard: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    backgroundColor: COLORS.surfaceGlass,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 12,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vehicleName: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  plateBadge: {
    color: COLORS.cyanBright,
    fontSize: 10,
    fontFamily: MONO_FONT,
    backgroundColor: COLORS.cyanDim,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  imeiText: { color: COLORS.textMuted, fontSize: 11, fontFamily: MONO_FONT, marginTop: 2 },
  coordChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    backgroundColor: COLORS.cyanDim,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  coordText: { color: COLORS.cyanBright, fontSize: 11, fontFamily: MONO_FONT, fontWeight: '700' },
  metricsGrid: { flexDirection: 'row', gap: 8 },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 9,
  },
  metricLabel: { color: COLORS.textDim, fontSize: 9, fontFamily: MONO_FONT },
  metricValue: { color: COLORS.text, fontSize: 14, fontWeight: '800', marginTop: 3 },
  metricUnit: { fontSize: 10, fontWeight: '500', color: COLORS.textMuted },
  quickGrid: { gap: 8 },
  quickRow: { flexDirection: 'row', gap: 8 },
  quickBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  quickBtnDanger: {
    borderColor: COLORS.roseBorder,
    backgroundColor: COLORS.roseDim,
  },
  quickBtnText: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
  emptyBox: { alignItems: 'center', paddingVertical: 10 },
  emptyTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  emptySub: { color: COLORS.textMuted, fontSize: 12, textAlign: 'center', marginTop: 4 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 12,
  },
  modalTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700' },
  modalInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    color: COLORS.text,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  modalCancelText: { color: COLORS.textMuted, fontWeight: '600' },
  modalSave: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: COLORS.cyan,
    alignItems: 'center',
  },
  modalSaveText: { color: COLORS.bg, fontWeight: '800' },
  presetPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  presetPillMode: {
    color: COLORS.cyanBright,
    fontSize: 10,
    fontFamily: MONO_FONT,
    fontWeight: '800',
  },
  presetPillMeta: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontFamily: MONO_FONT,
  },
  fuelBarBox: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 5,
  },
  fuelBarTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fuelBarLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontFamily: MONO_FONT,
    fontWeight: '700',
  },
  fuelBarRange: {
    color: COLORS.textDim,
    fontSize: 10,
    fontFamily: MONO_FONT,
  },
  fuelTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: '#27272a',
    overflow: 'hidden',
  },
  fuelFill: {
    height: '100%',
    borderRadius: 3,
  },
  fuelModeRow: { flexDirection: 'row', gap: 8 },
  fuelModeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
  },
  fuelModeBtnActive: {
    borderColor: COLORS.cyan,
    backgroundColor: COLORS.cyanDim,
  },
  fuelModeText: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700' },
  vogeBtn: {
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    alignItems: 'center',
  },
  vogeBtnText: { color: COLORS.emerald, fontSize: 11, fontWeight: '700' },
  fuelLogLine: { color: COLORS.textMuted, fontSize: 11, fontFamily: MONO_FONT },
});
