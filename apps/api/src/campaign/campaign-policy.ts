/**
 * Pure Campaign domain decisions. No Prisma writes or side effects.
 * These guards do NOT replace database constraints or authorization checks.
 */
export type CampaignLifecycle = 'ACTIVE' | 'ARCHIVED';
export type ReleaseLifecycle = 'DRAFT' | 'PUBLISHED' | 'RETIRED';
export type EnrollmentLifecycle = 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';

export function canEnrollCampaign(campaign: CampaignLifecycle, release: ReleaseLifecycle): boolean {
  return campaign === 'ACTIVE' && release === 'PUBLISHED';
}

/** Existing enrollments remain accessible even after Campaign archival / release retirement. */
export function canContinueEnrollment(status: EnrollmentLifecycle, release: ReleaseLifecycle): boolean {
  return status === 'IN_PROGRESS' && release !== 'DRAFT';
}

/** Reuse is exact-revision only; a future compatibility policy must be explicit. */
export function canReuseLessonCompletion(
  completedLessonRevisionId: string,
  requiredLessonRevisionId: string,
): boolean {
  return completedLessonRevisionId.length > 0 && completedLessonRevisionId === requiredLessonRevisionId;
}

/** Quiz evidence must be submitted, passing, and tied to the exact revision. */
export function canReuseQuizAttempt(input: {
  attemptedRevisionId: string;
  requiredRevisionId: string;
  submitted: boolean;
  passed: boolean;
  score: number | null;
  requiredPassScore: number;
}): boolean {
  return input.attemptedRevisionId.length > 0
    && input.attemptedRevisionId === input.requiredRevisionId
    && input.submitted
    && input.passed
    && input.score !== null
    && Number.isFinite(input.score)
    && input.score >= input.requiredPassScore;
}

export function areRequiredActivitiesComplete(
  activities: ReadonlyArray<{ required: boolean; completed: boolean }>,
): boolean {
  // A node with no required activities cannot be completed accidentally.
  const required = activities.filter((activity) => activity.required);
  return required.length > 0 && required.every((activity) => activity.completed);
}

/** Stable achievement IDs, not release-specific node IDs, define reward identity. */
export function rewardIdentity(input: {
  campaignId: string;
  scope: 'NODE' | 'CAMPAIGN';
  nodeIdentityId?: string;
}): string {
  if (!input.campaignId) throw new Error('campaignId is required');
  if (input.scope === 'NODE') {
    if (!input.nodeIdentityId) throw new Error('nodeIdentityId is required for NODE rewards');
    return `campaign:${input.campaignId}:node:${input.nodeIdentityId}`;
  }
  if (input.nodeIdentityId) throw new Error('CAMPAIGN rewards must not specify nodeIdentityId');
  return `campaign:${input.campaignId}:complete`;
}
