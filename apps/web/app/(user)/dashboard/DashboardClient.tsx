'use client';

import { BannerParticles } from "../../../components/ui/BannerParticles";
import Link from 'next/link';
import { useEffect, useState } from 'react';
import styles from './dashboard.module.css';
import { BookOpen, Compass, Layers, User, Sparkles, Target, ArrowUpRight, Landmark } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { progressApi } from '@/features/progress/api';
import { collectionApi } from '@/features/collection/api';
import { useMe } from '@/features/auth/hooks';
import { useMyEnrollments, useEnrollmentProgress } from '@/features/campaigns/hooks';
import type { CampaignEnrollment } from '@/features/campaigns/types';
import { LevelProgress } from '@/components/gamification/LevelProgress';
import type { LessonProgressItemDto } from '@history-learning/shared';

type ProfileSummary = { totalExp: number };
type MissionSummary = { completed: boolean };

const numberFormat = new Intl.NumberFormat('vi-VN');

function AnimatedNumber({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(value); return; }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 650);
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <><span aria-hidden="true">{numberFormat.format(shown)}</span><span className="sr-only">{numberFormat.format(value)}</span></>;
}

function Journey({ enrollment }: { enrollment: CampaignEnrollment }) {
  const progress = useEnrollmentProgress(enrollment.id);
  const nodes = progress.data?.nodes;
  const completed = nodes?.filter(node => node.status === 'COMPLETED').length ?? 0;
  const percent = nodes?.length ? Math.round(completed / nodes.length * 100) : 0;
  return <article className={`${styles.journey} min-w-0 rounded-2xl border border-[#d9c7a6] bg-[#fffdf8] p-5 text-[#392b20]`}>
    <div className={styles.eyebrow}><Compass size={16}/> CHẶNG ĐƯỜNG CỦA BẠN</div><h3 className="mt-3 break-words text-xl font-bold">{enrollment.release.title}</h3>
    {progress.isPending ? <p className="mt-3 text-sm">Đang tải tiến độ…</p> : progress.isError ? <button className="mt-3 block text-sm underline" onClick={() => void progress.refetch()}>Không tải được tiến độ. Thử lại</button> : nodes?.length ? <div className="mt-3"><div className="mb-2 flex justify-between text-sm"><span>{completed}/{nodes.length} chặng</span><span>{percent}%</span></div><progress className="h-3 w-full accent-[#326c56]" max={100} value={percent} aria-label={`Tiến độ ${enrollment.release.title}`} /></div> : <p className="mt-3 text-sm">Chưa có chặng học</p>}
    <Link className="mt-4 flex w-fit items-center gap-2 rounded-lg bg-[#193c35] px-4 py-2 text-sm font-semibold text-[#fff7e8]" href={`/campaigns/${enrollment.campaignId}`}>{enrollment.status === 'COMPLETED' ? 'Xem lại hành trình' : 'Tiếp tục học'}<ArrowUpRight size={16}/></Link>
  </article>;
}

