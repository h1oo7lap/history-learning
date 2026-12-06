'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useActivityAttempt, useSubmitActivity, useSyncActivityNode } from '../hooks';
import { loadTypedPending, saveTypedPending, submissionStorageKey } from '../submission-storage';
import { ApiClientError } from '@/lib/api-client';
import { GenericSubmissionGuard } from '../submission';
import { resolveRenderer } from '../renderer-registry';
import { TimedInteractionActivity } from './TimedInteractionActivity';
import { GridNavigationActivity } from './GridNavigationActivity';
import type { GridNavigationSubmission } from '@history-learning/shared';
import type { GridAnswer } from '../renderer-registry';
import { SequenceActionActivity } from './SequenceActionActivity';
import type { SequenceActionSubmission } from '@history-learning/shared';
import type { SequenceAnswer } from '../renderer-registry';
import { PlacementActivity } from './PlacementActivity';
import type { PlacementSubmission } from '@history-learning/shared';
import type { PlacementAnswer } from '../renderer-registry';
import { ExplorationActivity } from './ExplorationActivity';
import type { ExplorationSubmission } from '@history-learning/shared';
import type { ExplorationAnswer } from '../renderer-registry';
import { DecisionActivity } from './DecisionActivity';
import { type ActivityResponse, type ActivityAttempt, type ActivitySubmission } from '../types';
import { IdentificationActivity } from './IdentificationActivity';
import { ClassificationActivity } from './ClassificationActivity';
import { OrderingActivity } from './OrderingActivity';
import { MatchingActivity } from './MatchingActivity';
import type { KeyedSubmission, SubmissionParser } from '../submission';
import type { MatchingSubmission, OrderingSubmission, IdentificationSubmission, ClassificationSubmission } from '@history-learning/shared';
import type { MatchingAnswer, OrderingAnswer, ClassificationAnswer } from '../renderer-registry';
import type { ReactNode } from 'react';

