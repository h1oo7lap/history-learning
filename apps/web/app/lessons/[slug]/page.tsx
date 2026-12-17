import { RelatedHistoryVideos } from '@/features/videos/VideoLibrary';
import { ReadingProgress } from "@/components/lessons/ReadingProgress";
import "@/components/ui/heritage-learning.css";
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { PreviewLearningArt } from '@/components/lessons/PreviewLearningArt';
import { lessonFullArt } from '@/lib/previewLearningArt';

import {
  Clock,
  GraduationCap,
  Calendar,
  ArrowLeft,
  Lock,
  ArrowRight,
  Users,
  Bookmark,
  Info,
  ChevronRight,
  Bot,
} from 'lucide-react';
import { BlockRenderer, LegacyContent } from '@/components/content/BlockRenderer';
import { extractHeadingsFromContentJson, injectHeadingIds } from '@/lib/headings';
import { TableOfContents } from '@/components/lessons/TableOfContents';
import { LessonImage } from '@/components/lessons/LessonImage';
import { LessonProgressControl } from '@/components/lessons/LessonProgressControl';
import { Card } from '@/components/ui/Card';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDifficulty, formatGrade } from '@/lib/format';
import type { PublicLessonDetail } from '@/features/lessons/api';

// ─── Data fetching (Server Component) ──────────────────────────

async function fetchLesson(
  slug: string,
  token?: string,
  nodeId?: string,
): Promise<{ data: PublicLessonDetail | null; restricted?: boolean; locked?: boolean; message?: string }> {
  try {
    const baseUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';
    const res = await fetch(`${baseUrl}/api/${nodeId ? `campaigns/nodes/${encodeURIComponent(nodeId)}/lesson` : `lessons/${encodeURIComponent(slug)}`}`, {
      headers: token ? { Cookie: `access_token=${token}`, Authorization: `Bearer ${token}` } : {},
      cache: 'no-store',
    });
    if (res.status === 403) {
      const body = await res.json().catch(() => null);
      const isLocked = body?.error?.code === 'LESSON_LOCKED' || body?.code === 'LESSON_LOCKED';
      return {
        data: null,
        restricted: true,
        locked: isLocked,
        message: body?.error?.message || body?.message || 'Bài học này thuộc lớp cao hơn lớp của bạn',
      };
    }
    if (res.status === 404) return { data: null };
    if (!res.ok) throw new Error(`Failed to fetch lesson: ${res.status}`);
    const body = await res.json();
    return { data: body.success && (!nodeId || body.data?.slug === slug) ? (body.data as PublicLessonDetail) : null };
  } catch {
    return { data: null };
  }
}

// ─── Metadata ──────────────────────────────────────────────────

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ campaignNodeId?: string; campaignId?: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { campaignNodeId } = await searchParams;
  const cookieStore = await cookies();
  const token = cookieStore.get('access_token')?.value;
  const { data: lesson } = await fetchLesson(slug, token, campaignNodeId);
  if (!lesson) return { title: 'Bài học Lịch sử' };

  return {
    title: lesson.title,
    description: lesson.summary ?? undefined,
    openGraph: lesson.thumbnail
      ? {
          images: [{ url: lesson.thumbnail }],
          title: lesson.title,
          description: lesson.summary ?? undefined,
        }
      : undefined,
  };
}

// ─── Helpers ───────────────────────────────────────────────────

const difficultyBadgeVariant: Record<string, BadgeVariant> = {
  EASY: 'success',
  MEDIUM: 'warning',
  HARD: 'danger',
};

// ─── Page component ─────────────────────────────────────────────

