// Offline, read-only schema compatibility gate. No Prisma or database access.
'use strict';
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');const crypto=require('node:crypto');
const schemaPath=path.resolve(__dirname,'../../prisma/schema.prisma');
if (!fs.existsSync(schemaPath)) throw new Error('Missing prisma/schema.prisma');
const schema=fs.readFileSync(schemaPath,'utf8');
const sha=crypto.createHash('sha256').update(fs.readFileSync(schemaPath)).digest('hex');
const expected='0479f12b80fdbbf803cc4abe2ef940ba66e52b40cfba58327431ad9a529cf88c';
assert.equal(sha,expected,'Schema changed: review changes before trusting field compatibility');
function fields(name){
 const m=schema.match(new RegExp('^model '+name+' \\{([\\s\\S]*?)^\\}', 'm'));
 assert.ok(m,'Missing model '+name);
 const result=new Map();
 for(const line of m[1].split(/\r?\n/)) {
  const mm=line.trim().match(/^([A-Za-z][\w]*)\s+(String|Int|Json|Boolean|DateTime|Difficulty|PublishStatus|RevisionStatus)(\?)?(?:\s|$)/);
  if(mm) result.set(mm[1],mm[2]+(mm[3]||''));
 }
 return result;
}
const lesson=fields('Lesson'),revision=fields('LessonRevision');
const contract={title:'String',summary:'String?',content:'String',contentJson:'Json?',thumbnail:'String?',difficulty:'Difficulty',estimatedTime:'Int'};
for(const [k,t] of Object.entries(contract)) {assert.equal(lesson.get(k),t,'Lesson.'+k);assert.equal(revision.get(k),t,'LessonRevision.'+k)}
assert.equal(revision.get('contentHash'),'String');
assert.equal(lesson.get('currentRevisionId'),'String?');
assert.equal(fields('QuizAttempt').get('quizRevisionId'),'String?');
console.log('PASS: Stage 26D schema field/type compatibility; schema SHA256:',sha);
console.log('WARNING: structural field compatibility only; relation snapshots are NOT covered by this hash.');
