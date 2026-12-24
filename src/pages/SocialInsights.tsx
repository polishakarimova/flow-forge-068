import type {Shop} from '@/components/pulse/Shop'
import {HistoryPanel,type History} from '@/components/pulse/History'
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/authContext';

const labels = { instagram: 'Instagram', threads: 'Threads',telegram:'Telegram' };
const kinds = { tg_post:'Пост', reel: 'Reels', carousel: 'Карусель', story: 'Сторис', post: 'Пост', thread: 'Ветка', reply: 'Ответ в чужой ветке' };
const stats = { reactions:'Реакции',matches:'Ответы с кодом',
  views: 'Просмотры', reach: 'Охват', comments: 'Комментарии / ответы',
  likes: 'Лайки', shares: 'Пересылки', saves: 'Сохранения',
  avgWatchSeconds: 'Средний просмотр, с', skipRate: 'Пропуски, %',
  follows: 'Подписки с публикации', profileVisits: 'Посещения профиля',
  linkClicks: 'Переходы по ссылке', quotes: 'Цитаты', reposts: 'Репосты',
};

type Platform = keyof typeof labels;
type Metric = keyof typeof stats;
type Post = {
  id: string; platform: Platform; kind: keyof typeof kinds; title: string; url: string | null;
  publishedAt: string; reportingDate: string | null; funnelId: string | null; metrics: Record<Metric, number | null>;
};
type Snapshot = { shop?:Shop;shopUnavailable?:boolean;history?:History; collectedAt: string; accounts: { platform: Platform; account: string; followers: number | null }[]; posts: Post[] };

