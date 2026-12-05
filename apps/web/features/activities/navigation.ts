
export function isInteractiveActivity(type: string) {
  return [
    'REFLECTION',
    'MINIGAME',
    'SIMULATION',
    'MATCHING',
    'TIMELINE',
    'IDENTIFICATION',
    'EXPLORATION',
  ].includes(type);
}

export function activityHref(
  campaignId: string,
  nodeId: string,
  activityId: string,
) {
  return `/campaigns/${encodeURIComponent(campaignId)}/nodes/${encodeURIComponent(nodeId)}/activities/${encodeURIComponent(activityId)}`;
}
