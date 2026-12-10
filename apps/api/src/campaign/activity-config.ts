import { createHash } from 'node:crypto';
import { resolveActivityContract, TimedInteractionConfigSchema } from '@history-learning/shared';

export function resolveActivityConfig(activity: { type: string; config?: unknown; lessonRevisionId?: string | null; quizRevisionId?: string | null }) {
  if (!['REFLECTION', 'MINIGAME', 'SIMULATION', 'MATCHING', 'TIMELINE', 'IDENTIFICATION', 'EXPLORATION'].includes(activity.type) || activity.lessonRevisionId || activity.quizRevisionId) return null;
  const timed = TimedInteractionConfigSchema.safeParse(activity.config);
  if (timed.success) {
    if (activity.type !== 'MINIGAME') return null;
    return {config: timed.data, configHash: createHash('sha256').update('history.activity.timed_interaction.v1\n').update(JSON.stringify(timed.data)).digest('hex')};
  }
  const contract = resolveActivityContract(activity.config);
  if (!contract) return null;
  const parsed = contract.configSchema.safeParse(activity.config);
  if (!parsed.success) return null;
  const config = parsed.data;
  if (config.kind === 'grid_navigation' && activity.type !== 'MINIGAME') return null;
  if (config.kind === 'sequence_action' && !['MINIGAME', 'SIMULATION'].includes(activity.type)) return null;
  if (config.kind === 'placement' && activity.type !== 'MINIGAME') return null;
  if (config.kind === 'matching' && !['MATCHING', 'MINIGAME'].includes(activity.type)) return null;
  if (config.kind === 'ordering' && !['TIMELINE', 'MINIGAME'].includes(activity.type)) return null;
  if (activity.type === 'TIMELINE' && config.kind !== 'ordering') return null;
  if (config.kind === 'decision' && activity.type === 'MATCHING') return null;
  if (config.kind === 'identification' && !['IDENTIFICATION', 'MINIGAME'].includes(activity.type)) return null;
  if (config.kind === 'classification' && activity.type !== 'MINIGAME') return null;
  if (activity.type === 'IDENTIFICATION' && config.kind !== 'identification') return null;
  if ((activity.type === 'EXPLORATION') !== (config.kind === 'exploration')) return null;
  // Zod reconstructs the strict object in schema order; option array order is meaningful.
  const configHash = createHash('sha256').update(contract.hashNamespace).update(JSON.stringify(config)).digest('hex');
  return { config, configHash };
}

export function isPassingEvidence(resolved: NonNullable<ReturnType<typeof resolveActivityConfig>>, attempt: { configHash: string; submission: unknown; requestKey: string; passed: boolean; score: number }) {
  if (attempt.configHash !== resolved.configHash || !attempt.passed || attempt.score !== 100) return false;
  if (resolved.config.kind === 'timed_interaction') return false; // Timed evidence requires persisted session and events.
  try {
    const contract = resolveActivityContract(resolved.config);
    if (!contract) return false;
    const result = contract.grade(resolved.config, attempt.submission);
    return result.passed && result.score === attempt.score && (attempt.submission as {requestKey: string}).requestKey === attempt.requestKey;
  } catch { return false; }
}
