import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFeedback } from '../../src/components/FeedbackProvider';
import { api, type ApiCommand, type TrackerPresetKey } from '../../src/lib/api';
import { authenticateWithBiometrics } from '../../src/lib/biometrics';
import {
  COBAN_COMMANDS,
  COMMAND_CATEGORIES,
  TRACKER_PRESETS,
  type CommandDef,
} from '../../src/lib/coban-commands';
import { useTelemetry } from '../../src/store/TelemetryProvider';
import { COLORS, MONO_FONT } from '../../src/theme/tokens';

export default function ControlsScreen() {
  const params = useLocalSearchParams<{ action?: string; tab?: string }>();
  const { showToast, showDialog } = useFeedback();
  const {
    activeDevice,
    alerts,
    ackAlert,
    ackAllAlerts,
    biometricCmdGuard,
    lastEventText,
    setDeviceCommandPatch,
    applyDeviceSettingsPatch,
  } = useTelemetry();

  const [tab, setTab] = useState<'presets' | 'commands' | 'alerts' | 'history'>('presets');
  const [category, setCategory] = useState<CommandDef['category']>('Tracking');
  const [paramValues, setParamValues] = useState<Record<string, Record<string, string>>>({});
  const [sendingType, setSendingType] = useState<string | null>(null);
  const [applyingPreset, setApplyingPreset] = useState<TrackerPresetKey | null>(null);
  const [history, setHistory] = useState<ApiCommand[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [busyCmdId, setBusyCmdId] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (params.tab === 'alerts') setTab('alerts');
    else if (params.tab === 'presets') setTab('presets');
  }, [params.tab]);

  useEffect(() => {
    if (!params.action) return;
    setTab('commands');
    if (params.action === 'cut_oil' || params.action === 'arm' || params.action === 'disarm') {
      setCategory('Security');
    } else if (params.action === 'locate') {
      setCategory('Tracking');
    }
  }, [params.action]);

  const loadHistory = useCallback(async () => {
    if (!activeDevice) return;
    setLoadingHistory(true);
    try {
      const res = await api.listCommands(activeDevice.id, 40);
      setHistory(res.items);
    } catch {
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }, [activeDevice]);

  useEffect(() => {
    if (tab === 'history') {
      void loadHistory();
    }
  }, [tab, loadHistory, lastEventText]);

  useEffect(() => {
    if (tab !== 'history') return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [tab]);

  const handleRetryCommand = async (commandId: number) => {
    if (!activeDevice) return;
    setBusyCmdId(commandId);
    try {
      await api.retryCommand(activeDevice.id, commandId);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await loadHistory();
    } catch (err) {
      showToast({
        title: 'Retry Failed',
        message: err instanceof Error ? err.message : 'Unable to retry',
        tone: 'error',
      });
    } finally {
      setBusyCmdId(null);
    }
  };

  const handleCancelCommand = async (commandId: number) => {
    if (!activeDevice) return;
    setBusyCmdId(commandId);
    try {
      await api.cancelCommand(activeDevice.id, commandId);
      await Haptics.selectionAsync();
      await loadHistory();
    } catch (err) {
      showToast({
        title: 'Cancel Failed',
        message: err instanceof Error ? err.message : 'Unable to cancel',
        tone: 'error',
      });
    } finally {
      setBusyCmdId(null);
    }
  };

  const getParamVal = (cmd: CommandDef, key: string, defaultValue: string) =>
    paramValues[cmd.type]?.[key] ?? defaultValue;

  const setParamVal = (cmdType: string, key: string, val: string) => {
    setParamValues((prev) => ({
      ...prev,
      [cmdType]: { ...(prev[cmdType] ?? {}), [key]: val },
    }));
  };

  const executeCommand = async (cmd: CommandDef) => {
    if (!activeDevice) {
      showToast({
        title: 'No Device',
        message: 'Select or bind a GPS tracker first.',
        tone: 'warning',
      });
      return;
    }

    if (cmd.danger) {
      if (biometricCmdGuard) {
        const bio = await authenticateWithBiometrics(
          `Confirm ${cmd.label} for ${activeDevice.name}`,
        );
        if (!bio.success) return;
      }
      const ok = await showDialog({
        title: `${cmd.label}?`,
        message: `${cmd.description}\nTarget: ${activeDevice.name} (${activeDevice.imei})`,
        tone: 'error',
        confirmLabel: 'Execute',
        destructive: true,
      });
      if (!ok) return;
    }

    const builtParams: Record<string, unknown> = {};
    for (const p of cmd.params) {
      const raw = getParamVal(cmd, p.key, p.defaultValue);
      if (p.type === 'number') {
        builtParams[p.key] = Number(raw);
      } else if (raw === 'true' || raw === 'false') {
        builtParams[p.key] = raw === 'true';
      } else {
        builtParams[p.key] = raw;
      }
    }

    setSendingType(cmd.type);
    try {
      await api.sendCommand(
        activeDevice.id,
        cmd.type,
        cmd.params.length > 0 ? builtParams : undefined,
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (cmd.type === 'arm') setDeviceCommandPatch(activeDevice.id, { armed: true });
      if (cmd.type === 'disarm') setDeviceCommandPatch(activeDevice.id, { armed: false });
      if (cmd.type === 'cut_oil') setDeviceCommandPatch(activeDevice.id, { immobilized: true });
      if (cmd.type === 'resume_oil') setDeviceCommandPatch(activeDevice.id, { immobilized: false });
      showToast({
        title: 'Command Dispatched',
        message: `${cmd.label} queued for ${activeDevice.name}.`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Command Error',
        message: err instanceof Error ? err.message : 'Failed to send',
        tone: 'error',
      });
    } finally {
      setSendingType(null);
    }
  };

  // Handle widget deep link action if opened with ?action=...
  useEffect(() => {
    if (!params.action || !activeDevice) return;
    if (params.action === 'locate') {
      const cmd = COBAN_COMMANDS.find((c) => c.type === 'locate');
      if (cmd) void executeCommand(cmd);
    } else if (params.action === 'toggle_arm') {
      const cmd = COBAN_COMMANDS.find(
        (c) => c.type === (activeDevice.armed ? 'disarm' : 'arm'),
      );
      if (cmd) void executeCommand(cmd);
    } else if (params.action === 'immobilize') {
      const cmd = COBAN_COMMANDS.find(
        (c) => c.type === (activeDevice.immobilized ? 'resume_oil' : 'cut_oil'),
      );
      if (cmd) void executeCommand(cmd);
    }
  }, [params.action]);

  const handleApplyPreset = async (presetKey: TrackerPresetKey, label: string) => {
    if (!activeDevice) {
      showToast({
        title: 'No Device',
        message: 'Select or bind a GPS tracker first.',
        tone: 'warning',
      });
      return;
    }
    setApplyingPreset(presetKey);
    try {
      const res = await api.applyPreset(activeDevice.id, presetKey);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      applyDeviceSettingsPatch(activeDevice.id, {
        activePreset: res.device.activePreset ?? presetKey,
        reportIntervalS: res.device.reportIntervalS ?? 30,
        sleepMode: res.device.sleepMode ?? 'shock',
        angleUploadDeg: res.device.angleUploadDeg ?? 30,
        shockSensitivity: res.device.shockSensitivity ?? 2,
        lowVoltageAlarmV: res.device.lowVoltageAlarmV ?? 11.8,
        distanceTrackingM: res.device.distanceTrackingM ?? null,
        settingsSyncedAt: res.device.settingsSyncedAt ?? null,
      });
      showToast({
        title: 'Preset Applied',
        message: `${label} (${res.commands.length} commands queued).`,
        tone: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Preset Error',
        message: err instanceof Error ? err.message : 'Failed to apply preset',
        tone: 'error',
      });
    } finally {
      setApplyingPreset(null);
    }
  };

  const formatInterval = (secs?: number | null) => {
    const s = secs ?? 30;
    if (s >= 3600 && s % 3600 === 0) return `${s / 3600}h`;
    if (s >= 60 && s % 60 === 0) return `${s / 60}m`;
    return `${s}s`;
  };

  const unreadCount = alerts.filter((a) => !a.acknowledgedAt).length;
  const visibleCommands = COBAN_COMMANDS.filter((c) => c.category === category);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Controls & Alerts</Text>
        <Text style={styles.sub}>
          {activeDevice ? `${activeDevice.name} (${activeDevice.imei})` : 'No active tracker'}
        </Text>
      </View>

      {/* Top Segmented Switch */}
      <View style={styles.segmentRow}>
        <Pressable
          onPress={() => setTab('presets')}
          style={[styles.segmentBtn, tab === 'presets' && styles.segmentBtnActive]}
        >
          <Text style={[styles.segmentText, tab === 'presets' && { color: COLORS.bg }]}>
            Presets
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('commands')}
          style={[styles.segmentBtn, tab === 'commands' && styles.segmentBtnActive]}
        >
          <Text style={[styles.segmentText, tab === 'commands' && { color: COLORS.bg }]}>
            Cmds (24)
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('alerts')}
          style={[styles.segmentBtn, tab === 'alerts' && styles.segmentBtnActive]}
        >
          <Text style={[styles.segmentText, tab === 'alerts' && { color: COLORS.bg }]}>
            Alerts ({unreadCount})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('history')}
          style={[styles.segmentBtn, tab === 'history' && styles.segmentBtnActive]}
        >
          <Text style={[styles.segmentText, tab === 'history' && { color: COLORS.bg }]}>
            History
          </Text>
        </Pressable>
      </View>

      {tab === 'presets' ? (
        <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 24, gap: 12 }}>
          <View style={styles.cmdCard}>
            <View style={styles.histTop}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={styles.cmdTitle}>Active Settings</Text>
                <View style={styles.presetBadge}>
                  <Text style={styles.presetBadgeText}>
                    {(activeDevice?.activePreset ?? 'balanced').replace('_', ' ').toUpperCase()}
                  </Text>
                </View>
              </View>
              <Pressable
                disabled={sendingType !== null || !activeDevice}
                onPress={() => {
                  const q = COBAN_COMMANDS.find((c) => c.type === 'query_status');
                  if (q) void executeCommand(q);
                }}
                style={styles.queryChip}
              >
                <Ionicons name="refresh" size={13} color={COLORS.cyanBright} />
                <Text style={styles.queryChipText}>Query [Q]</Text>
              </Pressable>
            </View>

            <View style={styles.settingsGrid}>
              <View style={styles.settingCell}>
                <Text style={styles.settingCellLabel}>INTERVAL</Text>
                <Text style={styles.settingCellValue}>
                  {formatInterval(activeDevice?.reportIntervalS)}
                </Text>
              </View>
              <View style={styles.settingCell}>
                <Text style={styles.settingCellLabel}>SLEEP</Text>
                <Text style={styles.settingCellValue}>
                  {(activeDevice?.sleepMode ?? 'shock').toUpperCase()}
                </Text>
              </View>
              <View style={styles.settingCell}>
                <Text style={styles.settingCellLabel}>ANGLE / SHOCK</Text>
                <Text style={styles.settingCellValue}>
                  {activeDevice?.angleUploadDeg ?? 30}° / L{activeDevice?.shockSensitivity ?? 2}
                </Text>
              </View>
              <View style={styles.settingCell}>
                <Text style={styles.settingCellLabel}>OVERSPEED</Text>
                <Text style={styles.settingCellValue}>
                  {activeDevice?.overspeedKmh ?? 120} km/h
                </Text>
              </View>
              <View style={styles.settingCell}>
                <Text style={styles.settingCellLabel}>TRACKER BAT</Text>
                <Text style={styles.settingCellValue}>
                  {activeDevice ? `${activeDevice.batteryPct}%` : '—'}
                </Text>
              </View>
              <View style={styles.settingCell}>
                <Text style={styles.settingCellLabel}>BIKE 12V</Text>
                <Text
                  style={[
                    styles.settingCellValue,
                    {
                      color:
                        activeDevice?.externalPowerConnected === false
                          ? COLORS.rose
                          : COLORS.emerald,
                    },
                  ]}
                >
                  {activeDevice?.externalVoltageV != null
                    ? `${activeDevice.externalVoltageV.toFixed(1)}V`
                    : activeDevice?.externalPowerConnected === false
                      ? 'POWER CUT'
                      : `OK (<${(activeDevice?.lowVoltageAlarmV ?? 11.8).toFixed(1)}V)`}
                </Text>
              </View>
            </View>

            <Text style={styles.alertTime}>
              Sync:{' '}
              {activeDevice?.settingsSyncedAt
                ? `ACKed ${new Date(activeDevice.settingsSyncedAt).toLocaleTimeString()}`
                : 'Awaiting tracker ACK'}
            </Text>
            {activeDevice?.lastStatusRaw ? (
              <Text style={styles.histRaw} numberOfLines={2}>
                Q-Status: {activeDevice.lastStatusRaw}
              </Text>
            ) : null}
          </View>

          {TRACKER_PRESETS.map((p) => {
            const isActive = activeDevice?.activePreset === p.key;
            const isApplying = applyingPreset === p.key;
            return (
              <View
                key={p.key}
                style={[styles.cmdCard, isActive && { borderColor: COLORS.cyan }]}
              >
                <View style={styles.histTop}>
                  <Text style={styles.cmdTitle}>{p.label}</Text>
                  {isActive ? (
                    <View style={styles.presetBadge}>
                      <Text style={styles.presetBadgeText}>ACTIVE</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.cmdDesc}>{p.tagline}</Text>
                <View style={styles.optRow}>
                  {p.specs.map((s) => (
                    <View key={s} style={styles.optPill}>
                      <Text style={styles.optText}>{s}</Text>
                    </View>
                  ))}
                </View>
                <Pressable
                  disabled={applyingPreset !== null || !activeDevice}
                  onPress={() => void handleApplyPreset(p.key, p.label)}
                  style={styles.sendBtn}
                >
                  {isApplying ? (
                    <ActivityIndicator size="small" color={COLORS.bg} />
                  ) : (
                    <Text style={styles.sendBtnText}>
                      {isActive ? `Re-apply ${p.label}` : `Apply ${p.label}`}
                    </Text>
                  )}
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      ) : null}

      {tab === 'commands' ? (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.catBar}
            contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}
          >
            {COMMAND_CATEGORIES.map((cat) => (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                style={[styles.catPill, category === cat && styles.catPillActive]}
              >
                <Text
                  style={[styles.catText, category === cat && { color: COLORS.cyanBright }]}
                >
                  {cat}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 24, gap: 10 }}>
            {visibleCommands.map((cmd) => (
              <View
                key={cmd.type}
                style={[styles.cmdCard, cmd.danger && styles.cmdCardDanger]}
              >
                <View style={styles.cmdHeader}>
                  <View style={styles.codeBadge}>
                    <Text style={styles.codeText}>{cmd.code}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cmdTitle}>{cmd.label}</Text>
                    <Text style={styles.cmdDesc}>{cmd.description}</Text>
                  </View>
                </View>

                {cmd.params.map((p) => (
                  <View key={p.key} style={styles.paramBlock}>
                    <Text style={styles.paramLabel}>{p.label}</Text>
                    {p.type === 'select' && p.options ? (
                      <View style={styles.optRow}>
                        {p.options.map((opt) => {
                          const active = getParamVal(cmd, p.key, p.defaultValue) === opt.value;
                          return (
                            <Pressable
                              key={opt.value}
                              onPress={() => setParamVal(cmd.type, p.key, opt.value)}
                              style={[styles.optPill, active && styles.optPillActive]}
                            >
                              <Text
                                style={[
                                  styles.optText,
                                  active && { color: COLORS.cyanBright },
                                ]}
                              >
                                {opt.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : (
                      <TextInput
                        value={getParamVal(cmd, p.key, p.defaultValue)}
                        onChangeText={(v) => setParamVal(cmd.type, p.key, v)}
                        placeholder={p.placeholder}
                        placeholderTextColor={COLORS.textDim}
                        keyboardType={p.type === 'number' ? 'numeric' : 'default'}
                        style={styles.paramInput}
                      />
                    )}
                  </View>
                ))}

                <Pressable
                  disabled={sendingType !== null}
                  onPress={() => void executeCommand(cmd)}
                  style={[styles.sendBtn, cmd.danger && styles.sendBtnDanger]}
                >
                  {sendingType === cmd.type ? (
                    <ActivityIndicator size="small" color={COLORS.bg} />
                  ) : (
                    <>
                      <Ionicons
                        name={cmd.danger ? 'finger-print' : 'send'}
                        size={14}
                        color={cmd.danger ? COLORS.text : COLORS.bg}
                      />
                      <Text
                        style={[
                          styles.sendBtnText,
                          cmd.danger && { color: COLORS.text },
                        ]}
                      >
                        {cmd.danger ? `Verify & Send ${cmd.label}` : `Send ${cmd.label}`}
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            ))}
          </ScrollView>
        </>
      ) : null}

      {tab === 'alerts' ? (
        <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 24, gap: 10 }}>
          {unreadCount > 0 ? (
            <Pressable onPress={() => void ackAllAlerts()} style={styles.ackAllBtn}>
              <Text style={styles.ackAllText}>Acknowledge All ({unreadCount})</Text>
            </Pressable>
          ) : null}

          {alerts.length === 0 ? (
            <Text style={styles.emptyText}>No alerts recorded.</Text>
          ) : (
            alerts.map((a) => (
              <View
                key={a.id}
                style={[
                  styles.alertCard,
                  a.severity === 'critical' && !a.acknowledgedAt && styles.alertCritical,
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.alertType}>
                    {a.severity.toUpperCase()} · {a.type}
                  </Text>
                  <Text style={styles.alertMsg}>{a.message}</Text>
                  <Text style={styles.alertTime}>
                    {new Date(a.createdAt).toLocaleString()}
                  </Text>
                </View>
                {!a.acknowledgedAt ? (
                  <Pressable onPress={() => void ackAlert(a.id)} style={styles.ackBtn}>
                    <Text style={styles.ackBtnText}>ACK</Text>
                  </Pressable>
                ) : (
                  <Text style={styles.ackedText}>ACKED</Text>
                )}
              </View>
            ))
          )}
        </ScrollView>
      ) : null}

      {tab === 'history' ? (
        <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 24, gap: 10 }}>
          <Pressable onPress={() => void loadHistory()} style={styles.refreshBtn}>
            <Ionicons name="refresh" size={15} color={COLORS.cyan} />
            <Text style={styles.refreshText}>Refresh Command Log</Text>
          </Pressable>

          {loadingHistory ? <ActivityIndicator color={COLORS.cyan} /> : null}

          {history.map((item) => {
            const remainingSec = item.expiresAt
              ? Math.max(0, Math.ceil((new Date(item.expiresAt).getTime() - nowMs) / 1000))
              : null;
            return (
              <View key={item.id} style={styles.histCard}>
                <View style={styles.histTop}>
                  <Text style={styles.histCmd}>
                    #{item.id} {item.commandType.toUpperCase()}
                  </Text>
                  <Text
                    style={[
                      styles.histStatus,
                      {
                        color:
                          item.status === 'acked'
                            ? COLORS.emerald
                            : item.status === 'failed'
                              ? COLORS.rose
                              : item.status === 'cancelled'
                                ? COLORS.textDim
                                : item.status === 'sent'
                                  ? COLORS.cyan
                                  : COLORS.amber,
                      },
                    ]}
                  >
                    {item.status.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.histRaw}>{item.rawCommand}</Text>
                {item.status === 'sent' && remainingSec !== null ? (
                  <Text style={styles.histWait}>
                    {remainingSec > 0
                      ? `Waiting for tracker ACK · ${remainingSec}s left`
                      : 'ACK window expired · finalizing timeout...'}
                  </Text>
                ) : null}
                {item.status === 'pending' ? (
                  <Text style={styles.histPending}>
                    {item.dispatchedAt
                      ? `Dispatching to TCP gateway${remainingSec != null ? ` · ${remainingSec}s` : ''}...`
                      : 'Queued (device offline — sends on reconnect)'}
                  </Text>
                ) : null}
                {item.responsePayload ? (
                  <Text style={styles.histResp}>Ack: {item.responsePayload}</Text>
                ) : null}
                {item.errorMsg ? <Text style={styles.histErr}>{item.errorMsg}</Text> : null}
                <View style={styles.histFooter}>
                  <Text style={styles.alertTime}>{new Date(item.createdAt).toLocaleString()}</Text>
                  {item.status === 'pending' ? (
                    <Pressable
                      disabled={busyCmdId === item.id}
                      onPress={() => void handleCancelCommand(item.id)}
                      style={styles.histActionBtn}
                    >
                      <Text style={styles.histCancelText}>Cancel</Text>
                    </Pressable>
                  ) : null}
                  {item.status === 'failed' || item.status === 'cancelled' ? (
                    <Pressable
                      disabled={busyCmdId === item.id}
                      onPress={() => void handleRetryCommand(item.id)}
                      style={styles.histActionBtn}
                    >
                      <Text style={styles.histRetryText}>Retry</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { paddingHorizontal: 16, paddingVertical: 10 },
  title: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  sub: { color: COLORS.textMuted, fontSize: 12, fontFamily: MONO_FONT },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  segmentBtnActive: { backgroundColor: COLORS.cyan, borderColor: COLORS.cyan },
  segmentText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  catBar: { maxHeight: 42, marginBottom: 8 },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catPillActive: { borderColor: COLORS.cyan, backgroundColor: COLORS.cyanDim },
  catText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  body: { flex: 1, paddingHorizontal: 14 },
  cmdCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 13,
    gap: 10,
  },
  cmdCardDanger: { borderColor: COLORS.roseBorder },
  cmdHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  codeBadge: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: COLORS.cyanDim,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeText: { color: COLORS.cyanBright, fontWeight: '800', fontFamily: MONO_FONT },
  cmdTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  cmdDesc: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  paramBlock: { gap: 6 },
  paramLabel: { color: COLORS.textMuted, fontSize: 11, fontFamily: MONO_FONT },
  paramInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    color: COLORS.text,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  optRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  optPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  optPillActive: { borderColor: COLORS.cyan, backgroundColor: COLORS.cyanDim },
  optText: { color: COLORS.textMuted, fontSize: 12 },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.cyan,
    borderRadius: 10,
    paddingVertical: 10,
  },
  sendBtnDanger: { backgroundColor: COLORS.rose },
  sendBtnText: { color: COLORS.bg, fontSize: 13, fontWeight: '800' },
  ackAllBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: COLORS.cyanDim,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
  },
  ackAllText: { color: COLORS.cyanBright, fontSize: 12, fontWeight: '700' },
  emptyText: { color: COLORS.textMuted, fontSize: 13 },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
  },
  alertCritical: { borderColor: COLORS.roseBorder, backgroundColor: COLORS.roseDim },
  alertType: { color: COLORS.cyanBright, fontSize: 10, fontFamily: MONO_FONT, fontWeight: '700' },
  alertMsg: { color: COLORS.text, fontSize: 13, fontWeight: '600', marginTop: 2 },
  alertTime: { color: COLORS.textDim, fontSize: 11, marginTop: 3 },
  ackBtn: {
    backgroundColor: COLORS.cyan,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  ackBtnText: { color: COLORS.bg, fontSize: 11, fontWeight: '800' },
  ackedText: { color: COLORS.textDim, fontSize: 10, fontFamily: MONO_FONT },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  refreshText: { color: COLORS.cyan, fontSize: 12, fontWeight: '700' },
  histCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  histTop: { flexDirection: 'row', justifyContent: 'space-between' },
  histCmd: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  histStatus: { fontSize: 11, fontFamily: MONO_FONT, fontWeight: '700' },
  histRaw: { color: COLORS.textMuted, fontSize: 11, fontFamily: MONO_FONT },
  histResp: { color: COLORS.emerald, fontSize: 11, fontFamily: MONO_FONT },
  histErr: { color: COLORS.rose, fontSize: 11 },
  histWait: { color: COLORS.cyanBright, fontSize: 11, fontFamily: MONO_FONT },
  histPending: { color: COLORS.amber, fontSize: 11, fontFamily: MONO_FONT },
  histFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  histActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  histRetryText: { color: COLORS.cyanBright, fontSize: 11, fontWeight: '700' },
  histCancelText: { color: COLORS.rose, fontSize: 11, fontWeight: '700' },
  presetBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: COLORS.cyanDim,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
  },
  presetBadgeText: { color: COLORS.cyanBright, fontSize: 10, fontFamily: MONO_FONT, fontWeight: '800' },
  queryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  queryChipText: { color: COLORS.cyanBright, fontSize: 11, fontWeight: '700' },
  settingsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  settingCell: {
    width: '48%',
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 9,
  },
  settingCellLabel: { color: COLORS.textDim, fontSize: 10, fontFamily: MONO_FONT },
  settingCellValue: { color: COLORS.text, fontSize: 13, fontWeight: '700', marginTop: 2, fontFamily: MONO_FONT },
});
