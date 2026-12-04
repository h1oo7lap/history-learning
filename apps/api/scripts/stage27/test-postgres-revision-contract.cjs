'use strict';
// Stage 27C+D: disposable database only, catalog + transaction/lock semantics.
const assert = require('node:assert/strict');
const { Client } = require('pg');
const url = process.env.STAGE27_DISPOSABLE_DATABASE_URL;
if (!url) { console.error('BLOCKED: set STAGE27_DISPOSABLE_DATABASE_URL for an isolated disposable PostgreSQL database.'); process.exit(2); }
const parsed = new URL(url);
const dbName = decodeURIComponent(parsed.pathname.replace(/^\//,''));
if (!/(stage|test|disposable|scratch|temp)/i.test(dbName) || process.env.STAGE27_ALLOW_DISPOSABLE_TEST !== 'YES') {
 console.error('BLOCKED: database name must indicate disposable/test and STAGE27_ALLOW_DISPOSABLE_TEST=YES is required.'); process.exit(2);
}
async function main() {
 const a = new Client({connectionString:url, connectionTimeoutMillis:5000});
 const b = new Client({connectionString:url, connectionTimeoutMillis:5000});
 await a.connect(); await b.connect();
 try {
  const meta = await a.query("SELECT current_database() AS db, current_setting('server_version_num')::int AS version");
  assert.equal(meta.rows[0].db, dbName);
  assert.ok(meta.rows[0].version >= 160000, 'PostgreSQL 16+ required');
  const tables = ['quizzes','quiz_revisions','revision_questions','revision_answers','quiz_attempts','revision_attempt_answers'];
  const res = await a.query('SELECT tablename FROM pg_catalog.pg_tables WHERE schemaname = current_schema() AND tablename = ANY($1)',[tables]);
  assert.deepEqual(new Set(res.rows.map(x=>x.tablename)),new Set(tables),'Revision tables missing; migrate disposable DB first');
  const cols = await a.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema=current_schema() AND ((table_name='quiz_attempts' AND column_name='quizRevisionId') OR (table_name='revision_attempt_answers' AND column_name IN ('attemptId','quizRevisionId','revisionQuestionId','revisionAnswerId'))) ");
  const found = new Set(cols.rows.map(x=>`${x.table_name}.${x.column_name}`));
  for (const col of ['quiz_attempts.quizRevisionId','revision_attempt_answers.attemptId','revision_attempt_answers.quizRevisionId','revision_attempt_answers.revisionQuestionId','revision_attempt_answers.revisionAnswerId']) assert.ok(found.has(col),`Missing ${col}`);
  const fks = await a.query("SELECT conname,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE contype='f' AND conrelid='revision_attempt_answers'::regclass");
  const defs = fks.rows.map(x=>x.definition).join('\n');
  for (const columns of ['"attemptId", "quizRevisionId"','"revisionQuestionId", "quizRevisionId"','"revisionAnswerId", "revisionQuestionId"']) assert.ok(defs.includes(columns),`Missing composite FK ${columns}`);
  console.log('PASS: Stage 27C real PostgreSQL schema and composite revision FKs');
  // Cross-session lock check on TEMPORARY-free advisory lock; no persistent writes.
  const key=8727027;
  await a.query('BEGIN');
  await a.query('SELECT pg_advisory_xact_lock($1)',[key]);
  const blocked = await b.query('SELECT pg_try_advisory_xact_lock($1) AS acquired',[key]);
  assert.equal(blocked.rows[0].acquired,false);
  await a.query('ROLLBACK');
  const acquired = await b.query('SELECT pg_try_advisory_xact_lock($1) AS acquired',[key]);
  assert.equal(acquired.rows[0].acquired,true);
  await b.query('ROLLBACK'); // if b was not in tx, advisory_xact lock already released
  console.log('PASS: Stage 27D cross-session PostgreSQL transaction advisory lock behavior');
  console.log('LIMIT: this does NOT exercise QuizzesService, reward idempotency, or simultaneous UPDATE on quiz_attempts.');
 } finally { await a.end(); await b.end(); }
}
main().catch(e=>{console.error('FAIL:',e.message);process.exitCode=1;});
