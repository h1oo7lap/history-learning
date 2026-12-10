import { resolveActivityConfig } from './activity-config';
/**
 * Validates a draft release's dependency graph before publication.
 * Pure validation only: caller must still verify DB ownership, revision publication,
 * authorization and transaction isolation.
 */
export interface DraftNode {
  id: string;
  identityId: string;
  displayOrder: number;
  prerequisites: readonly string[];
  activities: readonly {
    id: string;
    type: 'LESSON' | 'QUIZ' | 'VIDEO' | 'REFLECTION' | 'MINIGAME' | 'SIMULATION' | 'TIMELINE' | 'MATCHING' | 'IDENTIFICATION' | 'EXPLORATION';
    required: boolean;
    revisionId?: string;
    videoId?: string;
    config?: unknown;
  }[];
}

export type ReleaseValidationIssue = {
  code:
    | 'DUPLICATE_NODE_ID'
    | 'DUPLICATE_IDENTITY'
    | 'DUPLICATE_ORDER'
    | 'UNKNOWN_PREREQUISITE'
    | 'SELF_DEPENDENCY'
    | 'DEPENDENCY_CYCLE'
    | 'DUPLICATE_ACTIVITY'
    | 'INVALID_ACTIVITY_CONFIG'
    | 'MISSING_REVISION'
    | 'NO_REQUIRED_ACTIVITY';
  nodeId: string;
  detail?: string;
};

export function validateDraftRelease(nodes: readonly DraftNode[]): ReleaseValidationIssue[] {
  const issues: ReleaseValidationIssue[] = [];
  const ids = new Set<string>();
  const identities = new Set<string>();
  const orders = new Set<number>();
  for (const node of nodes) {
    if (ids.has(node.id)) issues.push({ code: 'DUPLICATE_NODE_ID', nodeId: node.id });
    ids.add(node.id);
    if (identities.has(node.identityId)) issues.push({ code: 'DUPLICATE_IDENTITY', nodeId: node.id });
    identities.add(node.identityId);
    if (orders.has(node.displayOrder)) issues.push({ code: 'DUPLICATE_ORDER', nodeId: node.id });
    orders.add(node.displayOrder);
    if (!node.activities.some((a) => a.required)) {
      issues.push({ code: 'NO_REQUIRED_ACTIVITY', nodeId: node.id });
    }
    const activityIds = new Set<string>();
    for (const activity of node.activities) {
      if (activityIds.has(activity.id)) {
        issues.push({ code: 'DUPLICATE_ACTIVITY', nodeId: node.id, detail: activity.id });
      }
      activityIds.add(activity.id);
      if (activity.type === 'VIDEO' || activity.videoId) {
        if (activity.type !== 'VIDEO' || !activity.videoId?.trim() || activity.revisionId || activity.config != null) {
          issues.push({ code: 'INVALID_ACTIVITY_CONFIG', nodeId: node.id, detail: activity.id });
        }
      } else if (activity.type !== 'LESSON' && activity.type !== 'QUIZ') {
        if (activity.revisionId || !resolveActivityConfig(activity)) issues.push({code: 'INVALID_ACTIVITY_CONFIG', nodeId: node.id, detail: activity.id});
      } else if (!activity.revisionId?.trim()) {
        issues.push({ code: 'MISSING_REVISION', nodeId: node.id, detail: activity.id });
      }
    }
    for (const prerequisite of node.prerequisites) {
      if (prerequisite === node.id) {
        issues.push({ code: 'SELF_DEPENDENCY', nodeId: node.id });
      }
    }
  }
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    for (const prerequisite of node.prerequisites) {
      if (!byId.has(prerequisite)) {
        issues.push({ code: 'UNKNOWN_PREREQUISITE', nodeId: node.id, detail: prerequisite });
      }
    }
  }
  // Iterative DFS prevents stack overflow for unusually large author-created graphs.
  const state = new Map<string, 0 | 1 | 2>();
  const cycleNodes = new Set<string>();
  for (const node of nodes) {
    if (state.get(node.id)) continue;
    const stack: { id: string; next: number }[] = [{ id: node.id, next: 0 }];
    state.set(node.id, 1);
    while (stack.length) {
      const frame = stack[stack.length - 1];
      const current = byId.get(frame.id);
      if (!current || frame.next >= current.prerequisites.length) {
        state.set(frame.id, 2);
        stack.pop();
        continue;
      }
      const dep = current.prerequisites[frame.next++];
      if (!byId.has(dep) || dep === frame.id) continue;
      const depState = state.get(dep) ?? 0;
      if (depState === 1) {
        // Report the actual cycle participants, not just the edge that closes it.
        const start = stack.findIndex((entry) => entry.id === dep);
        for (const entry of stack.slice(start)) cycleNodes.add(entry.id);
      } else if (depState === 0) {
        state.set(dep, 1);
        stack.push({ id: dep, next: 0 });
      }
    }
  }
  for (const nodeId of cycleNodes) issues.push({ code: 'DEPENDENCY_CYCLE', nodeId });
  return issues;
}
