import { z } from 'zod';
import { DecisionPublicConfigSchema, DecisionSubmissionSchema } from '@history-learning/shared';

export const ActivityResponseSchema = z.object({
  activityId: z.string().min(1), type: z.string().min(1), title: z.string(),
  config: z.unknown(), completed: z.boolean(), canSubmit: z.boolean(),
  reviewAttemptId: z.string().min(1).nullable(),
}).strict().refine(a => !a.completed || (!a.canSubmit && !!a.reviewAttemptId));
export const ActivityAttemptSchema = z.object({
  attemptId: z.string().min(1), activityId: z.string().min(1), nodeId: z.string().min(1),
  score: z.number().int().min(0).max(100), passed: z.boolean(), submittedAt: z.string().datetime(),
}).strict();
export type ActivityResponse = z.infer<typeof ActivityResponseSchema>;
export type ActivityAttempt = z.infer<typeof ActivityAttemptSchema>;
export type DecisionPublicConfig = z.infer<typeof DecisionPublicConfigSchema>;
export type ActivitySubmission = z.infer<typeof DecisionSubmissionSchema>;
export function resolveDecisionConfig(config: unknown): DecisionPublicConfig | null {
  const parsed = DecisionPublicConfigSchema.safeParse(config);
  return parsed.success ? parsed.data : null;
}
