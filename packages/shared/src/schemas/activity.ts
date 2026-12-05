import { z } from 'zod';
const Id = z.string().min(1).max(100);
export const DecisionPayloadSchema = z.object({
  question: z.string().min(1).max(4000),
  options: z.array(z.object({ id: Id, label: z.string().min(1).max(2000) }).strict()).min(2).max(8),
}).strict().refine(p => new Set(p.options.map(o => o.id)).size === p.options.length, 'Duplicate option IDs');
export const DecisionPublicConfigSchema = z.object({
  schemaVersion: z.literal(1), kind: z.literal('decision'),
  instructions: z.string().min(1).max(2000), payload: DecisionPayloadSchema,
}).strict();
export const DecisionConfigSchema = DecisionPublicConfigSchema.extend({
  validation: z.object({ correctOptionId: Id, explanation: z.string().min(1).max(4000) }).strict(),
}).strict().refine(c => c.payload.options.some(o => o.id === c.validation.correctOptionId), 'Unknown correct option');
export const DecisionSubmissionSchema = z.object({ requestKey: z.string().uuid(), optionId: Id }).strict();
export type DecisionConfig = z.infer<typeof DecisionConfigSchema>;
export function publicDecisionConfig(input: unknown) {
  const { schemaVersion, kind, instructions, payload } = DecisionConfigSchema.parse(input);
  return DecisionPublicConfigSchema.parse({ schemaVersion, kind, instructions, payload });
}
export function gradeDecision(input: unknown, submission: unknown) {
  const config = DecisionConfigSchema.parse(input);
  const answer = DecisionSubmissionSchema.parse(submission);
  if (!config.payload.options.some(o => o.id === answer.optionId)) throw new Error('Unknown option');
  const passed = answer.optionId === config.validation.correctOptionId;
  return { score: passed ? 100 : 0, passed };
}

// Matching v1: complete one-to-one mapping, canonical submission order.
const MatchingItemSchema = z.object({ id: Id, label: z.string().min(1).max(2000) }).strict();
const MatchingPairSchema = z.object({ leftId: Id, rightId: Id }).strict();
const unique = (ids: string[]) => new Set(ids).size === ids.length;
const MatchingPairsSchema = z.array(MatchingPairSchema).min(2).max(8)
  .refine(p => unique(p.map(x => x.leftId)) && unique(p.map(x => x.rightId)), 'Duplicate pair IDs');
export const MatchingPayloadSchema = z.object({
  leftItems: z.array(MatchingItemSchema).min(2).max(8),
  rightItems: z.array(MatchingItemSchema).min(2).max(8),
}).strict().refine(p => p.leftItems.length === p.rightItems.length &&
  unique(p.leftItems.map(x => x.id)) && unique(p.rightItems.map(x => x.id)), 'Invalid matching items');
export const MatchingPublicConfigSchema = z.object({
  schemaVersion: z.literal(1), kind: z.literal('matching'),
  instructions: z.string().min(1).max(2000), payload: MatchingPayloadSchema,
}).strict();
function coversMatching(payload: z.infer<typeof MatchingPayloadSchema>, pairs: z.infer<typeof MatchingPairsSchema>) {
  return pairs.length === payload.leftItems.length && pairs.every(pair =>
    payload.leftItems.some(x => x.id === pair.leftId) && payload.rightItems.some(x => x.id === pair.rightId));
}
export const MatchingConfigSchema = MatchingPublicConfigSchema.extend({
  validation: z.object({ correctPairs: MatchingPairsSchema, explanation: z.string().min(1).max(4000) }).strict(),
}).strict().refine(c => coversMatching(c.payload, c.validation.correctPairs), 'Invalid correct pairs');
export const MatchingSubmissionSchema = z.object({ requestKey: z.string().uuid(), pairs: MatchingPairsSchema }).strict()
  .transform(s => ({ ...s, pairs: [...s.pairs].sort((a,b) => a.leftId < b.leftId ? -1 : a.leftId > b.leftId ? 1 : 0) }));
