import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  type GestureResponderEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type MapMarkerItem, type MapPolylineItem, TacticalMap } from '../../src/components/TacticalMap';
import {
  api,
  type ApiPosition,
  type ApiStopSegment,
  type ApiTripSegment,
} from '../../src/lib/api';
import { useTelemetry } from '../../src/store/TelemetryProvider';
import { COLORS, MONO_FONT, TABULAR_NUMS } from '../../src/theme/tokens';

const RANGES = [
  { key: '24h', label: '24H', hours: 24 },
  { key: '7d', label: '7D', hours: 168 },
  { key: '30d', label: '30D', hours: 720 },
] as const;

const TRACK_COLORS = [
  COLORS.cyan,
  '#a855f7',
  COLORS.amber,
  COLORS.emerald,
  COLORS.rose,
  '#3b82f6',
] as const;

function formatDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shiftDateString(dateStr: string, deltaDays: number): string {
  const parsed = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return formatDateInput(new Date());
  parsed.setDate(parsed.getDate() + deltaDays);
  return formatDateInput(parsed);
}

function formatDuration(totalMin: number): string {
  const rounded = Math.round(totalMin);
  if (rounded < 1) return '<1m';
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hrs === 0) return `${mins}m`;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

async function fetchAllPositions(
  deviceId: number,
  from: string,
  to: string,
  maxPoints = 2000,
): Promise<ApiPosition[]> {
  const all: ApiPosition[] = [];
  let after: number | undefined;
  while (all.length < maxPoints) {
    const page = await api.getPositions(deviceId, from, to, 1000, after);
    all.push(...page.items);
    if (!page.nextCursor || page.items.length === 0) break;
    after = page.nextCursor;
  }
  return all;
}