export function DashboardClient() {
  const me = useMe();
  const enrollments = useMyEnrollments();
  const profile = useQuery({
    queryKey: ['dashboard', 'profile'],
    queryFn: () => api.get<ProfileSummary>('users/me'),
  });
  const progress = useQuery({
    queryKey: ['dashboard', 'progress'],
    queryFn: progressApi.getMyProgress,
  });
  const missions = useQuery({
    queryKey: ['dashboard', 'missions'],
    queryFn: () => api.get<MissionSummary[]>('users/me/missions'),
  });
  const collection = useQuery({
    queryKey: ['dashboard', 'collection'],
    queryFn: collectionApi.getMyCollection,
  });

  const completedLessons = (progress.data ?? []).filter(
    (item: LessonProgressItemDto) => item.status === 'COMPLETED',
  ).length;
  const completedMissions = (missions.data ?? []).filter(item => item.completed).length;

  const cards = [
    { Icon: BookOpen, title: 'Bài học đã học', value: progress.data ? completedLessons : null, sub: 'bài học', query: progress },
    { Icon: Sparkles, title: 'Điểm EXP', value: profile.data ? profile.data.totalExp : null, sub: 'điểm kinh nghiệm', query: profile },
    { Icon: Target, title: 'Nhiệm vụ hoàn thành', value: missions.data ? completedMissions : null, sub: 'nhiệm vụ', query: missions },
    { Icon: Layers, title: 'Thẻ sưu tập', value: collection.data ? collection.data.totalCards : null, sub: 'thẻ lịch sử', query: collection },
  ];

  return (
    <div className={`container-page ${styles.dashboard}`} style={{ padding: '2rem clamp(1rem, 4vw, 2rem)' }}>
      <section className={`ui14-hero ui14-dashboard ${styles.hero} relative mb-8 overflow-hidden rounded-3xl bg-[#193c35] p-7 text-[#fff7e8] sm:p-10`}>
        <BannerParticles />
        <div aria-hidden="true" className="absolute -right-12 -top-20 h-72 w-72 rounded-full border-[28px] border-[#c6a15b]/15" />
        <div aria-hidden="true" className={styles.seal}><Landmark size={96} strokeWidth={1}/></div><div className="relative z-10 max-w-2xl"><p className="mb-3 text-xs font-bold uppercase tracking-widest text-[#e6c383]">Nhật ký nhà khám phá</p><h1 className="text-3xl font-bold sm:text-4xl">Bảng điều khiển</h1>{me.data?.fullName && <p className="mt-3 break-words text-lg font-semibold">Chào {me.data.fullName}</p>}<p className="mt-3 text-[#e8e1cf]">Mỗi bài học là một dấu mốc trên hành trình khám phá lịch sử.</p><Link href="/campaigns" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#e6c383] px-5 py-3 font-semibold text-[#193c35]"><Compass size={18}/> Khám phá hành trình</Link></div>
      </section>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))', gap: '1.25rem' }}>
        {cards.map(card => (
          <div key={card.title} className={`card ${styles.stat}`} style={{ padding: '1.5rem' }}>
            <div className={styles.statIcon}><card.Icon size={25} strokeWidth={1.7}/></div>
            <div style={{ fontSize: '0.875rem', color: 'var(--muted)', marginBottom: '0.375rem' }}>{card.title}</div>
            <div aria-live="polite" style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--foreground)' }}>
              {card.query.isPending ? 'Đang tải…' : card.query.isError ? '—' : card.value === null ? '—' : <AnimatedNumber value={card.value}/>}
            </div>
            <div style={{ fontSize: '0.8125rem', color: 'var(--muted)', marginTop: '0.25rem' }}>{card.sub}</div>
            {card.query.isError && (
              <div role="alert" style={{ color: 'var(--muted)', marginTop: '0.5rem', fontSize: '0.8125rem' }}>
                Không tải được dữ liệu. <button type="button" onClick={() => void card.query.refetch()} style={{ textDecoration: 'underline' }}>Thử lại</button>
              </div>
            )}
          </div>
        ))}
      </div>
      {me.data?.level && <section className={`mt-8 ${styles.level}`}><LevelProgress level={me.data.level} variant="card" /></section>}
      <section className={`mt-10 ${styles.reveal}`}><h2 className="mb-4 text-2xl font-bold">Hành trình của bạn</h2>
        {enrollments.isPending ? <p>Đang tải hành trình…</p> : enrollments.isError ? <button className="underline" onClick={() => void enrollments.refetch()}>Không tải được hành trình. Thử lại</button> : enrollments.data?.length ? <div className="grid gap-4 sm:grid-cols-2">{enrollments.data.map(enrollment => <Journey key={enrollment.id} enrollment={enrollment} />)}</div> : <div className="card p-6"><p>Bạn chưa tham gia hành trình nào.</p><Link href="/campaigns" className="mt-3 inline-block font-semibold underline">Chọn hành trình đầu tiên</Link></div>}
      </section>
      <section className={`mt-10 ${styles.reveal}`}><h2 className="mb-4 text-2xl font-bold">Tiếp tục khám phá</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {([{href:'/lessons', title:'Thư viện bài học', Icon:BookOpen},{href:'/campaigns', title:'Hành trình lịch sử', Icon:Compass},{href:'/collection', title:'Bộ sưu tập', Icon:Layers},{href:'/profile', title:'Hồ sơ cá nhân', Icon:User},{href:'/videos?tab=history', title:'Lịch sử xem video', Icon:BookOpen}]).map(({href,title,Icon}) => <Link key={href} href={href} className={`${styles.shortcut} flex items-center gap-3 rounded-2xl border border-[#d9c7a6] bg-[#fffdf8] p-5 text-[#392b20]`}><Icon size={24} className="text-[#922b2b]"/><span className="flex-1 font-semibold">{title}</span><ArrowUpRight size={17}/></Link>)}
      </div></section>
    </div>
  );
}