export type MatchingConfig = z.infer<typeof MatchingConfigSchema>;
export type MatchingSubmission = z.infer<typeof MatchingSubmissionSchema>;
export class InvalidMatchingAnswerError extends Error {}
export function publicMatchingConfig(input: unknown) {
  const { schemaVersion, kind, instructions, payload } = MatchingConfigSchema.parse(input);
  return MatchingPublicConfigSchema.parse({ schemaVersion, kind, instructions, payload });
}
export function gradeMatching(input: unknown, submission: unknown) {
  const config = MatchingConfigSchema.parse(input);
  const answer = MatchingSubmissionSchema.parse(submission);
  if (!coversMatching(config.payload, answer.pairs)) throw new InvalidMatchingAnswerError('Invalid matching coverage');
  const passed = answer.pairs.every(pair => config.validation.correctPairs.some(x => x.leftId === pair.leftId && x.rightId === pair.rightId));
  return { score: passed ? 100 : 0, passed };
}

// Ordering v1: a complete permutation; submission order is significant.
const OrderingIdsSchema = z.array(Id).min(2).max(8).refine(unique, 'Duplicate ordering IDs');
export const OrderingPayloadSchema = z.object({
  items: z.array(MatchingItemSchema).min(2).max(8),
}).strict().refine(p => unique(p.items.map(x => x.id)), 'Duplicate item IDs');
export const OrderingPublicConfigSchema = z.object({
  schemaVersion: z.literal(1), kind: z.literal('ordering'),
  instructions: z.string().min(1).max(2000), payload: OrderingPayloadSchema,
}).strict();
function coversOrdering(payload: z.infer<typeof OrderingPayloadSchema>, ids: string[]) {
  return ids.length === payload.items.length && ids.every(id => payload.items.some(x => x.id === id));
}
export const OrderingConfigSchema = OrderingPublicConfigSchema.extend({
  validation: z.object({ correctOrder: OrderingIdsSchema, explanation: z.string().min(1).max(4000) }).strict(),
}).strict().refine(c => coversOrdering(c.payload, c.validation.correctOrder), 'Invalid correct order');
export const OrderingSubmissionSchema = z.object({ requestKey: z.string().uuid(), orderedItemIds: OrderingIdsSchema }).strict();
export type OrderingConfig = z.infer<typeof OrderingConfigSchema>;
export type OrderingSubmission = z.infer<typeof OrderingSubmissionSchema>;
export class InvalidOrderingAnswerError extends Error {}
export function publicOrderingConfig(input: unknown) {
  const { schemaVersion, kind, instructions, payload } = OrderingConfigSchema.parse(input);
  return OrderingPublicConfigSchema.parse({ schemaVersion, kind, instructions, payload });
}
export function gradeOrdering(input: unknown, submission: unknown) {
  const config = OrderingConfigSchema.parse(input);
  const answer = OrderingSubmissionSchema.parse(submission);
  if (!coversOrdering(config.payload, answer.orderedItemIds)) throw new InvalidOrderingAnswerError('Invalid ordering coverage');
  const passed = answer.orderedItemIds.every((id, i) => id === config.validation.correctOrder[i]);
  return { score: passed ? 100 : 0, passed };
}

