import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  type GestureResponderEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type MapMarkerItem, TacticalMap } from '../../src/components/TacticalMap';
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

async function fetchAllPositions(
  deviceId: number,
  from: string,
  to: string,
  maxPoints = 4000,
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

  const [rangeKey, setRangeKey] = useState<'24h' | '7d' | '30d'>('7d');
  const [positions, setPositions] = useState<ApiPosition[]>([]);
  const [trips, setTrips] = useState<ApiTripSegment[]>([]);
  const [stops, setStops] = useState<ApiStopSegment[]>([]);
  const [selectedTripIdx, setSelectedTripIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingTrip, setLoadingTrip] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMult, setSpeedMult] = useState(2);
  const [trackWidth, setTrackWidth] = useState(1);

  const loadPlayback = useCallback(async () => {
    if (!deviceId) return;
    setLoading(true);
    setPlaying(false);
    setCursor(0);
    setSelectedTripIdx(null);
    setErrorMsg(null);
    try {
      const hours = RANGES.find((r) => r.key === rangeKey)?.hours ?? 168;
      const to = new Date().toISOString();
      const from = new Date(Date.now() - hours * 3600 * 1000).toISOString();

      const [tripsRes, stopsRes] = await Promise.all([
        api.getTrips(deviceId, from, to),
        api.getStops(deviceId, from, to),
      ]);

      const sortedTrips = [...tripsRes.trips].reverse();
      setTrips(sortedTrips);
      setStops(stopsRes.stops);

      if (sortedTrips.length > 0) {
        setSelectedTripIdx(0);
        const pts = await fetchAllPositions(
          deviceId,
          sortedTrips[0].startTime,
          sortedTrips[0].endTime,
        );
        setPositions(pts);
      } else {
        const pts = await fetchAllPositions(deviceId, from, to, 2000);
        setPositions(pts);
      }
    } catch (err) {
      setPositions([]);
      setTrips([]);
      setStops([]);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load playback');
    } finally {
      setLoading(false);
    }
  }, [deviceId, rangeKey]);

  useEffect(() => {
    void loadPlayback();
  }, [loadPlayback]);

  const selectTrip = async (idx: number | null) => {
    if (!deviceId) return;
    setPlaying(false);
    setCursor(0);
    setSelectedTripIdx(idx);
    setLoadingTrip(true);
    setErrorMsg(null);
    try {
      if (idx === null) {
        const hours = RANGES.find((r) => r.key === rangeKey)?.hours ?? 168;
        const to = new Date().toISOString();
        const from = new Date(Date.now() - hours * 3600 * 1000).toISOString();
        const pts = await fetchAllPositions(deviceId, from, to, 2000);
        setPositions(pts);
      } else {
        const trip = trips[idx];
        if (!trip) return;
        const pts = await fetchAllPositions(deviceId, trip.startTime, trip.endTime);
        setPositions(pts);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load trip trajectory');
    } finally {
      setLoadingTrip(false);
    }
  };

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

  const polylineCoords = useMemo(() => {
    if (positions.length >= 2) {
      return positions.map((p) => ({ latitude: p.lat, longitude: p.lon }));
    }
    if (selectedTripIdx !== null && trips[selectedTripIdx]) {
      const t = trips[selectedTripIdx];
      return [
        { latitude: t.startLat, longitude: t.startLon },
        { latitude: t.endLat, longitude: t.endLon },
      ];
    }
    return [];
  }, [positions, selectedTripIdx, trips]);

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
    } else if (polylineCoords[0]) {
      list.push({
        id: 'playback-start',
        latitude: polylineCoords[0].latitude,
        longitude: polylineCoords[0].longitude,
        title: 'Start',
        tintColor: COLORS.emerald,
      });
    }
    return list;
  }, [currentPoint, deviceName, polylineCoords, stopMarkers]);

  const mapLat = currentPoint?.lat ?? polylineCoords[0]?.latitude ?? fallbackLat;
  const mapLng = currentPoint?.lon ?? polylineCoords[0]?.longitude ?? fallbackLng;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Route Playback</Text>
          <Text style={styles.sub}>
            {deviceName} · {positions.length} pts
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
        </View>
      </View>

      <View style={styles.mapWrap}>
        <TacticalMap
          latitude={mapLat}
          longitude={mapLng}
          zoom={13}
          markers={markers}
          polylines={
            polylineCoords.length >= 2
              ? [{ id: 'route', coordinates: polylineCoords, color: COLORS.cyan, width: 4 }]
              : []
          }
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
          <Text style={styles.sectionLabel}>TRAJECTS ({trips.length})</Text>
          {trips.length > 0 ? (
            <Pressable
              onPress={() => void selectTrip(null)}
              style={[
                styles.allChip,
                selectedTripIdx === null && styles.allChipActive,
              ]}
            >
              <Text
                style={[
                  styles.allChipText,
                  selectedTripIdx === null && { color: COLORS.cyanBright },
                ]}
              >
                All Window
              </Text>
            </Pressable>
          ) : null}
        </View>

        {trips.length === 0 && !loading ? (
          <Text style={styles.emptyText}>
            No trajects recorded in the last {rangeKey.toUpperCase()}. Try switching to 30D.
          </Text>
        ) : (
          trips.map((t, idx) => {
            const selected = selectedTripIdx === idx;
            return (
              <Pressable
                key={`${t.startTime}-${idx}`}
                onPress={() => void selectTrip(idx)}
                style={[styles.tripCard, selected && styles.tripCardActive]}
              >
                <View style={styles.tripHeader}>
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
                  <Text style={[styles.tripDist, TABULAR_NUMS]}>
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
  },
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
  },
  sectionLabel: {
    color: COLORS.textDim,
    fontSize: 11,
    fontFamily: MONO_FONT,
    letterSpacing: 1.2,
  },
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
  emptyText: { color: COLORS.textMuted, fontSize: 13 },
  tripCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  tripCardActive: {
    borderColor: COLORS.cyan,
    backgroundColor: COLORS.cyanDim,
  },
  tripHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tripTime: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  tripDist: { color: COLORS.cyan, fontSize: 13, fontFamily: MONO_FONT, fontWeight: '700' },
  tripMeta: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
});
