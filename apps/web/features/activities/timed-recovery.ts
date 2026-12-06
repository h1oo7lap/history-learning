import { storedSchema, type Stored, type Snapshot, type Pending } from './timed-session';
export function recoverStored(raw: string | null): { value: Stored; damaged: boolean } {
  if (raw !== null) {
    try { return {value: storedSchema.parse(JSON.parse(raw)), damaged: false}; }
    catch { return {value: {sessionId:null,pending:null}, damaged:true}; }
  }
  return {value:{sessionId:null,pending:null},damaged:false};
}
// An active-only lookup cannot establish the outcome of a missing session.
export function reconcilePending(p: Pending, snapshot: Snapshot | null): boolean {
  return p.kind !== 'start' && snapshot !== null &&
    snapshot.sessionId === p.sessionId && snapshot.status !== 'ACTIVE';
}
export function shouldTick(snapshot: Snapshot | null, completed: boolean): boolean {
  return !completed && snapshot?.status === 'ACTIVE';
}
