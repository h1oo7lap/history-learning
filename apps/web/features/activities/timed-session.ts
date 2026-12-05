import { z } from 'zod';
import { TimedStartRequestSchema, TimedEventRequestSchema, TimedSessionStatusSchema, TimedInteractionPublicConfigSchema } from '@history-learning/shared';
export type TimedConfig = z.infer<typeof TimedInteractionPublicConfigSchema>;
const id = z.string().min(1);
const base = z.object({sessionId:id,status:TimedSessionStatusSchema,startedAt:z.string().datetime(),expiresAt:z.string().datetime(),serverNow:z.string().datetime(),acceptedCount:z.number().int().min(0).max(100),targetCount:z.number().int().min(1).max(100),attemptId:id.nullable()});
export const snapshotSchema = base.strict().refine(validSnapshot);
export const eventSchema = base.extend({eventResult:z.enum(['ACCEPTED','EXPIRED','TARGET_REACHED','NOT_ACCEPTED','TOO_FAST']),duplicate:z.boolean()}).strict().refine(validSnapshot);
function validSnapshot(s:z.infer<typeof base>) { return s.acceptedCount<=s.targetCount && Date.parse(s.expiresAt)>Date.parse(s.startedAt) && Date.parse(s.serverNow)>=Date.parse(s.startedAt) && ((s.status==='COMPLETED'||s.status==='EXPIRED')===!!s.attemptId) && (s.status!=='COMPLETED'||s.acceptedCount===s.targetCount); }
export type Snapshot=z.infer<typeof snapshotSchema>;
export const pendingSchema=z.discriminatedUnion('kind',[
 z.object({kind:z.literal('start'),body:TimedStartRequestSchema}).strict(),
 z.object({kind:z.literal('event'),sessionId:id,body:TimedEventRequestSchema}).strict(),
 z.object({kind:z.enum(['finalize','cancel']),sessionId:id}).strict(),
]);
export type Pending=z.infer<typeof pendingSchema>;
export const storedSchema=z.object({sessionId:id.nullable(),pending:pendingSchema.nullable()}).strict().refine(s=>!s.pending||s.pending.kind==='start'||s.pending.sessionId===s.sessionId);
export type Stored=z.infer<typeof storedSchema>;
export function remaining(s:Snapshot,elapsed:number) {return Math.max(0,Date.parse(s.expiresAt)-Date.parse(s.serverNow)-Math.max(0,elapsed));}
export function needsFinalize(s:Snapshot,ms:number) {return s.status==='ACTIVE'&&(ms<=0||s.acceptedCount===s.targetCount);}
export function timedStorageKey(user:string,node:string,activity:string){return 'history.activity.timed.v1:'+JSON.stringify([user,node,activity]);}