// Identification v1: one selected object, optional visual clue.
export const IdentificationPayloadSchema = z.object({
  question: z.string().min(1).max(4000),
  clue: z.string().min(1).max(4000).optional(),
  imageUrl: z.string().max(2000).refine(v => /^\/(?![\/\\])[^\\\s]+$/.test(v) || /^https:\/\/[^\s\\]+$/i.test(v), 'Invalid image URL').optional(),
  options: z.array(MatchingItemSchema).min(2).max(8),
}).strict().refine(p => unique(p.options.map(x => x.id)), 'Duplicate option IDs');
export const IdentificationPublicConfigSchema = z.object({
  schemaVersion: z.literal(1), kind: z.literal('identification'),
  instructions: z.string().min(1).max(2000), payload: IdentificationPayloadSchema,
}).strict();
export const IdentificationConfigSchema = IdentificationPublicConfigSchema.extend({
  validation: z.object({correctOptionId: Id, explanation: z.string().min(1).max(4000)}).strict(),
}).strict().refine(c => c.payload.options.some(x => x.id === c.validation.correctOptionId), 'Unknown correct option');
export const IdentificationSubmissionSchema = DecisionSubmissionSchema;
export type IdentificationConfig = z.infer<typeof IdentificationConfigSchema>;
export type IdentificationSubmission = z.infer<typeof IdentificationSubmissionSchema>;
export function publicIdentificationConfig(input: unknown) {
  const {schemaVersion, kind, instructions, payload} = IdentificationConfigSchema.parse(input);
  return IdentificationPublicConfigSchema.parse({schemaVersion, kind, instructions, payload});
}
export function gradeIdentification(input: unknown, submission: unknown) {
  const config = IdentificationConfigSchema.parse(input);
  const answer = IdentificationSubmissionSchema.parse(submission);
  if (!config.payload.options.some(x => x.id === answer.optionId)) throw new Error('Unknown option');
  const passed = answer.optionId === config.validation.correctOptionId;
  return {score: passed ? 100 : 0, passed};
}

// Classification v1: each item has exactly one group; groups may repeat.
const ClassificationAssignmentSchema = z.object({itemId: Id, groupId: Id}).strict();
const ClassificationAssignmentsSchema = z.array(ClassificationAssignmentSchema).min(2).max(8)
  .refine(a => unique(a.map(x => x.itemId)), 'Duplicate item assignments');
export const ClassificationPayloadSchema = z.object({
  items: z.array(MatchingItemSchema).min(2).max(8),
  groups: z.array(MatchingItemSchema).min(2).max(8),
}).strict().refine(p => unique(p.items.map(x => x.id)) && unique(p.groups.map(x => x.id)), 'Duplicate item or group IDs');
export const ClassificationPublicConfigSchema = z.object({
  schemaVersion: z.literal(1), kind: z.literal('classification'),
  instructions: z.string().min(1).max(2000), payload: ClassificationPayloadSchema,
}).strict();
function coversClassification(payload: z.infer<typeof ClassificationPayloadSchema>, assignments: z.infer<typeof ClassificationAssignmentsSchema>) {
  return assignments.length === payload.items.length && assignments.every(a =>
    payload.items.some(x => x.id === a.itemId) && payload.groups.some(x => x.id === a.groupId));
}
export const ClassificationConfigSchema = ClassificationPublicConfigSchema.extend({
  validation: z.object({correctAssignments: ClassificationAssignmentsSchema, explanation: z.string().min(1).max(4000)}).strict(),
}).strict().refine(c => coversClassification(c.payload, c.validation.correctAssignments), 'Invalid correct assignments');
export const ClassificationSubmissionSchema = z.object({requestKey: z.string().uuid(), assignments: ClassificationAssignmentsSchema}).strict()
  .transform(s => ({...s, assignments: [...s.assignments].sort((a,b) => a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0)}));
export type ClassificationConfig = z.infer<typeof ClassificationConfigSchema>;
export type ClassificationSubmission = z.infer<typeof ClassificationSubmissionSchema>;
export class InvalidClassificationAnswerError extends Error {}
export function publicClassificationConfig(input: unknown) {
  const {schemaVersion, kind, instructions, payload} = ClassificationConfigSchema.parse(input);
  return ClassificationPublicConfigSchema.parse({schemaVersion, kind, instructions, payload});
}
export function gradeClassification(input: unknown, submission: unknown) {
  const config = ClassificationConfigSchema.parse(input);
  const answer = ClassificationSubmissionSchema.parse(submission);
  if (!coversClassification(config.payload, answer.assignments)) throw new InvalidClassificationAnswerError('Invalid classification coverage');
  const passed = answer.assignments.every(a => config.validation.correctAssignments.some(x => x.itemId === a.itemId && x.groupId === a.groupId));
  return {score: passed ? 100 : 0, passed};
}

