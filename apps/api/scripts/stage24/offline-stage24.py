#!/usr/bin/env python3
"""Stage 24 offline inventory. No DB access, no writes outside optional report."""
import argparse, hashlib, json, pathlib, re, sys

def blocks(src, name):
    m = re.search(r'(?m)^model\s+' + re.escape(name) + r'\s*\{', src)
    if not m: return None
    depth, start = 1, m.end()
    for i in range(start, len(src)):
        if src[i] == '{': depth += 1
        elif src[i] == '}':
            depth -= 1
            if depth == 0: return src[start:i]
    return None

def field(b, name):
    if not b: return None
    m = re.search(r'(?m)^\s*'+re.escape(name)+r'\s+([^\s]+)',b)
    return m.group(1) if m else None

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--schema', default='prisma/schema.prisma')
p.add_argument('--migrations', default='prisma/migrations')
p.add_argument('--report', help='Optional JSON output file (writes only this local file)')
a=p.parse_args()
schema=pathlib.Path(a.schema); migrations=pathlib.Path(a.migrations)
if not schema.is_file() or not migrations.is_dir(): p.error('Schema or migrations folder not found; run from api directory')
src=schema.read_text(encoding='utf-8-sig'); names=['Lesson','LessonRevision','Quiz','QuizRevision','Question','Answer','RevisionQuestion','RevisionAnswer','QuizAttempt','LessonProgress','Campaign','CampaignRelease']
models={n: blocks(src,n) for n in names}
checks={
 'Lesson.currentRevisionId nullable':field(models['Lesson'],'currentRevisionId')=='String?',
 'Quiz.currentRevisionId nullable':field(models['Quiz'],'currentRevisionId')=='String?',
 'QuizAttempt.quizRevisionId nullable':field(models['QuizAttempt'],'quizRevisionId')=='String?',
 'LessonRevision.contentHash':field(models['LessonRevision'],'contentHash')=='String',
 'LessonRevision.version':field(models['LessonRevision'],'version')=='Int',
 'QuizRevision.version':field(models['QuizRevision'],'version')=='Int',
 'RevisionQuestion exists':models['RevisionQuestion'] is not None,
 'RevisionAnswer exists':models['RevisionAnswer'] is not None,
}
ms=sorted((d.name, hashlib.sha256((d/'migration.sql').read_bytes()).hexdigest()) for d in migrations.iterdir() if d.is_dir() and (d/'migration.sql').exists())
report={'schema_sha256':hashlib.sha256(schema.read_bytes()).hexdigest(),'baseline_migrations':[{'name':n,'sha256':h} for n,h in ms], 'checks':checks,'observations':[
'Legacy Lesson.content/contentJson and Quiz.questions/answers are distinct from revision tables.',
'Existing quiz_attempt_answers refer to legacy questions/answers; no automatic historical remap is established.',
'Nullable revision pointers permit staged rollout but do not populate themselves.',
'No live DB inspected; row counts, migration drift and backfill feasibility remain unknown.']}
print('Schema SHA256:',report['schema_sha256']);print('Migration files:',len(ms))
for n,h in ms: print('  ',n,h[:16])
for k,v in checks.items(): print(('PASS' if v else 'REVIEW')+':',k)
for note in report['observations']: print('NOTE:',note)
if a.report:
    dest=pathlib.Path(a.report);dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Local report:',dest)
if not all(checks.values()): sys.exit(2)
