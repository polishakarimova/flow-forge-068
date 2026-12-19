import { z } from 'zod';
import { applyEditorial, readWorkspace, updateWorkspace } from './content-workspace.mjs';
import { applyAgentCommand } from './agent-workspace.mjs';
import { deliveryError, deliveryHash, findMaterial, threadHash } from './publication-delivery.mjs';

const inputSchema = z.object({
  key: z.string().regex(/^-?\d{1,20}:\d{1,20}:\d{1,20}$/),
  platform: z.literal('threads'),
  mode: z.literal('normal'),
  scheduledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:00\+02:00$/),
  target: z.union([
    z.object({ id: z.number().int().positive().safe() }).strict(),
    z.object({ text: z.string().trim().min(1).max(12000), create: z.boolean() }).strict(),
  ]),
}).strict();

function checked(raw) {
  const parsed = inputSchema.safeParse(raw);
  if (!parsed.success) throw deliveryError('Нужны конкретный материал, дата и время по Калининграду.');
  const input = parsed.data;
  const date = input.scheduledAt.slice(0, 10);
  if (!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
    throw deliveryError('Такой даты нет.');
  }
  return input;
}

const normalized = text => String(text || '').normalize('NFC').trim().replace(/\r\n/g, '\n');

export function prepareLinaPublication(main, publications, input) {
  let state = { main, publications };
  let id = input.target.id;
  if (!id) {
    const text = normalized(input.target.text);
    const matches = (main.topics || []).flatMap(t => t.contentItems || [])
      .filter(m => m.platformId === 'threads' && normalized(m.body) === text);
    if (matches.length > 1) throw deliveryError('В Карте несколько одинаковых тредов. Пришли ссылку на нужную карточку.');
    id = matches[0]?.id;
    if (!id && input.target.create) {
      if (Array.from(text).length > 500) throw deliveryError('В треде больше 500 символов. Сократи его для публикации.');
      state = applyAgentCommand(main, publications, 'karta_create_post', {
        platformId: 'threads', title: Array.from(text.split('\n')[0]).slice(0, 80).join(''),
        body: text, status: 'ready',
      });
      id = state.result.id;
    }
  }
  const material = findMaterial(state.main, id);
  if (!material || material.platformId !== input.platform) {
    throw deliveryError('Не нашла этот материал в Карте. Пришли ссылку на нужную карточку.');
  }
  const existing = state.publications.items.filter(row => row.contentItemId === id || row.parts.some(p => p.contentItemId === id));
  if (existing.length > 1 || existing.some(row => row.parts.length !== 1 ||
      row.parts.some(p => p.published || p.approvalStatus === 'approved'))) {
    throw deliveryError('Уже есть утверждённая публикация или серия. Проверь календарь перед изменением.', 409);
  }
  const slot = state.main.editorial?.slots?.find(entry => entry.variantIds.includes(id));
  if (slot && slot.selectedId !== id) throw deliveryError('В Карте у этого места несколько вариантов. Сначала выбери нужную версию.');
  const date = input.scheduledAt.slice(0, 10);
  state = applyEditorial(state.main, state.publications, { type: 'material.schedule', input: { id, date } });
  const item = state.publications.items.find(entry => entry.contentItemId === id);
  if (!item || item.parts.some(part => part.published)) throw deliveryError('Этот материал уже опубликован или его нельзя поставить в очередь.', 409);
  const part = item.parts[0];
  if (item.parts.length !== 1 || !part.text.trim() || Array.from(part.text).length > 500) {
    throw deliveryError('Для отправки нужен один готовый текст Threads до 500 символов. Для отдельного поста серии используй отдельную карточку.');
  }
  if (existing.length && normalized(existing[0].parts[0].text) !== normalized(part.text)) {
    throw deliveryError('Текст в календаре отличается от карточки. Сначала сверь их.', 409);
  }
  if (input.target.text && normalized(part.text) !== normalized(input.target.text)) {
    throw deliveryError('Текст в Карте отличается от сообщения. Пришли ссылку на карточку с нужной версией.');
  }
  for (const segment of item.parts) {
    segment.scheduledAt = input.scheduledAt;
    segment.approvalStatus = 'approved';
  }
  const hash = threadHash(part);
  const result = { materialId: id, publicationId: item.id, partId: part.id, platform: input.platform, mode: input.mode,
    scheduledAt: input.scheduledAt, status: 'ready', title: item.title };
  return { ...state, result, hash };
}

export async function enqueueLinaPublication(pool, userId, raw, checkConnection, now = Date.now()) {
  const input = checked(raw);
  const fingerprint = deliveryHash(JSON.stringify(input));
  const snapshot = await readWorkspace(pool, userId);
  let prepared;
  return updateWorkspace(pool, userId, { type: 'lina.publish', revisions: snapshot.revisions }, {
    async beforeApply(client) {
      const { rows } = await client.query('select request_hash,result from cm_lina_publish_requests where user_id=$1 and request_key=$2', [userId, input.key]);
      if (rows[0]) {
        if (rows[0].request_hash !== fingerprint) throw deliveryError('Эта команда уже обработана с другими параметрами.', 409);
        const { contentHash, ...receipt } = rows[0].result;
        const { rows: jobs } = await client.query('select status,scheduled_at,content_hash from cm_threads_queue where user_id=$1 and publication_id=$2 and part_id=$3',
          [userId, receipt.publicationId, receipt.partId]);
        const job = jobs[0];
        return { result: { ...receipt, status: job && job.content_hash === contentHash && Date.parse(job.scheduled_at) === Date.parse(receipt.scheduledAt) ? job.status : 'changed' }, replayed: true };
      }
      if (Date.parse(input.scheduledAt) <= now) throw deliveryError('Выбери будущее время по Калининграду.');
      await checkConnection(client, input.platform);
      return null;
    },
    apply(main, publications) {
      prepared = prepareLinaPublication(main, publications, input);
      return prepared;
    },
    async afterApply(client, { result }) {
      const parameters = [userId, result.publicationId, result.partId, result.scheduledAt, prepared.hash];
      const saved = await client.query(
        "insert into cm_threads_queue(user_id,publication_id,part_id,scheduled_at,content_hash,status) " +
        "values($1,$2,$3,$4,$5,'ready') on conflict(user_id,publication_id,part_id) do update " +
        "set scheduled_at=excluded.scheduled_at,content_hash=excluded.content_hash,status='ready'," +
        "approved_at=now(),attempted_at=null,dispatch_id=null,container_id=null,remote_post_id=null,remote_url=null,published_at=null,error=null " +
        "where cm_threads_queue.status in ('stale','cancelled','missed') returning status", parameters);
      if (!saved.rowCount) throw deliveryError('Пост уже стоит в очереди, опубликован или ждёт проверки. Сверь календарь.', 409);
      await client.query('insert into cm_lina_publish_requests(user_id, request_key, request_hash, result) values($1,$2,$3,$4::jsonb)',
        [userId, input.key, fingerprint, JSON.stringify({ ...result, contentHash: prepared.hash })]);
    },
  }).then(({ result, replayed }) => ({ ...result, ...(replayed ? { replayed: true } : {}) }));
}
