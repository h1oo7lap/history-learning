'use client';
import { useQuery } from '@tanstack/react-query';
import { campaignsApi } from '@/features/campaigns/api';
import { campaignKeys } from '@/features/campaigns/hooks';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMe } from '@/features/auth/hooks';
import { useActivity } from '@/features/activities/hooks';
import { ActivityRenderer } from '@/features/activities/components/ActivityRenderer';

export default function ActivityPage() {
  const { campaignId, nodeId, activityId } = useParams<{campaignId: string; nodeId: string; activityId: string}>();
  const me = useMe();
  const userId = me.data?.id ?? '';
  const query = useActivity(me.isError ? '' : userId, nodeId, activityId);
  const progress = useQuery({
    queryKey: [...campaignKeys.all, 'activity-node-status', userId, campaignId, nodeId],
    enabled: !!userId && !me.isError && !!query.data,
    queryFn: async () => {
      const enrollments = await campaignsApi.myEnrollments();
      const enrollment = enrollments.find(e => e.userId === userId && e.campaignId === campaignId);
      if (!enrollment) throw new Error('Không tìm thấy lượt tham gia');
      const data = await campaignsApi.enrollmentProgress(enrollment.id);
      const node = data.nodes.find(n => n.id === nodeId);
      if (!node) throw new Error('Không tìm thấy chặng');
      return node.status === 'COMPLETED';
    },
  });
  return <main className="min-h-screen bg-[#f8f4eb] px-4 py-10 text-[#392b20]">
    <div className="mx-auto max-w-4xl space-y-6">
      <Link className="text-sm font-semibold text-[#8a5429]" href={`/campaigns/${encodeURIComponent(campaignId)}`}>← Quay lại chiến dịch</Link>
      <section className="space-y-5 rounded-2xl border border-[#d9c7a6] bg-[#fffdf8] p-6 shadow-sm">
        {me.isPending ? <p>Đang tải tài khoản...</p> : me.isError || !userId ? <p role="alert">Vui lòng đăng nhập để tiếp tục.</p> : query.isError ? <div><p role="alert">{query.error.message}</p><button className="mt-3 underline" onClick={() => void query.refetch()}>Tải lại</button></div> : query.data ? <>
          <header className="rounded-xl bg-[#173b33] p-5 md:p-7 text-[#fff8e8]"><p className="mb-2 text-xs font-bold uppercase tracking-widest text-[#e7c47d]">Thử thách hành trình</p><h1 className="font-serif text-2xl md:text-3xl font-bold">{query.data.title}</h1></header>
          <ActivityRenderer key={JSON.stringify([userId,nodeId,activityId])} activity={query.data} userId={userId} nodeId={nodeId} nodeCompleted={progress.isError ? undefined : progress.data} />
        </> : <p>Đang tải hoạt động...</p>}
      </section>
    </div>
  </main>;
}
