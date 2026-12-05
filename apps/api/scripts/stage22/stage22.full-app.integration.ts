/** Stage 22: boots the real compiled NestJS AppModule (dist/main.js) on an isolated database. */
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { JwtService } from '@nestjs/jwt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';

const url = process.env.STAGE22_DATABASE_URL;
if (!url || !/^postgresql:\/\/postgres:stage22_only@127\.0\.0\.1:\d+\/stage22_test$/.test(url)) {
  throw new Error('Refusing to run without disposable STAGE22_DATABASE_URL');
}
const secret = 'stage22-isolated-jwt-secret-not-production';
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const getPort = async () => new Promise<number>((yes, no) => {
  const s = createServer();
  s.once('error', no);
  s.listen(0, '127.0.0.1', () => {
    const addr = s.address();
    if (!addr || typeof addr === 'string') return no(new Error('No free port'));
    const port = addr.port;
    s.close(() => yes(port));
  });
});
let child: ChildProcess | undefined;
async function shutdown() {
  if (!child) return;
  const running = child;
  if (running.exitCode === null && !running.killed) running.kill();
  await Promise.race([new Promise<void>(r => running.once('exit', () => r())), delay(3000)]);
  if (running.exitCode === null && !running.killed) running.kill('SIGKILL');
  child = undefined;
}
async function main() {
  await prisma.$connect();
  const port = await getPort();
  const entry = resolve(process.cwd(), 'dist/main.js');
  if (!existsSync(entry)) throw new Error(`Compiled app not found: ${entry}; check nest build output`);
  // Whitelist child environment to prevent accidental use of real service credentials.
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH, Path: process.env.Path, SystemRoot: process.env.SystemRoot,
    TEMP: process.env.TEMP, TMP: process.env.TMP,
    NODE_ENV: 'test', PORT: String(port),
    DATABASE_URL: url, JWT_SECRET: secret, JWT_EXPIRES_IN: '5m',
    WEB_ORIGIN: 'http://localhost:3000', APP_URL: 'http://localhost:3000',
    SMTP_HOST: '127.0.0.1', SMTP_PORT: '1025',
  };
  child = spawn(process.execPath, [entry], { cwd: process.cwd(), env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  let recentLogs = '';
  const collect = (buf: Buffer) => { recentLogs = (recentLogs + buf.toString()).slice(-10000); };
  child.stdout?.on('data', collect);
  child.stderr?.on('data', collect);
  const base = `http://127.0.0.1:${port}/api/campaigns`;
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) {
      if (child.exitCode !== null) throw new Error(`Full App exited early (${child.exitCode}):\n${recentLogs}`);
      try {
        // Any HTTP response proves the real server is listening.
        const r = await fetch(`${base}/nodes/s16_node1/rewards/claim`, { method: 'POST', signal: AbortSignal.timeout(1000) });
        if (r.status === 401) { ready = true; break; }
        throw new Error(`Unexpected unauthenticated startup status ${r.status}`);
      } catch (err) {
        if (String(err).includes('Unexpected')) throw err;
      }
      await delay(200);
    }
    if (!ready) throw new Error(`Full App failed to start in 20 seconds:\n${recentLogs}`);
    console.log('PASS: compiled full AppModule bootstrapped; global JWT guard rejected unauthenticated request.');
  const jwt = new JwtService({ secret });
  const token = jwt.sign({ sub: 's16_user' }, { expiresIn: '5m' });
  const missingUserToken = jwt.sign({ sub: 'stage22_nonexistent_user' }, { expiresIn: '5m' });
  const nodeUrl = `${base}/nodes/s16_node1/rewards/claim`;
  const request = async (endpoint: string, auth?: string, body?: object) => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(auth ? { authorization: `Bearer ${auth}` } : {}) },
      body: JSON.stringify(body ?? {}),
    });
    return { status: response.status, json: await response.json() as any };
  };
  const snapshot = async () => {
    const [user, grants, exps, cards] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: 's16_user' } }),
      prisma.rewardGrant.findMany({ where: { userId: 's16_user' } }),
      prisma.expTransaction.findMany({ where: { userId: 's16_user' } }),
      prisma.userCard.findMany({ where: { userId: 's16_user' } }),
    ]);
    return { totalExp: user.totalExp, grants, exps, cards };
  };
    const before = await snapshot();
    assert.equal(before.totalExp, 0);
    assert.equal(before.grants.length, 0);
    for (const [label, auth] of [['missing', undefined], ['invalid', 'not-a-jwt'], ['unknown-user', missingUserToken]] as const) {
      const result = await request(nodeUrl, auth);
      assert.equal(result.status, 401, `${label} token should be rejected`);
      assert.equal(result.json.success, false);
      assert.deepEqual(await snapshot(), before);
      console.log(`PASS: ${label} JWT rejected with HTTP 401, no reward side effects.`);
    }
    const first = await request(nodeUrl, token, { userId: 'stage22_nonexistent_user' });
    assert.equal(first.status, 200);
    assert.equal(first.json.success, true);
    assert.equal(first.json.data.alreadyClaimed, false);
    assert.equal(first.json.data.expGained, 10);
    assert.equal(first.json.data.grant.userId, 's16_user');
    const afterFirst = await snapshot();
    assert.equal(afterFirst.totalExp, 10);
    assert.equal(afterFirst.grants.length, 1);
    assert.equal(afterFirst.exps.length, 1);
    assert.equal(afterFirst.cards.length, 1);
    console.log('PASS: authenticated HTTP NODE claim uses JWT identity, ignores spoofed body userId, grants 10 EXP and Card.');
    const duplicate = await request(nodeUrl, token);
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.json.data.alreadyClaimed, true);
    assert.deepEqual(await snapshot(), afterFirst);
    console.log('PASS: duplicate HTTP NODE claim has no additional effects.');
    const incomplete = await request(`${base}/nodes/s16_node2/rewards/claim`, token);
    assert.equal(incomplete.status, 400);
    assert.equal(incomplete.json.success, false);
    assert.deepEqual(await snapshot(), afterFirst);
    console.log('PASS: incomplete NODE returns HTTP 400 with no reward side effects.');
    const campaign = await request(`${base}/releases/s16_release1/rewards/claim`, token);
    assert.equal(campaign.status, 200);
    assert.equal(campaign.json.data.expGained, 50);
    assert.equal((await snapshot()).totalExp, 60);
    console.log('PASS: authenticated HTTP CAMPAIGN claim grants 50 EXP.');
    console.log('PASS: Stage 22 full AppModule HTTP/JWT/Prisma integration checks.');
  } finally {
    await shutdown();
    await prisma.$disconnect();
  }
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
