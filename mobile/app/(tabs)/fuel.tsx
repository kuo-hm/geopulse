import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFeedback } from '../../src/components/FeedbackProvider';
import { api, type ApiFuelLog, type ApiFuelLogsSummary } from '../../src/lib/api';
import { useTelemetry } from '../../src/store/TelemetryProvider';
import { COLORS, MONO_FONT, TABULAR_NUMS } from '../../src/theme/tokens';

type FuelMode = 'add_liters' | 'full_tank' | 'set_level';

export default function FuelTrackingScreen() {
  const router = useRouter();
  const { showToast, showDialog } = useFeedback();
  const { devices, activeDevice, setActiveDeviceId, applyDeviceSettingsPatch } = useTelemetry();

  const [logs, setLogs] = useState<ApiFuelLog[]>([]);
  const [summary, setSummary] = useState<ApiFuelLogsSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [mode, setMode] = useState<FuelMode>('add_liters');
  const [litersInput, setLitersInput] = useState('5');
  const [percentInput, setPercentInput] = useState('50');
  const [totalCostInput, setTotalCostInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewLog, setPreviewLog] = useState<ApiFuelLog | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lowAlertInput, setLowAlertInput] = useState('20');
  const [savingSpecs, setSavingSpecs] = useState(false);
  const [locCoords, setLocCoords] = useState<{
    lat: number;
    lon: number;
    source: 'phone' | 'bike';
  } | null>(null);
  const [locationName, setLocationName] = useState('');
  const [locLoading, setLocLoading] = useState(false);
  const locationEditedRef = useRef(false);

  useEffect(() => {
    if (activeDevice?.lowFuelThresholdPct != null) {
      setLowAlertInput(String(activeDevice.lowFuelThresholdPct));
    }
  }, [activeDevice?.id, activeDevice?.lowFuelThresholdPct]);

  const detectLocation = useCallback(async () => {
    setLocLoading(true);
    try {
      let coords: { lat: number; lon: number; source: 'phone' | 'bike' } | null = null;
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.granted) {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          const { latitude, longitude } = pos.coords;
          if (Math.abs(latitude) > 0.001 || Math.abs(longitude) > 0.001) {
            coords = { lat: latitude, lon: longitude, source: 'phone' };
          }
        }
      } catch {
        // Fallback to bike GPS below
      }

      if (
        !coords &&
        activeDevice &&
        (Math.abs(activeDevice.lat) > 0.001 || Math.abs(activeDevice.lng) > 0.001)
      ) {
        coords = { lat: activeDevice.lat, lon: activeDevice.lng, source: 'bike' };
      }

      if (coords) {
        setLocCoords(coords);
        if (!locationEditedRef.current) {
          try {
            const geos = await Location.reverseGeocodeAsync({
              latitude: coords.lat,
              longitude: coords.lon,
            });
            const g = geos[0];
            if (g) {
              const parts = [g.name || g.street, g.district || g.subregion || g.city, g.region]
                .filter((p): p is string => Boolean(p && p.trim()))
                .filter((p, idx, arr) => arr.indexOf(p) === idx);
              if (parts.length > 0) {
                setLocationName(parts.slice(0, 2).join(', '));
              }
            }
          } catch {
            // Reverse geocoding optional
          }
        }
      }
    } finally {
      setLocLoading(false);
    }
  }, [activeDevice]);

  useEffect(() => {
    locationEditedRef.current = false;
    void detectLocation();
  }, [activeDevice?.id, detectLocation]);

  const loadFuelHistory = useCallback(async (isRefresh = false) => {
    if (!activeDevice) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await api.listFuelLogs(activeDevice.id, 100);
      setLogs(res.items ?? []);
      setSummary(res.summary ?? null);
    } catch (err) {
      showToast({
        title: 'Load Failed',
        message: err instanceof Error ? err.message : 'Unable to load fuel logs',
        tone: 'error',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeDevice, showToast]);

  useEffect(() => {
    void loadFuelHistory();
  }, [loadFuelHistory]);

  const pickPhoto = async (source: 'camera' | 'gallery') => {
    try {
      const ImagePicker = await import('expo-image-picker');
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          showToast({
            title: 'Camera Permission',
            message: 'Allow camera access in Settings to take receipt photos.',
            tone: 'warning',
          });
          return;
        }
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.55,
          base64: true,
        });
        if (!result.canceled && result.assets[0]?.base64) {
          const mime = result.assets[0].mimeType ?? 'image/jpeg';
          setReceiptImage(`data:${mime};base64,${result.assets[0].base64}`);
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          showToast({
            title: 'Gallery Permission',
            message: 'Allow photo library access to attach a receipt.',
            tone: 'warning',
          });
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.55,
          base64: true,
        });
        if (!result.canceled && result.assets[0]?.base64) {
          const mime = result.assets[0].mimeType ?? 'image/jpeg';
          setReceiptImage(`data:${mime};base64,${result.assets[0].base64}`);
        }
      }
    } catch {
      showToast({
        title: 'Camera Unavailable',
        message: 'Rebuild the Android APK to enable native camera/photo picker.',
        tone: 'warning',
      });
    }
  };

  const handleSaveRefill = async () => {
    if (!activeDevice) return;
    setSaving(true);
    try {
      const totalPaid = Number(totalCostInput);
      const litersVal = Number(litersInput);
      const res = await api.logFuel(activeDevice.id, {
        mode,
        ...(mode === 'add_liters' || (mode === 'full_tank' && Number.isFinite(litersVal) && litersVal > 0)
          ? { liters: litersVal }
          : {}),
        ...(mode === 'set_level' ? { percent: Number(percentInput) } : {}),
        ...(Number.isFinite(totalPaid) && totalPaid > 0 ? { totalCost: totalPaid } : {}),
        ...(locCoords ? { lat: locCoords.lat, lon: locCoords.lon } : {}),
        ...(locationName.trim() ? { locationName: locationName.trim() } : {}),
        ...(noteInput.trim() ? { note: noteInput.trim() } : {}),
        ...(receiptImage ? { receiptImage } : {}),
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      applyDeviceSettingsPatch(activeDevice.id, {
        fuelRemainingL: res.device.fuelRemainingL ?? null,
        fuelTankCapacityL: res.device.fuelTankCapacityL ?? 15,
        fuelPct: res.device.fuelPct ?? 0,
        fuelPricePerLiter: res.device.fuelPricePerLiter ?? activeDevice.fuelPricePerLiter ?? 1.5,
        lowFuelAlertState: res.device.lowFuelAlertState ?? 'ok',
      });
      setTotalCostInput('');
      setNoteInput('');
      setReceiptImage(null);
      await loadFuelHistory();
      showToast({
        title: 'Refill Logged',
        message: `Tank: ${res.device.fuelRemainingL?.toFixed(1)}L (${res.device.fuelPct}%)`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Save Failed',
        message: err instanceof Error ? err.message : 'Failed to log fuel',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLog = async (item: ApiFuelLog) => {
    if (!activeDevice) return;
    const confirmed = await showDialog({
      title: 'Delete Fuel Entry?',
      message: `Remove +${item.litersAdded.toFixed(1)}L from ${new Date(item.recordedAt).toLocaleDateString()}?`,
      tone: 'error',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await api.deleteFuelLog(activeDevice.id, item.id);
      await loadFuelHistory();
      showToast({ title: 'Entry Deleted', tone: 'info' });
    } catch (err) {
      showToast({
        title: 'Delete Failed',
        message: err instanceof Error ? err.message : 'Unable to delete entry',
        tone: 'error',
      });
    }
  };

  const handleApplyVogeSpecs = async () => {
    if (!activeDevice) return;
    setSavingSpecs(true);
    try {
      const threshold = Math.max(5, Math.min(50, Math.round(Number(lowAlertInput) || 20)));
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
        message: `15.0L tank · 4.2 L/100km · Low alert ${threshold}%`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Save Failed',
        message: err instanceof Error ? err.message : 'Unable to save tank specs',
        tone: 'error',
      });
    } finally {
      setSavingSpecs(false);
    }
  };

  const tankCap = activeDevice?.fuelTankCapacityL ?? 15;
  const currentL = activeDevice?.fuelRemainingL ?? 0;
  const consumption = activeDevice?.fuelLPer100Km ?? 4.2;
  const estRange = consumption > 0 ? Math.round((currentL / consumption) * 100) : 0;

  const parsedTotal = Number(totalCostInput);
  const parsedLiters = Number(litersInput);
  const estLiters =
    mode === 'add_liters'
      ? parsedLiters
      : mode === 'full_tank'
        ? Number.isFinite(parsedLiters) && parsedLiters > 0
          ? parsedLiters
          : Math.max(0, tankCap - currentL)
        : 0;
  const calcPricePerL =
    Number.isFinite(parsedTotal) && parsedTotal > 0 && Number.isFinite(estLiters) && estLiters > 0
      ? parsedTotal / estLiters
      : null;

  const openLogInMaps = (lat: number, lon: number) => {
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?ll=${lat},${lon}&q=Refuel`
        : `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
    void Linking.openURL(url);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.navigate('/(tabs)' as never)} style={styles.backBtn}>
          <Ionicons name="map-outline" size={18} color={COLORS.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Fuel Tracking</Text>
          <Text style={styles.sub} numberOfLines={1}>
            {activeDevice?.name ?? 'No vehicle'} · {currentL.toFixed(1)}L / {tankCap}L (~{estRange} km)
          </Text>
        </View>
        <Pressable onPress={() => setSettingsOpen((prev) => !prev)} style={styles.backBtn}>
          <Ionicons
            name="options-outline"
            size={18}
            color={settingsOpen ? COLORS.cyanBright : COLORS.textMuted}
          />
        </Pressable>
        <Pressable onPress={() => void loadFuelHistory(true)} style={styles.backBtn}>
          <Ionicons name="refresh" size={18} color={COLORS.cyan} />
        </Pressable>
      </View>

      {devices.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.deviceChips}
          style={{ flexGrow: 0 }}
        >
          {devices.map((d) => (
            <Pressable
              key={d.id}
              onPress={() => setActiveDeviceId(d.id)}
              style={[
                styles.deviceChip,
                activeDevice?.id === d.id && styles.deviceChipActive,
              ]}
            >
              <Text
                style={[
                  styles.deviceChipText,
                  activeDevice?.id === d.id && { color: COLORS.cyanBright },
                ]}
              >
                {d.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadFuelHistory(true)}
            tintColor={COLORS.cyan}
          />
        }
      >
        {settingsOpen && activeDevice ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Tank &amp; Alert Calibration</Text>
            <View style={styles.twoCol}>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>LOW FUEL ALERT (%)</Text>
                <TextInput
                  value={lowAlertInput}
                  onChangeText={setLowAlertInput}
                  keyboardType="numeric"
                  style={styles.input}
                  placeholderTextColor={COLORS.textDim}
                />
              </View>
              <View style={[styles.estBox, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>CURRENT PROFILE</Text>
                <Text style={[styles.estVal, { color: COLORS.cyanBright, fontSize: 13 }]}>
                  {tankCap}L · {consumption} L/100km
                </Text>
              </View>
            </View>
            <Pressable
              disabled={savingSpecs}
              onPress={() => void handleApplyVogeSpecs()}
              style={styles.vogeBtn}
            >
              <Text style={styles.vogeBtnText}>
                {savingSpecs
                  ? 'Saving...'
                  : 'Apply Voge CU525 Specs (15L · 4.2 L/100km)'}
              </Text>
            </Pressable>
          </View>
        ) : null}
        {/* Summary Grid */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>TOTAL ADDED</Text>
            <Text style={[styles.kpiVal, TABULAR_NUMS, { color: COLORS.emerald }]}>
              {(summary?.totalLitersAdded ?? 0).toFixed(1)} L
            </Text>
            <Text style={styles.kpiSub}>{summary?.refillCount ?? 0} refills</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>TOTAL SPENT</Text>
            <Text style={[styles.kpiVal, TABULAR_NUMS, { color: COLORS.amber }]}>
              {(summary?.totalCost ?? 0).toFixed(2)}
            </Text>
            <Text style={styles.kpiSub}>
              Avg {summary?.avgPricePerLiter != null ? `${summary.avgPricePerLiter.toFixed(2)}/L` : '--'}
            </Text>
          </View>
        </View>

        {/* Log Refill Form */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Log Refill / Calibration</Text>

          <View style={styles.modeRow}>
            {(
              [
                { key: 'add_liters', label: 'Add Liters' },
                { key: 'full_tank', label: 'Full Tank' },
                { key: 'set_level', label: 'Set %' },
              ] as const
            ).map((m) => (
              <Pressable
                key={m.key}
                onPress={() => {
                  setMode(m.key);
                  if (m.key === 'full_tank') {
                    const est = Math.max(0.5, Number((tankCap - currentL).toFixed(1)));
                    setLitersInput(String(est));
                  }
                }}
                style={[styles.modeBtn, mode === m.key && styles.modeBtnActive]}
              >
                <Text style={[styles.modeText, mode === m.key && { color: COLORS.cyanBright }]}>
                  {m.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {mode === 'add_liters' || mode === 'full_tank' ? (
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>
                {mode === 'full_tank' ? 'LITERS FILLED (OPTIONAL)' : 'LITERS ADDED'}
              </Text>
              <TextInput
                value={litersInput}
                onChangeText={setLitersInput}
                keyboardType="decimal-pad"
                style={styles.input}
                placeholderTextColor={COLORS.textDim}
              />
            </View>
          ) : null}

          {mode === 'set_level' ? (
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>TANK LEVEL (%)</Text>
              <TextInput
                value={percentInput}
                onChangeText={setPercentInput}
                keyboardType="number-pad"
                style={styles.input}
                placeholderTextColor={COLORS.textDim}
              />
            </View>
          ) : null}

          <View style={styles.twoCol}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>TOTAL PAID</Text>
              <TextInput
                value={totalCostInput}
                onChangeText={setTotalCostInput}
                placeholder="e.g. 100.00"
                keyboardType="decimal-pad"
                style={styles.input}
                placeholderTextColor={COLORS.textDim}
              />
            </View>
            <View style={[styles.estBox, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>CALC. PRICE / L</Text>
              <Text style={[styles.estVal, TABULAR_NUMS]}>
                {calcPricePerL != null ? `${calcPricePerL.toFixed(2)} / L` : '--'}
              </Text>
            </View>
          </View>

          <View style={styles.field}>
            <View style={styles.locLabelRow}>
              <Text style={styles.fieldLabel}>
                REFUEL LOCATION {locCoords ? `(${locCoords.source.toUpperCase()} GPS)` : ''}
              </Text>
              <Pressable onPress={() => void detectLocation()} style={styles.locRefreshBtn}>
                {locLoading ? (
                  <ActivityIndicator size="small" color={COLORS.cyan} />
                ) : (
                  <>
                    <Ionicons name="locate-outline" size={13} color={COLORS.cyan} />
                    <Text style={styles.locRefreshText}>
                      {locCoords ? `${locCoords.lat.toFixed(4)}, ${locCoords.lon.toFixed(4)}` : 'Get GPS'}
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
            <TextInput
              value={locationName}
              onChangeText={(txt) => {
                locationEditedRef.current = true;
                setLocationName(txt);
              }}
              placeholder="Auto-detected station / area"
              placeholderTextColor={COLORS.textDim}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>STATION / NOTE (OPTIONAL)</Text>
            <TextInput
              value={noteInput}
              onChangeText={setNoteInput}
              placeholder="e.g. Shell Ain Atiq"
              placeholderTextColor={COLORS.textDim}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>RECEIPT / PUMP PHOTO</Text>
            {receiptImage ? (
              <View style={styles.previewWrap}>
                <Image source={{ uri: receiptImage }} style={styles.previewImg} />
                <Pressable onPress={() => setReceiptImage(null)} style={styles.removePhotoBtn}>
                  <Ionicons name="close" size={16} color="#fff" />
                </Pressable>
              </View>
            ) : (
              <View style={styles.photoBtnRow}>
                <Pressable onPress={() => void pickPhoto('camera')} style={styles.photoBtn}>
                  <Ionicons name="camera-outline" size={17} color={COLORS.cyan} />
                  <Text style={styles.photoBtnText}>Take Photo</Text>
                </Pressable>
                <Pressable onPress={() => void pickPhoto('gallery')} style={styles.photoBtn}>
                  <Ionicons name="images-outline" size={17} color={COLORS.cyan} />
                  <Text style={styles.photoBtnText}>Gallery</Text>
                </Pressable>
              </View>
            )}
          </View>

          <Pressable
            disabled={!activeDevice || saving}
            onPress={() => void handleSaveRefill()}
            style={[styles.saveBtn, saving && { opacity: 0.6 }]}
          >
            {saving ? (
              <ActivityIndicator color={COLORS.bg} size="small" />
            ) : (
              <Ionicons name="add-circle-outline" size={18} color={COLORS.bg} />
            )}
            <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Fuel Entry'}</Text>
          </Pressable>
        </View>

        {/* Detailed History */}
        <Text style={styles.sectionLabel}>FILLINGS HISTORY ({logs.length})</Text>

        {loading && logs.length === 0 ? (
          <ActivityIndicator color={COLORS.cyan} style={{ marginTop: 20 }} />
        ) : logs.length === 0 ? (
          <Text style={styles.emptyText}>No fuel entries logged yet.</Text>
        ) : (
          logs.map((item) => (
            <View key={item.id} style={styles.logCard}>
              <View style={styles.logLeft}>
                {item.receiptImage ? (
                  <Pressable onPress={() => setPreviewLog(item)} style={styles.thumbWrap}>
                    <Image source={{ uri: item.receiptImage }} style={styles.thumbImg} />
                  </Pressable>
                ) : (
                  <View style={styles.thumbPlaceholder}>
                    <Ionicons name="receipt-outline" size={20} color={COLORS.textDim} />
                  </View>
                )}

                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.logTopRow}>
                    <View style={styles.typeBadge}>
                      <Text style={styles.typeBadgeText}>
                        {item.eventType.replace('_', ' ').toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.logDate}>
                      {new Date(item.recordedAt).toLocaleDateString()} ·{' '}
                      {new Date(item.recordedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>

                  <Text style={[styles.logMain, TABULAR_NUMS]}>
                    +{item.litersAdded.toFixed(2)}L · Tank {item.tankLevelAfterL.toFixed(1)}L
                  </Text>
                  <Text style={[styles.logMeta, TABULAR_NUMS]}>
                    {item.totalCost != null ? `Paid ${item.totalCost.toFixed(2)}` : 'No cost'}
                    {item.pricePerLiter != null ? ` (${item.pricePerLiter.toFixed(2)}/L)` : ''} · Odo{' '}
                    {Math.round(item.odometerKm).toLocaleString()} km
                  </Text>
                  {item.locationName || (item.lat != null && item.lon != null) ? (
                    <Pressable
                      disabled={item.lat == null || item.lon == null}
                      onPress={() => {
                        if (item.lat != null && item.lon != null) {
                          openLogInMaps(item.lat, item.lon);
                        }
                      }}
                      style={styles.logLocRow}
                    >
                      <Ionicons name="location-outline" size={12} color={COLORS.cyan} />
                      <Text style={styles.logLocText} numberOfLines={1}>
                        {item.locationName ?? `${item.lat!.toFixed(4)}, ${item.lon!.toFixed(4)}`}
                      </Text>
                    </Pressable>
                  ) : null}
                  {item.note ? (
                    <Text style={styles.logNote} numberOfLines={2}>
                      {item.note}
                    </Text>
                  ) : null}
                </View>
              </View>

              <Pressable onPress={() => void handleDeleteLog(item)} style={styles.deleteBtn}>
                <Ionicons name="trash-outline" size={16} color={COLORS.rose} />
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>

      {/* Full-Screen Receipt Preview */}
      <Modal
        visible={previewLog?.receiptImage != null}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewLog(null)}
      >
        <Pressable style={styles.lightboxBackdrop} onPress={() => setPreviewLog(null)}>
          <View style={styles.lightboxCard}>
            <View style={styles.lightboxHeader}>
              <Text style={styles.lightboxTitle}>
                {previewLog ? new Date(previewLog.recordedAt).toLocaleString() : ''}
              </Text>
              <Pressable onPress={() => setPreviewLog(null)}>
                <Ionicons name="close" size={22} color={COLORS.text} />
              </Pressable>
            </View>
            {previewLog?.receiptImage ? (
              <Image
                source={{ uri: previewLog.receiptImage }}
                style={styles.lightboxImg}
                resizeMode="contain"
              />
            ) : null}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  sub: { color: COLORS.textMuted, fontSize: 12, fontFamily: MONO_FONT },
  container: { padding: 14, gap: 12, paddingBottom: 32 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    gap: 3,
  },
  kpiLabel: { color: COLORS.textDim, fontSize: 10, fontFamily: MONO_FONT },
  kpiVal: { fontSize: 20, fontWeight: '800' },
  kpiSub: { color: COLORS.textMuted, fontSize: 11 },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  cardTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  modeRow: { flexDirection: 'row', gap: 6 },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
  },
  modeBtnActive: { borderColor: COLORS.cyan, backgroundColor: COLORS.cyanDim },
  modeText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  field: { gap: 4 },
  fieldLabel: { color: COLORS.textDim, fontSize: 10, fontFamily: MONO_FONT },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: COLORS.text,
    fontSize: 14,
  },
  twoCol: { flexDirection: 'row', gap: 10 },
  estBox: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  estVal: { color: COLORS.amber, fontSize: 15, fontWeight: '800', marginTop: 2 },
  photoBtnRow: { flexDirection: 'row', gap: 10 },
  photoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.cyanBorder,
    backgroundColor: COLORS.bg,
  },
  photoBtnText: { color: COLORS.cyanBright, fontSize: 12, fontWeight: '700' },
  previewWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderBright,
  },
  previewImg: { width: '100%', height: 150 },
  removePhotoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.cyan,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 4,
  },
  saveBtnText: { color: COLORS.bg, fontSize: 14, fontWeight: '800' },
  sectionLabel: {
    color: COLORS.textDim,
    fontSize: 11,
    fontFamily: MONO_FONT,
    letterSpacing: 1.1,
    marginTop: 4,
  },
  emptyText: { color: COLORS.textMuted, fontSize: 13 },
  logCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
  },
  logLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  thumbWrap: {
    width: 52,
    height: 52,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
  },
  thumbImg: { width: '100%', height: '100%' },
  thumbPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logTopRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  typeBadge: {
    backgroundColor: COLORS.cyanDim,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  typeBadgeText: { color: COLORS.cyanBright, fontSize: 9, fontWeight: '800', fontFamily: MONO_FONT },
  logDate: { color: COLORS.textDim, fontSize: 11, fontFamily: MONO_FONT },
  logMain: { color: COLORS.emerald, fontSize: 13, fontWeight: '800', marginTop: 3 },
  logMeta: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  logNote: { color: COLORS.text, fontSize: 11, marginTop: 3 },
  deleteBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    padding: 16,
  },
  lightboxCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    padding: 12,
    gap: 10,
  },
  lightboxHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lightboxTitle: { color: COLORS.textMuted, fontSize: 12, fontFamily: MONO_FONT },
  lightboxImg: { width: '100%', height: 420, borderRadius: 12 },
  deviceChips: { paddingHorizontal: 14, paddingBottom: 6, gap: 8 },
  deviceChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  deviceChipActive: { borderColor: COLORS.cyan, backgroundColor: COLORS.cyanDim },
  deviceChipText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  vogeBtn: {
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    alignItems: 'center',
  },
  vogeBtnText: { color: COLORS.emerald, fontSize: 12, fontWeight: '700' },
  locLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  locRefreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: COLORS.cyanDim,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
  },
  locRefreshText: { color: COLORS.cyanBright, fontSize: 10, fontFamily: MONO_FONT },
  logLocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  logLocText: { color: COLORS.cyanBright, fontSize: 11, flex: 1 },
});
