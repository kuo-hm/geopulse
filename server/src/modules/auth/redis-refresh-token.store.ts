import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import { RedisService } from '../../redis/redis.service.js';

interface SerializedRefreshTokenRecord {
  id: string;
  familyId: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  familyExpiresAt: string;
  usedAt?: string;
  claims?: Record<string, unknown>;
}

const REVOKED_FAMILY_TTL_SECONDS = 15 * 24 * 60 * 60;

const MARK_USED_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw then return 0 end
local obj = cjson.decode(raw)
if obj.usedAt ~= nil then return 0 end
obj.usedAt = ARGV[1]
local ttl = redis.call('PTTL', KEYS[1])
if ttl > 0 then
  redis.call('SET', KEYS[1], cjson.encode(obj), 'PX', ttl)
else
  redis.call('SET', KEYS[1], cjson.encode(obj))
end
return 1
`;

/**
 * Redis-backed RefreshTokenStore for @nestjs/authentication.
 * Preserves refresh token families across restarts and multiple server instances.
 */
@Injectable()
export class RedisRefreshTokenStore implements RefreshTokenStore {
  constructor(
    private readonly redis: RedisService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  private tokenKey(id: string): string {
    return `auth:rt:${id}`;
  }

  private revokedFamilyKey(familyId: string): string {
    return `auth:rt:revoked:${familyId}`;
  }

  private userFamiliesKey(userId: string): string {
    return `auth:rt:user:${userId}`;
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const raw = await this.redis.client.get(this.tokenKey(id));
    if (!raw) return undefined;

    const parsed = JSON.parse(raw) as SerializedRefreshTokenRecord;
    const record: RefreshTokenRecord = {
      id: parsed.id,
      familyId: parsed.familyId,
      userId: parsed.userId,
      createdAt: new Date(parsed.createdAt),
      expiresAt: new Date(parsed.expiresAt),
      familyExpiresAt: new Date(parsed.familyExpiresAt),
    };
    if (parsed.usedAt) {
      record.usedAt = new Date(parsed.usedAt);
    }
    if (parsed.claims !== undefined) {
      record.claims = parsed.claims;
    }
    return record;
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    const ttlMs = Math.max(1000, record.familyExpiresAt.getTime() - Date.now());
    const payload: SerializedRefreshTokenRecord = {
      id: record.id,
      familyId: record.familyId,
      userId: record.userId,
      createdAt: record.createdAt.toISOString(),
      expiresAt: record.expiresAt.toISOString(),
      familyExpiresAt: record.familyExpiresAt.toISOString(),
      ...(record.usedAt ? { usedAt: record.usedAt.toISOString() } : {}),
      ...(record.claims !== undefined ? { claims: record.claims } : {}),
    };

    const userKey = this.userFamiliesKey(record.userId);
    const pipeline = this.redis.client.pipeline();
    pipeline.set(this.tokenKey(record.id), JSON.stringify(payload), 'PX', ttlMs);
    pipeline.sadd(userKey, record.familyId);
    pipeline.pexpire(userKey, Math.max(ttlMs, REVOKED_FAMILY_TTL_SECONDS * 1000));
    await pipeline.exec();
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const res = await this.redis.client.eval(
      MARK_USED_LUA,
      1,
      this.tokenKey(id),
      at.toISOString(),
    );
    return Number(res) === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.redis.client.set(
      this.revokedFamilyKey(familyId),
      '1',
      'EX',
      REVOKED_FAMILY_TTL_SECONDS,
    );
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const exists = await this.redis.client.exists(this.revokedFamilyKey(familyId));
    return exists === 1;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    const userKey = this.userFamiliesKey(userId);
    const families = await this.redis.client.smembers(userKey);
    if (families.length === 0) return;

    const pipeline = this.redis.client.pipeline();
    for (const familyId of families) {
      pipeline.set(this.revokedFamilyKey(familyId), '1', 'EX', REVOKED_FAMILY_TTL_SECONDS);
    }
    pipeline.del(userKey);
    await pipeline.exec();
  }
}
