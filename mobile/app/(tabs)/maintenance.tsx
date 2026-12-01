import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { VOGE_CU525_SPEC_GROUPS, type SpecGroup } from '../../src/data/voge-cu525-specs';
import {
  api,
  type ApiMaintenanceItem,
  type ApiMaintenanceLog,
  type ApiMaintenanceSummary,
} from '../../src/lib/api';
import { useTelemetry } from '../../src/store/TelemetryProvider';
import { COLORS } from '../../src/theme/tokens';
import { syncMaintenanceWidget } from '../../src/widgets/widget-sync';

const STATUS_COLOR: Record<ApiMaintenanceItem['status'], string> = {
  overdue: COLORS.rose,
  due_soon: COLORS.amber,
  ok: COLORS.emerald,
  unconfigured: COLORS.textDim,
};

export default function MaintenanceScreen() {
  const { devices, activeDevice, setActiveDeviceId } = useTelemetry();

  const [tab, setTab] = useState<'schedule' | 'history' | 'specs'>('schedule');
  const [summary, setSummary] = useState<ApiMaintenanceSummary | null>(null);
  const [logs, setLogs] = useState<ApiMaintenanceLog[]>([]);
  const [specGroups, setSpecGroups] = useState<SpecGroup[]>(VOGE_CU525_SPEC_GROUPS);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [loggingItem, setLoggingItem] = useState<ApiMaintenanceItem | null>(null);
  const [logKm, setLogKm] = useState('');
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [logCost, setLogCost] = useState('');
  const [logNotes, setLogNotes] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIntervalKm, setNewIntervalKm] = useState('6000');
  const [newIntervalMonths, setNewIntervalMonths] = useState('12');
  const [newLastKm, setNewLastKm] = useState('');

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (!activeDevice) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [s, l, sp] = await Promise.all([
          api.getMaintenance(activeDevice.id),
          api.getMaintenanceLogs(activeDevice.id, 40),
          api.getMaintenanceSpecs(activeDevice.id).catch(() => null),
        ]);
        setSummary(s);
        setLogs(l);
        if (sp?.groups?.length) {
          setSpecGroups(sp.groups);
        }
        void syncMaintenanceWidget(activeDevice.name, s);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load maintenance');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeDevice],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSeed = async (profile: 'voge_cu525_belt' | 'voge_cu525_chain') => {
    if (!activeDevice) return;
    setBusy(true);
    setError(null);
    try {
      const s = await api.seedMaintenancePreset(activeDevice.id, profile);
      setSummary(s);
      void syncMaintenanceWidget(activeDevice.name, s);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply preset');
    } finally {
      setBusy(false);
    }
  };

  const openLogForm = (item: ApiMaintenanceItem) => {
    setLoggingItem(item);
    setLogKm(String(Math.round((summary?.odometerKm ?? activeDevice?.odometerKm ?? 0) * 10) / 10));
    setLogDate(new Date().toISOString().slice(0, 10));
    setLogCost('');
    setLogNotes('');
  };

  const submitLog = async () => {
    if (!activeDevice || !loggingItem) return;
    const km = Number(logKm);
    if (!Number.isFinite(km) || km < 0) {
      setError('Enter a valid odometer km reading');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(logDate.trim())
        ? new Date(`${logDate.trim()}T12:00:00Z`).toISOString()
        : new Date().toISOString();
      await api.logMaintenanceService(activeDevice.id, loggingItem.id, {
        serviceKm: km,
        serviceAt: isoDate,
        ...(logCost.trim() ? { cost: Number(logCost) } : {}),
        ...(logNotes.trim() ? { notes: logNotes.trim() } : {}),
      });
      setLoggingItem(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log service');
    } finally {
      setBusy(false);
    }
  };

  const handleAddCustom = async () => {
    if (!activeDevice || !newName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.createMaintenanceItem(activeDevice.id, {
        name: newName.trim(),
        category: 'other',
        intervalKm: newIntervalKm.trim() ? Number(newIntervalKm) : null,
        intervalMonths: newIntervalMonths.trim() ? Number(newIntervalMonths) : null,
        lastServiceKm: newLastKm.trim() ? Number(newLastKm) : null,
        lastServiceAt: newLastKm.trim() ? new Date().toISOString() : null,
      });
      setNewName('');
      setNewLastKm('');
      setAddOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create item');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (itemId: number) => {
    if (!activeDevice) return;
    setBusy(true);
    try {
      await api.deleteMaintenanceItem(activeDevice.id, itemId);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete');
    } finally {
      setBusy(false);
    }
  };

  const currentOdo = summary?.odometerKm ?? activeDevice?.odometerKm ?? 0;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Bike Maintenance</Text>
          <Text style={styles.subtitle}>
            {activeDevice ? `${activeDevice.name} · ODO ${currentOdo.toFixed(1)} km` : 'No vehicle selected'}
          </Text>
        </View>
        {devices.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxWidth: 170 }}>
            {devices.map((d) => (
              <Pressable
                key={d.id}
                onPress={() => setActiveDeviceId(d.id)}
                style={[styles.deviceChip, activeDevice?.id === d.id && styles.deviceChipActive]}
              >
                <Text
                  style={[
                    styles.deviceChipText,
                    activeDevice?.id === d.id && { color: COLORS.cyan },
                  ]}
                >
                  {d.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statValCyan}>{Math.round(currentOdo).toLocaleString()}</Text>
          <Text style={styles.statLbl}>ODO KM</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statValRose}>{summary?.overdueCount ?? 0}</Text>
          <Text style={styles.statLbl}>OVERDUE</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statValAmber}>{summary?.dueSoonCount ?? 0}</Text>
          <Text style={styles.statLbl}>DUE SOON</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statValEmerald}>{summary?.okCount ?? 0}</Text>
          <Text style={styles.statLbl}>OK</Text>
        </View>
      </View>

      <View style={styles.tabRow}>
        {(
          [
            ['schedule', 'Schedule'],
            ['history', 'History'],
            ['specs', 'CU525 Specs'],
          ] as const
        ).map(([k, label]) => (
          <Pressable
            key={k}
            onPress={() => setTab(k)}
            style={[styles.tabBtn, tab === k && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === k && styles.tabTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadData(true)}
            tintColor={COLORS.cyan}
          />
        }
      >
        {tab === 'schedule' && (
          <View style={{ gap: 10 }}>
            <View style={styles.presetRow}>
              <Pressable
                disabled={busy}
                onPress={() => void handleSeed('voge_cu525_belt')}
                style={styles.presetPrimaryBtn}
              >
                <Text style={styles.presetPrimaryText}>Voge CU525 (Belt)</Text>
              </Pressable>
              <Pressable
                disabled={busy}
                onPress={() => void handleSeed('voge_cu525_chain')}
                style={styles.presetSecondaryBtn}
              >
                <Text style={styles.presetSecondaryText}>Chain</Text>
              </Pressable>
              <Pressable onPress={() => setAddOpen((v) => !v)} style={styles.presetAddBtn}>
                <Ionicons name="add" size={16} color={COLORS.emerald} />
                <Text style={styles.presetAddText}>Custom</Text>
              </Pressable>
            </View>

            {addOpen && (
              <View style={styles.formBox}>
                <TextInput
                  value={newName}
                  onChangeText={setNewName}
                  placeholder="Item name (e.g. Fork Oil)"
                  placeholderTextColor={COLORS.textDim}
                  style={styles.input}
                />
                <View style={styles.rowGap}>
                  <TextInput
                    value={newIntervalKm}
                    onChangeText={setNewIntervalKm}
                    keyboardType="numeric"
                    placeholder="Every km"
                    placeholderTextColor={COLORS.textDim}
                    style={[styles.input, { flex: 1 }]}
                  />
                  <TextInput
                    value={newIntervalMonths}
                    onChangeText={setNewIntervalMonths}
                    keyboardType="numeric"
                    placeholder="Months"
                    placeholderTextColor={COLORS.textDim}
                    style={[styles.input, { flex: 1 }]}
                  />
                  <TextInput
                    value={newLastKm}
                    onChangeText={setNewLastKm}
                    keyboardType="numeric"
                    placeholder="Last km"
                    placeholderTextColor={COLORS.textDim}
                    style={[styles.input, { flex: 1 }]}
                  />
                </View>
                <Pressable disabled={busy} onPress={() => void handleAddCustom()} style={styles.saveBtn}>
                  <Text style={styles.saveBtnText}>Add Item</Text>
                </Pressable>
              </View>
            )}

            {loggingItem && (
              <View style={styles.logBox}>
                <View style={styles.rowBetween}>
                  <Text style={styles.logTitle}>Log: {loggingItem.name}</Text>
                  <Pressable onPress={() => setLoggingItem(null)}>
                    <Text style={{ color: COLORS.textDim, fontSize: 12 }}>Cancel</Text>
                  </Pressable>
                </View>
                <View style={styles.rowGap}>
                  <TextInput
                    value={logKm}
                    onChangeText={setLogKm}
                    keyboardType="numeric"
                    placeholder="Odometer km"
                    placeholderTextColor={COLORS.textDim}
                    style={[styles.input, { flex: 1 }]}
                  />
                  <TextInput
                    value={logDate}
                    onChangeText={setLogDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={COLORS.textDim}
                    style={[styles.input, { flex: 1 }]}
                  />
                </View>
                <View style={styles.rowGap}>
                  <TextInput
                    value={logCost}
                    onChangeText={setLogCost}
                    keyboardType="numeric"
                    placeholder="Cost (opt)"
                    placeholderTextColor={COLORS.textDim}
                    style={[styles.input, { flex: 1 }]}
                  />
                  <TextInput
                    value={logNotes}
                    onChangeText={setLogNotes}
                    placeholder="Notes (opt)"
                    placeholderTextColor={COLORS.textDim}
                    style={[styles.input, { flex: 2 }]}
                  />
                </View>
                <Pressable disabled={busy} onPress={() => void submitLog()} style={styles.saveBtn}>
                  <Text style={styles.saveBtnText}>Save Service</Text>
                </Pressable>
              </View>
            )}

            {loading ? (
              <ActivityIndicator color={COLORS.cyan} style={{ marginVertical: 24 }} />
            ) : !summary || summary.items.length === 0 ? (
              <Text style={styles.emptyText}>
                Tap &quot;Voge CU525 (Belt)&quot; above to load the official factory schedule.
              </Text>
            ) : (
              summary.items
                .filter((i) => i.enabled)
                .map((item) => {
                  const statusColor = STATUS_COLOR[item.status];
                  return (
                    <View key={item.id} style={styles.itemCard}>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={styles.itemName}>{item.name}</Text>
                          <Text style={styles.itemMeta}>
                            {item.intervalKm ? `${item.intervalKm.toLocaleString()} km` : ''}
                            {item.intervalKm && item.intervalMonths ? ' · ' : ''}
                            {item.intervalMonths ? `${item.intervalMonths} mo` : ''}
                            {item.lastServiceKm != null
                              ? ` · Last ${item.lastServiceKm.toLocaleString()} km`
                              : ''}
                          </Text>
                        </View>
                        <View style={styles.itemActions}>
                          <Pressable onPress={() => openLogForm(item)} style={styles.logBtn}>
                            <Text style={styles.logBtnText}>
                              {item.status === 'unconfigured' ? 'Set Last' : 'Log'}
                            </Text>
                          </Pressable>
                          <Pressable onPress={() => void handleDelete(item.id)} style={{ padding: 4 }}>
                            <Ionicons name="trash-outline" size={15} color={COLORS.textDim} />
                          </Pressable>
                        </View>
                      </View>

                      {item.status !== 'unconfigured' && (
                        <View style={{ marginTop: 8 }}>
                          <View style={styles.rowBetween}>
                            <Text style={{ color: statusColor, fontSize: 11, fontWeight: '700' }}>
                              {item.remainingKm != null
                                ? item.remainingKm <= 0
                                  ? `${Math.abs(Math.round(item.remainingKm))} km OVERDUE`
                                  : `${Math.round(item.remainingKm).toLocaleString()} km left`
                                : item.status.toUpperCase()}
                            </Text>
                            {item.remainingDays != null && (
                              <Text style={styles.itemMeta}>
                                {item.remainingDays <= 0
                                  ? `${Math.abs(item.remainingDays)}d overdue`
                                  : `${item.remainingDays}d left`}
                              </Text>
                            )}
                          </View>
                          <View style={styles.progressTrack}>
                            <View
                              style={[
                                styles.progressFill,
                                {
                                  width: `${Math.max(4, Math.min(100, item.progressPct))}%`,
                                  backgroundColor: statusColor,
                                },
                              ]}
                            />
                          </View>
                        </View>
                      )}

                      {item.notes ? <Text style={styles.itemNotes}>{item.notes}</Text> : null}
                    </View>
                  );
                })
            )}
          </View>
        )}

        {tab === 'history' && (
          <View style={{ gap: 8 }}>
            {logs.length === 0 ? (
              <Text style={styles.emptyText}>No service history logged yet.</Text>
            ) : (
              logs.map((l) => (
                <View key={l.id} style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.itemName}>{l.itemName}</Text>
                    <Text style={{ color: COLORS.cyan, fontSize: 12, fontWeight: '700' }}>
                      {l.serviceKm.toLocaleString()} km
                    </Text>
                  </View>
                  <Text style={styles.itemMeta}>
                    {new Date(l.serviceAt).toLocaleDateString()}
                    {l.cost != null ? ` · Cost ${l.cost.toFixed(2)}` : ''}
                    {l.notes ? ` · ${l.notes}` : ''}
                  </Text>
                </View>
              ))
            )}
          </View>
        )}

        {tab === 'specs' && (
          <View style={{ gap: 12 }}>
            {specGroups.map((g) => (
              <View key={g.title} style={styles.itemCard}>
                <Text style={styles.specTitle}>{g.title}</Text>
                {g.rows.map((r) => (
                  <View key={r.label} style={styles.specRow}>
                    <Text style={styles.specLabel}>{r.label}</Text>
                    <Text style={styles.specValue}>{r.value}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg, paddingHorizontal: 14 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  title: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  subtitle: { color: COLORS.textDim, fontSize: 12, marginTop: 2 },
  deviceChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginRight: 6,
    backgroundColor: COLORS.surface,
  },
  deviceChipActive: { borderColor: COLORS.cyan },
  deviceChipText: { color: COLORS.textDim, fontSize: 11, fontWeight: '600' },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: 'center',
  },
  statValCyan: { color: COLORS.cyan, fontSize: 16, fontWeight: '800' },
  statValRose: { color: COLORS.rose, fontSize: 16, fontWeight: '800' },
  statValAmber: { color: COLORS.amber, fontSize: 16, fontWeight: '800' },
  statValEmerald: { color: COLORS.emerald, fontSize: 16, fontWeight: '800' },
  statLbl: { color: COLORS.textDim, fontSize: 9, fontWeight: '700', marginTop: 2 },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  tabBtnActive: { backgroundColor: 'rgba(34,211,238,0.14)', borderColor: COLORS.cyan },
  tabText: { color: COLORS.textDim, fontSize: 12, fontWeight: '600' },
  tabTextActive: { color: COLORS.cyan },
  scroll: { flex: 1 },
  errorText: { color: COLORS.rose, fontSize: 12, marginBottom: 8 },
  presetRow: { flexDirection: 'row', gap: 8 },
  presetPrimaryBtn: {
    flex: 1,
    backgroundColor: 'rgba(34,211,238,0.16)',
    borderWidth: 1,
    borderColor: COLORS.cyan,
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
  },
  presetPrimaryText: { color: COLORS.cyan, fontSize: 12, fontWeight: '700' },
  presetSecondaryBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: 'center',
  },
  presetSecondaryText: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
  presetAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(52,211,153,0.14)',
    borderWidth: 1,
    borderColor: COLORS.emerald,
    borderRadius: 8,
    paddingHorizontal: 10,
  },
  presetAddText: { color: COLORS.emerald, fontSize: 12, fontWeight: '700' },
  formBox: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  logBox: {
    backgroundColor: 'rgba(34,211,238,0.08)',
    borderWidth: 1,
    borderColor: COLORS.cyan,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  logTitle: { color: COLORS.cyan, fontSize: 13, fontWeight: '700' },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    color: COLORS.text,
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  rowGap: { flexDirection: 'row', gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  saveBtn: {
    backgroundColor: COLORS.cyan,
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
  },
  saveBtnText: { color: '#09090b', fontSize: 12, fontWeight: '700' },
  emptyText: { color: COLORS.textDim, textAlign: 'center', fontSize: 12, marginVertical: 24 },
  itemCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
  },
  itemName: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  itemMeta: { color: COLORS.textDim, fontSize: 11, marginTop: 2 },
  itemActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  logBtn: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  logBtnText: { color: COLORS.cyan, fontSize: 11, fontWeight: '700' },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: COLORS.border,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressFill: { height: '100%', borderRadius: 3 },
  itemNotes: { color: COLORS.textDim, fontSize: 10, marginTop: 6 },
  specTitle: { color: COLORS.cyan, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  specLabel: { color: COLORS.textDim, fontSize: 11, flex: 1 },
  specValue: { color: COLORS.text, fontSize: 11, fontWeight: '600', textAlign: 'right', flex: 1.4 },
});
