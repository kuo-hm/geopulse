import type { User } from '../../db/schema.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
  }
}

export interface UserResponse {
  id: number;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: 'user' | 'admin';
  emailVerified: boolean;
  emailAlertsEnabled: boolean;
  createdAt: Date;
}

export function toUserResponse(user: User): UserResponse {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    role: user.role,
    emailVerified: user.emailVerified,
    emailAlertsEnabled: user.emailAlertsEnabled,
    createdAt: user.createdAt,
  };
}