export default function PlaybackScreen() {
  const { activeDevice } = useTelemetry();
  const deviceId = activeDevice?.id ?? 0;
  const deviceName = activeDevice?.name ?? 'Select a device';
  const fallbackLat = activeDevice?.lat ?? 33.88355;
  const fallbackLng = activeDevice?.lng ?? -6.96633;

  const [rangeKey, setRangeKey] = useState<'24h' | '7d' | '30d' | 'custom'>('7d');
  const [customFrom, setCustomFrom] = useState(() =>
    formatDateInput(new Date(Date.now() - 7 * 24 * 3600 * 1000)),
  );
  const [customTo, setCustomTo] = useState(() => formatDateInput(new Date()));
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(customFrom);
  const [draftTo, setDraftTo] = useState(customTo);

  const [trips, setTrips] = useState<ApiTripSegment[]>([]);
  const [stops, setStops] = useState<ApiStopSegment[]>([]);
  const [selectedTripIndices, setSelectedTripIndices] = useState<number[]>([]);
  const [allWindowMode, setAllWindowMode] = useState(false);
  const [tracksByIndex, setTracksByIndex] = useState<Record<number, ApiPosition[]>>({});
  const [allWindowPositions, setAllWindowPositions] = useState<ApiPosition[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingTrip, setLoadingTrip] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMult, setSpeedMult] = useState(2);
  const [trackWidth, setTrackWidth] = useState(1);

  const resolveWindow = useCallback(() => {
    if (rangeKey === 'custom') {
      const start = new Date(`${customFrom}T00:00:00`);
      const end = new Date(`${customTo}T23:59:59.999`);
      const validStart = Number.isNaN(start.getTime())
        ? new Date(Date.now() - 7 * 24 * 3600 * 1000)
        : start;
      const validEnd = Number.isNaN(end.getTime()) ? new Date() : end;
      return {
        from: (validStart <= validEnd ? validStart : validEnd).toISOString(),
        to: (validStart <= validEnd ? validEnd : validStart).toISOString(),
      };
    }
    const hours = RANGES.find((r) => r.key === rangeKey)?.hours ?? 168;
    const to = new Date().toISOString();
    const from = new Date(Date.now() - hours * 3600 * 1000).toISOString();
    return { from, to };
  }, [rangeKey, customFrom, customTo]);

  const loadTripsForIndices = useCallback(
    async (
      targetDeviceId: number,
      tripList: ApiTripSegment[],
      indices: number[],
    ) => {
      if (indices.length === 0) {
        setTracksByIndex({});
        return;
      }
      const ranges = indices
        .map((idx) => {
          const trip = tripList[idx];
          if (!trip) return null;
          return { id: String(idx), from: trip.startTime, to: trip.endTime };
        })
        .filter((r): r is { id: string; from: string; to: string } => r !== null)
        .slice(0, 15);

      if (ranges.length === 0) {
        setTracksByIndex({});
        return;
      }

      const res = await api.getPositionsBatch(targetDeviceId, ranges, 1000);
      const nextMap: Record<number, ApiPosition[]> = {};
      for (const track of res.tracks) {
        const idx = Number(track.id);
        if (Number.isInteger(idx)) {
          nextMap[idx] = track.items;
        }
      }
      setTracksByIndex(nextMap);
    },
    [],
  );

  const loadPlayback = useCallback(async () => {
    if (!deviceId) return;
    setLoading(true);
    setPlaying(false);
    setCursor(0);
    setSelectedTripIndices([]);
    setAllWindowMode(false);
    setTracksByIndex({});
    setAllWindowPositions([]);
    setErrorMsg(null);
    try {
      const { from, to } = resolveWindow();
      const [tripsRes, stopsRes] = await Promise.all([
        api.getTrips(deviceId, from, to),
        api.getStops(deviceId, from, to),
      ]);

      const sortedTrips = [...tripsRes.trips].reverse();
      setTrips(sortedTrips);
      setStops(stopsRes.stops);

      if (sortedTrips.length > 0) {
        setSelectedTripIndices([0]);
        await loadTripsForIndices(deviceId, sortedTrips, [0]);
      } else {
        setAllWindowMode(true);
        const pts = await fetchAllPositions(deviceId, from, to, 2000);
        setAllWindowPositions(pts);
      }
    } catch (err) {
      setTrips([]);
      setStops([]);
      setTracksByIndex({});
      setAllWindowPositions([]);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load playback');
    } finally {
      setLoading(false);
    }
  }, [deviceId, loadTripsForIndices, resolveWindow]);

  useEffect(() => {
    void loadPlayback();
  }, [loadPlayback]);

  const toggleTripSelection = async (idx: number) => {
    if (!deviceId) return;
    const exists = selectedTripIndices.includes(idx);
    const nextIndices = exists
      ? selectedTripIndices.filter((i) => i !== idx)
      : [...selectedTripIndices, idx].slice(0, 15);

    setPlaying(false);
    setCursor(0);
    setAllWindowMode(false);
    setSelectedTripIndices(nextIndices);
    setLoadingTrip(true);
    setErrorMsg(null);
    try {
      await loadTripsForIndices(deviceId, trips, nextIndices);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load trip trajectory');
    } finally {
      setLoadingTrip(false);
    }
  };

  const selectAllWindow = async () => {
    if (!deviceId) return;
    setPlaying(false);
    setCursor(0);
    setSelectedTripIndices([]);
    setAllWindowMode(true);
    setLoadingTrip(true);
    setErrorMsg(null);
    try {
      const { from, to } = resolveWindow();
      const pts = await fetchAllPositions(deviceId, from, to, 2000);
      setAllWindowPositions(pts);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load window trajectory');
    } finally {
      setLoadingTrip(false);
    }
  };

  const clearSelection = () => {
    setPlaying(false);
    setCursor(0);
    setAllWindowMode(false);
    setSelectedTripIndices([]);
    setTracksByIndex({});
    setAllWindowPositions([]);
  };

  const orderedSelectedIndices = useMemo(
    () => [...selectedTripIndices].sort((a, b) => b - a),
    [selectedTripIndices],
  );

  const positions = useMemo<ApiPosition[]>(() => {
    if (allWindowMode) return allWindowPositions;
    const combined: ApiPosition[] = [];
    for (const idx of orderedSelectedIndices) {
      const pts = tracksByIndex[idx];
      if (pts && pts.length > 0) combined.push(...pts);
    }
    return combined;
  }, [allWindowMode, allWindowPositions, orderedSelectedIndices, tracksByIndex]);

  useEffect(() => {
    if (!playing || positions.length < 2) return;
    const interval = setInterval(() => {
      setCursor((prev) => {
        if (prev >= positions.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, Math.max(80, 600 / speedMult));
    return () => clearInterval(interval);
  }, [playing, positions.length, speedMult]);

  const handleScrub = (e: GestureResponderEvent) => {
    if (positions.length < 2 || trackWidth <= 0) return;
    const ratio = Math.min(1, Math.max(0, e.nativeEvent.locationX / trackWidth));
    setCursor(Math.round(ratio * (positions.length - 1)));
  };

  const currentPoint = positions[cursor] ?? null;

  const polylines = useMemo<MapPolylineItem[]>(() => {
    if (allWindowMode) {
      if (allWindowPositions.length < 2) return [];
      return [
        {
          id: 'route-window',
          coordinates: allWindowPositions.map((p) => ({ latitude: p.lat, longitude: p.lon })),
          color: COLORS.cyan,
          width: 4,
        },
      ];
    }

    const lines: MapPolylineItem[] = [];
    selectedTripIndices.forEach((idx, slot) => {
      const pts = tracksByIndex[idx];
      const color = TRACK_COLORS[slot % TRACK_COLORS.length];
      if (pts && pts.length >= 2) {
        lines.push({
          id: `trip-${idx}`,
          coordinates: pts.map((p) => ({ latitude: p.lat, longitude: p.lon })),
          color,
          width: 4,
        });
      } else if (trips[idx]) {
        const t = trips[idx];
        lines.push({
          id: `trip-${idx}`,
          coordinates: [
            { latitude: t.startLat, longitude: t.startLon },
            { latitude: t.endLat, longitude: t.endLon },
          ],
          color,
          width: 4,
        });
      }
    });
    return lines;
  }, [allWindowMode, allWindowPositions, selectedTripIndices, tracksByIndex, trips]);

  const stopMarkers = useMemo(
    () =>
      stops.slice(0, 15).map((s, idx) => ({
        id: `stop-${idx}`,
        latitude: s.lat,
        longitude: s.lon,
        title: `Stop (${Math.round(s.durationMin)}m)`,
        tintColor: COLORS.amber,
      })),
    [stops],
  );

  const markers = useMemo(() => {
    const list: MapMarkerItem[] = [...stopMarkers];
    if (currentPoint) {
      list.push({
        id: 'playback-head',
        latitude: currentPoint.lat,
        longitude: currentPoint.lon,
        title: deviceName,
        tintColor: COLORS.cyanBright,
      });
    } else if (polylines[0]?.coordinates[0]) {
      list.push({
        id: 'playback-start',
        latitude: polylines[0].coordinates[0].latitude,
        longitude: polylines[0].coordinates[0].longitude,
        title: 'Start',
        tintColor: COLORS.emerald,
      });
    }
    return list;
  }, [currentPoint, deviceName, polylines, stopMarkers]);

  const selectedTotals = useMemo(() => {
    const selectedTrips = selectedTripIndices
      .map((idx) => trips[idx])
      .filter((t): t is ApiTripSegment => Boolean(t));
    if (selectedTrips.length === 0) {
      return { distanceKm: 0, durationMin: 0, fuelL: 0, avgSpeedKmh: 0, maxSpeedKmh: 0 };
    }
    let distanceKm = 0;
    let durationMin = 0;
    let fuelL = 0;
    let weightedSpeed = 0;
    let maxSpeedKmh = 0;
    for (const t of selectedTrips) {
      distanceKm += t.distanceKm;
      durationMin += t.durationMin;
      fuelL += t.estimatedFuelL;
      weightedSpeed += t.avgSpeedKmh * Math.max(t.durationMin, 0);
      if (t.maxSpeedKmh > maxSpeedKmh) maxSpeedKmh = t.maxSpeedKmh;
    }
    const avgSpeedKmh =
      durationMin > 0
        ? weightedSpeed / durationMin
        : selectedTrips.reduce((acc, t) => acc + t.avgSpeedKmh, 0) / selectedTrips.length;
    return { distanceKm, durationMin, fuelL, avgSpeedKmh, maxSpeedKmh };
  }, [selectedTripIndices, trips]);

  const mapLat = currentPoint?.lat ?? polylines[0]?.coordinates[0]?.latitude ?? fallbackLat;
  const mapLng = currentPoint?.lon ?? polylines[0]?.coordinates[0]?.longitude ?? fallbackLng;

  const openDatePicker = () => {
    setDraftFrom(customFrom);
    setDraftTo(customTo);
    setDateModalOpen(true);
  };

  const applyCustomDates = () => {
    const startOk = /^\d{4}-\d{2}-\d{2}$/.test(draftFrom.trim());
    const endOk = /^\d{4}-\d{2}-\d{2}$/.test(draftTo.trim());
    if (!startOk || !endOk) return;
    setCustomFrom(draftFrom.trim());
    setCustomTo(draftTo.trim());
    setRangeKey('custom');
    setDateModalOpen(false);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
          <Text style={styles.title}>Route Playback</Text>
          <Text style={styles.sub} numberOfLines={1}>
            {deviceName} · {positions.length} pts
            {rangeKey === 'custom' ? ` · ${customFrom} → ${customTo}` : ''}
          </Text>
        </View>
        <View style={styles.rangeRow}>
          {RANGES.map((r) => (
            <Pressable
              key={r.key}
              onPress={() => setRangeKey(r.key)}
              style={[styles.rangePill, rangeKey === r.key && styles.rangePillActive]}
            >
              <Text style={[styles.rangeText, rangeKey === r.key && { color: COLORS.bg }]}>
                {r.label}
              </Text>
            </Pressable>
          ))}
          <Pressable
            onPress={openDatePicker}
            style={[styles.rangePill, styles.datePill, rangeKey === 'custom' && styles.rangePillActive]}
          >
            <Ionicons
              name="calendar-outline"
              size={14}
              color={rangeKey === 'custom' ? COLORS.bg : COLORS.cyan}
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.mapWrap}>
        <TacticalMap
          latitude={mapLat}
          longitude={mapLng}
          zoom={13}
          markers={markers}
          polylines={polylines}
        />
        {loading || loadingTrip ? (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator color={COLORS.cyan} />
          </View>
        ) : null}
      </View>

      {/* Player Controls */}
      <View style={styles.playerBar}>
        <Pressable
          disabled={positions.length < 2}
          onPress={() => {
            if (cursor >= positions.length - 1) setCursor(0);
            setPlaying((p) => !p);
          }}
          style={[styles.playBtn, positions.length < 2 && { opacity: 0.4 }]}
        >
          <Ionicons name={playing ? 'pause' : 'play'} size={18} color={COLORS.bg} />
        </Pressable>

        <View style={{ flex: 1 }}>
          <View style={styles.playerStats}>
            <Text style={[styles.playerTime, TABULAR_NUMS]}>
              {currentPoint ? new Date(currentPoint.recordedAt).toLocaleTimeString() : '--:--'}
            </Text>
            <Text style={[styles.playerSpeed, TABULAR_NUMS]}>
              {currentPoint ? `${Math.round(currentPoint.speedKmh)} km/h` : '0 km/h'}
            </Text>
          </View>
          <View
            onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
            onStartShouldSetResponder={() => true}
            onResponderGrant={handleScrub}
            onResponderMove={handleScrub}
            style={styles.progressTouchArea}
          >
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width:
                      positions.length > 1
                        ? `${Math.round((cursor / (positions.length - 1)) * 100)}%`
                        : '0%',
                  },
                ]}
              />
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => setSpeedMult((m) => (m === 8 ? 1 : m * 2))}
          style={styles.speedPill}
        >
          <Text style={styles.speedPillText}>{speedMult}x</Text>
        </Pressable>
      </View>

      {errorMsg ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <Pressable onPress={() => void loadPlayback()}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : null}

      <ScrollView style={styles.tripsList} contentContainerStyle={{ paddingBottom: 20 }}>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionLabel}>
              TRAJECTS ({trips.length})
              {selectedTripIndices.length > 0 && !allWindowMode
                ? ` · ${selectedTripIndices.length} SELECTED`
                : ''}
            </Text>
          </View>
          <View style={styles.sectionActions}>
            {selectedTripIndices.length > 0 ? (
              <Pressable onPress={clearSelection} style={styles.allChip}>
                <Text style={styles.allChipText}>Clear</Text>
              </Pressable>
            ) : null}
            {trips.length > 0 ? (
              <Pressable
                onPress={() => void selectAllWindow()}
                style={[styles.allChip, allWindowMode && styles.allChipActive]}
              >
                <Text
                  style={[
                    styles.allChipText,
                    allWindowMode && { color: COLORS.cyanBright },
                  ]}
                >
                  All Window
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {selectedTripIndices.length > 0 && !allWindowMode ? (
          <View style={styles.summaryBar}>
            <Text style={[styles.summaryMain, TABULAR_NUMS]}>
              {selectedTotals.distanceKm.toFixed(1)} km · {formatDuration(selectedTotals.durationMin)} ·{' '}
              {selectedTotals.fuelL.toFixed(1)}L
            </Text>
            <Text style={[styles.summarySub, TABULAR_NUMS]}>
              Avg {Math.round(selectedTotals.avgSpeedKmh)} km/h · Max{' '}
              {Math.round(selectedTotals.maxSpeedKmh)} km/h
            </Text>
          </View>
        ) : null}

        {trips.length === 0 && !loading ? (
          <Text style={styles.emptyText}>
            No trajects recorded in this date range. Try another date or 30D.
          </Text>
        ) : (
          trips.map((t, idx) => {
            const slot = selectedTripIndices.indexOf(idx);
            const selected = slot !== -1;
            const trackColor = selected ? TRACK_COLORS[slot % TRACK_COLORS.length] : COLORS.border;
            return (
              <Pressable
                key={`${t.startTime}-${idx}`}
                onPress={() => void toggleTripSelection(idx)}
                style={[
                  styles.tripCard,
                  selected && {
                    borderColor: trackColor,
                    backgroundColor: 'rgba(34, 211, 238, 0.08)',
                  },
                ]}
              >
                <View style={styles.tripHeader}>
                  <View style={styles.tripTitleWrap}>
                    <View
                      style={[
                        styles.checkBox,
                        selected && { backgroundColor: trackColor, borderColor: trackColor },
                      ]}
                    >
                      {selected ? (
                        <Ionicons name="checkmark" size={12} color={COLORS.bg} />
                      ) : null}
                    </View>
                    <Text style={styles.tripTime}>
                      {new Date(t.startTime).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                      })}{' '}
                      ·{' '}
                      {new Date(t.startTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {' → '}
                      {new Date(t.endTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.tripDist,
                      TABULAR_NUMS,
                      selected && { color: trackColor },
                    ]}
                  >
                    {t.distanceKm.toFixed(1)} km
                  </Text>
                </View>
                <Text style={styles.tripMeta}>
                  {Math.round(t.durationMin)}m · Avg {Math.round(t.avgSpeedKmh)} km/h · Max{' '}
                  {Math.round(t.maxSpeedKmh)} km/h · Fuel {t.estimatedFuelL.toFixed(1)}L
                </Text>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {/* Custom Date Range Modal */}
      <Modal
        visible={dateModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDateModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setDateModalOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <Text style={styles.modalTitle}>Filter Playback Dates</Text>

            <View style={styles.quickDateRow}>
              <Pressable
                onPress={() => {
                  const today = formatDateInput(new Date());
                  setDraftFrom(today);
                  setDraftTo(today);
                }}
                style={styles.quickDateChip}
              >
                <Text style={styles.quickDateText}>Today</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const yest = formatDateInput(new Date(Date.now() - 24 * 3600 * 1000));
                  setDraftFrom(yest);
                  setDraftTo(yest);
                }}
                style={styles.quickDateChip}
              >
                <Text style={styles.quickDateText}>Yesterday</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setDraftFrom(formatDateInput(new Date(Date.now() - 3 * 24 * 3600 * 1000)));
                  setDraftTo(formatDateInput(new Date()));
                }}
                style={styles.quickDateChip}
              >
                <Text style={styles.quickDateText}>Last 3D</Text>
              </Pressable>
            </View>

            <Text style={styles.dateFieldLabel}>FROM (YYYY-MM-DD)</Text>
            <View style={styles.dateInputRow}>
              <Pressable
                onPress={() => setDraftFrom((d) => shiftDateString(d, -1))}
                style={styles.stepBtn}
              >
                <Text style={styles.stepBtnText}>-1d</Text>
              </Pressable>
              <TextInput
                value={draftFrom}
                onChangeText={setDraftFrom}
                placeholder="2026-12-01"
                placeholderTextColor={COLORS.textDim}
                style={styles.dateInput}
              />
              <Pressable
                onPress={() => setDraftFrom((d) => shiftDateString(d, 1))}
                style={styles.stepBtn}
              >
                <Text style={styles.stepBtnText}>+1d</Text>
              </Pressable>
            </View>

            <Text style={styles.dateFieldLabel}>TO (YYYY-MM-DD)</Text>
            <View style={styles.dateInputRow}>
              <Pressable
                onPress={() => setDraftTo((d) => shiftDateString(d, -1))}
                style={styles.stepBtn}
              >
                <Text style={styles.stepBtnText}>-1d</Text>
              </Pressable>
              <TextInput
                value={draftTo}
                onChangeText={setDraftTo}
                placeholder="2026-12-05"
                placeholderTextColor={COLORS.textDim}
                style={styles.dateInput}
              />
              <Pressable
                onPress={() => setDraftTo((d) => shiftDateString(d, 1))}
                style={styles.stepBtn}
              >
                <Text style={styles.stepBtnText}>+1d</Text>
              </Pressable>
            </View>

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setDateModalOpen(false)}
                style={[styles.modalBtn, styles.modalCancelBtn]}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={applyCustomDates}
                style={[styles.modalBtn, styles.modalApplyBtn]}
              >
                <Text style={styles.modalApplyText}>Apply Dates</Text>
              </Pressable>
            </View>
          </Pressable>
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
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  title: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  sub: { color: COLORS.textMuted, fontSize: 12, fontFamily: MONO_FONT },
  rangeRow: { flexDirection: 'row', gap: 6 },
  rangePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datePill: { paddingHorizontal: 9 },
  rangePillActive: { backgroundColor: COLORS.cyan, borderColor: COLORS.cyan },
  rangeText: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700', fontFamily: MONO_FONT },
  mapWrap: {
    height: 250,
    marginHorizontal: 14,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(9,9,11,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    margin: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  playBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerStats: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  playerTime: { color: COLORS.textMuted, fontSize: 11, fontFamily: MONO_FONT },
  playerSpeed: { color: COLORS.cyanBright, fontSize: 12, fontFamily: MONO_FONT, fontWeight: '700' },
  progressTouchArea: { paddingVertical: 8 },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: COLORS.border, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.cyan },
  speedPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    backgroundColor: COLORS.cyanDim,
  },
  speedPillText: { color: COLORS.cyanBright, fontSize: 11, fontFamily: MONO_FONT, fontWeight: '700' },
  errorBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 14,
    marginBottom: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.roseDim,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
  },
  errorText: { color: COLORS.rose, fontSize: 12, flex: 1 },
  retryText: { color: COLORS.cyanBright, fontSize: 12, fontWeight: '700', marginLeft: 10 },
  tripsList: { flex: 1, paddingHorizontal: 14 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  sectionLabel: {
    color: COLORS.textDim,
    fontSize: 11,
    fontFamily: MONO_FONT,
    letterSpacing: 1.1,
  },
  sectionActions: { flexDirection: 'row', gap: 6 },
  allChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  allChipActive: { borderColor: COLORS.cyan, backgroundColor: COLORS.cyanDim },
  allChipText: { color: COLORS.textMuted, fontSize: 11, fontWeight: '600' },
  summaryBar: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
    gap: 2,
  },
  summaryMain: {
    color: COLORS.cyanBright,
    fontSize: 13,
    fontWeight: '800',
    fontFamily: MONO_FONT,
  },
  summarySub: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontFamily: MONO_FONT,
  },
  emptyText: { color: COLORS.textMuted, fontSize: 13 },
  tripCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  tripHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  tripTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  checkBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: COLORS.borderBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripTime: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  tripDist: { color: COLORS.cyan, fontSize: 13, fontFamily: MONO_FONT, fontWeight: '700' },
  tripMeta: { color: COLORS.textMuted, fontSize: 12, marginTop: 4, paddingLeft: 26 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    padding: 18,
    gap: 10,
  },
  modalTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  quickDateRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  quickDateChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
  },
  quickDateText: { color: COLORS.cyanBright, fontSize: 12, fontWeight: '700' },
  dateFieldLabel: {
    color: COLORS.textDim,
    fontSize: 10,
    fontFamily: MONO_FONT,
    marginTop: 4,
  },
  dateInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
  },
  stepBtnText: { color: COLORS.textMuted, fontSize: 12, fontFamily: MONO_FONT, fontWeight: '700' },
  dateInput: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: COLORS.text,
    fontFamily: MONO_FONT,
    fontSize: 13,
    textAlign: 'center',
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  modalCancelBtn: { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.border },
  modalCancelText: { color: COLORS.textMuted, fontWeight: '700', fontSize: 14 },
  modalApplyBtn: { backgroundColor: COLORS.cyan, borderColor: COLORS.cyan },
  modalApplyText: { color: COLORS.bg, fontWeight: '800', fontSize: 14 },
});
