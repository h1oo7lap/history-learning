import * as fs from 'fs';
import * as path from 'path';
import type { LessonJsonData } from './lessons.js';
import type { QuizJsonData } from './quiz-utils.js';
import {
  GRADE_CODE_TO_LABEL,
  GRADE_ORDER,
  type GradeCode,
  collectSeedJsonFiles,
  readSeedJson,
} from './seed-utils.js';

interface LessonEntry {
  gradeCode: GradeCode;
  displayOrder: number;
  chapter: string;
  slug: string;
  title: string;
  difficulty: string;
  estimatedTime: number;
  status: string;
  isFeatured: boolean;
  relativePath: string;
}

interface LessonQuizEntry {
  lessonSlug: string;
  gradeCode: GradeCode | null;
  title: string;
  questionCount: number;
  status: string;
  relativePath: string;
}

interface ExamEntry {
  gradeCode: GradeCode | null;
  title: string;
  questionCount: number;
  timeLimit: number | null;
  passScore: number;
  status: string;
  relativePath: string;
}

function main() {
  const seedDir = __dirname;
  const lessonsDir = path.join(seedDir, 'lessons');
  const quizzesDir = path.join(seedDir, 'quizzes');
  const examsDir = path.join(seedDir, 'exams');
  const taxonomyDir = path.join(seedDir, 'taxonomy');

  const topicCount = collectSeedJsonFiles(path.join(taxonomyDir, 'topics')).length;
  const periodCount = collectSeedJsonFiles(path.join(taxonomyDir, 'periods')).length;
  const characterCount = collectSeedJsonFiles(path.join(taxonomyDir, 'characters')).length;
  const eventCount = collectSeedJsonFiles(path.join(taxonomyDir, 'events')).length;

  const lessons: LessonEntry[] = collectSeedJsonFiles(lessonsDir).map((file) => {
    const data = readSeedJson<LessonJsonData>(file);
    const gradeCode = (data.grade ||
      data.grades?.[0] ||
      file.folderGradeCode ||
      'GRADE_4') as GradeCode;

    return {
      gradeCode,
      displayOrder: data.displayOrder ?? 0,
      chapter: data.chapter?.trim() || 'Chung',
      slug: data.slug ?? file.fileSlug,
      title: data.title ?? '(Chưa có tiêu đề)',
      difficulty: data.difficulty ?? 'EASY',
      estimatedTime: data.estimatedTime ?? 0,
      status: data.status ?? 'DRAFT',
      isFeatured: Boolean(data.isFeatured),
      relativePath: `lessons/${file.relativePath}`,
    };
  });

  const lessonQuizzes = new Map<string, LessonQuizEntry>();
  for (const file of collectSeedJsonFiles(quizzesDir)) {
    const data = readSeedJson<QuizJsonData>(file);
    lessonQuizzes.set(file.fileSlug, {
      lessonSlug: file.fileSlug,
      gradeCode: file.folderGradeCode,
      title: data.title ?? '(Chưa có tiêu đề)',
      questionCount: Array.isArray(data.questions) ? data.questions.length : 0,
      status: data.status ?? 'PUBLISHED',
      relativePath: `quizzes/${file.relativePath}`,
    });
  }

  const exams: ExamEntry[] = collectSeedJsonFiles(examsDir).map((file) => {
    const data = readSeedJson<QuizJsonData>(file);
    return {
      gradeCode: (data.grade as GradeCode | undefined) ?? file.folderGradeCode,
      title: data.title ?? '(Chưa có tiêu đề)',
      questionCount: Array.isArray(data.questions) ? data.questions.length : 0,
      timeLimit: data.timeLimit ?? null,
      passScore: data.passScore ?? 60,
      status: data.status ?? 'PUBLISHED',
      relativePath: `exams/${file.relativePath}`,
    };
  });

  const lines: string[] = [
    '# Mục lục chuẩn dữ liệu Seed (Taxonomy, Lessons, Quizzes & Exams)',
    '',
    '> File này được sinh tự động bằng lệnh `pnpm --filter api seed:catalog` từ các file JSON trong `apps/api/prisma/seed/`.',
    '> Các bài khung mới tạo có trạng thái `DRAFT`; khi biên soạn xong nội dung, đổi `"status": "PUBLISHED"` để hiển thị cho học sinh.',
    '',
    '## 1. Dữ liệu tham chiếu (Taxonomy)',
    '',
    `- **Chủ đề (\`taxonomy/topics/\`):** ${topicCount}`,
    `- **Giai đoạn (\`taxonomy/periods/\`):** ${periodCount}`,
    `- **Nhân vật (\`taxonomy/characters/\`):** ${characterCount}`,
    `- **Sự kiện (\`taxonomy/events/\`):** ${eventCount}`,
    '',
    '## 2. Tổng quan theo khối lớp',
    '',
    '| Khối lớp | Mã lớp | Tổng bài khung | Đã xuất bản (`PUBLISHED`) | Quiz theo bài | Đề luyện thi (`exams`) |',
    '| :--- | :--- | :---: | :---: | :---: | :---: |',
  ];

  for (const gradeCode of GRADE_ORDER) {
    const gradeLessons = lessons.filter((l) => l.gradeCode === gradeCode);
    const publishedCount = gradeLessons.filter((l) => l.status === 'PUBLISHED').length;
    const gradeLessonQuizzes = gradeLessons.filter((l) =>
      lessonQuizzes.has(l.slug),
    );
    const gradeExams = exams.filter((e) => e.gradeCode === gradeCode);
    lines.push(
      `| ${GRADE_CODE_TO_LABEL[gradeCode]} | \`${gradeCode}\` | ${gradeLessons.length} | ${publishedCount}/${gradeLessons.length} | ${gradeLessonQuizzes.length}/${gradeLessons.length} | ${gradeExams.length} |`,
    );
  }

  lines.push('', '---', '', '## 3. Chi tiết bài học, quiz & đề thi theo từng lớp', '');

  for (const gradeCode of GRADE_ORDER) {
    const gradeLessons = lessons
      .filter((l) => l.gradeCode === gradeCode)
      .sort((a, b) => a.displayOrder - b.displayOrder || a.slug.localeCompare(b.slug));
    const gradeExams = exams.filter((e) => e.gradeCode === gradeCode);

    lines.push(`### ${GRADE_CODE_TO_LABEL[gradeCode]} (\`${gradeCode}\`)`, '');

    if (gradeLessons.length === 0) {
      lines.push('*Chưa có bài học nào trong thư mục lớp này.*', '');
    } else {
      lines.push(
        '| STT | Chủ đề / Chuyên đề | Tiêu đề | Trạng thái | Quiz | File |',
        '| :---: | :--- | :--- | :---: | :---: | :--- |',
      );
      for (const l of gradeLessons) {
        const q = lessonQuizzes.get(l.slug);
        const quizLabel = q ? `${q.questionCount} câu (\`${q.status}\`)` : '—';
        lines.push(
          `| ${l.displayOrder} | ${l.chapter} | ${l.title} | \`${l.status}\` | ${quizLabel} | \`${l.relativePath}\` |`,
        );
      }
      lines.push('');
    }

    if (gradeExams.length > 0) {
      lines.push(
        '**Đề luyện thi (`exams/`):**',
        '',
        '| Tiêu đề đề thi | Số câu | Thời gian | Điểm đạt | Trạng thái | File |',
        '| :--- | :---: | :---: | :---: | :---: | :--- |',
      );
      for (const e of gradeExams) {
        const timeStr = e.timeLimit ? `${Math.round(e.timeLimit / 60)}p` : 'Không giới hạn';
        lines.push(
          `| ${e.title} | ${e.questionCount} | ${timeStr} | ${e.passScore}% | \`${e.status}\` | \`${e.relativePath}\` |`,
        );
      }
      lines.push('');
    }
  }

  const outPath = path.join(seedDir, 'CATALOG.md');
  fs.writeFileSync(outPath, `${lines.join('\n')}`, 'utf8');
  console.log(
    `✓ Generated CATALOG.md (${lessons.length} lessons, ${lessonQuizzes.size} lesson quizzes, ${exams.length} exam quizzes)`,
  );
}

main();
