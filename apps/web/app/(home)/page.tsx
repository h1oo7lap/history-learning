import { BannerParticles } from '@/components/ui/BannerParticles';
import { HistoryMotion, LivingGallery, HistoricalTimeline, HistoryBackdrop } from '@/components/home/HistoryMotion';
import { officialEducationLevels } from '@/lib/curriculum';
import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import {
  GraduationCap,
  BookOpen,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/ErrorState';
import { LessonCard } from '@/components/lessons/LessonCard';
import { optimizeCloudinaryUrl } from '@/lib/format';
import type { PublicLessonSummary } from '@/features/lessons/api';

export const metadata: Metadata = {
  title: 'Sử Việt - Nền tảng học lịch sử Việt Nam',
  description:
    'Học lịch sử Việt Nam qua các bài học đa phương tiện, niên biểu các thời kỳ và hệ thống câu hỏi củng cố dành cho học sinh từ lớp 4 đến lớp 12.',
};

// ─── Data Types ─────────────────────────────────────────────────

interface GradeItem {
  id: string;
  name: string;
  code: string;
  displayOrder: number;
}

interface EducationLevelItem {
  id: string;
  name: string;
  code: string;
  displayOrder: number;
  grades: GradeItem[];
}

interface PeriodItem {
  id: string;
  name: string;
  slug: string;
  startYear: number | null;
  endYear: number | null;
  displayOrder: number;
}

// ─── Helpers ───────────────────────────────────────────────────

// Keep test fixtures available to E2E and admin; only curate the public homepage.
// ─── Data Fetching ──────────────────────────────────────────────

interface HomeData {
  educationLevels: EducationLevelItem[];
  latestLessons: PublicLessonSummary[];
  periods: PeriodItem[];
  error: boolean;
}

async function fetchHomeData(simulateError: boolean): Promise<HomeData> {
  if (simulateError) {
    return { educationLevels: [], latestLessons: [], periods: [], error: true };
  }

  const baseUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';

  try {
    const [levelsRes, lessonsRes, periodsRes] = await Promise.all([
      fetch(`${baseUrl}/api/education-levels`, { cache: 'no-store' }),
      fetch(`${baseUrl}/api/lessons?pageSize=6&isFeatured=true`, { cache: 'no-store' }),
      fetch(`${baseUrl}/api/periods`, { cache: 'no-store' }),
    ]);

    if (!levelsRes.ok && !lessonsRes.ok) {
      return { educationLevels: [], latestLessons: [], periods: [], error: true };
    }

    const levelsBody = levelsRes.ok ? await levelsRes.json() : null;
    const lessonsBody = lessonsRes.ok ? await lessonsRes.json() : null;
    const periodsBody = periodsRes.ok ? await periodsRes.json() : null;

    return {
      educationLevels: levelsBody?.success && Array.isArray(levelsBody.data) ? officialEducationLevels(levelsBody.data) : [],
      latestLessons: lessonsBody?.success && lessonsBody.data?.items ? lessonsBody.data.items : [],
      periods: periodsBody?.success && periodsBody.data?.items ? periodsBody.data.items : [],
      error: false,
    };
  } catch {
    return { educationLevels: [], latestLessons: [], periods: [], error: true };
  }
}

// ─── Page Component ─────────────────────────────────────────────

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const cookieStore = await cookies();
  const isAuthenticated = cookieStore.has('access_token');

  const sp = await searchParams;
  // Chỉ kích hoạt giả lập lỗi trong môi trường phát triển (không kích hoạt trong production)
  const isDev = process.env.NODE_ENV !== 'production';
  const simulateError = isDev && sp.simulate_error === '1';

  const { educationLevels, latestLessons, error } = await fetchHomeData(simulateError);

  return (
    <div className="min-h-screen flex flex-col bg-paper living-page">
      {/* ─── Navbar dùng chung ─── */}
      <HistoryBackdrop />
      <Navbar />

      {/* ─── Nội dung chính ─── */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 md:py-16 space-y-16 sm:space-y-20 history-immersive">
        <HistoryMotion />
        {/* Trường hợp API lỗi */}
        {error ? (
          <div className="py-12">
            <ErrorState
              title="Không thể tải nội dung trang chủ"
              description="Hệ thống không thể kết nối tới máy chủ dữ liệu vào lúc này. Vui lòng thử lại sau ít phút."
              retryHref="/"
              retryLabel="Tải lại trang"
            />
          </div>
        ) : (
          <>
            <section aria-labelledby="hero-title" className="history-cinematic relative isolate overflow-hidden rounded-2xl bg-[#193c35] text-[#fff8e8] shadow-xl">
              <div className="absolute inset-0 -z-10 history-drum opacity-90 bg-[url('/history/backgrounds/hinh-nen-powerpoint-lich-su-13-61ced83d7b66-full.webp')] bg-cover bg-center" aria-hidden="true" />
              <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#102d27] via-[#193c35]/45 to-[#193c35]/15" aria-hidden="true" />
              <div className="history-spotlight" aria-hidden="true" />
              <BannerParticles />
              <div className="grid lg:grid-cols-5 gap-8 p-6 sm:p-12 lg:p-16 items-center min-h-[480px]">
                <div className="lg:col-span-3 history-hero-copy space-y-6">
                  <p className="text-sm sm:text-base font-bold tracking-widest uppercase text-[#C5A059]">SỬ VIỆT · KHÁM PHÁ LỊCH SỬ</p>
                  <h1 id="hero-title" className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight">Dòng chảy thời gian –<br/>Dòng chảy tri thức</h1>
                  <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[#f5ebd8]">Khám phá lịch sử qua những hành trình sống động, thử thách tương tác và kho tàng tri thức. Sử Việt đưa quá khứ đến gần hơn với thế hệ hôm nay, biến mỗi bài học thành một chuyến phiêu lưu xuyên thời gian.</p>
                  <div className="flex flex-wrap gap-3">
                    <Link href={isAuthenticated ? '/campaigns' : '/register'} className="inline-flex items-center gap-2 rounded-lg bg-[#e6c480] px-5 py-3 font-semibold text-[#193c35] hover:bg-[#f5db9e] focus-visible:ring-2 focus-visible:ring-white">Bắt đầu học <ArrowRight size={18}/></Link>
                    <Link href={isAuthenticated ? '/lessons' : '/login?from=/lessons'} className="rounded-lg border border-[#e6c480] px-5 py-3 font-semibold hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white">Xem bài học</Link>
                  </div>
                </div>
                <LivingGallery />
              </div>
              <p className="px-6 pb-4 text-xs text-[#f5ebd8]">Họa tiết và tranh minh họa lịch sử · Bản thử nội bộ</p>
            </section>
            <section aria-labelledby="explore-title" className="space-y-5">
              <h2 id="explore-title" className="font-serif text-3xl font-bold text-ink">Chọn cách khám phá của bạn</h2>
              <div className="history-explore grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {title:'Hành trình lịch sử',desc:'Học theo từng chặng và mở khóa thử thách.',href:'/campaigns',Icon:GraduationCap,art:'card-candidates/ngo-quyen-21322268cd6e-thumb.webp'},
                  {title:'Thư viện bài học',desc:'Tìm hiểu kiến thức theo khối lớp.',href:'/lessons',Icon:BookOpen,art:'illustrations/chieu-doi-do-64c66ba6c971-thumb.webp'},
                  {title:'Bộ sưu tập',desc:'Khám phá những thẻ lịch sử đã nhận.',href:'/collection',Icon:Layers,art:'card-candidates/tran-hung-dao-8a69ce2bfea2-thumb.webp'},
                  {title:'Trợ lý AI',desc:'Đặt câu hỏi về nội dung lịch sử.',href:'/chat',Icon:BookOpen,art:'illustrations/trong-dong-dong-son-e14cde393a62-thumb.webp'},
                ].map(({title,desc,href,Icon,art})=>(<Link key={href} href={isAuthenticated ? href : `/login?from=${encodeURIComponent(href)}`} className="history-feature group rounded-xl border border-line bg-card p-5 shadow-card transition-colors hover:border-bronze focus-visible:ring-2 focus-visible:ring-seal"><div className="history-feature-image" aria-hidden="true"><img src={`/history/${art}`} alt="" loading="lazy" /></div><Icon className="text-seal mb-4" size={26}/><h3 className="font-serif font-bold text-lg text-ink">{title}</h3><p className="mt-2 text-sm text-muted">{desc}</p><ArrowRight className="mt-4 text-seal" size={18}/></Link>))}
              </div>
            </section>

            {/* ─── 2. Chọn lớp của bạn: Lớp 4-12 nhóm theo cấp học, link /lessons?grade=<id> ─── */}
            {educationLevels.length > 0 && (
              <section aria-labelledby="grade-selection-title" className="space-y-6">
                <div>
                  <div className="h-[5px] w-16 border-y border-bronze" aria-hidden="true" />
                  <p className="mt-3 text-sm font-semibold uppercase tracking-wide text-bronze-ink">
                    Chương trình giáo dục
                  </p>
                  <h2
                    id="grade-selection-title"
                    className="mt-1 font-serif text-2xl md:text-[28px] text-ink"
                  >
                    Chọn lớp của bạn
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {educationLevels.map((level) => (
                    <Card key={level.id} className="min-w-0 p-5 shadow-card flex flex-col justify-between">
                      <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-2 pb-3 mb-4 border-b border-line">
                          <GraduationCap size={20} className="text-seal shrink-0" aria-hidden="true" />
                          <h3 className="min-w-0 [overflow-wrap:anywhere] font-serif text-lg font-bold text-ink">{level.name}</h3>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          {level.grades.map((grade) => (
                            <Link
                              key={grade.id}
                              href={
                                isAuthenticated
                                  ? `/lessons?grade=${grade.id}`
                                  : `/login?from=${encodeURIComponent(`/lessons?grade=${grade.id}`)}`
                              }
                              className="min-w-0 p-3 text-center rounded-md border border-line bg-paper/60 hover:bg-card hover:border-bronze/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal"
                              title={`Xem bài học ${grade.name}`}
                            >
                              <span className="block [overflow-wrap:anywhere] font-medium text-sm text-ink">{grade.name}</span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>

                <p className="text-xs text-muted">
                  Khám phá nội dung lịch sử theo khối lớp từ lớp 4 đến lớp 12.
                </p>
              </section>
            )}

            <section aria-labelledby="periods-title" className="space-y-6">
              <h2 id="periods-title" className="font-serif text-3xl font-bold text-ink">Dòng chảy lịch sử Việt Nam</h2>
              <HistoricalTimeline />
            </section>
            {/* ─── 4. Bài học mới: Chỉ hiển thị khi đã đăng nhập (ẩn khi chưa đăng nhập) ─── */}
            {isAuthenticated && latestLessons.length > 0 && (
              <section aria-labelledby="latest-lessons-title" className="space-y-6">
                <div className="flex items-end justify-between flex-wrap gap-4">
                  <div>
                    <div className="h-[5px] w-16 border-y border-bronze" aria-hidden="true" />
                    <p className="mt-3 text-sm font-semibold uppercase tracking-wide text-bronze-ink">
                      Khám phá tư liệu
                    </p>
                    <h2
                      id="latest-lessons-title"
                      className="mt-1 font-serif text-2xl md:text-[28px] text-ink"
                    >
                      Bài học mới nhất
                    </h2>
                  </div>

                  <Link
                    href="/lessons"
                    className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal rounded-sm"
                  >
                    <Button variant="ghost" size="sm" className="text-seal hover:text-seal-dark gap-1.5">
                      <span>Xem tất cả bài học</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </Button>
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {latestLessons.map((lesson) => (
                    <LessonCard key={lesson.id} lesson={lesson} />
                  ))}
                </div>
              </section>
            )}

            {/* ─── 5. Giới thiệu các tính năng THẬT học sinh dùng được hôm nay ─── */}
            <section aria-labelledby="features-title" className="space-y-6">
              <div>
                <div className="h-[5px] w-16 border-y border-bronze" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold uppercase tracking-wide text-bronze-ink">
                  Phương pháp học tập
                </p>
                <h2 id="features-title" className="mt-1 font-serif text-2xl md:text-[28px] text-ink">
                  Nội dung học lịch sử trọng tâm
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="p-6 shadow-card space-y-3">
                  <div className="w-10 h-10 rounded-md bg-seal/10 text-seal flex items-center justify-center">
                    <BookOpen size={22} aria-hidden="true" />
                  </div>
                  <h3 className="font-serif text-lg font-bold text-ink">Bài học lịch sử</h3>
                  <p className="text-sm text-muted leading-relaxed">
                    Nội dung bài đọc được biên soạn cẩn trọng bám sát SGK, tích hợp tranh ảnh tư liệu, lược đồ lịch
                    sử, âm thanh và video tài liệu trực quan giúp việc học lịch sử trở nên sinh động và sâu sắc.
                  </p>
                </Card>

                <Card className="p-6 shadow-card space-y-3">
                  <div className="w-10 h-10 rounded-md bg-bronze/10 text-bronze-ink flex items-center justify-center">
                    <Layers size={22} aria-hidden="true" />
                  </div>
                  <h3 className="font-serif text-lg font-bold text-ink">Phân loại theo khối lớp & độ khó</h3>
                  <p className="text-sm text-muted leading-relaxed">
                    Hệ thống bài học được phân chia rõ ràng theo từng khối lớp từ lớp 4 đến lớp 12 cùng các cấp độ
                    cơ bản, trung bình và nâng cao, giúp học sinh nhanh chóng tra cứu và học đúng trọng tâm.
                  </p>
                </Card>
              </div>
            </section>

            {/* ─── 6. Lời mời hành động cuối trang ─── */}
            <section className="rounded-lg border border-line bg-card p-8 sm:p-12 text-center shadow-card space-y-4">
              <div className="h-[5px] w-16 border-y border-bronze mx-auto" aria-hidden="true" />
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
                Sẵn sàng khám phá lịch sử nước nhà?
              </h2>
              <p className="text-sm sm:text-base text-muted max-w-lg mx-auto leading-relaxed">
                Bắt đầu hành trình tìm hiểu những trang sử vẻ vang của dân tộc Việt Nam qua từng bài học
                chọn lọc ngay hôm nay.
              </p>
              <div className="pt-2 flex items-center justify-center gap-3 flex-wrap">
                <Link
                  href={isAuthenticated ? '/campaigns' : '/register'}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal rounded-md"
                >
                  <Button variant="primary" size="lg" className="gap-2">
                    <span>Bắt đầu học ngay</span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </Button>
                </Link>
                <Link
                  href={isAuthenticated ? '/lessons' : '/login?from=/lessons'}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-seal rounded-md"
                >
                  <Button variant="secondary" size="lg">
                    <span>Xem toàn bộ bài học</span>
                  </Button>
                </Link>
              </div>
            </section>
          </>
        )}
      </main>

      {/* ─── Footer dùng chung ─── */}
      <Footer />
    </div>
  );
}
