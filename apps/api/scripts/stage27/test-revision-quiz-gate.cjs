'use strict';
// Offline safety gate: fails until runtime revision-aware behavior is implemented.
const fs=require('node:fs'); const assert=require('node:assert/strict');
const svc=fs.readFileSync('src/quizzes/quizzes.service.ts','utf8');
const schema=fs.readFileSync('prisma/schema.prisma','utf8');
const checks=[
 ['Schema QuizRevision',/model QuizRevision\s*\{/.test(schema)],
 ['Schema RevisionAttemptAnswer',/model RevisionAttemptAnswer\s*\{/.test(schema)],
 ['Schema composite attempt/revision FK',/attempt QuizAttempt @relation\(fields: \[attemptId, quizRevisionId\]/.test(schema)],
 ['startQuiz reads published current revision',/async startQuiz\([\s\S]*?quizRevision\.find|async startQuiz\([\s\S]*?currentRevision:\s*\{/.test(svc)],
 ['startQuiz persists quizRevisionId',/async startQuiz\([\s\S]*?quizAttempt\.create\([\s\S]*?quizRevisionId\s*[:,]/.test(svc)],
 ['grading reads revision questions',/gradeSubmission\([\s\S]*?revisionQuestion\.findMany/.test(svc)],
 ['submission writes revision attempt answers',/revisionAttemptAnswer\.createMany/.test(svc)],
];
let fails=0;
for(const [label,ok] of checks){console.log((ok?'PASS':'OPEN')+': '+label);if(!ok)fails++}
console.log(`Stage 27 runtime source gate: ${checks.length-fails}/${checks.length} checks. Heuristic source checks only; runtime tests still required.`);
if(fails)process.exitCode=1;
