import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFeedback } from '../../src/components/FeedbackProvider';
import { TacticalMap } from '../../src/components/TacticalMap';
import { api, type ApiGeofence } from '../../src/lib/api';
import { useTelemetry } from '../../src/store/TelemetryProvider';
import { COLORS, MONO_FONT } from '../../src/theme/tokens';

export default function GeofencesScreen() {
  const { geofences, activeDevice, refreshAll } = useTelemetry();
  const { showToast, showDialog } = useFeedback();

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [fenceType, setFenceType] = useState<'circle' | 'polygon'>('circle');
  const [center, setCenter] = useState<{ latitude: number; longitude: number }>({
    latitude: activeDevice?.lat ?? 33.88355,
    longitude: activeDevice?.lng ?? -6.96633,
  });
  const [radiusM, setRadiusM] = useState('350');
  const [vertices, setVertices] = useState<{ latitude: number; longitude: number }[]>([]);
  const [alertOnEnter, setAlertOnEnter] = useState(true);
  const [alertOnExit, setAlertOnExit] = useState(true);
  const [saving, setSaving] = useState(false);

  const openCreator = () => {
    setName('');
    setFenceType('circle');
    setCenter({
      latitude: activeDevice?.lat ?? 33.88355,
      longitude: activeDevice?.lng ?? -6.96633,
    });
    setRadiusM('350');
    setVertices([]);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      showToast({ title: 'Name Required', message: 'Enter a geofence name.', tone: 'warning' });
      return;
    }
    setSaving(true);
    try {
      if (fenceType === 'circle') {
        const radius = Math.max(50, Number(radiusM) || 350);
        const created = await api.createGeofence({
          name: name.trim(),
          fenceType: 'circle',
          centerLat: center.latitude,
          centerLon: center.longitude,
          radiusM: radius,
          alertOnEnter,
          alertOnExit,
        });
        if (activeDevice) {
          await api.bindGeofence(activeDevice.id, created.id).catch(() => undefined);
        }
      } else {
        if (vertices.length < 3) {
          showToast({
            title: 'Need 3+ Points',
            message: 'Tap at least 3 points on the map for a polygon.',
            tone: 'warning',
          });
          setSaving(false);
          return;
        }
        const created = await api.createGeofence({
          name: name.trim(),
          fenceType: 'polygon',
          polygonCoords: vertices.map((v) => [v.longitude, v.latitude]),
          alertOnEnter,
          alertOnExit,
        });
        if (activeDevice) {
          await api.bindGeofence(activeDevice.id, created.id).catch(() => undefined);
        }
      }
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setModalOpen(false);
      await refreshAll();
      showToast({ title: 'Geofence Saved', message: `"${name.trim()}" is active.`, tone: 'success' });
    } catch (err) {
      showToast({
        title: 'Save Failed',
        message: err instanceof Error ? err.message : 'Unable to create geofence',
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (gf: ApiGeofence) => {
    try {
      await api.updateGeofence(gf.id, { active: !gf.active });
      await refreshAll();
    } catch (err) {
      showToast({
        title: 'Update Failed',
        message: err instanceof Error ? err.message : 'Unable to update',
        tone: 'error',
      });
    }
  };

  const handleDelete = (gf: ApiGeofence) => {
    void showDialog({
      title: 'Delete Geofence?',
      message: `Remove "${gf.name}"?`,
      tone: 'error',
      confirmLabel: 'Delete',
      destructive: true,
    }).then((confirmed) => {
      if (confirmed) {
        void api.deleteGeofence(gf.id).then(refreshAll);
      }
    });
  };

  const bindToActive = async (gf: ApiGeofence) => {
    if (!activeDevice) return;
    try {
      await api.bindGeofence(activeDevice.id, gf.id);
      showToast({
        title: 'Geofence Bound',
        message: `"${gf.name}" is now monitoring ${activeDevice.name}.`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Bind Failed',
        message: err instanceof Error ? err.message : 'Unable to bind',
        tone: 'error',
      });
    }
  };

  const mapCircles = useMemo(
    () =>
      geofences
        .filter((g) => g.fenceType === 'circle' && g.centerLat != null && g.centerLon != null)
        .map((g) => ({
          id: `c-${g.id}`,
          center: { latitude: g.centerLat!, longitude: g.centerLon! },
          radius: g.radiusM ?? 250,
          fillColor: g.active ? 'rgba(34, 211, 238, 0.16)' : 'rgba(113, 113, 122, 0.12)',
          strokeColor: g.active ? COLORS.cyan : COLORS.textDim,
          strokeWidth: 2,
        })),
    [geofences],
  );

  const mapPolygons = useMemo(
    () =>
      geofences
        .filter((g) => g.fenceType === 'polygon' && (g.polygonCoords?.length ?? 0) >= 3)
        .map((g) => ({
          id: `p-${g.id}`,
          coordinates: g.polygonCoords!.map(([lon, lat]) => ({ latitude: lat, longitude: lon })),
          fillColor: g.active ? 'rgba(16, 185, 129, 0.16)' : 'rgba(113, 113, 122, 0.12)',
          strokeColor: g.active ? COLORS.emerald : COLORS.textDim,
          strokeWidth: 2,
        })),
    [geofences],
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>PostGIS Geofences</Text>
          <Text style={styles.sub}>{geofences.length} configured zones</Text>
        </View>
        <Pressable onPress={openCreator} style={styles.addBtn}>
          <Ionicons name="add" size={18} color={COLORS.bg} />
          <Text style={styles.addBtnText}>New Zone</Text>
        </Pressable>
      </View>

      <View style={styles.mapPreview}>
        <TacticalMap
          latitude={activeDevice?.lat ?? 33.88355}
          longitude={activeDevice?.lng ?? -6.96633}
          zoom={13}
          circles={mapCircles}
          polygons={mapPolygons}
        />
      </View>

      <ScrollView style={styles.list} contentContainerStyle={{ paddingBottom: 24 }}>
        {geofences.length === 0 ? (
          <Text style={styles.emptyText}>No geofences yet. Tap New Zone to draw one.</Text>
        ) : (
          geofences.map((gf) => (
            <View key={gf.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{gf.name}</Text>
                  <Text style={styles.cardMeta}>
                    {gf.fenceType === 'circle'
                      ? `Circle · ${gf.radiusM ?? 250}m radius`
                      : `Polygon · ${gf.polygonCoords?.length ?? 0} vertices`}
                    {' · '}
                    {gf.alertOnEnter ? 'Enter ' : ''}
                    {gf.alertOnExit ? 'Exit' : ''}
                  </Text>
                </View>
                <Switch
                  value={gf.active}
                  onValueChange={() => void toggleActive(gf)}
                  trackColor={{ false: COLORS.border, true: COLORS.cyanBorder }}
                  thumbColor={gf.active ? COLORS.cyan : COLORS.textDim}
                />
              </View>

              <View style={styles.cardActions}>
                {activeDevice ? (
                  <Pressable onPress={() => void bindToActive(gf)} style={styles.actionChip}>
                    <Ionicons name="link-outline" size={14} color={COLORS.cyan} />
                    <Text style={styles.actionChipText}>Bind to {activeDevice.name}</Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={() => handleDelete(gf)} style={styles.deleteChip}>
                  <Ionicons name="trash-outline" size={14} color={COLORS.rose} />
                  <Text style={styles.deleteChipText}>Delete</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <Modal visible={modalOpen} animationType="slide">
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Create Geofence</Text>
            <Pressable onPress={() => setModalOpen(false)}>
              <Ionicons name="close" size={24} color={COLORS.text} />
            </Pressable>
          </View>

          <View style={styles.typeRow}>
            <Pressable
              onPress={() => setFenceType('circle')}
              style={[styles.typeBtn, fenceType === 'circle' && styles.typeBtnActive]}
            >
              <Text
                style={[styles.typeBtnText, fenceType === 'circle' && { color: COLORS.bg }]}
              >
                Circle
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setFenceType('polygon')}
              style={[styles.typeBtn, fenceType === 'polygon' && styles.typeBtnActive]}
            >
              <Text
                style={[styles.typeBtnText, fenceType === 'polygon' && { color: COLORS.bg }]}
              >
                Polygon ({vertices.length} pts)
              </Text>
            </Pressable>
          </View>

          <View style={styles.drawMap}>
            <TacticalMap
              latitude={center.latitude}
              longitude={center.longitude}
              zoom={14}
              circles={
                fenceType === 'circle'
                  ? [
                      {
                        id: 'draft-circle',
                        center,
                        radius: Math.max(50, Number(radiusM) || 350),
                        fillColor: 'rgba(34, 211, 238, 0.2)',
                        strokeColor: COLORS.cyan,
                        strokeWidth: 2,
                      },
                    ]
                  : []
              }
              polygons={
                fenceType === 'polygon' && vertices.length >= 3
                  ? [
                      {
                        id: 'draft-poly',
                        coordinates: vertices,
                        fillColor: 'rgba(16, 185, 129, 0.2)',
                        strokeColor: COLORS.emerald,
                        strokeWidth: 2,
                      },
                    ]
                  : []
              }
              markers={
                fenceType === 'polygon'
                  ? vertices.map((v, i) => ({
                      id: `v-${i}`,
                      latitude: v.latitude,
                      longitude: v.longitude,
                      title: `Point ${i + 1}`,
                    }))
                  : [
                      {
                        id: 'center',
                        latitude: center.latitude,
                        longitude: center.longitude,
                        title: 'Center',
                      },
                    ]
              }
              onMapClick={(coords) => {
                void Haptics.selectionAsync();
                if (fenceType === 'circle') {
                  setCenter(coords);
                } else {
                  setVertices((prev) => [...prev, coords]);
                }
              }}
            />
          </View>

          <ScrollView style={styles.modalForm} contentContainerStyle={{ gap: 10 }}>
            <Text style={styles.hintText}>
              {fenceType === 'circle'
                ? 'Tap map to move circle center.'
                : 'Tap map to add polygon vertices.'}
            </Text>

            {fenceType === 'polygon' && vertices.length > 0 ? (
              <Pressable
                onPress={() => setVertices((v) => v.slice(0, -1))}
                style={styles.undoBtn}
              >
                <Text style={styles.undoText}>Undo Last Vertex</Text>
              </Pressable>
            ) : null}

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Zone Name (e.g. Home Perimeter)"
              placeholderTextColor={COLORS.textDim}
              style={styles.input}
            />

            {fenceType === 'circle' ? (
              <TextInput
                value={radiusM}
                onChangeText={setRadiusM}
                placeholder="Radius in meters (e.g. 350)"
                placeholderTextColor={COLORS.textDim}
                keyboardType="number-pad"
                style={styles.input}
              />
            ) : null}

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Alert on Enter</Text>
              <Switch
                value={alertOnEnter}
                onValueChange={setAlertOnEnter}
                trackColor={{ false: COLORS.border, true: COLORS.cyanBorder }}
                thumbColor={alertOnEnter ? COLORS.cyan : COLORS.textDim}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Alert on Exit</Text>
              <Switch
                value={alertOnExit}
                onValueChange={setAlertOnExit}
                trackColor={{ false: COLORS.border, true: COLORS.cyanBorder }}
                thumbColor={alertOnExit ? COLORS.cyan : COLORS.textDim}
              />
            </View>

            <Pressable
              disabled={saving}
              onPress={() => void handleSave()}
              style={styles.saveBtn}
            >
              {saving ? (
                <ActivityIndicator color={COLORS.bg} />
              ) : (
                <Text style={styles.saveBtnText}>SAVE GEOFENCE</Text>
              )}
            </Pressable>
          </ScrollView>
        </SafeAreaView>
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.cyan,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  addBtnText: { color: COLORS.bg, fontSize: 12, fontWeight: '800' },
  mapPreview: {
    height: 220,
    marginHorizontal: 14,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  list: { flex: 1, paddingHorizontal: 14 },
  emptyText: { color: COLORS.textMuted, fontSize: 13 },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
    gap: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  cardMeta: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  cardActions: { flexDirection: 'row', gap: 8 },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.cyanDim,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
  },
  actionChipText: { color: COLORS.cyanBright, fontSize: 12, fontWeight: '600' },
  deleteChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.roseDim,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
  },
  deleteChipText: { color: COLORS.rose, fontSize: 12, fontWeight: '600' },
  modalSafe: { flex: 1, backgroundColor: COLORS.bg, padding: 14 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  typeBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
  },
  typeBtnActive: { backgroundColor: COLORS.cyan, borderColor: COLORS.cyan },
  typeBtnText: { color: COLORS.textMuted, fontWeight: '700', fontSize: 13 },
  drawMap: {
    height: 240,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  modalForm: { flex: 1 },
  hintText: { color: COLORS.cyan, fontSize: 12, fontFamily: MONO_FONT },
  undoBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  undoText: { color: COLORS.text, fontSize: 12 },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    color: COLORS.text,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  switchLabel: { color: COLORS.text, fontSize: 14 },
  saveBtn: {
    backgroundColor: COLORS.cyan,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  saveBtnText: { color: COLORS.bg, fontWeight: '800', fontSize: 14, letterSpacing: 1 },
});