// Exploration v1: unordered set of visited points, not a knowledge assessment.
const ExplorationPointSchema = z.object({
  id: Id,
  label: z.string().min(1).max(2000),
  description: z.string().min(1).max(4000),
  hotspot: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).strict().optional(),
}).strict();
export const ExplorationPayloadSchema = z.object({
  points: z.array(ExplorationPointSchema).min(2).max(12),
  imageUrl: z.string().max(2000).refine(v => /^\/(?![\/\\])[^\\\s]+$/.test(v) || /^https:\/\/[^\s\\]+$/i.test(v), 'Invalid image URL').optional(),
  imageAlt: z.string().min(1).max(2000).optional(),
}).strict().refine(p => unique(p.points.map(x => x.id)), 'Duplicate point IDs')
  .refine(p => p.imageUrl ? !!p.imageAlt : !p.imageAlt && !p.points.some(x => x.hotspot), 'Image required for hotspots; alt required for image');
export const ExplorationPublicConfigSchema = z.object({
  schemaVersion: z.literal(1), kind: z.literal('exploration'),
  instructions: z.string().min(1).max(2000), payload: ExplorationPayloadSchema,
}).strict();
export const ExplorationConfigSchema = ExplorationPublicConfigSchema.extend({
  validation: z.object({ completionRule: z.literal('ALL_POINTS'), explanation: z.string().min(1).max(4000) }).strict(),
}).strict();
export const ExplorationSubmissionSchema = z.object({
  requestKey: z.string().uuid(), visitedPointIds: z.array(Id).max(12).refine(unique, 'Duplicate visited point IDs'),
}).strict().transform(s => ({...s, visitedPointIds: [...s.visitedPointIds].sort()}));
export type ExplorationConfig = z.infer<typeof ExplorationConfigSchema>;
export type ExplorationSubmission = z.infer<typeof ExplorationSubmissionSchema>;
export class InvalidExplorationAnswerError extends Error {}
export function publicExplorationConfig(input: unknown) {
  const {schemaVersion, kind, instructions, payload} = ExplorationConfigSchema.parse(input);
  return ExplorationPublicConfigSchema.parse({schemaVersion, kind, instructions, payload});
}
export function gradeExploration(input: unknown, submission: unknown) {
  const config = ExplorationConfigSchema.parse(input);
  const answer = ExplorationSubmissionSchema.parse(submission);
  if (!answer.visitedPointIds.every(id => config.payload.points.some(p => p.id === id))) throw new InvalidExplorationAnswerError('Unknown exploration point');
  const passed = answer.visitedPointIds.length === config.payload.points.length;
  return {score: passed ? 100 : 0, passed};
}

// Placement v1: discrete slots, one item per slot, no client coordinates in answers.
const PlacementSlotSchema = MatchingItemSchema.extend({
  x: z.number().min(0).max(100), y: z.number().min(0).max(100),
}).strict();
const PlacementEntrySchema = z.object({itemId: Id, slotId: Id}).strict();
const PlacementEntriesSchema = z.array(PlacementEntrySchema).min(2).max(8)
  .refine(a => unique(a.map(x => x.itemId)) && unique(a.map(x => x.slotId)), 'Duplicate placement IDs');
