// Stage 26E: source-only structural contract gate. Does not connect to DB.
'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const schema=fs.readFileSync('prisma/schema.prisma','utf8');
const expected='0479f12b80fdbbf803cc4abe2ef940ba66e52b40cfba58327431ad9a529cf88c';
const actual=crypto.createHash('sha256').update(fs.readFileSync('prisma/schema.prisma')).digest('hex');
assert.equal(actual,expected,'Schema changed: stop and review contract');
function model(name){const m=schema.match(new RegExp('^model '+name+' \\{([\\s\\S]*?)^\\}', 'm'));assert(m,`Missing model ${name}`);return m[1];}
function field(m,name,type){assert(new RegExp('^\\s*'+name+'\\s+'+type.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:\\s|$)','m').test(m),`Missing or changed ${name}: ${type}`);}
const lesson=model('Lesson'),lr=model('LessonRevision');
for(const [n,t] of [['title','String'],['summary','String?'],['content','String'],['contentJson','Json?'],['thumbnail','String?'],['difficulty','Difficulty'],['estimatedTime','Int']]){field(lesson,n,t);field(lr,n,t)}
for(const n of ['LessonRevisionTopic','LessonRevisionPeriod','LessonRevisionCharacter','LessonRevisionEvent','LessonRevisionMedia']) assert(model(n),n);
field(lr,'contentHash','String');field(lesson,'currentRevisionId','String?');
const quiz=model('Quiz'),qr=model('QuizRevision');
for(const [n,t] of [['title','String'],['description','String?'],['passScore','Int'],['timeLimit','Int?']]){field(quiz,n,t);field(qr,n,t)}
field(quiz,'currentRevisionId','String?');field(model('QuizAttempt'),'quizRevisionId','String?');
for(const n of ['RevisionQuestion','RevisionAnswer','RevisionAttemptAnswer','QuizAttemptAnswer','LessonRevisionCompletion'])assert(model(n),n);
const ra=model('RevisionAttemptAnswer');
for(const term of ['[attemptId, quizRevisionId]','[revisionQuestionId, quizRevisionId]','[revisionAnswerId, revisionQuestionId]'])assert(ra.includes(term),`Missing composite relation ${term}`);
assert(qr.includes('@@unique([quizId, version])'));
assert(lr.includes('@@unique([lessonId, version])'));
console.log('PASS: Stage 26E structural snapshot and historical linkage contract (source only)');
console.log('Schema SHA256:',actual);
console.log('OPEN: content hash excludes taxonomy/media; runtime revision-aware grading and publish not verified');
