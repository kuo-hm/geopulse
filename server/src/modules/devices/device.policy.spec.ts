import { describe, expect, it } from 'vitest';
import type { Device, DeviceShare, User } from '../../db/schema.js';
import { DevicePolicy } from './device.policy.js';

const owner = { id: 1, role: 'user' } as User;
const viewer = { id: 2, role: 'user' } as User;
const controller = { id: 3, role: 'user' } as User;
const stranger = { id: 4, role: 'user' } as User;
const admin = { id: 99, role: 'admin' } as User;
const device = { id: 10, ownerId: 1 } as Device;

describe('DevicePolicy', () => {
  const policy = new DevicePolicy();

  it('allows owner full view/control/manage', () => {
    expect(policy.view(owner, { device })).toBe(true);
    expect(policy.control(owner, { device })).toBe(true);
    expect(policy.manage(owner, { device })).toBe(true);
  });

  it('restricts shared viewer vs controller', () => {
    const viewerShare = { sharedWithUserId: 2, role: 'viewer' } as DeviceShare;
    const ctrlShare = { sharedWithUserId: 3, role: 'controller' } as DeviceShare;

    expect(policy.view(viewer, { device, share: viewerShare })).toBe(true);
    expect(policy.control(viewer, { device, share: viewerShare })).toBe(false);
    expect(policy.control(controller, { device, share: ctrlShare })).toBe(true);
    expect(policy.manage(controller, { device, share: ctrlShare })).toBe(false);
  });

  it('denies strangers and allows admins via before()', () => {
    expect(policy.view(stranger, { device, share: null })).toBe(false);
    expect(policy.before(admin)).toBe(true);
  });
});
