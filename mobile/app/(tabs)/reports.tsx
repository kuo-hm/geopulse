import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Updates from 'expo-updates';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { api, type ApiSummaryReport } from '../../src/lib/api';
import { authenticateWithBiometrics, getBiometricCapabilities } from '../../src/lib/biometrics';
import { registerExpoPushToken } from '../../src/lib/push';
import { useTelemetry } from '../../src/store/TelemetryProvider';
import { COLORS, MONO_FONT, TABULAR_NUMS } from '../../src/theme/tokens';
import { syncAllWidgets } from '../../src/widgets/widget-sync';

export default function ReportsAndSettingsScreen() {
  const { showToast, showDialog } = useFeedback();
  const {
    user,
    devices,
    activeDevice,
    activeDeviceId,
    alerts,
    biometricLoginEnabled,
    biometricCmdGuard,
    toggleBiometricLogin,
    toggleBiometricCmdGuard,
    signOut,
    refreshAll,
  } = useTelemetry();

  const [summary, setSummary] = useState<ApiSummaryReport | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [bioLabel, setBioLabel] = useState<string>('Fingerprint');
  const [bioSupported, setBioSupported] = useState(false);
  const [shareEmail, setShareEmail] = useState('');
  const [sharing, setSharing] = useState(false);
  const [checkingOta, setCheckingOta] = useState(false);

  const loadSummary = useCallback(async () => {
    if (!activeDevice) return;
    setLoadingSummary(true);
    try {
      const to = new Date().toISOString();
      const from = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
      const data = await api.getSummary(activeDevice.id, from, to);
      setSummary(data);
    } catch {
      setSummary(null);
    } finally {
      setLoadingSummary(false);
    }
  }, [activeDevice]);

  useEffect(() => {
    void loadSummary();
    void getBiometricCapabilities().then((caps) => {
      setBioSupported(caps.available);
      setBioLabel(caps.label);
    });
  }, [loadSummary]);

  const handleExportCsv = async () => {
    if (!activeDevice) return;
    setExporting(true);
    try {
      const to = new Date().toISOString();
      const from = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
      const csv = await api.getSummaryCsv(activeDevice.id, from, to);
      const file = new File(Paths.cache, `geopulse-report-${activeDevice.id}.csv`);
      file.write(csv);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: 'text/csv' });
      } else {
        await Clipboard.setStringAsync(csv);
        showToast({ title: 'Copied CSV', message: 'Report CSV copied to clipboard.', tone: 'info' });
      }
    } catch (err) {
      showToast({
        title: 'Export Failed',
        message: err instanceof Error ? err.message : 'Unable to export CSV',
        tone: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleCreateShare = async (publicLink: boolean) => {
    if (!activeDevice) return;
    setSharing(true);
    try {
      const created = await api.createShare(activeDevice.id, {
        ...(publicLink ? {} : { sharedWithEmail: shareEmail.trim() }),
        permission: 'view',
        expiresInHours: 24,
      });
      if (created.shareToken) {
        await Clipboard.setStringAsync(created.shareToken);
        showToast({
          title: 'Share Token Copied',
          message: `24h public token: ${created.shareToken}`,
          tone: 'success',
        });
      } else {
        showToast({
          title: 'Shared',
          message: `Access granted to ${shareEmail.trim()}`,
          tone: 'success',
        });
        setShareEmail('');
      }
    } catch (err) {
      showToast({
        title: 'Share Failed',
        message: err instanceof Error ? err.message : 'Unable to share device',
        tone: 'error',
      });
    } finally {
      setSharing(false);
    }
  };

  const handleToggleBiometricLogin = async (next: boolean) => {
    if (next) {
      const res = await authenticateWithBiometrics(`Enable ${bioLabel} Login`);
      if (!res.success) return;
    }
    await toggleBiometricLogin(next);
  };

  const handleSyncWidgets = async () => {
    await syncAllWidgets(devices, activeDeviceId, alerts);
    showToast({
      title: 'Widgets Synced',
      message: 'All 3 Android home screen widgets updated.',
      tone: 'success',
    });
  };

  const handleTestPush = async () => {
    try {
      const res = await registerExpoPushToken();
      if (!res.token) {
        showToast({ title: 'Push Notifications', message: res.status, tone: 'warning' });
        return;
      }
      const testRes = await api.sendTestPush();
      if (testRes.ok) {
        showToast({
          title: 'Test Push Dispatched',
          message: `Sent via Knock · ${res.token}`,
          tone: 'success',
        });
      } else {
        showToast({
          title: 'Push Registered',
          message: `${testRes.reason ?? 'Knock test push unavailable'}\nToken: ${res.token}`,
          tone: 'info',
        });
      }
    } catch (err) {
      showToast({
        title: 'Push Error',
        message: err instanceof Error ? err.message : 'Unable to register',
        tone: 'error',
      });
    }
  };

  const handleCheckOtaUpdate = async () => {
    if (!Updates.isEnabled) {
      showToast({
        title: 'OTA Updates',
        message: 'OTA updates are active in standalone/release builds.',
        tone: 'info',
      });
      return;
    }
    setCheckingOta(true);
    try {
      const update = await Updates.checkForUpdateAsync();
      if (!update.isAvailable) {
        showToast({
          title: 'Up to Date',
          message: 'You are running the latest GeoPulse bundle.',
          tone: 'success',
        });
        return;
      }
      await Updates.fetchUpdateAsync();
      const reload = await showDialog({
        title: 'Update Downloaded',
        message: 'Restart GeoPulse now to apply the latest OTA update?',
        tone: 'success',
        confirmLabel: 'Restart Now',
      });
      if (reload) {
        void Updates.reloadAsync();
      }
    } catch (err) {
      showToast({
        title: 'Update Check Failed',
        message: err instanceof Error ? err.message : 'Unable to check',
        tone: 'error',
      });
    } finally {
      setCheckingOta(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Reports & Settings</Text>
            <Text style={styles.sub}>{user?.email ?? 'Operator'}</Text>
          </View>
          <Pressable onPress={() => void refreshAll()} style={styles.iconBtn}>
            <Ionicons name="refresh" size={18} color={COLORS.cyan} />
          </Pressable>
        </View>

        {/* 7-Day Telemetry Summary */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>
              7-Day Summary {activeDevice ? `· ${activeDevice.name}` : ''}
            </Text>
            <Pressable
              disabled={exporting || !activeDevice}
              onPress={() => void handleExportCsv()}
              style={styles.csvBtn}
            >
              {exporting ? (
                <ActivityIndicator size="small" color={COLORS.cyan} />
              ) : (
                <>
                  <Ionicons name="download-outline" size={14} color={COLORS.cyan} />
                  <Text style={styles.csvText}>CSV</Text>
                </>
              )}
            </Pressable>
          </View>

          {loadingSummary ? (
            <ActivityIndicator color={COLORS.cyan} />
          ) : summary ? (
            <View style={styles.kpiGrid}>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>DISTANCE</Text>
                <Text style={[styles.kpiVal, TABULAR_NUMS]}>
                  {summary.totalDistanceKm.toFixed(1)} km
                </Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>TRIPS</Text>
                <Text style={[styles.kpiVal, TABULAR_NUMS]}>{summary.tripCount}</Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>MAX SPEED</Text>
                <Text style={[styles.kpiVal, TABULAR_NUMS]}>
                  {Math.round(summary.maxSpeedKmh)} km/h
                </Text>
              </View>
              <View style={styles.kpiBox}>
                <Text style={styles.kpiLabel}>EST. FUEL</Text>
                <Text style={[styles.kpiVal, TABULAR_NUMS]}>
                  {summary.estimatedFuelL.toFixed(1)} L
                </Text>
              </View>
            </View>
          ) : (
            <Text style={styles.muted}>No report data available.</Text>
          )}
        </View>

        {/* Device Sharing */}
        {activeDevice ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Share {activeDevice.name}</Text>
            <View style={styles.shareRow}>
              <TextInput
                value={shareEmail}
                onChangeText={setShareEmail}
                placeholder="Share with user email"
                placeholderTextColor={COLORS.textDim}
                autoCapitalize="none"
                keyboardType="email-address"
                style={[styles.input, { flex: 1 }]}
              />
              <Pressable
                disabled={sharing || !shareEmail.trim()}
                onPress={() => void handleCreateShare(false)}
                style={styles.smallActionBtn}
              >
                <Text style={styles.smallActionText}>Invite</Text>
              </Pressable>
            </View>
            <Pressable
              disabled={sharing}
              onPress={() => void handleCreateShare(true)}
              style={styles.secondaryBtn}
            >
              <Ionicons name="link-outline" size={16} color={COLORS.cyan} />
              <Text style={styles.secondaryBtnText}>Generate 24h Public Link Token</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Fingerprint & Security */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Biometric Security ({bioLabel})</Text>
          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>Fingerprint Login Unlock</Text>
              <Text style={styles.settingHint}>
                {bioSupported
                  ? `Require ${bioLabel} on launch & background resume`
                  : 'Enroll a fingerprint in Android Settings to enable'}
              </Text>
            </View>
            <Switch
              disabled={!bioSupported}
              value={biometricLoginEnabled}
              onValueChange={(v) => void handleToggleBiometricLogin(v)}
              trackColor={{ false: COLORS.border, true: COLORS.cyanBorder }}
              thumbColor={biometricLoginEnabled ? COLORS.cyan : COLORS.textDim}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>Command Biometric Guard</Text>
              <Text style={styles.settingHint}>
                Require {bioLabel} before Cut Oil or Factory Reset
              </Text>
            </View>
            <Switch
              disabled={!bioSupported}
              value={biometricCmdGuard}
              onValueChange={(v) => void toggleBiometricCmdGuard(v)}
              trackColor={{ false: COLORS.border, true: COLORS.cyanBorder }}
              thumbColor={biometricCmdGuard ? COLORS.cyan : COLORS.textDim}
            />
          </View>
        </View>

        {/* Android Widgets & Push */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Android Widgets & Alerts</Text>
          <Pressable onPress={() => void handleSyncWidgets()} style={styles.secondaryBtn}>
            <Ionicons name="apps-outline" size={16} color={COLORS.cyan} />
            <Text style={styles.secondaryBtnText}>Sync Android Home Screen Widgets</Text>
          </Pressable>
          <Pressable onPress={() => void handleTestPush()} style={styles.secondaryBtn}>
            <Ionicons name="notifications-outline" size={16} color={COLORS.cyan} />
            <Text style={styles.secondaryBtnText}>Register / Verify Push Notifications</Text>
          </Pressable>
          <Pressable
            disabled={checkingOta}
            onPress={() => void handleCheckOtaUpdate()}
            style={styles.secondaryBtn}
          >
            {checkingOta ? (
              <ActivityIndicator size="small" color={COLORS.cyan} />
            ) : (
              <Ionicons name="cloud-download-outline" size={16} color={COLORS.cyan} />
            )}
            <Text style={styles.secondaryBtnText}>Check for OTA Update</Text>
          </Pressable>
        </View>

        <Pressable onPress={() => void signOut()} style={styles.signOutBtn}>
          <Ionicons name="log-out-outline" size={18} color={COLORS.rose} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 14, gap: 14, paddingBottom: 32 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: COLORS.text, fontSize: 18, fontWeight: '800' },
  sub: { color: COLORS.textMuted, fontSize: 12, fontFamily: MONO_FONT },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  csvBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.cyanDim,
    borderWidth: 1,
    borderColor: COLORS.cyanBorder,
  },
  csvText: { color: COLORS.cyanBright, fontSize: 11, fontFamily: MONO_FONT, fontWeight: '700' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpiBox: {
    width: '48.5%',
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 10,
  },
  kpiLabel: { color: COLORS.textDim, fontSize: 10, fontFamily: MONO_FONT },
  kpiVal: { color: COLORS.text, fontSize: 16, fontWeight: '800', marginTop: 4 },
  muted: { color: COLORS.textMuted, fontSize: 13 },
  shareRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    color: COLORS.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  smallActionBtn: {
    backgroundColor: COLORS.cyan,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
  },
  smallActionText: { color: COLORS.bg, fontWeight: '800', fontSize: 12 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    backgroundColor: COLORS.surfaceElevated,
  },
  secondaryBtnText: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingLabel: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  settingHint: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: COLORS.roseDim,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
  },
  signOutText: { color: COLORS.rose, fontSize: 14, fontWeight: '700' },
});
