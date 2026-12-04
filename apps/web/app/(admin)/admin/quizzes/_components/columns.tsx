import { statusColumn, dateColumn } from '@/components/admin-crud';
import type { ColumnDef } from '@/components/admin-crud';
import type { AdminQuiz } from '@/features/admin/api';

export const quizTitleColumn: ColumnDef<AdminQuiz> = {
  key: 'title',
  header: 'Bài Quiz',
  maxWidth: 300,
  render: (item) => {
    const sortedLessons = [...(item.lessons ?? [])].sort(
      (a, b) => (a.lesson.displayOrder ?? 0) - (b.lesson.displayOrder ?? 0),
    );
    const primaryOrder = sortedLessons[0]?.lesson.displayOrder;

    return (
      <div style={{ maxWidth: 300, minWidth: 0 }}>
        <div
          title={item.title}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontWeight: 600,
            color: 'var(--foreground)',
            minWidth: 0,
          }}
        >
          {primaryOrder && primaryOrder > 0 ? (
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 600,
                padding: '0.1rem 0.4rem',
                borderRadius: 4,
                background: 'var(--surface-2)',
                color: 'var(--brand-600, var(--foreground))',
                flexShrink: 0,
              }}
            >
              {sortedLessons.length === 1 ? `Bài ${primaryOrder}` : `Bài ${primaryOrder}+`}
            </span>
          ) : (
            sortedLessons.length === 0 && (
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '0.1rem 0.4rem',
                  borderRadius: 4,
                  background: 'var(--surface-2)',
                  color: 'var(--muted)',
                  flexShrink: 0,
                }}
              >
                Luyện đề
              </span>
            )
          )}
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {item.title}
          </span>
        </div>
        {item.description && (
          <div
            title={item.description}
            style={{
              fontSize: '0.78rem',
              color: 'var(--muted)',
              marginTop: '0.15rem',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {item.description}
          </div>
        )}
      </div>
    );
  },
};

export const quizLessonColumn: ColumnDef<AdminQuiz> = {
  key: 'gradeId',
  header: 'Khối lớp & Bài học',
  maxWidth: 260,
  render: (item) => {
    const gradeName = item.grade?.name ?? '—';
    const sortedLessons = [...(item.lessons ?? [])].sort(
      (a, b) => (a.lesson.displayOrder ?? 0) - (b.lesson.displayOrder ?? 0),
    );
    const lessonCount = sortedLessons.length;
    const formatWithOrder = (l: { title: string; displayOrder?: number }) =>
      l.displayOrder && l.displayOrder > 0 ? `Bài ${l.displayOrder}: ${l.title}` : l.title;
    const lessonTitles = sortedLessons.map((l) => formatWithOrder(l.lesson)).join(', ');

    return (
      <div
        title={lessonTitles || `${gradeName} (Đề luyện thi độc lập)`}
        style={{
          fontSize: '0.85rem',
          maxWidth: 260,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        <div style={{ fontWeight: 600, color: 'var(--foreground)' }}>
          🎓 {gradeName}
        </div>
        <div
          style={{
            fontSize: '0.78rem',
            color: 'var(--muted)',
            marginTop: '0.15rem',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {lessonCount === 0 ? (
            <span>📝 Đề luyện thi (Tự do)</span>
          ) : lessonCount === 1 ? (
            <span>📖 {formatWithOrder(sortedLessons[0].lesson)}</span>
          ) : (
            <span>
              📖{' '}
              {sortedLessons
                .map((l) =>
                  l.lesson.displayOrder && l.lesson.displayOrder > 0
                    ? `Bài ${l.lesson.displayOrder}`
                    : l.lesson.title,
                )
                .join(', ')}
            </span>
          )}
        </div>
      </div>
    );
  },
};

export const quizQuestionsColumn: ColumnDef<AdminQuiz> = {
  key: 'passScore',
  header: 'Câu hỏi / Điểm đạt',
  nowrap: true,
  render: (item) => {
    const qCount = item._count?.questions ?? item.questions?.length ?? 0;
    return (
      <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
        <div style={{ fontWeight: 600, color: 'var(--foreground)' }}>
          {qCount} câu hỏi
        </div>
        <div>Yêu cầu đạt: {item.passScore}%</div>
      </div>
    );
  },
};

export const quizTimeColumn: ColumnDef<AdminQuiz> = {
  key: 'timeLimit',
  header: 'Thời gian',
  nowrap: true,
  render: (item) => {
    if (!item.timeLimit) {
      return <span style={{ color: 'var(--muted)', fontSize: '0.82rem' }}>Không giới hạn</span>;
    }
    const mins = Math.floor(item.timeLimit / 60);
    const secs = item.timeLimit % 60;
    return (
      <span style={{ fontSize: '0.82rem', color: 'var(--foreground)' }}>
        ⏱ {mins > 0 ? `${mins} phút` : ''} {secs > 0 ? `${secs}s` : ''}
      </span>
    );
  },
};

export const quizColumns: ColumnDef<AdminQuiz>[] = [
  quizTitleColumn,
  quizLessonColumn,
  quizQuestionsColumn,
  quizTimeColumn,
  statusColumn<AdminQuiz>(),
  dateColumn<AdminQuiz>(),
];
