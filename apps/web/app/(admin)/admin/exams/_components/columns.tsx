import { statusColumn, dateColumn } from '@/components/admin-crud';
import type { ColumnDef } from '@/components/admin-crud';
import type { AdminExam } from '@/features/admin/api';

export const examTitleColumn: ColumnDef<AdminExam> = {
  key: 'title',
  header: 'Đề luyện thi',
  maxWidth: 320,
  render: (item) => (
    <div style={{ maxWidth: 320, minWidth: 0 }}>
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
  ),
};

export const examGradeColumn: ColumnDef<AdminExam> = {
  key: 'gradeId',
  header: 'Khối lớp',
  nowrap: true,
  render: (item) => {
    const gradeName = item.grade?.name ?? '—';
    return (
      <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--foreground)' }}>
        🎓 {gradeName}
      </div>
    );
  },
};

export const examQuestionsColumn: ColumnDef<AdminExam> = {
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

export const examTimeColumn: ColumnDef<AdminExam> = {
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

export const examColumns: ColumnDef<AdminExam>[] = [
  examTitleColumn,
  examGradeColumn,
  examQuestionsColumn,
  examTimeColumn,
  statusColumn<AdminExam>(),
  dateColumn<AdminExam>(),
];
