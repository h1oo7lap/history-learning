import { runActivityRequest } from './network';
import { api } from '@/lib/api-client';
import type { KeyedSubmission, SubmissionParser } from './submission';
import { ActivityResponseSchema, ActivityAttemptSchema, type ActivitySubmission } from './types';
const path = (nodeId: string, activityId: string) => `campaigns/nodes/${encodeURIComponent(nodeId)}/activities/${encodeURIComponent(activityId)}`;
export const activitiesApi = {
  async get(nodeId: string, activityId: string) {
    const result = ActivityResponseSchema.parse(await api.get<unknown>(path(nodeId, activityId)));
    if (result.activityId !== activityId) throw new Error('Activity không khớp');
    return result;
  },
  async submit<T extends KeyedSubmission = ActivitySubmission>(nodeId: string, activityId: string, body: T, parser: SubmissionParser<T>) {
    const result = ActivityAttemptSchema.parse(await runActivityRequest(signal => api.post<unknown>(`${path(nodeId, activityId)}/submit`, parser.parse(body), signal)));
    if (result.nodeId !== nodeId || result.activityId !== activityId) throw new Error('Attempt không khớp');
    return result;
  },
  async review(attemptId: string) {
    const result = ActivityAttemptSchema.parse(await api.get<unknown>(`campaigns/activities/attempts/${encodeURIComponent(attemptId)}`));
    if (result.attemptId !== attemptId) throw new Error('Attempt không khớp');
    return result;
  },
};
