import { DecisionSubmissionSchema } from '@history-learning/shared';
import type { ActivitySubmission } from './types';
import type { KeyedSubmission, SubmissionParser } from './submission';
export function submissionStorageKey(userId: string, nodeId: string, activityId: string) {
  return 'history.activity.pending.v1:' + JSON.stringify([userId, nodeId, activityId]);
}
export function loadTypedPending<T extends KeyedSubmission>(storage: Storage, key: string, parser: SubmissionParser<T>): T | null {
  const raw = storage.getItem(key);
  return raw === null ? null : parser.parse(JSON.parse(raw));
}
export function saveTypedPending<T extends KeyedSubmission>(storage: Storage, key: string, body: T | null, parser: SubmissionParser<T>) {
  if (body !== null) storage.setItem(key, JSON.stringify(parser.parse(body)));
  else storage.removeItem(key);
}
export function loadPending(storage: Storage, key: string): ActivitySubmission | null {
  return loadTypedPending(storage, key, DecisionSubmissionSchema);
}
export function savePending(storage: Storage, key: string, body: ActivitySubmission | null) {
  saveTypedPending(storage, key, body, DecisionSubmissionSchema);
}
