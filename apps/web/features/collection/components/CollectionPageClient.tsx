'use client';

import { BannerParticles } from "../../../components/ui/BannerParticles";
import '@/components/ui/heritage-adventure.css';

import React, { useState } from 'react';
import { BookOpen, Users, Scroll, Sparkles } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Badge } from '@/components/ui/Badge';
import { useMyCollection } from '../hooks';
import { CharacterCard } from './CharacterCard';
import { EventCard } from './EventCard';
import { HistoryCard } from './HistoryCard';
import {
  CollectionDetailModal,
  type SelectedCollectionItem,
} from './CollectionDetailModal';
import { cn } from '@/lib/cn';

export type CollectionTab = 'characters' | 'events' | 'historyCards';

export function CollectionPageClient() {
  const { data: collection, isLoading, isError, refetch } = useMyCollection();
  const [chosenTab, setActiveTab] = useState<CollectionTab | null>(null);
  const activeTab = chosenTab ?? (collection?.historyCards?.length && !collection.characters.length && !collection.events.length ? 'historyCards' : 'characters');
  const [selectedItem, setSelectedItem] = useState<SelectedCollectionItem | null>(null);

  const characters = collection?.characters ?? [];
  const events = collection?.events ?? [];
  const totalCharacters = collection?.totalCharacters ?? 0;
  const totalEvents = collection?.totalEvents ?? 0;
  const historyCards = collection?.historyCards ?? [];
  const totalHistoryCards =
  collection?.totalHistoryCards ?? historyCards.length;
  const totalCards = collection?.totalCollectionItems ?? ((collection?.totalCards ?? 0) + historyCards.length);

  return (
    <div className="heritage-gallery container mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8 md:py-10">
      {/* ─── Tiêu đề trang ─── */}
      <div className="ui14-hero ui14-collection heritage-hero relative overflow-hidden rounded-3xl bg-[#173b33] p-6 sm:p-10 text-[#fff7e8] mb-8">
        <BannerParticles />
        <div aria-hidden="true" className="absolute -right-16 -top-20 h-64 w-64 rounded-full border-[24px] border-[#e7c47d]/10" />
        <p className="text-xs font-bold tracking-widest text-[#e7c47d]">KHO TÀNG SỬ VIỆT</p>
        <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-bold">Bộ sưu tập</h1>
        <p className="mt-3 max-w-xl">Kho tàng nhân vật, sự kiện và thẻ lịch sử bạn đã mở khóa.</p>
        {!isLoading && !isError && <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-4">{[{label:'Nhân vật',value:totalCharacters},{label:'Sự kiện',value:totalEvents},{label:'Thẻ lịch sử',value:totalHistoryCards}].map(item => <div key={item.label} className="rounded-xl border border-white/20 bg-white/10 p-3"><p className="text-2xl font-bold text-[#e7c47d]">{item.value}</p><p className="text-xs sm:text-sm">{item.label}</p></div>)}</div>}
      </div>

      {/* ─── Trạng thái 1: Đang tải ─── */}
      {isLoading && (
        <div className="space-y-6" data-testid="collection-loading">
          {/* Skeleton tabs */}
          <div className="flex gap-2 border-b border-line pb-3">
            <Skeleton className="h-10 w-32 rounded-md" />
            <Skeleton className="h-10 w-32 rounded-md" />
          </div>

          {/* Skeleton cards grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-md border border-line bg-card p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-start gap-3.5">
                  <Skeleton className="w-14 h-14 sm:w-16 sm:h-16 rounded-md shrink-0" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-3.5 w-5/6" />
                </div>
                <div className="pt-3 border-t border-line/60 flex justify-between">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-16" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── Trạng thái 2: Lỗi tải dữ liệu ─── */}
      {isError && !isLoading && (
        <ErrorState
          data-testid="collection-error"
          title="Không thể tải bộ sưu tập"
          description="Đã xảy ra lỗi khi kết nối tới máy chủ. Vui lòng thử lại sau ít phút."
          onRetry={() => refetch()}
        />
      )}

      {/* ─── Trạng thái 3: Toàn bộ bộ sưu tập rỗng ─── */}
      {!isLoading && !isError && totalCards === 0 && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[{ icon: Users, title: "Danh nhân", desc: "Khám phá những nhân vật lịch sử" }, { icon: Scroll, title: "Dấu mốc", desc: "Ghi nhớ các sự kiện lịch sử" }, { icon: Sparkles, title: "Thẻ lịch sử", desc: "Nhận thưởng từ hành trình" }].map(({icon: Icon, title, desc}, index) => (
              <div key={title} className="heritage-card heritage-vitrine rounded-2xl border border-[#b99a60] p-6 text-center" style={{animationDelay: `${index * 90}ms`}}>
                <div className="mx-auto mb-4 flex h-24 w-20 items-center justify-center rounded-xl border border-[#c6a15b]/60"><Icon size={36} aria-hidden="true" /></div>
                <p className="font-serif text-xl font-bold">{title}</p><p className="mt-2 text-sm text-[#e4d4b7]">{desc}</p><p className="mt-4 text-xs uppercase tracking-widest text-[#e7c47d]">Chưa có vật phẩm</p>
              </div>
            ))}
          </div>
        <EmptyState
          data-testid="collection-empty"
          icon={BookOpen}
          title="Chưa có tư liệu nào được mở khóa."
          description="Hãy hoàn thành các bài học để sưu tầm thêm nhân vật và sự kiện lịch sử hào hùng."
          action={{
            label: 'Khám phá hành trình',
            href: '/campaigns',
          }}
        />
        </div>
      )}

      {/* ─── Trạng thái 4: Bộ sưu tập có dữ liệu ─── */}
      {!isLoading && !isError && totalCards > 0 && (
        <div className="space-y-6">
          {/* Navigation Tabs */}
          <div
            role="tablist"
            aria-label="Phân loại bộ sưu tập"
            className="flex items-center gap-2 border-b border-line pb-px overflow-x-auto select-none"
          >
            <button
              id="tab-characters"
              role="tab"
              type="button"
              aria-selected={activeTab === 'characters'}
              aria-controls="tabpanel-characters"
              onClick={() => setActiveTab('characters')}
              className={cn(
                'min-h-[44px] px-4 py-2 text-sm sm:text-base font-sans font-medium border-b-2 -mb-px flex items-center gap-2 transition-colors cursor-pointer',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal rounded-t-sm',
                activeTab === 'characters'
                  ? 'border-seal text-seal font-semibold'
                  : 'border-transparent text-ink-soft hover:text-ink hover:border-line'
              )}
            >
              <Users size={16} aria-hidden="true" />
              <span>Nhân vật</span>
              <span
                className={cn(
                  'text-xs px-2 py-0.5 rounded-full font-medium',
                  activeTab === 'characters'
                    ? 'bg-seal/10 text-seal'
                    : 'bg-line/60 text-muted'
                )}
              >
                {totalCharacters}
              </span>
            </button>

            <button
              id="tab-events"
              role="tab"
              type="button"
              aria-selected={activeTab === 'events'}
              aria-controls="tabpanel-events"
              onClick={() => setActiveTab('events')}
              className={cn(
                'min-h-[44px] px-4 py-2 text-sm sm:text-base font-sans font-medium border-b-2 -mb-px flex items-center gap-2 transition-colors cursor-pointer',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal rounded-t-sm',
                activeTab === 'events'
                  ? 'border-seal text-seal font-semibold'
                  : 'border-transparent text-ink-soft hover:text-ink hover:border-line'
              )}
            >
              <Scroll size={16} aria-hidden="true" />
              <span>Sự kiện</span>
              <span
                className={cn(
                  'text-xs px-2 py-0.5 rounded-full font-medium',
                  activeTab === 'events'
                    ? 'bg-seal/10 text-seal'
                    : 'bg-line/60 text-muted'
                )}
              >
                                {totalEvents}
              </span>
            </button>

            <button
              id="tab-historyCards"
              role="tab"
              type="button"
              aria-selected={activeTab === 'historyCards'}
              aria-controls="tabpanel-historyCards"
              onClick={() => setActiveTab('historyCards')}
              className={cn(
                'min-h-[44px] px-4 py-2 text-sm sm:text-base font-sans font-medium border-b-2 -mb-px flex items-center gap-2 transition-colors cursor-pointer',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal rounded-t-sm',
                activeTab === 'historyCards'
                  ? 'border-seal text-seal font-semibold'
                  : 'border-transparent text-ink-soft hover:text-ink hover:border-line'
              )}
            >
              <Sparkles size={16} aria-hidden="true" />
              <span>Thẻ lịch sử</span>
              <span
                className={cn(
                  'text-xs px-2 py-0.5 rounded-full font-medium',
                  activeTab === 'historyCards'
                    ? 'bg-seal/10 text-seal'
                    : 'bg-line/60 text-muted'
                )}
              >
                {totalHistoryCards}
              </span>
            </button>
          </div>

          {/* Tab Panel: Nhân vật */}
          {activeTab === 'characters' && (
            <section
              id="tabpanel-characters"
              role="tabpanel"
              aria-labelledby="tab-characters"
              tabIndex={0}
              className="focus-visible:outline-none"
            >
              {characters.length === 0 ? (
                <EmptyState
                  data-testid="characters-empty"
                  icon={Users}
                  title="Chưa có nhân vật nào được mở khóa."
                  description="Hãy hoàn thành các bài học liên quan để diện kiến những danh nhân lịch sử."
                  action={{
                    label: 'Khám phá hành trình',
                    href: '/campaigns',
                  }}
                />
              ) : (
                <div
                  data-testid="characters-grid"
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
                >
                  {characters.map((char) => (
                    <CharacterCard
                      key={char.id}
                      character={char}
                      onSelect={(c) => setSelectedItem({ type: 'character', data: c })}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Tab Panel: Sự kiện */}
          {activeTab === 'events' && (
            <section
              id="tabpanel-events"
              role="tabpanel"
              aria-labelledby="tab-events"
              tabIndex={0}
              className="focus-visible:outline-none"
            >
              {events.length === 0 ? (
                <EmptyState
                  data-testid="events-empty"
                  icon={Scroll}
                  title="Chưa có sự kiện nào được mở khóa."
                  description="Hãy hoàn thành các bài học để khám phá những dấu mốc lịch sử hào hùng."
                  action={{
                    label: 'Khám phá hành trình',
                    href: '/campaigns',
                  }}
                />
              ) : (
                <div
                  data-testid="events-grid"
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
                >
                  {events.map((evt) => (
                    <EventCard
                      key={evt.id}
                      event={evt}
                      onSelect={(e) => setSelectedItem({ type: 'event', data: e })}
                    />
                  ))}
                </div>
              )}
                        </section>
          )}

          {/* Tab Panel: Thẻ lịch sử */}
          {activeTab === 'historyCards' && (
            <section
              id="tabpanel-historyCards"
              role="tabpanel"
              aria-labelledby="tab-historyCards"
              tabIndex={0}
              className="focus-visible:outline-none"
            >
              {historyCards.length === 0 ? (
                <EmptyState
                  data-testid="history-cards-empty"
                  icon={Sparkles}
                  title="Chưa có thẻ lịch sử nào."
                  description="Hãy hoàn thành các chặng học và nhận thưởng để mở rộng bộ sưu tập thẻ lịch sử."
                  action={{
                    label: 'Khám phá hành trình',
                    href: '/campaigns',
                  }}
                />
              ) : (
                <div
                  data-testid="history-cards-grid"
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
                >
                  {historyCards.map((card) => (
                    <HistoryCard
                      key={card.id}
                      card={card}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* ─── Detail Modal ─── */}
      <CollectionDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  );
}
