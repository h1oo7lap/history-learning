/** A2.4.2b.1: offline conversion preview. No Prisma, no database writes. */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { ContentJsonSchema, validateQuizQuestions } from '@history-learning/shared';

type AnyRecord = Record<string, any>;
const root = join(process.cwd(), 'prisma', 'seed');
const sourceDir = join(root, 'data');
const outputDir = join(root, 'reports', 'a2-4-2b-1');
const files = ['primary_data.json', 'secondary_data.json', 'highschool_data.json'];
const datasets = files.map(file => ({ file, data: JSON.parse(readFileSync(join(sourceDir, file), 'utf8')) as AnyRecord }));
const campaigns = new Map<string, AnyRecord>();
for (const { data } of datasets) for (const c of data.campaigns ?? []) {
  if (campaigns.has(c._id)) throw new Error(`Duplicate campaign ${c._id}`);
  campaigns.set(c._id, c);
}
const nodes: { file: string; node: AnyRecord }[] = [];
const seenNodes = new Set<string>();
for (const { file, data } of datasets) for (const node of data.nodes ?? []) {
  if (seenNodes.has(node._id)) throw new Error(`Duplicate node ${node._id}`);
  if (!campaigns.has(node.campaign_id)) throw new Error(`Unknown campaign ${node.campaign_id}`);
  seenNodes.add(node._id); nodes.push({ file, node });
}
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const clean = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const reports: AnyRecord[] = [];
const counts: AnyRecord = { campaigns: campaigns.size, nodes: nodes.length, contentBlocks: 0, quizNodes: 0, questionCount: 0, validLessons: 0, validQuizzes: 0, blockedLessons: 0, blockedQuizzes: 0, byType: {}, warnings: 0 };
for (const { file, node } of nodes) {
  const blocks = Array.isArray(node.content_blocks) ? node.content_blocks : [];
  const textBlocks: AnyRecord[] = [];
  const deferred: AnyRecord[] = [];
  const warnings: string[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const type = clean(b?.type) || '(missing)';
    counts.contentBlocks++; counts.byType[type] = (counts.byType[type] ?? 0) + 1;
    if (type === 'text' || type === 'storytelling' || type === 'fact_check_magnifier') {
      const value = clean(b.data);
      if (!value) { warnings.push(`block ${i + 1}: ${type} missing text`); deferred.push({ index: i, reason: 'empty_text', original: b }); continue; }
      textBlocks.push({ id: `legacy-${i + 1}`, type: 'text', text: value });
      if (b.illustration) deferred.push({ index: i, reason: 'illustration_requires_asset_review', original: { illustration: b.illustration } });
    } else {
      deferred.push({ index: i, reason: 'requires_activity_or_media_mapping', original: b });
    }
  }
  const contentJson = { version: 1 as const, blocks: textBlocks };
  const lessonResult = ContentJsonSchema.safeParse(contentJson);
  if (!lessonResult.success) warnings.push(...lessonResult.error.issues.map(i => `lesson: ${i.path.join('.')}: ${i.message}`));
  if (!textBlocks.length) warnings.push('No directly convertible text blocks');
  const lessonValid = lessonResult.success && textBlocks.length > 0;
  counts[lessonValid ? 'validLessons' : 'blockedLessons']++;
  const quiz = node.quiz;
  const questions: AnyRecord[] = [];
  if (quiz != null) {
    counts.quizNodes++;
    if (quiz.type === 'true_false_cluster' && Array.isArray(quiz.sub_statements)) {
      quiz.sub_statements.forEach((s: AnyRecord, i: number) => {
        if (typeof s.is_true !== 'boolean' || !clean(s.statement)) { warnings.push(`quiz statement ${i + 1}: missing boolean/text`); return; }
        questions.push({ content: `${clean(quiz.question)}\n${clean(s.statement)}`, type: 'TRUE_FALSE', points: 1, displayOrder: i + 1, explanation: clean(s.explanation) || null,
          answers: [{ content: 'Đúng', isCorrect: s.is_true, displayOrder: 1 }, { content: 'Sai', isCorrect: !s.is_true, displayOrder: 2 }] });
      });
      if (questions.length !== quiz.sub_statements.length) warnings.push('Some true/false statements were not convertible');
    } else if (Array.isArray(quiz.options)) {
      const correct = clean(quiz.correct_answer);
      const matches = quiz.options.filter((o: unknown) => clean(o) === correct);
      if (matches.length !== 1) warnings.push(`quiz: correct_answer matches ${matches.length} options (expected 1)`);
      if (quiz.options.some((o: unknown) => !clean(o))) warnings.push('quiz: blank option');
      questions.push({ content: clean(quiz.question), type: 'SINGLE_CHOICE', points: 1, displayOrder: 1, explanation: clean(quiz.explanation) || null,
        answers: quiz.options.map((o: unknown, i: number) => ({ content: clean(o), isCorrect: clean(o) === correct, displayOrder: i + 1 })) });
    } else warnings.push(`Unsupported quiz structure: ${clean(quiz.type) || 'unknown'}`);
  }
  counts.questionCount += questions.length;
  const quizResult = quiz == null ? null : validateQuizQuestions(questions);
  if (quizResult && !quizResult.success) warnings.push(...quizResult.errors.map(e => `quiz: ${e}`));
  if (quizResult) counts[quizResult.success ? 'validQuizzes' : 'blockedQuizzes']++;
  if (deferred.length) warnings.push(`${deferred.length} deferred interaction/media elements; do not publish without review`);
  if (quiz?.type === 'true_false_cluster') warnings.push('Review original cluster scoring: preview uses 1 point per statement');
  counts.warnings += warnings.length;
  reports.push({ nodeId: node._id, campaignId: node.campaign_id, grade: campaigns.get(node.campaign_id)?.grade, title: node.title, sourceFile: file,
    sourceHash: hash(node), proposedSlug: `legacy-node-${node._id.toLowerCase().replace(/_/g, '-')}`, status: 'PREVIEW_ONLY',
    lesson: { valid: lessonValid, contentJson, contentHtmlPreview: textBlocks.map(b => `<p>${escapeHtml(b.text)}</p>`).join('\n'), contentHash: hash(contentJson) },
    quiz: quiz == null ? null : { valid: quizResult?.success === true, questions, originalType: quiz.type ?? 'single_choice' },
    deferredBlocks: deferred, originalContentBlocks: blocks, warnings });
}
mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, 'conversion-preview.json'), JSON.stringify({ version: 1, mode: 'READ_ONLY', counts, nodes: reports }, null, 2), 'utf8');
const csv = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const headers = ['nodeId','grade','sourceFile','lessonValid','quizPresent','quizValid','questionCount','deferredBlocks','warningCount','warnings'];
const lines = [headers.map(csv).join(',')];
for (const r of reports) lines.push([r.nodeId,r.grade,r.sourceFile,r.lesson.valid,!!r.quiz,r.quiz?.valid ?? '',r.quiz?.questions.length ?? 0,r.deferredBlocks.length,r.warnings.length,r.warnings.join(' | ')].map(csv).join(','));
writeFileSync(join(outputDir, 'conversion-summary.csv'), '\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8');
console.log('A2.4.2b.1 OFFLINE PREVIEW — NO DATABASE CONNECTION OR WRITES');
console.log(JSON.stringify(counts, null, 2));
console.log(`Reports: ${outputDir}`);
console.log('All conversions are provisional. No Lesson, Quiz, Revision or NodeActivity created.');