const button = 'rounded-xl bg-[#173b33] motion-safe:transition-colors enabled:hover:bg-[#315e4e] px-5 py-3 font-semibold text-white disabled:opacity-50';
export function ActivityResult({ result }: { result: ActivityAttempt }) {
  return <section role="status" className={`rounded-xl border p-4 ${result.passed ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
    <h2 className="font-bold">{result.passed ? 'Đạt yêu cầu' : 'Chưa đạt yêu cầu'}</h2>
    <p>Điểm: {result.score}/100</p>
    <p className="text-sm">Nộp lúc: {new Date(result.submittedAt).toLocaleString('vi-VN')}</p>
  </section>;
}
type RendererProps = {activity: ActivityResponse; userId: string; nodeId: string; nodeCompleted: boolean | undefined};
export function ActivityRenderer(props: RendererProps) {
  const resolved = useMemo(() => resolveRenderer(props.activity.config), [props.activity.config]);
  if (!resolved) return <p role="alert">Hoạt động này chưa được hỗ trợ hoặc cấu hình không hợp lệ.</p>;
  const key = submissionStorageKey(props.userId, props.nodeId, props.activity.activityId);
  if (resolved.kind === 'timed_interaction') return <TimedInteractionActivity key={key + ':timed'} {...props} config={resolved.config} />;
  if (resolved.kind === 'grid_navigation') {
    const {config, contract} = resolved;
    return <ActivitySession<GridNavigationSubmission, GridAnswer> key={key + ':grid_navigation'} {...props} contract={contract} canSubmit={contract.canSubmit}
      renderAnswer={(choice, disabled, onChoice) => <GridNavigationActivity config={config} choice={choice} disabled={disabled} onChoice={onChoice} />} />;
  }
  if (resolved.kind === 'sequence_action') {
    const {config, contract} = resolved;
    return <ActivitySession<SequenceActionSubmission, SequenceAnswer> key={key + ':sequence_action'} {...props} contract={contract} canSubmit={contract.canSubmit}
      renderAnswer={(choice, disabled, onChoice) => <SequenceActionActivity config={config} choice={choice} disabled={disabled} onChoice={onChoice} />} />;
  }
  if (resolved.kind === 'placement') {
    const {config, contract} = resolved;
    return <ActivitySession<PlacementSubmission, PlacementAnswer> key={key + ':placement'} {...props} contract={contract} canSubmit={contract.canSubmit}
      renderAnswer={(choice, disabled, onChoice) => <PlacementActivity config={config} choice={choice} disabled={disabled} onChoice={onChoice} />} />;
  }
  if (resolved.kind === 'exploration') {
    const {config, contract} = resolved;
    return <ActivitySession<ExplorationSubmission, ExplorationAnswer> key={key + ':exploration'} {...props} contract={contract} canSubmit={contract.canSubmit}
      renderReview={() => <ExplorationActivity config={config} choice={config.payload.points.map(p => p.id)} disabled onChoice={() => {}} review />}
      renderAnswer={(choice, disabled, onChoice) => <ExplorationActivity config={config} choice={choice} disabled={disabled} onChoice={onChoice} />} />;
  }
  if (resolved.kind === 'decision') {
    const {config, contract} = resolved;
    return <ActivitySession<ActivitySubmission, string> key={key + ':decision'} {...props} contract={contract} canSubmit={contract.canSubmit}
      renderAnswer={(choice, disabled, onChoice) => <DecisionActivity config={config} choice={choice} disabled={disabled} onChoice={onChoice} />} />;
  }
  if (resolved.kind === 'identification') {
    const {config, contract} = resolved;
    return <ActivitySession<IdentificationSubmission, string> key={key + ':identification'} {...props} contract={contract} canSubmit={contract.canSubmit}
      renderAnswer={(choice, disabled, onChoice) => <IdentificationActivity config={config} choice={choice} disabled={disabled} onChoice={onChoice} />} />;
  }
  if (resolved.kind === 'classification') {
    const {config, contract} = resolved;
    return <ActivitySession<ClassificationSubmission, ClassificationAnswer> key={key + ':classification'} {...props} contract={contract} canSubmit={contract.canSubmit}
      renderAnswer={(choice, disabled, onChoice) => <ClassificationActivity config={config} choice={choice} disabled={disabled} onChoice={onChoice} />} />;
  }
  if (resolved.kind === 'ordering') {
    const {config, contract} = resolved;
    return <ActivitySession<OrderingSubmission, OrderingAnswer> key={key + ':ordering'} {...props} contract={contract} canSubmit={contract.canSubmit}
      renderAnswer={(choice, disabled, onChoice) => <OrderingActivity config={config} choice={choice} disabled={disabled} onChoice={onChoice} />} />;
  }
  const {config, contract} = resolved;
  return <ActivitySession<MatchingSubmission, MatchingAnswer> key={key + ':matching'} {...props} contract={contract} canSubmit={answer => contract.canSubmit(config, answer)}
    renderAnswer={(choice, disabled, onChoice) => <MatchingActivity config={config} choice={choice} disabled={disabled} onChoice={onChoice} />} />;
}
type SessionContract<T extends KeyedSubmission, A> = {
  submissionSchema: SubmissionParser<T>;
  initialAnswer: A;
  restoreAnswer: (body: T | null) => A;
  buildSubmission: (answer: A, key: string) => unknown;
};
function ActivitySession<T extends KeyedSubmission, A>({ activity, userId, nodeId, nodeCompleted, contract, canSubmit, renderAnswer, renderReview }: RendererProps & {
  renderReview?: () => ReactNode;
  contract: SessionContract<T, A>;
  canSubmit: (answer: A) => boolean;
  renderAnswer: (answer: A, disabled: boolean, onChoice: (answer: A) => void) => ReactNode;
}) {
  const guard = useRef(new GenericSubmissionGuard<T, A>(contract.submissionSchema, contract.buildSubmission));
  const storageKey = submissionStorageKey(userId, nodeId, activity.activityId);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState('');
  const syncLock = useRef(false);
  const [choice, setChoice] = useState<A>(
    contract.initialAnswer
  );
  const [result, setResult] = useState<ActivityAttempt | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [synced, setSynced] = useState(false);
  const [hasPending, setHasPending] = useState(false);
  const submit = useSubmitActivity(userId, nodeId, activity.activityId, contract.submissionSchema);
  const sync = useSyncActivityNode(nodeId);
  const review = useActivityAttempt(userId, activity.reviewAttemptId ?? '');
  const saved = review.data?.nodeId === nodeId && review.data.activityId === activity.activityId && review.data.passed ? review.data : null;
  const displayed = activity.completed ? (saved ?? (result?.passed ? result : null)) : result;
  useEffect(() => {
    try {
      const pending = loadTypedPending(window.sessionStorage, storageKey, contract.submissionSchema);
      guard.current = new GenericSubmissionGuard(contract.submissionSchema, contract.buildSubmission, undefined, pending);
      setHasPending(!!guard.current.pendingSubmission);
      setChoice(contract.restoreAnswer(pending));
      setReady(true);
    } catch { setStorageError('Không thể khôi phục lượt nộp. Hãy kiểm tra lưu trữ trình duyệt.'); }
  }, [storageKey, contract]);
  useEffect(() => {
    if (activity.completed) {
      try { saveTypedPending(window.sessionStorage, storageKey, null, contract.submissionSchema); }
      catch { /* Completed activity is read-only regardless of storage. */ }
    }
  }, [activity.completed, storageKey, contract]);
  async function syncNode() {
    if (syncLock.current || nodeCompleted === true) return;
    syncLock.current = true; setSyncing(true);
    try { setSynced(await sync.mutateAsync()); } catch { setSynced(false); }
    finally { syncLock.current = false; setSyncing(false); }
  }
  async function send() {
    if (!ready || storageError || !activity.canSubmit || activity.completed || guard.current.isBusy || guard.current.isCompleted || !canSubmit(choice)) return;
    let body;
    try { body = guard.current.begin(choice); setHasPending(!!guard.current.pendingSubmission); } catch (e) { setError(e instanceof Error ? e.message : 'Không thể nộp bài'); return; }
    try { saveTypedPending(window.sessionStorage, storageKey, body, contract.submissionSchema); }
    catch { guard.current.uncertain(); setHasPending(!!guard.current.pendingSubmission); setStorageError('Không thể lưu lượt nộp an toàn. Chưa gửi đáp án.'); return; }
    setBusy(true); setError('');
    try {
      const response = await submit.mutateAsync(body);
      guard.current.confirm(response.passed); setHasPending(!!guard.current.pendingSubmission); setResult(response);
      try { saveTypedPending(window.sessionStorage, storageKey, null, contract.submissionSchema); }
      catch { setStorageError('Không thể xóa lượt nộp đã xác nhận. Hãy kiểm tra lưu trữ trình duyệt.'); }
      if (response.passed) await syncNode();
    } catch (e) {
      guard.current.uncertain();
      setHasPending(!!guard.current.pendingSubmission);
      setError(e instanceof ApiClientError && e.status >= 400 && e.status < 500
        ? `Máy chủ từ chối yêu cầu (${e.status}): ${e.message}. Tải lại trang để kiểm tra trạng thái trước khi thử lại.`
        : e instanceof Error && e.message === 'OFFLINE' ? 'Không có kết nối mạng. Hãy kết nối lại rồi thử lại lượt nộp.' : 'Chưa xác định kết quả. Hãy thử lại cùng lựa chọn.');
    }
    finally { setBusy(false); }
  }
  return <div className="space-y-5">
    {displayed && <ActivityResult result={displayed} />}
    {activity.completed && !displayed && <p role="status">{review.isError ? 'Không thể tải kết quả.' : review.isPending ? 'Đang tải kết quả...' : 'Kết quả không hợp lệ.'}</p>}
    {activity.completed && review.isError && <button className={button} onClick={() => void review.refetch()}>Tải lại kết quả</button>}
    {(activity.completed || result?.passed) ? <div className="space-y-3">
      {renderReview?.()}
      <p role="status">{nodeCompleted === true ? 'Chặng đã hoàn thành.' : nodeCompleted === undefined ? 'Đang kiểm tra tiến độ chặng. Nếu chưa tải được, hãy tải lại trang.' : synced ? 'Đã đồng bộ tiến độ chặng.' : 'Kết quả đã lưu. Có thể đồng bộ tiến độ chặng.'}</p>
      {nodeCompleted === false && !synced && <button className={button} disabled={syncing || busy} onClick={() => void syncNode()}>{syncing ? 'Đang đồng bộ...' : 'Đồng bộ tiến độ'}</button>}
    </div> : activity.canSubmit ? <>
      {renderAnswer(choice, !ready || !!storageError || busy || hasPending, answer => {setChoice(answer); setResult(null);})}
      {storageError && <p role="alert">{storageError}</p>}
      {error && <p role="alert" className="text-red-700">{error}. Nếu chưa xác định kết quả, hãy thử lại cùng lựa chọn.</p>}
      <button className={button} disabled={!ready || !!storageError || busy || !canSubmit(choice)} onClick={() => void send()}>{busy ? 'Đang xử lý...' : hasPending ? 'Thử lại lượt nộp' : 'Nộp đáp án'}</button>
    </> : <p>Hoạt động không thể tiếp tục.</p>}
  </div>;
}
