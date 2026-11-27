import { Policy, type PolicyBefore } from '@nestjs/authorization';
import type { Device, DeviceShare, User } from '../../db/schema.js';

export interface DeviceWithAccess {
  device: Device;
  share?: DeviceShare | null;
}

@Policy()
export class DevicePolicy implements PolicyBefore<User> {
  before(user: User | null) {
    if (user?.role === 'admin') return true;
  }

  create(user: User | null) {
    return !!user;
  }

  view(user: User, target: DeviceWithAccess) {
    if (target.device.ownerId === user.id) return true;
    return target.share?.sharedWithUserId === user.id;
  }

  control(user: User, target: DeviceWithAccess) {
    if (target.device.ownerId === user.id) return true;
    return target.share?.sharedWithUserId === user.id && target.share.role === 'controller';
  }

  manage(user: User, target: DeviceWithAccess) {
    return target.device.ownerId === user.id;
  }
}
