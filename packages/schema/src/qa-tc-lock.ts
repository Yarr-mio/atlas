import { z } from 'zod';

export const QA_TC_LOCK_HEARTBEAT_MS = 10_000;
export const QA_TC_LOCK_TTL_MS = 90_000;

export const QA_TC_LOCK_TOKEN_MAX = 200;

export const AcquireQaTcLockInput = z.object({
  takeover: z.boolean().optional(),
});
export type AcquireQaTcLockInput = z.infer<typeof AcquireQaTcLockInput>;

export const QaTcLockTokenInput = z.object({
  lockToken: z.string().min(1).max(QA_TC_LOCK_TOKEN_MAX),
});
export type QaTcLockTokenInput = z.infer<typeof QaTcLockTokenInput>;

export const QaTcLockHolder = z.object({
  userId: z.uuid(),
  name: z.string(),
  expiresAt: z.iso.datetime(),
});
export type QaTcLockHolder = z.infer<typeof QaTcLockHolder>;

export const QaTcLockGrant = z.object({
  lockToken: z.string(),
  expiresAt: z.iso.datetime(),
  heartbeatIntervalMs: z.int(),
});
export type QaTcLockGrant = z.infer<typeof QaTcLockGrant>;