export const PlacementPayloadSchema = z.object({
  items: z.array(MatchingItemSchema).min(2).max(8),
  slots: z.array(PlacementSlotSchema).min(2).max(8),
}).strict().refine(p => p.items.length === p.slots.length && unique(p.items.map(x => x.id)) && unique(p.slots.map(x => x.id)) && unique(p.slots.map(x => `${x.x},${x.y}`)), 'Invalid placement board');
export const PlacementPublicConfigSchema = z.object({
  schemaVersion: z.literal(1), kind: z.literal('placement'),
  instructions: z.string().min(1).max(2000), payload: PlacementPayloadSchema,
}).strict();
function coversPlacement(p: z.infer<typeof PlacementPayloadSchema>, a: z.infer<typeof PlacementEntriesSchema>) {
  return a.length === p.items.length && a.every(x => p.items.some(i => i.id === x.itemId) && p.slots.some(s => s.id === x.slotId));
}
export const PlacementConfigSchema = PlacementPublicConfigSchema.extend({
  validation: z.object({correctPlacements: PlacementEntriesSchema, explanation: z.string().min(1).max(4000)}).strict(),
}).strict().refine(c => coversPlacement(c.payload, c.validation.correctPlacements), 'Invalid correct placements');
export const PlacementSubmissionSchema = z.object({requestKey: z.string().uuid(), placements: PlacementEntriesSchema}).strict()
  .transform(s => ({...s, placements: [...s.placements].sort((a,b) => a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0)}));
export type PlacementConfig = z.infer<typeof PlacementConfigSchema>;
export type PlacementSubmission = z.infer<typeof PlacementSubmissionSchema>;
export class InvalidPlacementAnswerError extends Error {}
export function publicPlacementConfig(input: unknown) {
  const {schemaVersion, kind, instructions, payload} = PlacementConfigSchema.parse(input);
  return PlacementPublicConfigSchema.parse({schemaVersion, kind, instructions, payload});
}
export function gradePlacement(input: unknown, submission: unknown) {
  const config = PlacementConfigSchema.parse(input);
  const answer = PlacementSubmissionSchema.parse(submission);
  if (!coversPlacement(config.payload, answer.placements)) throw new InvalidPlacementAnswerError('Invalid placement coverage');
  const passed = answer.placements.every(a => config.validation.correctPlacements.some(x => x.itemId === a.itemId && x.slotId === a.slotId));
  return {score: passed ? 100 : 0, passed};
}

