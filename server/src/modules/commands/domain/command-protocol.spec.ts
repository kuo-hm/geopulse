import { describe, expect, it } from 'vitest';
import {
  buildCobanCommand,
  buildDeviceSettingsPatch,
  DEFAULT_ACK_TIMEOUT_MS,
  DEFAULT_OFFLINE_EXPIRY_MS,
  getAckTimeoutMs,
  getOfflineExpiryMs,
  LOCATE_ACK_TIMEOUT_MS,
  SHORT_OFFLINE_EXPIRY_MS,
} from './command-protocol.js';
import { normalizeSleepMode, parseIntervalToSeconds, TRACKER_PRESETS } from './presets.js';

describe('buildCobanCommand & command protocol', () => {
  const imei = '123456789012345';

  it('builds cut_oil, resume_oil, arm, disarm, locate, clear_alarm', () => {
    expect(buildCobanCommand(imei, 'cut_oil')).toBe('**,imei:123456789012345,J;');
    expect(buildCobanCommand(imei, 'resume_oil')).toBe('**,imei:123456789012345,K;');
    expect(buildCobanCommand(imei, 'arm')).toBe('**,imei:123456789012345,L;');
    expect(buildCobanCommand(imei, 'disarm')).toBe('**,imei:123456789012345,M;');
    expect(buildCobanCommand(imei, 'locate')).toBe('**,imei:123456789012345,B;');
    expect(buildCobanCommand(imei, 'clear_alarm')).toBe('**,imei:123456789012345,E;');
  });

  it('builds parameterized interval, overspeed, move, and sleep commands', () => {
    expect(buildCobanCommand(imei, 'set_interval', { seconds: 30 })).toBe('**,imei:123456789012345,C,030s;');
    expect(buildCobanCommand(imei, 'set_overspeed', { speedKmh: 110 })).toBe('**,imei:123456789012345,H,110;');
    expect(buildCobanCommand(imei, 'set_move', { radiusM: 300 })).toBe('**,imei:123456789012345,F,0300;');
    expect(buildCobanCommand(imei, 'set_sleep', { mode: 'acc' })).toBe('**,imei:123456789012345,S,acc;');
  });

  it('builds extended Coban A-Z commands', () => {
    expect(buildCobanCommand(imei, 'reset_factory')).toBe('**,imei:123456789012345,A;');
    expect(buildCobanCommand(imei, 'set_multi_tracking', { interval: '030s', count: 5 })).toBe(
      '**,imei:123456789012345,D,030s,005;',
    );
    expect(buildCobanCommand(imei, 'set_timezone', { offset: '+1' })).toBe('**,imei:123456789012345,I,+1;');
    expect(buildCobanCommand(imei, 'switch_sms_mode')).toBe('**,imei:123456789012345,N;');
    expect(buildCobanCommand(imei, 'set_angle_upload', { degrees: 30 })).toBe('**,imei:123456789012345,P,030;');
    expect(buildCobanCommand(imei, 'query_status')).toBe('**,imei:123456789012345,Q;');
    expect(buildCobanCommand(imei, 'reboot')).toBe('**,imei:123456789012345,R;');
    expect(buildCobanCommand(imei, 'set_distance_tracking', { distanceM: 500 })).toBe(
      '**,imei:123456789012345,T,0500;',
    );
    expect(buildCobanCommand(imei, 'voice_monitor')).toBe('**,imei:123456789012345,U;');
    expect(buildCobanCommand(imei, 'low_battery_alarm')).toBe('**,imei:123456789012345,V;');
    expect(buildCobanCommand(imei, 'set_shock_sensitivity', { level: 2 })).toBe('**,imei:123456789012345,W,2;');
    expect(buildCobanCommand(imei, 'cancel_tracking')).toBe('**,imei:123456789012345,X;');
    expect(buildCobanCommand(imei, 'set_low_voltage_alarm', { voltage: '11.5' })).toBe(
      '**,imei:123456789012345,Z,11.5;',
    );
  });

  it('parses intervals, normalizes sleep modes, and builds device settings patches', () => {
    expect(parseIntervalToSeconds('010s')).toBe(10);
    expect(parseIntervalToSeconds('005m')).toBe(300);
    expect(parseIntervalToSeconds('001h')).toBe(3600);
    expect(normalizeSleepMode('0')).toBe('off');
    expect(normalizeSleepMode('2')).toBe('shock');
    expect(normalizeSleepMode('acc')).toBe('acc');

    expect(TRACKER_PRESETS.max_tracking.reportIntervalS).toBe(10);
    expect(TRACKER_PRESETS.balanced.reportIntervalS).toBe(30);
    expect(TRACKER_PRESETS.battery_friendly.reportIntervalS).toBe(300);

    const patch = buildDeviceSettingsPatch('set_interval', { interval: '005m' });
    expect(patch.reportIntervalS).toBe(300);
    expect(patch.activePreset).toBe('custom');
    expect(patch.settingsSyncedAt).toBeNull();

    expect(getAckTimeoutMs('locate')).toBe(LOCATE_ACK_TIMEOUT_MS);
    expect(getAckTimeoutMs('set_interval')).toBe(DEFAULT_ACK_TIMEOUT_MS);
    expect(getOfflineExpiryMs('locate')).toBe(SHORT_OFFLINE_EXPIRY_MS);
    expect(getOfflineExpiryMs('query_status')).toBe(SHORT_OFFLINE_EXPIRY_MS);
    expect(getOfflineExpiryMs('cut_oil')).toBe(DEFAULT_OFFLINE_EXPIRY_MS);
  });
});
