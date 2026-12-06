'use strict';
const fs=require('node:fs'); const assert=require('node:assert/strict');
const src=fs.readFileSync('src/quizzes/quizzes.service.ts','utf8');
assert(/status\s*:\s*(?:RevisionStatus\.PUBLISHED|'PUBLISHED'|"PUBLISHED")/.test(src), 'Missing: published revision status filter');
for (const token of ['currentRevisionId','quizRevisionId: currentRevision.id','gradeRevisionSubmission','revisionAttemptAnswer.createMany','revisionAnswers: true','pinnedRevision?.questions']) assert(src.includes(token),`Missing: ${token}`);
console.log('PASS: Stage 27 revision-aware source integration markers (7/7)');
console.log('WARNING: static-only; build, unit tests, SQL and concurrency NOT verified.');
