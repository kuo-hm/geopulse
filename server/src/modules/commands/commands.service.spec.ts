import { describe, expect, it } from 'vitest';
import { buildCobanCommand } from './commands.service.js';

describe('buildCobanCommand', () => {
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
});