// Sequence action v1: deterministic state graph, ordered action replay.
const SequenceStateSchema = z.object({id: Id, label: z.string().min(1).max(2000), description: z.string().min(1).max(4000)}).strict();
const SequenceTransitionSchema = z.object({fromStateId: Id, actionId: Id, toStateId: Id}).strict();
export const SequenceActionPayloadSchema = z.object({
  states: z.array(SequenceStateSchema).min(2).max(16),
  actions: z.array(MatchingItemSchema).min(2).max(16),
  transitions: z.array(SequenceTransitionSchema).min(1).max(64),
  initialStateId: Id,
  maxActions: z.number().int().min(1).max(32),
}).strict().refine(p => {
  const states = new Set(p.states.map(s => s.id));
  const actions = new Set(p.actions.map(a => a.id));
  return states.size === p.states.length && actions.size === p.actions.length && states.has(p.initialStateId) &&
    unique(p.transitions.map(t => JSON.stringify([t.fromStateId,t.actionId]))) &&
    p.transitions.every(t => states.has(t.fromStateId) && states.has(t.toStateId) && actions.has(t.actionId));
}, 'Invalid sequence graph');
export const SequenceActionPublicConfigSchema = z.object({
  schemaVersion: z.literal(1), kind: z.literal('sequence_action'),
  instructions: z.string().min(1).max(2000), payload: SequenceActionPayloadSchema,
}).strict();
export const SequenceActionConfigSchema = SequenceActionPublicConfigSchema.extend({
  validation: z.object({goalStateIds: z.array(Id).min(1).max(16).refine(unique), explanation: z.string().min(1).max(4000)}).strict(),
}).strict().refine(c => {
  const p = c.payload;
  const goals = c.validation.goalStateIds;
  if (goals.includes(p.initialStateId) || !goals.every(id => p.states.some(s => s.id === id) && !p.transitions.some(t => t.fromStateId === id))) return false;
  const reached = new Set([p.initialStateId]);
  for (let i = 0; i < p.maxActions; i++) {
    for (const t of p.transitions.filter(t => reached.has(t.fromStateId))) reached.add(t.toStateId);
  }
  return goals.every(id => reached.has(id));
}, 'Invalid or unreachable sequence goal');
export const SequenceActionSubmissionSchema = z.object({requestKey: z.string().uuid(), actionIds: z.array(Id).min(1).max(32)}).strict();
export type SequenceActionConfig = z.infer<typeof SequenceActionConfigSchema>;
export type SequenceActionSubmission = z.infer<typeof SequenceActionSubmissionSchema>;
export class InvalidSequenceActionAnswerError extends Error {}
export function replaySequenceAction(payload: z.infer<typeof SequenceActionPayloadSchema>, actionIds: readonly string[]) {
  if (actionIds.length > payload.maxActions) throw new InvalidSequenceActionAnswerError('Action limit exceeded');
  let stateId = payload.initialStateId;
  for (const actionId of actionIds) {
    const transition = payload.transitions.find(t => t.fromStateId === stateId && t.actionId === actionId);
    if (!transition) throw new InvalidSequenceActionAnswerError('Invalid transition');
    stateId = transition.toStateId;
  }
  return stateId;
}
export function publicSequenceActionConfig(input: unknown) {
  const {schemaVersion, kind, instructions, payload} = SequenceActionConfigSchema.parse(input);
  return SequenceActionPublicConfigSchema.parse({schemaVersion, kind, instructions, payload});
}
export function gradeSequenceAction(input: unknown, submission: unknown) {
  const config = SequenceActionConfigSchema.parse(input);
  const answer = SequenceActionSubmissionSchema.parse(submission);
  const stateId = replaySequenceAction(config.payload, answer.actionIds);
  const passed = config.validation.goalStateIds.includes(stateId);
  return {score: passed ? 100 : 0, passed};
}

