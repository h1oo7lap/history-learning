import { TimedInteractionPublicConfigSchema } from '@history-learning/shared';
import { GridNavigationPublicConfigSchema, GridNavigationSubmissionSchema, GridMoveSchema, replayGridNavigation, type GridNavigationSubmission, type GridMove } from '@history-learning/shared';
import { SequenceActionPublicConfigSchema, SequenceActionSubmissionSchema, replaySequenceAction, type SequenceActionSubmission } from '@history-learning/shared';
import { PlacementPublicConfigSchema, PlacementSubmissionSchema, type PlacementSubmission } from '@history-learning/shared';
import { ExplorationPublicConfigSchema, ExplorationSubmissionSchema, type ExplorationSubmission } from '@history-learning/shared';
import { IdentificationPublicConfigSchema, IdentificationSubmissionSchema, ClassificationPublicConfigSchema, ClassificationSubmissionSchema, type IdentificationSubmission, type ClassificationSubmission } from '@history-learning/shared';
import { resolveDecisionConfig } from './types';
import { DecisionSubmissionSchema, MatchingPublicConfigSchema, MatchingSubmissionSchema, type MatchingSubmission, OrderingPublicConfigSchema, OrderingSubmissionSchema, type OrderingSubmission } from '@history-learning/shared';
export type MatchingConfig = ReturnType<typeof MatchingPublicConfigSchema.parse>;
export type MatchingAnswer = MatchingSubmission['pairs'];
export function canSubmitMatching(config: MatchingConfig, answer: MatchingAnswer) {
  return answer.length === config.payload.leftItems.length &&
    new Set(answer.map(p => p.leftId)).size === answer.length &&
    new Set(answer.map(p => p.rightId)).size === answer.length &&
    answer.every(p => config.payload.leftItems.some(i => i.id === p.leftId) && config.payload.rightItems.some(i => i.id === p.rightId));
}
export function assignPair(answer: MatchingAnswer, leftId: string, rightId: string): MatchingAnswer {
  return [...answer.filter(p => p.leftId !== leftId && (!rightId || p.rightId !== rightId)), ...(rightId ? [{leftId, rightId}] : [])];
}
export type OrderingConfig = ReturnType<typeof OrderingPublicConfigSchema.parse>;
export type OrderingAnswer = OrderingSubmission['orderedItemIds'];
export function initialOrdering(config: OrderingConfig): OrderingAnswer {
  return config.payload.items.map(item => item.id);
}
export function canSubmitOrdering(config: OrderingConfig, answer: OrderingAnswer) {
  return answer.length === config.payload.items.length &&
    new Set(answer).size === answer.length &&
    answer.every(id => config.payload.items.some(item => item.id === id));
}
export function moveOrdering(answer: OrderingAnswer, index: number, direction: -1 | 1): OrderingAnswer {
  const next = index + direction;
  if (!Number.isInteger(index) || index < 0 || index >= answer.length || next < 0 || next >= answer.length) return [...answer];
  const copy = [...answer];
  [copy[index], copy[next]] = [copy[next], copy[index]];
  return copy;
}
export function orderingContract(config: OrderingConfig) {
  return Object.freeze({
    submissionSchema: OrderingSubmissionSchema,
    initialAnswer: initialOrdering(config),
    restoreAnswer: (body: OrderingSubmission | null) => body ? [...body.orderedItemIds] : initialOrdering(config),
    buildSubmission: (orderedItemIds: OrderingAnswer, requestKey: string) => ({requestKey, orderedItemIds}),
    canSubmit: (answer: OrderingAnswer) => canSubmitOrdering(config, answer),
  });
}
export type IdentificationConfig = ReturnType<typeof IdentificationPublicConfigSchema.parse>;
export type ClassificationConfig = ReturnType<typeof ClassificationPublicConfigSchema.parse>;
export type ClassificationAnswer = ClassificationSubmission['assignments'];
export function identificationContract(config: IdentificationConfig) {
  return Object.freeze({submissionSchema: IdentificationSubmissionSchema, initialAnswer: '',
    restoreAnswer: (body: IdentificationSubmission | null) => body?.optionId ?? '',
    buildSubmission: (optionId: string, requestKey: string) => ({requestKey, optionId}),
    canSubmit: (answer: string) => config.payload.options.some(o => o.id === answer)});
}
export function assignGroup(answer: ClassificationAnswer, itemId: string, groupId: string): ClassificationAnswer {
  return [...answer.filter(a => a.itemId !== itemId), ...(groupId ? [{itemId, groupId}] : [])];
}
export function canSubmitClassification(config: ClassificationConfig, answer: ClassificationAnswer) {
  return answer.length === config.payload.items.length && new Set(answer.map(a => a.itemId)).size === answer.length &&
    answer.every(a => config.payload.items.some(i => i.id === a.itemId) && config.payload.groups.some(g => g.id === a.groupId));
}
export function classificationContract(config: ClassificationConfig) {
  return Object.freeze({submissionSchema: ClassificationSubmissionSchema, initialAnswer: [] as ClassificationAnswer,
    restoreAnswer: (body: ClassificationSubmission | null) => body?.assignments.map(a => ({...a})) ?? [],
    buildSubmission: (assignments: ClassificationAnswer, requestKey: string) => ({requestKey, assignments}),
    canSubmit: (answer: ClassificationAnswer) => canSubmitClassification(config, answer)});
}
export type ExplorationConfig = ReturnType<typeof ExplorationPublicConfigSchema.parse>;
export type ExplorationAnswer = ExplorationSubmission['visitedPointIds'];
export function visitPoint(config: ExplorationConfig, answer: ExplorationAnswer, id: string): ExplorationAnswer {
  return config.payload.points.some(p => p.id === id) && !answer.includes(id) ? [...answer, id] : [...answer];
}
export function explorationContract(config: ExplorationConfig) {
  return Object.freeze({submissionSchema: ExplorationSubmissionSchema, initialAnswer: [] as ExplorationAnswer,
    restoreAnswer: (body: ExplorationSubmission | null) => [...(body?.visitedPointIds ?? [])],
    buildSubmission: (visitedPointIds: ExplorationAnswer, requestKey: string) => ({requestKey, visitedPointIds}),
    canSubmit: (answer: ExplorationAnswer) => answer.length === config.payload.points.length && new Set(answer).size === answer.length && answer.every(id => config.payload.points.some(p => p.id === id))});
}
export type PlacementConfig = ReturnType<typeof PlacementPublicConfigSchema.parse>;
export type PlacementAnswer = PlacementSubmission['placements'];
export function placeItem(config: PlacementConfig, answer: PlacementAnswer, itemId: string, slotId: string): PlacementAnswer {
  if (!config.payload.items.some(i => i.id === itemId) || !config.payload.slots.some(s => s.id === slotId)) return [...answer];
  return [...answer.filter(a => a.itemId !== itemId && a.slotId !== slotId), {itemId, slotId}];
}
export function removePlacement(answer: PlacementAnswer, slotId: string): PlacementAnswer {
  return answer.filter(a => a.slotId !== slotId);
}
export function placementContract(config: PlacementConfig) {
  return Object.freeze({submissionSchema: PlacementSubmissionSchema, initialAnswer: [] as PlacementAnswer,
    restoreAnswer: (body: PlacementSubmission | null) => body?.placements.map(a => ({...a})) ?? [],
    buildSubmission: (placements: PlacementAnswer, requestKey: string) => ({requestKey, placements}),
    canSubmit: (answer: PlacementAnswer) => answer.length === config.payload.items.length &&
      new Set(answer.map(a => a.itemId)).size === answer.length && new Set(answer.map(a => a.slotId)).size === answer.length &&
      answer.every(a => config.payload.items.some(i => i.id === a.itemId) && config.payload.slots.some(s => s.id === a.slotId))});
}
export type SequenceConfig = ReturnType<typeof SequenceActionPublicConfigSchema.parse>;
export type SequenceAnswer = SequenceActionSubmission['actionIds'];
export function sequenceState(config: SequenceConfig, answer: SequenceAnswer) {
  try { return replaySequenceAction(config.payload, answer); } catch { return null; }
}
export function availableSequenceActions(config: SequenceConfig, answer: SequenceAnswer) {
  const state = sequenceState(config, answer);
  if (state === null || answer.length >= config.payload.maxActions) return [];
  return config.payload.actions.filter(a => config.payload.transitions.some(t => t.fromStateId === state && t.actionId === a.id));
}
export function appendSequenceAction(config: SequenceConfig, answer: SequenceAnswer, id: string): SequenceAnswer {
  return availableSequenceActions(config, answer).some(a => a.id === id) ? [...answer, id] : [...answer];
}
export function sequenceContract(config: SequenceConfig) {
  return Object.freeze({submissionSchema: SequenceActionSubmissionSchema, initialAnswer: [] as SequenceAnswer,
    restoreAnswer: (body: SequenceActionSubmission | null) => [...(body?.actionIds ?? [])],
    buildSubmission: (actionIds: SequenceAnswer, requestKey: string) => ({requestKey, actionIds: [...actionIds]}),
    canSubmit: (answer: SequenceAnswer) => answer.length > 0 && sequenceState(config, answer) !== null});
}
export type GridConfig = ReturnType<typeof GridNavigationPublicConfigSchema.parse>;
export type GridAnswer = GridNavigationSubmission['moves'];
export function gridState(config: GridConfig, answer: GridAnswer) {
  try { return replayGridNavigation(config.payload, answer); } catch { return null; }
}
export function availableGridMoves(config: GridConfig, answer: GridAnswer) {
  return GridMoveSchema.options.filter(move => gridState(config, [...answer, move]) !== null);
}
export function appendGridMove(config: GridConfig, answer: GridAnswer, move: GridMove): GridAnswer {
  return availableGridMoves(config, answer).includes(move) ? [...answer, move] : [...answer];
}
export function gridContract(config: GridConfig) {
  return Object.freeze({submissionSchema: GridNavigationSubmissionSchema, initialAnswer: [] as GridAnswer,
    restoreAnswer: (body: GridNavigationSubmission | null) => [...(body?.moves ?? [])],
    buildSubmission: (moves: GridAnswer, requestKey: string) => ({requestKey, moves: [...moves]}),
    canSubmit: (answer: GridAnswer) => answer.length > 0 && gridState(config, answer) !== null});
}
export const rendererContracts = Object.freeze({
  grid_navigation: gridContract,
  sequence_action: sequenceContract,
  placement: placementContract,
  exploration: explorationContract,
  identification: identificationContract,
  classification: classificationContract,
  ordering: orderingContract,
  decision: Object.freeze({ resolveConfig: resolveDecisionConfig, submissionSchema: DecisionSubmissionSchema,
    initialAnswer: '', restoreAnswer: (body: {optionId: string} | null) => body?.optionId ?? '',
    buildSubmission: (optionId: string, requestKey: string) => ({requestKey, optionId}),
    canSubmit: (answer: string) => answer.length > 0 }),
  matching: Object.freeze({ submissionSchema: MatchingSubmissionSchema,
    initialAnswer: [] as MatchingAnswer, restoreAnswer: (body: MatchingSubmission | null) => body?.pairs ?? [],
    buildSubmission: (pairs: MatchingAnswer, requestKey: string) => ({requestKey, pairs}),
    canSubmit: canSubmitMatching }),
});
export function resolveRenderer(config: unknown) {
  const timed = TimedInteractionPublicConfigSchema.safeParse(config);
  if (timed.success) return {kind: 'timed_interaction' as const, config: timed.data};
  const grid = GridNavigationPublicConfigSchema.safeParse(config);
  if (grid.success) return {kind: 'grid_navigation' as const, config: grid.data, contract: rendererContracts.grid_navigation(grid.data)};
  const sequence = SequenceActionPublicConfigSchema.safeParse(config);
  if (sequence.success) return {kind: 'sequence_action' as const, config: sequence.data, contract: rendererContracts.sequence_action(sequence.data)};
  const placement = PlacementPublicConfigSchema.safeParse(config);
  if (placement.success) return {kind: 'placement' as const, config: placement.data, contract: rendererContracts.placement(placement.data)};
  const exploration = ExplorationPublicConfigSchema.safeParse(config);
  if (exploration.success) return {kind: 'exploration' as const, config: exploration.data, contract: rendererContracts.exploration(exploration.data)};
  const identification = IdentificationPublicConfigSchema.safeParse(config);
  if (identification.success) return {kind: 'identification' as const, config: identification.data, contract: rendererContracts.identification(identification.data)};
  const classification = ClassificationPublicConfigSchema.safeParse(config);
  if (classification.success) return {kind: 'classification' as const, config: classification.data, contract: rendererContracts.classification(classification.data)};
  const parsed = rendererContracts.decision.resolveConfig(config);
  if (parsed) return {kind: 'decision' as const, config: parsed, contract: rendererContracts.decision};
  const matching = MatchingPublicConfigSchema.safeParse(config);
  if (matching.success) return {kind: 'matching' as const, config: matching.data, contract: rendererContracts.matching};
  const ordering = OrderingPublicConfigSchema.safeParse(config);
  return ordering.success ? {kind: 'ordering' as const, config: ordering.data, contract: rendererContracts.ordering(ordering.data)} : null;
}
