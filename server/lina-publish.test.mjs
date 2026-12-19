import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { ensureThreadsSchema } from './threads-autopost.mjs';
import { ensureRemoteSchema, claimRemoteJob, recordRemoteResult, handleRemoteRequest } from './threads-remote.mjs';
import { enqueueLinaPublication } from './lina-publish.mjs';

const userId = 'owner';
const authorizes = async () => {};
const input = (platform, target, mode = 'normal', key = '123:1:2') => ({
  platform, mode, target, key, scheduledAt: '2026-12-11T10:00:00+02:00',
});

async function database(t) {
  const db = new PGlite();
  t.after(() => db.close());
  const query = async (sql, args) => {
    const result = await db.query(sql, args);
    return { ...result, rowCount: result.affectedRows || result.rows.length };
  };
  const pool = { query, connect: async () => ({ query, release() {} }) };
  await db.exec("create table cm_user_state (user_id text, key text, data jsonb not null, updated_at timestamptz default now(), primary key(user_id,key))");
  await ensureThreadsSchema({ query: sql => db.exec(sql) });
  await ensureRemoteSchema({ query: sql => db.exec(sql) });
  return pool;
}

test('Telegram creates the exact Threads text, approves at Kaliningrad time, and replays once', async t => {
  const pool = await database(t);
  const request = input('threads', { text: 'Это точный текст для публикации.', create: true });
  const enqueue = (data) => enqueueLinaPublication(pool, userId, data, authorizes, Date.parse('2026-12-10T18:00:00Z'));
  const first = await enqueue(request);
  assert.equal(first.status, 'ready');
  assert.deepEqual(await enqueue(request), { ...first, replayed: true });
  await assert.rejects(enqueue({ ...request, scheduledAt: '2026-12-11T11:00:00+02:00' }), { status: 409 });
  const jobs = (await pool.query('select status,scheduled_at from cm_threads_queue')).rows;
  assert.equal(jobs.length, 1);
  await assert.rejects(enqueue({...request,key:'123:1:3'}), {status:409});
  assert.equal(jobs[0].scheduled_at.toISOString(), '2026-12-11T08:00:00.000Z');
  await pool.query("update cm_threads_queue set scheduled_at=now()-interval '1 minute'");
  const claimed = await claimRemoteJob(pool, userId);
  assert.equal(claimed.text, request.target.text);
  await recordRemoteResult(pool, userId, { dispatchId: claimed.dispatchId, status: 'published', remoteId: '10' });
  const { rows } = await pool.query("select data from cm_user_state where key='publications'");
  assert.equal(rows[0].data.items[0].parts[0].published, true);
});

test('Lina intake has a credential independent from the publisher and rejects an invalid command', async t => {
  const pool = await database(t);
  const env = { THREADS_WORKER_USER_ID: userId, THREADS_WORKER_SECRET: 'a'.repeat(32), LINA_PUBLISH_SECRET: 'b'.repeat(32) };
  const submit = (secret, value) => handleRemoteRequest({
    req: { method: 'POST', headers: { authorization: 'Bearer ' + secret } }, res: {},
    path: '/api/internal/threads/lina-publish', pool, env, body: async () => value,
    send: (_, status, body) => ({ status, body }),
  });
  assert.equal((await submit(env.THREADS_WORKER_SECRET, {})).status, 401);
  assert.equal((await submit(env.LINA_PUBLISH_SECRET, {})).status, 400);
  assert.equal((await submit(env.LINA_PUBLISH_SECRET, input('carousel', { id: 8 }, 'trial'))).status, 400);
  const result = await submit(env.LINA_PUBLISH_SECRET, { ...input('threads', { id: 8 }), scheduledAt: '2099-12-11T10:00:00+02:00' });
  assert.equal(result.status, 503);
  assert.equal((await pool.query('select count(*)::int as n from cm_threads_queue')).rows[0].n, 0);
  env.THREADS_REMOTE_ENABLED = '1';
  env.THREADS_WORKER_USERNAME = 'owner';
  await pool.query("insert into cm_threads_workers(user_id, username, threads_user_id, healthy) values('owner','owner','12',true)");
  const text = 'Проверка.\n\nВопрос?';
  const req = { ...input('threads', {text, create:true}), scheduledAt:'2099-12-11T16:00:00+02:00' };
  const result1 = await submit(env.LINA_PUBLISH_SECRET, req);
  assert.equal(result1.status, 200);
  assert.equal(result1.body.status, 'ready');
  assert.equal((await submit(env.LINA_PUBLISH_SECRET, req)).body.replayed, true);
  assert.equal((await submit(env.LINA_PUBLISH_SECRET, {...req, key:'123:1:3'})).status, 409);
  const jobs = (await pool.query('select * from cm_threads_queue')).rows;
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].scheduled_at.toISOString(), '2099-12-11T14:00:00.000Z');
  const cal = (await pool.query("select data from cm_user_state where key='publications'")).rows[0].data;
  assert.equal(cal.items[0].parts[0].text, text);
  assert.equal(cal.items[0].parts[0].approvalStatus, 'approved');
});