// Grid navigation v1: bounded orthogonal moves and mandatory collectibles.
const GridCellSchema = z.object({x:z.number().int().min(0).max(11),y:z.number().int().min(0).max(11)}).strict();
export const GridMoveSchema = z.enum(['UP','DOWN','LEFT','RIGHT']);
export type GridMove = z.infer<typeof GridMoveSchema>;
type GridCell = z.infer<typeof GridCellSchema>;
const cellKey = (p:GridCell) => `${p.x},${p.y}`;
export const GridNavigationPayloadSchema = z.object({
  width:z.number().int().min(2).max(12), height:z.number().int().min(2).max(12),
  start:GridCellSchema, goal:GridCellSchema,
  obstacles:z.array(GridCellSchema).max(142),
  collectibles:z.array(GridCellSchema.extend({id:Id,label:z.string().min(1).max(2000)})).max(6),
  maxMoves:z.number().int().min(1).max(128),
}).strict().refine(p=>{
  const cells=[p.start,p.goal,...p.obstacles,...p.collectibles];
  return cells.every(c=>c.x<p.width&&c.y<p.height) && unique(cells.map(cellKey)) && unique(p.collectibles.map(c=>c.id));
},'Invalid grid cells');
type GridPayload=z.infer<typeof GridNavigationPayloadSchema>;
const gridDeltas:Record<GridMove,GridCell>={UP:{x:0,y:-1},DOWN:{x:0,y:1},LEFT:{x:-1,y:0},RIGHT:{x:1,y:0}};
function gridStep(p:GridPayload,cell:GridCell,move:GridMove):GridCell|null {
  const d=gridDeltas[move];
  if(!d) return null;
  const next={x:cell.x+d.x,y:cell.y+d.y};
  return next.x>=0&&next.y>=0&&next.x<p.width&&next.y<p.height&&!p.obstacles.some(o=>cellKey(o)===cellKey(next))?next:null;
}
// BFS over position + collected mask, bounded by 144 * 64 states.
function gridReachable(p:GridPayload) {
  const all=(1<<p.collectibles.length)-1;
  const queue=[{cell:p.start,mask:0,steps:0}];
  const seen=new Set([`${cellKey(p.start)}:0`]);
  for(let i=0;i<queue.length;i++) {
    const current = queue[i];
    if (!current) continue;
    const { cell, mask, steps } = current;
    if(cellKey(cell)===cellKey(p.goal)&&mask===all) return true;
    if(steps>=p.maxMoves) continue;
    for(const move of GridMoveSchema.options) {
      const next=gridStep(p,cell,move); if(!next) continue;
      const index=p.collectibles.findIndex(c=>cellKey(c)===cellKey(next));
      const nextMask=index<0?mask:mask|(1<<index);
      const key=`${cellKey(next)}:${nextMask}`;
      if(!seen.has(key)){seen.add(key);queue.push({cell:next,mask:nextMask,steps:steps+1});}
    }
  }
  return false;
}
export const GridNavigationPublicConfigSchema=z.object({schemaVersion:z.literal(1),kind:z.literal('grid_navigation'),instructions:z.string().min(1).max(2000),payload:GridNavigationPayloadSchema}).strict();
export const GridNavigationConfigSchema=GridNavigationPublicConfigSchema.extend({validation:z.object({completionRule:z.literal('GOAL_AND_ALL_COLLECTIBLES'),explanation:z.string().min(1).max(4000)}).strict()}).strict().refine(c=>gridReachable(c.payload),'Unreachable grid goal within move limit');
export const GridNavigationSubmissionSchema=z.object({requestKey:z.string().uuid(),moves:z.array(GridMoveSchema).min(1).max(128)}).strict();
export type GridNavigationConfig=z.infer<typeof GridNavigationConfigSchema>;
export type GridNavigationSubmission=z.infer<typeof GridNavigationSubmissionSchema>;
export class InvalidGridNavigationAnswerError extends Error {}
export function replayGridNavigation(p:GridPayload,moves:readonly GridMove[]) {
  if(moves.length>p.maxMoves) throw new InvalidGridNavigationAnswerError('Move limit exceeded');
  let position={...p.start}; const collected=new Set<string>();
  const complete=()=>cellKey(position)===cellKey(p.goal)&&collected.size===p.collectibles.length;
  for(const move of moves){
    if(complete()) throw new InvalidGridNavigationAnswerError('Move after completion');
    const next=gridStep(p,position,move);
    if(!next) throw new InvalidGridNavigationAnswerError('Invalid move');
    position=next;
    for(const c of p.collectibles) if(cellKey(c)===cellKey(position)) collected.add(c.id);
  }
  return {position,collectedIds:[...collected],completed:complete()};
}
export function publicGridNavigationConfig(input:unknown){
  const {schemaVersion,kind,instructions,payload}=GridNavigationConfigSchema.parse(input);
  return GridNavigationPublicConfigSchema.parse({schemaVersion,kind,instructions,payload});
}
export function gradeGridNavigation(input:unknown,submission:unknown){
  const c=GridNavigationConfigSchema.parse(input); const a=GridNavigationSubmissionSchema.parse(submission);
  const passed=replayGridNavigation(c.payload,a.moves).completed;
  return {score:passed?100:0,passed};
}

