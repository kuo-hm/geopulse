import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import { isUniqueViolation, type Database } from '../../db/database.js';
import { users, type User } from '../../db/schema.js';

@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  findById(id: number): Promise<User | undefined> {
    return this.db.query.users.findFirst({ where: { id } });
  }

  findByEmail(email: string): Promise<User | undefined> {
    return this.db.query.users.findFirst({ where: { email: email.toLowerCase() } });
  }

  findByGoogleId(googleId: string): Promise<User | undefined> {
    return this.db.query.users.findFirst({ where: { googleId } });
  }

  async findCredentials(email: string): Promise<{ user: User; passwordHash: string | null } | null> {
    const user = await this.findByEmail(email);
    if (!user) return null;
    return { user, passwordHash: user.passwordHash };
  }

  async createWithPassword(data: {
    email: string;
    passwordHash: string;
    name: string;
    emailVerifyToken: string;
  }): Promise<User> {
    try {
      const [created] = await this.db
        .insert(users)
        .values({
          email: data.email.toLowerCase(),
          passwordHash: data.passwordHash,
          name: data.name,
          emailVerifyToken: data.emailVerifyToken,
          emailVerified: false,
        })
        .returning();
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async upsertGoogleUser(data: {
    googleId: string;
    email: string;
    name: string;
    avatarUrl?: string;
  }): Promise<User> {
    const byGoogle = await this.findByGoogleId(data.googleId);
    if (byGoogle) return byGoogle;

    const byEmail = await this.findByEmail(data.email);
    if (byEmail) {
      const [updated] = await this.db
        .update(users)
        .set({
          googleId: data.googleId,
          emailVerified: true,
          avatarUrl: data.avatarUrl ?? byEmail.avatarUrl,
        })
        .where(eq(users.id, byEmail.id))
        .returning();
      return updated;
    }

    const [created] = await this.db
      .insert(users)
      .values({
        email: data.email.toLowerCase(),
        googleId: data.googleId,
        name: data.name,
        avatarUrl: data.avatarUrl ?? null,
        emailVerified: true,
      })
      .returning();
    return created;
  }

  async markEmailVerified(token: string): Promise<User | null> {
    const [updated] = await this.db
      .update(users)
      .set({ emailVerified: true, emailVerifyToken: null })
      .where(eq(users.emailVerifyToken, token))
      .returning();
    return updated ?? null;
  }

  async setVerifyToken(userId: number, token: string): Promise<void> {
    await this.db.update(users).set({ emailVerifyToken: token }).where(eq(users.id, userId));
  }

  async setResetToken(userId: number, token: string, expiresAt: Date): Promise<void> {
    await this.db
      .update(users)
      .set({ resetPasswordToken: token, resetPasswordExpiresAt: expiresAt })
      .where(eq(users.id, userId));
  }

  async findByResetToken(token: string): Promise<User | undefined> {
    return this.db.query.users.findFirst({ where: { resetPasswordToken: token } });
  }

  async updatePasswordHash(userId: number, passwordHash: string): Promise<void> {
    await this.db
      .update(users)
      .set({ passwordHash, resetPasswordToken: null, resetPasswordExpiresAt: null })
      .where(eq(users.id, userId));
  }

  async updateProfile(userId: number, changes: { name?: string; emailAlertsEnabled?: boolean }): Promise<User | null> {
    const [updated] = await this.db.update(users).set(changes).where(eq(users.id, userId)).returning();
    return updated ?? null;
  }
}
