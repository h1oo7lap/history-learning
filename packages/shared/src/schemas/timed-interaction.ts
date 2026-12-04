import { z } from 'zod';
const Id = z.string().min(1).max(100);
const RequestKey = z.string().uuid();
export const TimedInteractionPayloadSchema = z.object({
  durationMs: z.number().int().min(1000).max(120000),
  targetCount: z.number().int().min(1).max(100),
  minActionIntervalMs: z.number().int().min(100).max(10000),
  actions: z.array(z.object({id: Id, label: z.string().min(1).max(2000)}).strict()).min(1).max(8),
}).strict().refine(p => new Set(p.actions.map(a => a.id)).size === p.actions.length &&
  (p.targetCount - 1) * p.minActionIntervalMs < p.durationMs, 'Invalid or unreachable timed target');
export const TimedInteractionPublicConfigSchema = z.object({
  schemaVersion: z.literal(1), kind: z.literal('timed_interaction'),
  instructions: z.string().min(1).max(2000), payload: TimedInteractionPayloadSchema,
}).strict();
export const TimedInteractionConfigSchema = TimedInteractionPublicConfigSchema.extend({
  validation: z.object({acceptedActionIds: z.array(Id).min(1).max(8), explanation: z.string().min(1).max(4000)}).strict(),
}).strict().refine(c => new Set(c.validation.acceptedActionIds).size === c.validation.acceptedActionIds.length &&
  c.validation.acceptedActionIds.every(id => c.payload.actions.some(a => a.id === id)), 'Invalid accepted actions');
export type TimedInteractionConfig = z.infer<typeof TimedInteractionConfigSchema>;
export const TimedStartRequestSchema = z.object({requestKey: RequestKey}).strict();
export const TimedEventRequestSchema = z.object({requestKey: RequestKey, actionId: Id}).strict();
export const TimedSessionStatusSchema = z.enum(['ACTIVE','COMPLETED','EXPIRED','CANCELLED']);
export function publicTimedInteractionConfig(input: unknown) {
  const {schemaVersion, kind, instructions, payload} = TimedInteractionConfigSchema.parse(input);
  return TimedInteractionPublicConfigSchema.parse({schemaVersion, kind, instructions, payload});
}
// Pure rule for server-owned timestamps and persisted accepted events. No client clock.
export function evaluateTimedEvent(config: TimedInteractionConfig, state: {
  startedAtMs: number; expiresAtMs: number; nowMs: number; lastAcceptedAtMs: number | null; acceptedCount: number;
}, actionId: string): 'ACCEPTED' | 'EXPIRED' | 'TARGET_REACHED' | 'UNKNOWN_ACTION' | 'NOT_ACCEPTED' | 'TOO_FAST' | 'INVALID_STATE' {
  const {startedAtMs, expiresAtMs, nowMs, lastAcceptedAtMs, acceptedCount} = state;
  if (![startedAtMs, expiresAtMs, nowMs, acceptedCount].every(Number.isSafeInteger) ||
    expiresAtMs - startedAtMs !== config.payload.durationMs || nowMs < startedAtMs || acceptedCount < 0 ||
    acceptedCount > config.payload.targetCount || (acceptedCount === 0) !== (lastAcceptedAtMs === null) ||
    (lastAcceptedAtMs !== null && (!Number.isSafeInteger(lastAcceptedAtMs) || lastAcceptedAtMs < startedAtMs || lastAcceptedAtMs >= expiresAtMs || lastAcceptedAtMs > nowMs))) return 'INVALID_STATE';
  if (acceptedCount === config.payload.targetCount) return 'TARGET_REACHED';
  if (nowMs >= expiresAtMs) return 'EXPIRED';
  if (!config.payload.actions.some(a => a.id === actionId)) return 'UNKNOWN_ACTION';
  if (!config.validation.acceptedActionIds.includes(actionId)) return 'NOT_ACCEPTED';
  if (lastAcceptedAtMs !== null && nowMs - lastAcceptedAtMs < config.payload.minActionIntervalMs) return 'TOO_FAST';
  return 'ACCEPTED';
}