// Registry of enabled, versioned activity contracts. Keep legacy wire shapes.
export const activityContracts = Object.freeze({
  grid_navigation: Object.freeze({
    schemaVersion: 1 as const,
    configSchema: GridNavigationConfigSchema,
    publicConfigSchema: GridNavigationPublicConfigSchema,
    submissionSchema: GridNavigationSubmissionSchema,
    publicConfig: publicGridNavigationConfig,
    grade: gradeGridNavigation,
    hashNamespace: 'history.activity.grid_navigation.v1\n',
  }),
  sequence_action: Object.freeze({
    schemaVersion: 1 as const,
    configSchema: SequenceActionConfigSchema,
    publicConfigSchema: SequenceActionPublicConfigSchema,
    submissionSchema: SequenceActionSubmissionSchema,
    publicConfig: publicSequenceActionConfig,
    grade: gradeSequenceAction,
    hashNamespace: 'history.activity.sequence_action.v1\n',
  }),
  placement: Object.freeze({
    schemaVersion: 1 as const,
    configSchema: PlacementConfigSchema,
    publicConfigSchema: PlacementPublicConfigSchema,
    submissionSchema: PlacementSubmissionSchema,
    publicConfig: publicPlacementConfig,
    grade: gradePlacement,
    hashNamespace: 'history.activity.placement.v1\n',
  }),
  exploration: Object.freeze({
    schemaVersion: 1 as const,
    configSchema: ExplorationConfigSchema,
    publicConfigSchema: ExplorationPublicConfigSchema,
    submissionSchema: ExplorationSubmissionSchema,
    publicConfig: publicExplorationConfig,
    grade: gradeExploration,
    hashNamespace: 'history.activity.exploration.v1\n',
  }),
  identification: Object.freeze({
    schemaVersion: 1 as const,
    configSchema: IdentificationConfigSchema,
    publicConfigSchema: IdentificationPublicConfigSchema,
    submissionSchema: IdentificationSubmissionSchema,
    publicConfig: publicIdentificationConfig,
    grade: gradeIdentification,
    hashNamespace: 'history.activity.identification.v1\n',
  }),
  classification: Object.freeze({
    schemaVersion: 1 as const,
    configSchema: ClassificationConfigSchema,
    publicConfigSchema: ClassificationPublicConfigSchema,
    submissionSchema: ClassificationSubmissionSchema,
    publicConfig: publicClassificationConfig,
    grade: gradeClassification,
    hashNamespace: 'history.activity.classification.v1\n',
  }),
  ordering: Object.freeze({
    schemaVersion: 1 as const,
    configSchema: OrderingConfigSchema,
    publicConfigSchema: OrderingPublicConfigSchema,
    submissionSchema: OrderingSubmissionSchema,
    publicConfig: publicOrderingConfig,
    grade: gradeOrdering,
    hashNamespace: 'history.activity.ordering.v1\n',
  }),
  matching: Object.freeze({
    schemaVersion: 1 as const,
    configSchema: MatchingConfigSchema,
    publicConfigSchema: MatchingPublicConfigSchema,
    submissionSchema: MatchingSubmissionSchema,
    publicConfig: publicMatchingConfig,
    grade: gradeMatching,
    hashNamespace: 'history.activity.matching.v1\n',
  }),
  decision: Object.freeze({
    schemaVersion: 1 as const,
    configSchema: DecisionConfigSchema,
    publicConfigSchema: DecisionPublicConfigSchema,
    submissionSchema: DecisionSubmissionSchema,
    publicConfig: publicDecisionConfig,
    grade: gradeDecision,
    hashNamespace: 'history.activity.decision.v1\n',
  }),
});
export type ActivityKind = keyof typeof activityContracts;
export function resolveActivityContract(input: unknown) {
  if (typeof input !== 'object' || input === null) return null;
  const { kind, schemaVersion } = input as { kind?: unknown; schemaVersion?: unknown };
  if (schemaVersion !== 1) return null;
  if (kind === 'grid_navigation') return activityContracts.grid_navigation;
  if (kind === 'sequence_action') return activityContracts.sequence_action;
  if (kind === 'placement') return activityContracts.placement;
  if (kind === 'exploration') return activityContracts.exploration;
  if (kind === 'identification') return activityContracts.identification;
  if (kind === 'classification') return activityContracts.classification;
  if (kind === 'decision') return activityContracts.decision;
  if (kind === 'ordering') return activityContracts.ordering;
  if (kind === 'matching') return activityContracts.matching;
  return null;
}