export default async function LessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ campaignNodeId?: string; campaignId?: string }>;
}) {
  const { slug } = await params;
  const { campaignNodeId, campaignId } = await searchParams;
  const campaignBack = typeof campaignId === 'string' && typeof campaignNodeId === 'string' && /^[a-zA-Z0-9_-]+$/.test(campaignId) && /^[a-zA-Z0-9_-]+$/.test(campaignNodeId) ? `/campaigns/${encodeURIComponent(campaignId)}?stage=${encodeURIComponent(campaignNodeId)}#stage-${encodeURIComponent(campaignNodeId)}` : null;
  const cookieStore = await cookies();
  const token = cookieStore.get('access_token')?.value;

  const { data: lesson, restricted, locked, message } = await fetchLesson(slug, token, campaignNodeId);

  if (restricted) {
    if (!token) {
      redirect(`/login?from=/lessons/${slug}`);
    }
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 sm:py-24 text-center space-y-6">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-seal/10 text-seal border border-seal/20">
          <Lock size={28} aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
            {message || 'Bài học này thuộc lớp cao hơn lớp của bạn'}
          </h1>
          <p className="text-muted text-sm sm:text-base max-w-md mx-auto">
            {locked
              ? 'Hãy hoàn thành bài học trước và đạt bài quiz liên quan (nếu có) để mở khóa bài học này.'
              : 'Nội dung bài học này nằm ngoài phạm vi khối lớp hiện tại của bạn. Bạn có thể quay lại danh sách để tiếp tục các bài học trong chương trình của mình.'}
          </p>
        </div>
        <div className="pt-2">
          <Link href="/lessons">
            <Button variant="primary" size="md">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Quay lại danh sách bài học</span>
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!lesson) {
    notFound();
  }

  const difficultyVariant = difficultyBadgeVariant[lesson.difficulty] ?? 'default';
  const difficultyLabel = formatDifficulty(lesson.difficulty);

  const topics = lesson.topics?.map((t) => t.topic) ?? [];
  const periods = lesson.periods?.map((p) => p.period) ?? [];
  const grade = lesson.grade ?? lesson.grades?.[0]?.grade;

  // Extract headings for Table of Contents
  const { headings, processedHtml } = lesson.contentJson
    ? { headings: extractHeadingsFromContentJson(lesson.contentJson), processedHtml: '' }
    : injectHeadingIds(lesson.content ?? '');

  const gradeLabel = grade ? formatGrade(grade) : null;

  return (
    <div className="w-full min-w-0 max-w-6xl mx-auto [overflow-wrap:anywhere] px-4 sm:px-6 py-6 md:py-10 space-y-8">
      {campaignBack && <Link href={campaignBack} className="ui14-back"><ArrowLeft size={16}/> Quay lại chiến dịch</Link>}
      {/* ─── Breadcrumb ─── */}
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex items-center flex-wrap gap-1.5">
          <li className="min-w-0 max-w-full">
            <Link
              href="/"
              className="text-muted hover:text-seal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal rounded-sm"
            >
              Trang chủ
            </Link>
          </li>
          <li aria-hidden="true" className="text-muted/60">
            <ChevronRight size={14} />
          </li>
          <li className="min-w-0 max-w-full">
            <Link
              href="/lessons"
              className="text-muted hover:text-seal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal rounded-sm"
            >
              Bài học
            </Link>
          </li>
          {grade && gradeLabel && (
            <>
              <li aria-hidden="true" className="text-muted/60">
                <ChevronRight size={14} />
              </li>
              <li className="min-w-0 max-w-full">
                <Link
                  href={`/lessons?grade=${grade.id}`}
                  className="text-muted hover:text-seal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal rounded-sm"
                >
                  {gradeLabel}
                </Link>
              </li>
            </>
          )}
          <li aria-hidden="true" className="text-muted/60">
            <ChevronRight size={14} />
          </li>
          <li
            aria-current="page"
            className="text-ink font-medium truncate max-w-[200px] sm:max-w-xs md:max-w-sm"
            title={lesson.title}
          >
            {lesson.title}
          </li>
        </ol>
      </nav>

      {/* ─── Two-column layout: Reading Column + Sidebar ─── */}
      <div className="flex min-w-0 flex-col lg:flex-row items-start justify-center gap-10 lg:gap-12">
        {/* ─── Main reading column (max-w-[68ch]) ─── */}
        <main id="lesson-content" className="w-full max-w-[68ch] mx-auto lg:mx-0 flex-1 min-w-0">
          {/* Header */}
          <header className="hl-reading-header mb-8 space-y-4 rounded-[24px] border border-[#d9c7a6] bg-[#fffdf8] p-5 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-widest text-[#916a35]">Nhật ký khám phá · Bài học lịch sử</p>
            {/* Meta badges row */}
            <div className="flex items-center flex-wrap gap-2.5 sm:gap-3 text-xs sm:text-sm text-muted">
              {lesson.displayOrder > 0 && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-seal/10 text-seal">
                  Bài {lesson.displayOrder}
                </span>
              )}

              <Badge variant={difficultyVariant}>{difficultyLabel}</Badge>

              <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-medium">
                <Clock size={15} className="text-muted/80 shrink-0" aria-hidden="true" />
                <span>{lesson.estimatedTime} phút đọc</span>
              </span>

              {grade && gradeLabel && (
                <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
                  <GraduationCap size={16} className="text-muted/80 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{gradeLabel}</span>
                </span>
              )}

              {periods.length > 0 && (
                <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
                  <Calendar size={15} className="text-muted/80 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{periods.map((p) => p.name).join(', ')}</span>
                </span>
              )}
            </div>

            {/* Title */}
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-[40px] font-bold text-ink leading-[1.25] tracking-tight">
              {lesson.title}
            </h1>

            {/* Summary */}
            {lesson.summary && (
              <p className="text-base sm:text-lg leading-relaxed text-ink-soft font-serif italic border-l-2 border-bronze/60 pl-4 py-1">
                {lesson.summary}
              </p>
            )}

            {/* Cover image (fixed aspect ratio, fallback placeholder, LCP priority) */}
            {['van-lang-au-lac-lop-4', 'van-minh-van-lang-au-lac-lop-10', 'thoi-dai-cac-vua-hung-dung-nuoc'].includes(lesson.slug) && <figure className="mb-4 overflow-hidden rounded-xl border border-line"><img src="/history/commons/long-doi-son.jpg" alt="Trống đồng Long Đọi Sơn" className="w-full max-h-80 object-contain bg-paper" loading="lazy" /><figcaption className="p-3 text-xs">Trống đồng Long Đọi Sơn · Gary Todd · CC0 · <a href="https://commons.wikimedia.org/wiki/File:Long_Doi_Son_Bronze_Drum_a.jpg" target="_blank" rel="noreferrer" className="underline">Nguồn ảnh</a></figcaption></figure>}
            {lessonFullArt[lesson.slug] ? <PreviewLearningArt key={lesson.slug} src={lessonFullArt[lesson.slug]!} className="h-72 rounded-xl sm:h-96" /> : lesson.thumbnail && (
              <div className="pt-2">
                <LessonImage src={lesson.thumbnail} alt={lesson.title} />
              </div>
            )}
          </header>

          {/* Mobile Table of Contents (collapsible drawer, hidden on desktop) */}
          <TableOfContents headings={headings} className="lg:hidden" />

          {/* ─── Article content ─── */}
          <ReadingProgress />
          <article className="prose-history hl-article">
            {lesson.contentJson ? (
              <BlockRenderer contentJson={lesson.contentJson} />
            ) : (
              <LegacyContent html={processedHtml} />
            )}
          </article>

          {/* ─── End of lesson actions ─── */}
          <RelatedHistoryVideos lessonId={lesson.id} lessonSlug={lesson.slug} />

          <footer className="border-t border-line mt-12 pt-8 flex items-center justify-between flex-wrap gap-4">
            <Link
              href={campaignBack ?? "/lessons"}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal rounded-md"
            >
              <Button variant="secondary" size="md">
                <ArrowLeft size={16} aria-hidden="true" />
                <span>{campaignBack ? "Quay lại chặng hiện tại" : "Quay lại danh sách bài học"}</span>
              </Button>
            </Link>
            <div className="flex items-center gap-3 flex-wrap">
              <Link
                href={`/chat?${new URLSearchParams({ lessonId: lesson.id, lessonSlug: slug, lessonTitle: lesson.title, ...(campaignBack && campaignId && campaignNodeId ? { campaignId, campaignNodeId } : {}) }).toString()}`}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal rounded-md"
              >
                <Button variant="secondary" size="md">
                  <Bot size={16} aria-hidden="true" />
                  <span>Hỏi về bài này</span>
                </Button>
              </Link>
              <LessonProgressControl
                key={`${lesson.id}:${campaignNodeId ?? 'normal'}:${lesson.revisionId ?? 'current'}`}
                lessonId={lesson.id}
                revisionCompleted={lesson.revisionCompleted}
                quiz={lesson.quiz}
                gradeId={lesson.gradeId ?? grade?.id}
                nextLesson={lesson.nextLesson}
              />
              {!token && lesson.nextLesson && (
                <Link href={`/lessons/${lesson.nextLesson.slug}`}>
                  <Button variant="primary" size="md" className="gap-2" title={lesson.nextLesson.title}>
                    <span>Bài tiếp theo</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Button>
                </Link>
              )}
            </div>
          </footer>
        </main>

        {/* ─── Sidebar column (desktop sticky, mobile complementary cards) ─── */}
        <aside
          aria-label="Thông tin bài học bổ sung"
          className="w-full min-w-0 max-w-full lg:w-72 xl:w-80 shrink-0 space-y-6 lg:sticky lg:top-24"
        >
          {/* Desktop Table of Contents (sticky, hidden on mobile) */}
          <TableOfContents headings={headings} className="hidden lg:block" />

          {/* Lesson Information Card */}
          <Card className="min-w-0 p-5 shadow-card">
            <div className="flex items-center gap-2 pb-3 mb-3 border-b border-line text-sm font-semibold text-ink">
              <Info size={18} className="text-seal shrink-0" aria-hidden="true" />
              <span>Thông tin bài học</span>
            </div>

            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Độ khó</dt>
                <dd>
                  <Badge variant={difficultyVariant}>{difficultyLabel}</Badge>
                </dd>
              </div>

              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Thời gian đọc</dt>
                <dd className="font-medium text-ink">{lesson.estimatedTime} phút</dd>
              </div>

              {grade && gradeLabel && (
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <dt className="text-muted shrink-0">Lớp học</dt>
                  <dd className="min-w-0 font-medium text-ink text-right [overflow-wrap:anywhere]">{gradeLabel}</dd>
                </div>
              )}

              {periods.length > 0 && (
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <dt className="text-muted shrink-0">Giai đoạn</dt>
                  <dd className="min-w-0 font-medium text-ink text-right [overflow-wrap:anywhere]">
                    {periods.map((p) => p.name).join(', ')}
                  </dd>
                </div>
              )}

              {topics.length > 0 && (
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <dt className="text-muted shrink-0">Chủ đề</dt>
                  <dd className="min-w-0 font-medium text-ink text-right [overflow-wrap:anywhere]">
                    {topics.map((t) => t.name).join(', ')}
                  </dd>
                </div>
              )}
            </dl>
          </Card>

          {/* Related Characters Card (only displayed when data exists) */}
          {lesson.characters && lesson.characters.length > 0 && (
            <Card className="min-w-0 p-5 shadow-card">
              <div className="flex items-center gap-2 pb-3 mb-3 border-b border-line text-sm font-semibold text-ink">
                <Users size={18} className="text-seal shrink-0" aria-hidden="true" />
                <span>Nhân vật lịch sử</span>
              </div>

              <div className="space-y-2.5">
                {lesson.characters.map(({ character, role }) => (
                  <div
                    key={character.id}
                    className="p-3 rounded-md border border-line bg-card/60 transition-colors"
                  >
                    <div className="font-medium text-sm text-ink">{character.name}</div>
                    {role && (
                      <div className="text-xs text-muted mt-1 leading-snug">{role}</div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Related Events Card (only displayed when data exists) */}
          {lesson.events && lesson.events.length > 0 && (
            <Card className="min-w-0 p-5 shadow-card">
              <div className="flex items-center gap-2 pb-3 mb-3 border-b border-line text-sm font-semibold text-ink">
                <Bookmark size={18} className="text-seal shrink-0" aria-hidden="true" />
                <span>Sự kiện liên quan</span>
              </div>

              <ul className="space-y-2 text-sm">
                {lesson.events.map(({ event }) => (
                  <li
                    key={event.id}
                    className="p-3 rounded-md border border-line bg-card/60 font-medium text-ink leading-snug"
                  >
                    {event.name}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
