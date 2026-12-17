'use client';

import '@/components/ui/heritage-adventure.css';

import { useParams, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { api } from '@/lib/api-client';
import { BannerParticles } from '@/components/ui/BannerParticles';
import type { CSSProperties } from 'react';
import { ui14Art } from '@/lib/ui14Art';
import { RewardReveal, type RevealData } from '@/components/gamification/RewardReveal';
import Link from 'next/link';
import { PreviewLearningArt } from '@/components/lessons/PreviewLearningArt';
import { stageArt } from '@/lib/previewLearningArt';

import { toast } from 'sonner';
import {
  ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2,
  ChevronDown, ChevronUp, Compass, Flag, LockKeyhole,
  Map, Play, RefreshCw, ScrollText, Shield, Sparkles, Trophy, Landmark, Swords, Castle, Lock, X,
} from 'lucide-react';

import {
  useCampaign,
  useMyEnrollments,
  useEnrollmentProgress,
  useEnrollCampaign,
  useStartCampaignNode,
  useSyncCampaignNode,
  useClaimNodeReward,
  useClaimCampaignReward,
} from '@/features/campaigns/hooks';
import { CampaignRewardPanel, rewardMessage } from '@/features/campaigns/components/CampaignRewardPanel';
import { activityHref, isInteractiveActivity } from '@/features/activities/navigation';
import type { CampaignProgressNode } from '@/features/campaigns/types';

const paper = 'border-[#d9c7a6] bg-[#fffdf8]';

function NodeStage({
  campaignId, node, index, expanded, onToggle, onStart, onSync, onClaim, onLessonClick, busy, enrollmentStatus, releaseStatus,
}: {
  campaignId: string;
  node: CampaignProgressNode;
  index: number;
  expanded: boolean;
  onToggle: () => void;
  onStart: (id: string) => void;
  onSync: (id: string) => void;
  onClaim: (id: string) => void;
  onLessonClick?: (lessonSlug: string, href: string, title: string) => void;
  busy: boolean;
  enrollmentStatus: string;
  releaseStatus: string;
}) {
  const completed = node.status === 'COMPLETED';
  const started = node.status === 'IN_PROGRESS';
  const locked = !node.unlocked && !completed;
  const canRead = (enrollmentStatus === 'IN_PROGRESS' || enrollmentStatus === 'COMPLETED') && releaseStatus !== 'DRAFT';
  const canExecute = canRead && enrollmentStatus === 'IN_PROGRESS';
  const lessonsDone = node.activities.filter(a => a.type === 'LESSON' && a.isRequired).every(a => a.status === 'COMPLETED');
  const doneCount = node.activities.filter((activity) => activity.status === 'COMPLETED').length;
  const statusText = completed ? 'Đã hoàn thành' : locked ? 'Chưa mở khóa' : started ? 'Đang khám phá' : 'Sẵn sàng khám phá';
  const alignRight = index % 2 === 1;
  const StageIcon = [Landmark, Swords, Castle, ScrollText][index % 4];

  return (
    <div id={`stage-${node.id}`} className={`scroll-mt-24 relative flex w-full pl-9 md:pl-0 ${alignRight ? 'md:justify-end' : 'md:justify-start'}`}>
      <div className={`relative w-full md:w-[calc(50%-24px)] ${locked ? 'opacity-75' : ''}`}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={`stage-details-${node.id}`}
          className={`group relative w-full rounded-[22px] border p-5 text-left shadow-[0_12px_30px_-22px_rgba(69,43,18,0.5)] transition-all motion-reduce:transition-none motion-safe:hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 sm:p-6 ${
            completed ? 'border-emerald-300 bg-[#f4faf2]' : locked ? 'border-stone-300 bg-[#f1eee7]' : 'border-[#cda35d] bg-[#fffaf0]'
          }`}
        >
          <div className="flex items-start gap-4">
            <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border shadow-inner ${
              completed ? 'border-emerald-200 bg-emerald-100 text-emerald-700' : locked ? 'border-stone-300 bg-stone-200 text-stone-500' : 'border-amber-300 bg-amber-100 text-amber-800'
            }`}>
              {locked ? <LockKeyhole size={25} /> : <StageIcon size={27} />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.15em] text-[#916a35]">
                <span>Chặng {index + 1}</span>
                {completed && <CheckCircle2 size={14} className="text-emerald-700" />}
                {started && <span className="rounded-full bg-amber-100 px-2 py-0.5 tracking-normal text-amber-800">Đang học</span>}
              </div>
              <h3 className="mt-1 text-lg font-bold leading-snug text-[#392b20] sm:text-xl">{node.title}</h3>
              <p className={`mt-2 text-sm font-medium ${completed ? 'text-emerald-700' : locked ? 'text-stone-500' : 'text-amber-800'}`}>{statusText}</p>
            </div>
            {expanded ? <ChevronUp size={18} className="shrink-0 text-[#8b7354]" /> : <ChevronDown size={18} className="shrink-0 text-[#8b7354]" />}
          </div>
          {stageArt[node.title] ? <PreviewLearningArt key={node.id} src={stageArt[node.title]!} className="mt-4 h-32 rounded-xl" /> : <img src={ui14Art(node.title)} alt="" className="ui14-stage-art" loading="lazy" />}
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#dccbad]/70 pt-4 text-xs text-[#79654e]">
            <span>{doneCount}/{node.activities.length} hoạt động hoàn thành</span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#8b5e28]">{expanded ? 'Thu gọn' : 'Xem nhiệm vụ'} <ArrowRight size={13} /></span>
          </div>
        </button>

        {expanded && (
          <div id={`stage-details-${node.id}`} className={`mt-2 rounded-2xl border p-4 shadow-sm sm:p-5 ${paper}`}>
            {locked && <p className="mb-3 rounded-lg bg-stone-100 p-3 text-sm text-stone-600">Hoàn thành các chặng tiên quyết để mở khóa chặng này.</p>}
            {node.activities.length === 0 ? (
              <p className="text-sm text-stone-500">Chặng này chưa có hoạt động.</p>
            ) : (
              <div className="space-y-3">
                {node.activities.map((activity) => {
                  const done = activity.status === 'COMPLETED';
                  const isLesson = activity.type === 'LESSON';
                  const interactive = isInteractiveActivity(activity.type);
                  const isVideo = activity.type === 'VIDEO';
                  const href = isVideo && activity.videoSlug
                    ? `/videos/${encodeURIComponent(activity.videoSlug)}?${new URLSearchParams({ campaignId, nodeId: node.id, activityId: activity.id })}`
                    : interactive ? activityHref(campaignId, node.id, activity.id) : done && !isLesson
                    ? activity.reviewAttemptId ? `/quiz/attempts/${encodeURIComponent(activity.reviewAttemptId)}` : null
                    : isLesson && activity.lessonSlug
                    ? `/lessons/${encodeURIComponent(activity.lessonSlug)}?campaignNodeId=${encodeURIComponent(node.id)}&campaignId=${encodeURIComponent(campaignId)}`
                    : activity.type === 'QUIZ' && activity.quizId
                      ? `/quiz/${encodeURIComponent(activity.quizId)}?campaignNodeId=${encodeURIComponent(node.id)}&campaignId=${encodeURIComponent(campaignId)}`
                      : null;
                  return (
                    <div key={activity.id} className="flex flex-col gap-3 rounded-xl border border-[#e8ddc9] bg-white/90 p-3 sm:flex-row sm:items-center sm:p-4">
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${done ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                        {done ? <Check size={18} /> : isLesson ? <BookOpen size={18} /> : <Shield size={18} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#392b20]">{activity.title}</p>
                        <p className="mt-0.5 text-xs text-stone-500">{isLesson ? 'Bài học' : activity.type === 'QUIZ' ? 'Bài kiểm tra' : isVideo ? 'Video lịch sử' : activity.type} · {activity.isRequired ? 'Bắt buộc' : 'Tùy chọn'}{done ? ' · Đã hoàn thành' : ''}</p>
                      </div>
                      {!locked && canRead && href && ((done && (started || completed)) || (isVideo && completed) || (!done && canExecute && started && (isLesson || lessonsDone))) && (
                        isLesson && activity.lessonSlug && onLessonClick ? (
                          <button
                            type="button"
                            onClick={() => onLessonClick(activity.lessonSlug!, href, activity.title)}
                            className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#8a5429] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#683d1d] sm:w-auto"
                          >
                            {done ? 'Xem lại' : 'Học ngay'} <ArrowRight size={13} />
                          </button>
                        ) : (
                          <Link href={href} className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#8a5429] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#683d1d] sm:w-auto">
                            {isVideo ? (done ? 'Xem lại video' : 'Xem video') : done ? (isLesson ? 'Xem lại' : 'Xem kết quả') : isLesson ? 'Học ngay' : interactive ? 'Thực hiện' : 'Làm Quiz'} <ArrowRight size={13} />
                          </Link>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <CampaignRewardPanel reward={node.reward} claimed={node.rewardClaimed} completed={completed} claimAllowed={canRead} busy={busy} onClaim={() => onClaim(node.id)} />
            {!locked && canExecute && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#e8ddc9] pt-4">
                {!completed && !started && (
                  <button type="button" disabled={busy} onClick={() => onStart(node.id)} className="inline-flex items-center gap-2 rounded-lg bg-[#8a5429] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#683d1d] disabled:opacity-50"><Play size={15} /> Bắt đầu chặng</button>
                )}
                {started && (
                  <button type="button" disabled={busy} onClick={() => onSync(node.id)} className="inline-flex items-center gap-2 rounded-lg border border-[#c9a877] px-4 py-2.5 text-sm font-semibold text-[#75491f] hover:bg-amber-50 disabled:opacity-50"><RefreshCw size={15} /> Đồng bộ tiến độ</button>
                )}               

              </div>
            )}
          </div>
        )}
      </div>
      <div className={`pointer-events-none absolute left-0 top-7 flex h-7 w-7 items-center justify-center rounded-full border-4 border-[#f8f2e6] text-white shadow md:left-[calc(50%-14px)] ${completed ? 'bg-emerald-700' : locked ? 'bg-stone-400' : 'bg-[#9b2c2c] ring-4 ring-[#c6a15b]/40'}`}>
        {completed ? <Check size={13} /> : locked ? <LockKeyhole size={12} /> : <span className="text-[11px] font-bold">{index + 1}</span>}
      </div>
    </div>
  );
}

export default function CampaignDetailPage() {
  const params = useParams<{ campaignId: string }>();
  const campaignId = params.campaignId;
  const [reveal, setReveal] = useState<RevealData | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  useEffect(() => {
    const requestedStage = window.location.hash;
    if (requestedStage.startsWith('#stage-')) setSelectedNodeId(requestedStage.slice(7));
  }, [campaignId]);


  const campaignQuery = useCampaign(campaignId);
  const enrollmentsQuery = useMyEnrollments();
  const enrollment = enrollmentsQuery.data
    ?.filter((item) => item.campaignId === campaignId)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
  const progressQuery = useEnrollmentProgress(enrollment?.id ?? '');

  const enrollMutation = useEnrollCampaign();
  const startMutation = useStartCampaignNode();
  const syncMutation = useSyncCampaignNode();
  const nodeRewardMutation = useClaimNodeReward();
  const campaignRewardMutation = useClaimCampaignReward();
  const busy = enrollMutation.isPending || startMutation.isPending || syncMutation.isPending || nodeRewardMutation.isPending || campaignRewardMutation.isPending;
  const router = useRouter();
  const [lockedLessonModal, setLockedLessonModal] = useState<{ title: string; message: string } | null>(null);

  const handleLessonClick = async (lessonSlug: string, href: string, title: string) => {
    try {
      await api.get(`/api/lessons/${encodeURIComponent(lessonSlug)}`);
      router.push(href);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Bài học này hiện đang bị khóa. Vui lòng hoàn thành các bài học hoặc khối lớp trước đó để mở khóa.';
      setLockedLessonModal({ title, message });
    }
  };

  const campaign = campaignQuery.data;
  const release = campaign?.releases[0];
  const progress = progressQuery.data;
  const nodes = [...(progress?.nodes ?? [])].sort((a, b) => a.displayOrder - b.displayOrder);
  const completedCount = nodes.filter((node) => node.status === 'COMPLETED').length;
  const percentage = nodes.length ? Math.round((completedCount / nodes.length) * 100) : 0;
  const currentNode = nodes.find((node) => node.unlocked && node.status !== 'COMPLETED');
  useEffect(() => {
    if (!progress) return;
    const id = new URLSearchParams(window.location.search).get('stage');
    if (id && progress.nodes.some(n => n.id === id)) {
      setSelectedNodeId(id);
      requestAnimationFrame(() => document.getElementById(`stage-${id}`)?.scrollIntoView({block:'start'}));
    }
  }, [progress]);
  const activeNodeId = selectedNodeId === '' || nodes.some(node => node.id === selectedNodeId)
    ? selectedNodeId : currentNode?.id ?? nodes[nodes.length - 1]?.id ?? null;

  async function execute(action: () => Promise<unknown>, successMessage: string) {
    try {
      await action();
      setMessage(successMessage);
      toast.success(successMessage);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Có lỗi xảy ra, vui lòng thử lại.');
    }
  }

  async function claimNode(id: string) {
    try {
      const preview = nodes.find(node => node.id === id)?.reward;
      const result = await nodeRewardMutation.mutateAsync(id);
      if (!result.alreadyClaimed && (result.expGained > 0 || result.cardGranted)) {
        setReveal({ exp: result.expGained, cardGranted: result.cardGranted,
          card: result.cardGranted && preview?.card?.id === result.grant.cardId ? preview.card : null });
      }
      const text = rewardMessage(result);
      setMessage(text);
      toast.success(text);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không thể nhận thưởng.');
    }
  }

  async function claimCampaign() {
    if (!progress) return;
    try {
      const preview = progress.campaignReward;
      const result = await campaignRewardMutation.mutateAsync(progress.releaseId);
      if (!result.alreadyClaimed && (result.expGained > 0 || result.cardGranted)) {
        setReveal({ exp: result.expGained, cardGranted: result.cardGranted,
          card: result.cardGranted && preview?.card?.id === result.grant.cardId ? preview.card : null });
      }
      const text = rewardMessage(result);
      setMessage(text);
      toast.success(text);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không thể nhận thưởng chiến dịch.');
    }
  }

  if (campaignQuery.isLoading || enrollmentsQuery.isLoading) {
    return <main className="mx-auto max-w-6xl px-4 py-12 text-[#745d43]">Đang tải hành trình lịch sử...</main>;
  }
  if (campaignQuery.isError || enrollmentsQuery.isError || !campaign || !release) {
    return <main className="mx-auto max-w-6xl px-4 py-12 text-red-700">Không thể tải thông tin chiến dịch.</main>;
  }

  return (
    <main className="ui14-page min-h-screen bg-[#f8f4eb] px-4 py-8 text-[#392b20] sm:px-6 md:py-12">
      <div className="mx-auto max-w-6xl">
        <Link href="/campaigns" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#755b3e] transition hover:text-[#392b20]"><ArrowLeft size={16} /> Quay lại danh sách chiến dịch</Link>

        <section style={{ "--hv-banner-art": `url(${ui14Art(release.title)})` } as CSSProperties} className="hv-campaign-hero relative overflow-hidden rounded-[28px] border border-[#d4bc91] bg-[#173b33] px-6 py-9 text-[#fff7e8] shadow-xl sm:px-9 md:py-12">
          <BannerParticles />
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-72 w-72 rounded-full border border-[#b7955b]/30" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-4 -top-4 h-56 w-56 rounded-full border border-[#b7955b]/30" />
          <div aria-hidden="true" className="pointer-events-none absolute bottom-[-90px] right-16 h-52 w-52 rounded-full bg-[#b7955b]/10 blur-2xl" />
          <div className="relative z-10 max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#c9a36c]/50 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#f4d7a1]"><Compass size={14} /> Hành trình khám phá lịch sử</div>
            <h1 className="font-serif text-3xl font-bold leading-tight sm:text-4xl md:text-5xl">{release.title}</h1>
            {release.description && <p className="mt-4 max-w-2xl text-sm leading-7 text-[#e9d9c1] sm:text-base">{release.description}</p>}
            {!enrollment ? (
              <button type="button" disabled={busy} onClick={() => execute(() => enrollMutation.mutateAsync(campaignId), 'Đăng ký chiến dịch thành công!')} className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#e9bc74] px-5 py-3 font-bold text-[#402b17] transition hover:bg-[#f3cd90] disabled:opacity-50"><Flag size={18} /> Tham gia hành trình <ArrowRight size={17} /></button>
            ) : progress ? (
              <div className="mt-8 max-w-xl rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm sm:p-5">
                <div className="flex items-end justify-between gap-4"><div><p className="text-xs uppercase tracking-[0.14em] text-[#e5cba4]">Tiến độ chinh phục</p><p className="mt-1 text-xl font-bold">{completedCount} <span className="text-sm font-normal text-[#e9d9c1]">/ {nodes.length} chặng</span></p></div><span className="text-2xl font-bold text-[#f4d39a]">{percentage}%</span></div>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-black/30"><div className="h-full rounded-full bg-gradient-to-r from-[#e1aa54] to-[#f4d69a] transition-all duration-500 motion-reduce:transition-none" style={{ width: `${percentage}%` }} /></div>
              </div>
            ) : <p className="mt-6 text-sm text-[#e9d9c1]">Đang tải tiến độ hành trình...</p>}
          </div>
        </section>

        {enrollment && progressQuery.isError && <p className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">Không thể tải tiến độ chiến dịch.</p>}
        {message && <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{message}</div>}

        {!enrollment && (
          <section className="mt-8 rounded-3xl border border-[#d9c7a6] bg-[#fffdf8] p-5 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-widest text-[#916a35]">Lộ trình khám phá</p>
            <h2 className="mt-2 text-2xl font-bold">Các chặng trong hành trình</h2>
            <p className="mt-2 text-sm text-stone-600">Tham gia hành trình để bắt đầu học và mở khóa các chặng.</p>
            <ol className="mt-6 space-y-4">
              {[...(release.nodes ?? [])].sort((a,b) => a.displayOrder-b.displayOrder).map((node,index) => (
                <li key={node.id} className="flex items-start gap-4 rounded-2xl border border-[#e8ddc9] p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#173b33] font-bold text-[#f4d7a1]">{index+1}</span>
                  <img src={ui14Art(node.title)} alt="" className="hidden h-16 w-24 rounded-lg object-cover sm:block" loading="lazy" /><div className="min-w-0 flex-1"><h3 className="font-bold">{node.title}</h3>{node.description && <p className="mt-1 text-sm text-stone-600">{node.description}</p>}<p className="mt-2 text-xs text-[#916a35]">{node.activities.length} hoạt động</p></div>
                  <LockKeyhole size={18} className="shrink-0 text-stone-500" />
                </li>
              ))}
            </ol>
          </section>
        )}

        {progress && (
          <>
            <section className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className={`flex items-center gap-3 rounded-2xl border p-4 ${paper}`}><div className="rounded-xl bg-amber-100 p-3 text-amber-800"><Map size={22} /></div><div><p className="text-2xl font-bold">{nodes.length}</p><p className="text-xs text-[#806a50]">Tổng số chặng</p></div></div>
              <div className={`flex items-center gap-3 rounded-2xl border p-4 ${paper}`}><div className="rounded-xl bg-emerald-100 p-3 text-emerald-700"><CheckCircle2 size={22} /></div><div><p className="text-2xl font-bold">{completedCount}</p><p className="text-xs text-[#806a50]">Chặng hoàn thành</p></div></div>
              <div className={`flex items-center gap-3 rounded-2xl border p-4 ${paper}`}><div className="rounded-xl bg-amber-100 p-3 text-amber-800"><Sparkles size={22} /></div><div><p className="text-2xl font-bold">{nodes.length - completedCount}</p><p className="text-xs text-[#806a50]">Chặng còn lại</p></div></div>
            </section>

            <section className="mt-12">
              <div className="mb-7 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a07841]">Con đường chinh phục</p><h2 className="mt-2 font-serif text-2xl font-bold sm:text-3xl">Bản đồ hành trình</h2></div><p className="text-sm text-[#806a50]">Chọn một chặng để xem nhiệm vụ</p></div>
              <div className="mb-4 flex flex-wrap gap-4 text-xs font-medium"><span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 size={15}/> Hoàn thành</span><span className="inline-flex items-center gap-1 text-[#9b2c2c]"><Play size={15}/> Có thể khám phá</span><span className="inline-flex items-center gap-1 text-stone-600"><LockKeyhole size={15}/> Chưa mở khóa</span></div>
              <div className="relative overflow-hidden rounded-[28px] border border-[#dfcfb3] bg-[#f3ead9] px-4 py-10 shadow-inner sm:px-8 md:px-12 md:py-14">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-40" style={{ backgroundImage: 'radial-gradient(#bca37e 0.7px, transparent 0.7px)', backgroundSize: '22px 22px' }} />

                <div className="relative z-10 mb-8 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#926c3a] sm:text-sm"><Flag size={19} /> Điểm xuất phát</div>
                {nodes.length > 0 && (
                  <div className="heritage-map relative mx-auto mb-10 max-w-2xl overflow-hidden rounded-3xl border border-[#d9c7a6] bg-[#f4ead4]">
                    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 100 ${nodes.length * 100}`} preserveAspectRatio="none">
                      {nodes.slice(0, -1).map((node, i) => {
                        const x = i % 2 === 0 ? 24 : 76;
                        const nextX = 100 - x;
                        const y = i * 100 + 50;
                        return <path key={node.id} d={`M ${x} ${y} C ${x} ${y+55}, ${nextX} ${y+45}, ${nextX} ${y+100}`} fill="none" stroke="#b49a63" strokeWidth="5" strokeDasharray="9 7" strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
                      })}
                    </svg>
                    {nodes.map((node, i) => {
                      const done = node.status === 'COMPLETED';
                      const locked = !node.unlocked && !done;
                      return <div key={node.id} className="relative grid min-h-32 grid-cols-[24%_52%_24%] items-center" style={{height: 144}}>
                        <button type="button" aria-label={`${node.title} — ${done ? 'Đã hoàn thành' : locked ? 'Chưa mở khóa' : 'Khám phá'}`} onClick={() => { setSelectedNodeId(node.id); document.getElementById(`stage-${node.id}`)?.scrollIntoView({block:'start'}); }} className={`absolute z-10 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full border-4 border-[#b49a63] shadow-md transition-transform motion-safe:hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-4 ${done ? 'bg-[#315e4e] text-white' : locked ? 'bg-[#d7ceba] text-[#756955]' : 'bg-[#9b2c2c] text-white ring-8 ring-[#c6a15b]/25'}`} style={{left:i%2===0?'24%':'76%'}}>{done ? <Check size={30}/> : locked ? <LockKeyhole size={26}/> : <Play size={28}/>}</button>
                        <div className={`absolute w-[47%] ${i%2===0?'left-[40%] text-left':'right-[40%] text-right'}`}><p className="text-sm font-bold leading-snug sm:text-lg">{node.title}</p><p className="mt-1 text-xs text-[#806a50]">{done?'Đã hoàn thành':locked?'Chưa mở khóa':'Tiếp tục khám phá'}</p></div>
                      </div>;
                    })}
                  </div>
                )}
                <h3 className="relative mb-5 text-center font-serif text-xl font-bold">Nhiệm vụ từng chặng</h3>
                {nodes.length === 0 ? <p className="relative z-10 py-8 text-center text-[#806a50]">Chiến dịch chưa có chặng học tập.</p> : (
                  <div className="relative z-10 space-y-10 md:space-y-10">
                    {nodes.map((node, index) => (
                      <NodeStage key={node.id} campaignId={campaignId} node={node} enrollmentStatus={progress.status} releaseStatus={enrollment?.release.status ?? 'DRAFT'} index={index} expanded={activeNodeId === node.id} onToggle={() => setSelectedNodeId(activeNodeId === node.id ? '' : node.id)} busy={busy} onStart={(id) => execute(() => startMutation.mutateAsync(id), 'Đã bắt đầu Node!')} onSync={(id) => execute(() => syncMutation.mutateAsync(id), 'Đã đồng bộ tiến độ!')} onClaim={claimNode} onLessonClick={handleLessonClick} />
                    ))}
                  </div>
                )}
                <div className="relative z-10 mt-10 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-[#926c3a] sm:text-sm"><Trophy size={19} /> Đích đến</div>
              </div>
            </section>

            <section className="mt-10 rounded-[26px] border border-[#d8b774] bg-[#fff4d6] p-6 sm:p-8">
              <h2 className="flex items-center gap-2 font-serif text-2xl font-bold text-[#493019]"><Trophy size={24} /> {progress.status === 'COMPLETED' ? 'Hoàn thành hành trình!' : 'Phần thưởng chiến dịch'}</h2>
              <CampaignRewardPanel reward={progress.campaignReward} claimed={progress.campaignRewardClaimed} completed={progress.status === 'COMPLETED'} claimAllowed={enrollment?.release.status !== 'DRAFT'} busy={busy} onClaim={claimCampaign} />
            </section>
          </>
        )}
      </div>
      {reveal && <RewardReveal reward={reveal} onClose={() => setReveal(null)} />}
      {lockedLessonModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setLockedLessonModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-[#dccbad] bg-[#fffaf0] p-5 sm:p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                  <Lock size={18} aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#806a50]">
                    Bài học chưa mở khóa
                  </p>
                  <h3 className="font-serif text-base sm:text-lg font-bold text-[#392b20] leading-snug">
                    {lockedLessonModal.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLockedLessonModal(null)}
                aria-label="Đóng thông báo"
                className="rounded-md p-1 text-[#806a50] hover:bg-stone-200/60"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="rounded-xl border border-[#e8ddc9] bg-white/90 p-3.5 text-sm text-[#49382a] leading-relaxed">
              <p>{lockedLessonModal.message}</p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLockedLessonModal(null)}
                className="rounded-lg border border-[#dccbad] bg-white px-3.5 py-2 text-xs font-semibold text-[#392b20] hover:bg-stone-50"
              >
                Đóng
              </button>
              <Link
                href="/lessons"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#8a5429] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#683d1d]"
              >
                <span>Về danh sách bài học</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
