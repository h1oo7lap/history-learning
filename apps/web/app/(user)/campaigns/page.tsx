
'use client';

import { BannerParticles } from "../../../components/ui/BannerParticles";
import '@/components/ui/heritage-adventure.css';
import { ui14Art } from '@/lib/ui14Art';

import Link from 'next/link';
import { PreviewLearningArt } from '@/components/lessons/PreviewLearningArt';
import { campaignArt } from '@/lib/previewLearningArt';

import { ArrowRight, Compass, BookOpen, Flag } from 'lucide-react';
import { useEducationLevels } from '@/features/auth/hooks';
import { officialEducationLevels } from '@/lib/curriculum';
import { useCampaigns, useMyEnrollments } from '@/features/campaigns/hooks';

export default function CampaignsPage() {
  const { data: campaigns, isLoading, isError } = useCampaigns();
  const { data: enrollments } = useMyEnrollments();

  const levels = useEducationLevels();
  const grades = officialEducationLevels(levels.data ?? []).flatMap(level => level.grades);
  const officialIds = new Set(grades.map(grade => grade.id));
  const visibleCampaigns = campaigns?.filter(campaign => officialIds.has(campaign.gradeId)) ?? [];

  if (isLoading || levels.isLoading) {
    return <div className="p-6">Đang tải chiến dịch...</div>;
  }

  if (isError || levels.isError) {
    return (
      <div className="p-6 text-red-600">
        Không thể tải danh sách chiến dịch.
      </div>
    );
  }

  return (
    <main className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8">
      <section className="ui14-hero ui14-journey heritage-hero relative mb-10 overflow-hidden rounded-3xl bg-[#193c35] p-7 text-[#fff7e8] sm:p-12">
        <BannerParticles />
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full border-[30px] border-[#c6a15b]/15" />
        <div className="relative max-w-2xl"><p className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#e6c383]"><Compass size={18}/> Nhật ký khám phá</p>
        <h1 className="text-3xl font-bold sm:text-5xl">Hành trình lịch sử</h1>
        <p className="mt-4 leading-relaxed text-[#e8e1cf]">Qua từng thời đại, khám phá câu chuyện, vượt qua thử thách và ghi dấu những chặng đường đã học.</p>
        <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/25 px-4 py-2 text-sm"><Flag size={16}/> {visibleCampaigns.length} hành trình khả dụng</p></div>
      </section>

      {!visibleCampaigns.length ? (
        <p>Chưa có chiến dịch nào được xuất bản.</p>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {visibleCampaigns.map((campaign, index) => {
            const release = campaign.releases[0];

            const enrollment = enrollments?.find(
              (item) => item.campaignId === campaign.id,
            );

            return (
              <Link
                key={campaign.id}
                style={{ animationDelay: `${Math.min(index, 8) * 65}ms` }}
                href={`/campaigns/${campaign.id}`}
                className="heritage-card group min-w-0 overflow-hidden rounded-2xl border border-[#d9c7a6] bg-[#fffdf8] shadow-sm motion-safe:transition motion-safe:hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="relative h-52 overflow-hidden bg-[#193c35] text-[#e6c383]">
                  <svg aria-hidden="true" viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-105">
                    <rect width="320" height="140" fill={['#193c35','#62412d','#314b56'][index % 3]}/><circle cx="250" cy="35" r="23" fill="#e6c383" opacity=".85"/><path d="M0 105L65 35 120 94 180 45 320 112V140H0Z" fill="#ffffff" opacity=".12"/><path d="M0 125Q85 65 160 120T320 105V140H0Z" fill="#102d27" opacity=".7"/>
                  </svg>
                  {campaignArt[campaign.slug] ? <PreviewLearningArt key={campaign.slug} src={campaignArt[campaign.slug]!} className="absolute inset-0" /> : <img src={ui14Art(release?.title ?? campaign.slug)} alt="" className="absolute inset-0 h-full w-full object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105" />}
                  <span className="absolute left-4 top-4 rounded-full bg-[#fff7e8] px-3 py-1 text-xs font-semibold text-[#193c35]">{grades.find(g => g.id === campaign.gradeId)?.name ?? 'Lịch sử'}</span>
                  {!campaignArt[campaign.slug] && <><BookOpen className="absolute bottom-4 left-4" size={28}/><span className="absolute bottom-4 right-4 text-[10px] text-white">Minh họa cách điệu</span></>}
                </div>
                <div className="p-5">
                <h2 className="mb-2 min-w-0 text-xl font-semibold [overflow-wrap:anywhere]">
                  {release?.title ?? campaign.slug}
                </h2>

                <p className="mb-4 min-w-0 line-clamp-3 text-sm text-gray-500 [overflow-wrap:anywhere]">
                  {release?.description ?? 'Khám phá chiến dịch lịch sử.'}
                </p>

                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#922b2b]">
                  {enrollment
                    ? enrollment.status === 'COMPLETED'
                      ? 'Đã hoàn thành'
                      : 'Tiếp tục học'
                    : 'Khám phá chiến dịch'}
                  <ArrowRight size={16} />
                </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