const format = new Intl.NumberFormat('ru', { maximumFractionDigits: 1 });
const day = (value: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Kaliningrad' }).format(new Date(value));
const accountingDay = (post: Post) => post.reportingDate ?? day(post.publishedAt);
const timestamp = (value: string) => new Date(value).toLocaleString('ru', { timeZone: 'Europe/Kaliningrad', dateStyle: 'short', timeStyle: 'short' });
const show = (value: number | null | undefined) => value == null ? 'н/д' : format.format(value);

export default function SocialInsights() {
  const { user } = useAuth();
  const [platform, setPlatform] = useState<Platform>((Object.keys(labels).find(k=>k===new URLSearchParams(location.search).get('network'))||'instagram') as Platform);
  const [kind, setKind] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [funnel, setFunnel] = useState('');
  const [sort, setSort] = useState<'date' | Metric>('date');
  const result = useQuery({
    queryKey: ['social-insights', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async ({ signal }): Promise<Snapshot> => {
      const response = await fetch('/api/social-insights', { credentials: 'same-origin', headers: { 'x-karta-account': user?.id ?? '' }, signal });
      if (!response.ok) throw new Error(response.status === 403
        ? 'Аналитика доступна владельцу подключённых аккаунтов.'
        : 'Не удалось загрузить статистику.');
      return response.json();
    },
    retry: false,refetchInterval:900000,
  });
  const account = result.data?.accounts.find(item => item.platform === platform);
  const platformPosts = (result.data?.posts ?? []).filter(post => post.platform === platform);
  const funnels = Array.from(new Set(platformPosts.flatMap(post => post.funnelId ? [post.funnelId] : [])));
  const rows = platformPosts.filter(post => {
    const date = accountingDay(post);
    return (!kind || post.kind === kind) && (!from || date >= from) && (!to || date <= to) &&
      (!funnel || (funnel === 'unlinked' ? !post.funnelId : post.funnelId === funnel));
  }).sort((a, b) => {
    if (sort === 'date') return accountingDay(b).localeCompare(accountingDay(a)) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    return (b.metrics[sort] ?? -1) - (a.metrics[sort] ?? -1);
  });
  const sum = (metric: Metric) => {
    const values = rows.flatMap(post => post.metrics[metric] == null ? [] : [post.metrics[metric]]);
    return values.length ? show(values.reduce((total, value) => total + value, 0)) : 'н/д';
  };
  const cards = [
    ['Публикации', show(rows.filter(post => post.kind !== 'reply').length)],
    ['Просмотры материалов', sum('views')], platform==='telegram'?['Реакции',sum('reactions')]:['Комментарии / ответы', sum('comments')],
    ['Подписчики аккаунта', show(account?.followers)],
  ];
  const filterStyle = 'w-full min-w-0 rounded-md border bg-background px-2 py-2 text-sm';
  return <main className="mx-auto max-w-5xl px-4 pb-10 pt-5 sm:px-8 sm:pt-8">
    <Link to="/calendar" className="text-sm text-primary hover:underline">← Календарь публикаций</Link>
    <header className="my-4 flex items-start justify-between gap-3">
      <div><h1 className="text-2xl font-semibold tracking-tight">Аналитика контента</h1>
        {result.data && <p className="mt-1 text-sm text-muted-foreground">Последняя выгрузка на {timestamp(result.data.collectedAt)} · Калининград</p>}</div>
      <button type="button" aria-label="Обновить статистику" onClick={() => void result.refetch()}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border hover:bg-muted"
        disabled={result.isFetching}><RefreshCw className={result.isFetching ? 'size-4 animate-spin' : 'size-4'}/></button>
    </header>
    {result.isError && <p role="alert" className="rounded-lg border p-4 text-sm">{result.error.message}</p>}
    {result.isLoading && <p role="status" className="text-sm text-muted-foreground">Загружаем статистику…</p>}
    {result.data?.shopUnavailable&&<p role="status">Данные бота временно недоступны.</p>}
    {result.data?.history&&<HistoryPanel history={result.data.history} shop={result.data.shop}/>}
    {result.data && <>
      <h2 className="mt-6 mb-3 font-semibold">Подробно по площадкам и форматам</h2><p className="text-sm mb-3">Отдельная выборка. Здесь также доступны ответы в чужих ветках, если они есть в выгрузке.</p>
      <nav aria-label="Площадки" className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(labels) as Platform[]).map(key => <button key={key} type="button" aria-pressed={platform === key}
          onClick={() => { setPlatform(key); setKind(''); setFunnel(''); setSort('date'); }}
          className={'rounded-lg border px-3 py-2 text-sm ' + (platform === key ? 'border-primary bg-primary/10 font-medium text-primary' : '')}>{labels[key]}</button>)}
      </nav>
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Сводка">
        {cards.map(([label, value]) => <div key={label} className="rounded-lg border bg-card p-3">
          <p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{value}</p></div>)}
      </section>
      <p className="mt-2 text-xs text-muted-foreground">Просмотры и реакции накоплены к дате замера. В Threads цепочка считается одной публикацией, ответы в чужих ветках видны отдельно.</p>
      <section className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Фильтры">
        <label className="text-xs">С<input type="date" className={filterStyle} value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label className="text-xs">По<input type="date" className={filterStyle} value={to} onChange={e => setTo(e.target.value)} /></label>
        <label className="text-xs">Формат<select className={filterStyle} value={kind} onChange={e => setKind(e.target.value)}>
          <option value="">Все</option>{Array.from(new Set(platformPosts.map(post => post.kind))).map(key => <option key={key} value={key}>{kinds[key]}</option>)}</select></label>
        <label className="text-xs">Воронка<select className={filterStyle} value={funnel} onChange={e => setFunnel(e.target.value)}>
          <option value="">Все</option><option value="unlinked">Без привязки</option>{funnels.map(value => <option key={value}>{value}</option>)}</select></label>
        <label className="col-span-2 text-xs sm:col-span-1">Сортировка<select className={filterStyle} value={sort}
          onChange={e => setSort(e.target.value as typeof sort)}><option value="date">По дате</option>
          <option value="views">По просмотрам</option><option value="reach">По охвату</option><option value="comments">По комментариям</option></select></label>
      </section>
      <section className="mt-4 space-y-2" aria-label="Публикации">
        {rows.length === 0 && <p className="rounded-lg border p-4 text-sm">За выбранный период нет данных по этому формату.</p>}
        {rows.map(post => <details key={post.platform + post.id} className="rounded-lg border bg-card px-3 py-2">
          <summary className="cursor-pointer text-sm marker:text-primary sm:px-1">
            <span className="ml-1 font-medium">{kinds[post.kind]}</span><span className="ml-2 text-xs text-muted-foreground">{timestamp(post.publishedAt)}</span>
            {post.reportingDate && post.reportingDate !== day(post.publishedAt) && <span className="ml-2 text-xs text-muted-foreground">В отчёте за {post.reportingDate.split('-').reverse().join('.')}</span>}
            <p className="ml-4 mt-1 line-clamp-2 break-words">{post.title || 'Публикация без подписи'}</p>
            <p className="ml-4 mt-1 text-xs text-muted-foreground">Просмотры {show(post.metrics.views)} · Охват {show(post.metrics.reach)} · Комментарии / ответы {show(post.metrics.comments)}</p>
          </summary>
          <dl className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 text-xs sm:grid-cols-4">
            {(Object.keys(stats) as Metric[]).filter(key => post.metrics[key] != null ||
              (post.kind === 'reel' && key === 'follows')).map(key => <div key={key}>
                <dt className="text-muted-foreground">{stats[key]}</dt><dd className="font-medium">{show(post.metrics[key])}</dd>
              </div>)}
          </dl>
          {post.url && <a href={post.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-primary hover:underline">Открыть публикацию <ExternalLink className="size-3" /></a>}
        </details>)}
      </section>
    </>}
  </main>;
}
