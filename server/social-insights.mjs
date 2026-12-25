import {shopInsights} from './shop-insights.mjs'
import {publicHistory,normalLink} from './history-model.mjs'
import {dirname,join} from 'node:path';
import { readFile, stat } from 'node:fs/promises';

const kinds = new Set(['reel', 'carousel', 'post', 'story', 'thread', 'reply']);
const platforms = new Set(['instagram', 'threads']);
const names = ['views', 'reach', 'comments', 'likes', 'shares', 'saves', 'avgWatchSeconds',
  'skipRate', 'follows', 'profileVisits', 'linkClicks', 'quotes', 'reposts'];

function safeUrl(value, platform) {
  try {
    const url = new URL(value);
    const hosts = platform === 'instagram'
      ? ['instagram.com', 'www.instagram.com']
      : ['threads.com', 'www.threads.com', 'threads.net', 'www.threads.net'];
    return url.protocol === 'https:' && hosts.includes(url.hostname) && !url.username && !url.password
      ? url.origin + url.pathname : null;
  } catch {
    return null;
  }
}

function number(value) {
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function reportDate(post) {
  const value = post.reportingDate;
  if (post.platform !== 'threads' || post.kind !== 'thread' ||
      typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const stamp = Date.parse(value);
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === value ? value : null;
}

export function normalizeSocialInsights(data) {
  if (!data || !Number.isFinite(Date.parse(data.collectedAt)) ||
      !Array.isArray(data.accounts) || !Array.isArray(data.posts)) {
    throw new Error('invalid_social_insights');
  }
  return {
    collectedAt: data.collectedAt,
    accounts: data.accounts.filter(account => account && platforms.has(account.platform)).map(account => ({
      platform: account.platform,
      account: String(account.account || '').slice(0, 60),
      followers: number(account.followers),
    })),
    posts: data.posts.filter(post => post && platforms.has(post.platform) && kinds.has(post.kind)
      && typeof post.id === 'string' && Number.isFinite(Date.parse(post.publishedAt))).map(post => ({
      id: post.id,
      platform: post.platform,
      kind: post.kind,
      title: String(post.title || '').slice(0, 180),
      url: safeUrl(post.url, post.platform),
      publishedAt: post.publishedAt,
      reportingDate: reportDate(post),
      funnelId: typeof post.funnelId === 'string' ? post.funnelId : null,
      metrics: Object.fromEntries(names.map(key => [key, number(post.metrics?.[key])])),
    })),
  };
}

export async function socialInsightsApi(req, res, { requireUser, send, pool, env = process.env }) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') return send(res, 405, { error: 'method_not_allowed' });
  const user = await requireUser(req, res);
  if (!user) return;
  if (!env.SOCIAL_INSIGHTS_OWNER_TELEGRAM_ID ||
      String(user.telegramId || '') !== env.SOCIAL_INSIGHTS_OWNER_TELEGRAM_ID) {
    return send(res, 403, { error: 'forbidden' });
  }
  try {
    const path = env.SOCIAL_INSIGHTS_SNAPSHOT_PATH;
    if (!path || (await stat(path)).size > 2_000_000) throw new Error('snapshot_unavailable');
    const raw = JSON.parse(await readFile(path, 'utf8'));
    const data = normalizeSocialInsights(raw);
    // The same owner check protects this optional preview. Never publish it under dist.
    try {
      const selected=new URL(req.url||'/','https://local.invalid').searchParams.get('review')
      if(selected&&!/^[a-f0-9]{24}$/.test(selected))return send(res,400,{error:'invalid_review'})
      const accounts=data.accounts.map(a=>a.platform+':'+a.account).sort()
      const dir=join(dirname(path),'daily-reviews')
      try{
        const index=JSON.parse(await readFile(join(dir,'list.json'),'utf8'))
        if(accounts.length&&JSON.stringify(accounts)===JSON.stringify(index.accounts)&&Array.isArray(index.reviews)){
          data.reviewArchive=index.reviews.filter(x=>/^[a-f0-9]{24}$/.test(x.key)&&Number.isSafeInteger(x.at)&&typeof x.headline==='string').slice(0,31).map(({key,at,headline,date})=>({key,at,headline,date}))
        }
      }catch{}
      if(selected&&!data.reviewArchive?.some(p=>p.key===selected)&&new URL(req.url||'/','https://local.invalid').searchParams.get('cut')!=='1')return send(res,404,{error:'missing_review'})
      const file=selected&&data.reviewArchive?.some(p=>p.key===selected)?join(dir,selected+'.json'):join(dirname(path),'.blog-home.json')
      if((await stat(file)).size<=5000000){
        const d=JSON.parse(await readFile(file,'utf8'))
        if((!selected||d.key===selected)&&accounts.length&&JSON.stringify(d.accounts)===JSON.stringify(accounts)&&Array.isArray(d.images)&&d.images.length===6&&d.images.every(s=>typeof s==='string'&&s.startsWith('iVBOR'))&&Array.isArray(d.screens)&&d.screens.length===6&&/^[a-f0-9]{24}$/.test(d.key)&&Number.isSafeInteger(d.at)){
          const cut=join(dir,d.key+'.mp4')
          if(/^[a-f0-9]{24}$/.test(d.key)&&selected===d.key&&new URL(req.url||'/','https://local.invalid').searchParams.get('cut')==='1'){
            try{
              const info=await stat(cut)
              if(info.isFile()&&info.size<6000000)return send(res,200,{key:d.key,clip:(await readFile(cut)).toString('base64')})
            }catch{ /* Render still pending. */ }
            return send(res,404,{error:'cut_not_ready'})
          }
          data.review=Object.fromEntries(['key','at','date','headline','text','threads','reels','screens','images','issues','news','urls','job'].map(k=>[k,d[k]]))
        }
      }
    }catch{ /* A missing preview must not suppress the metrics. */ }
    const history=publicHistory(raw)
    if(history){
      const previous=new Map(data.posts.map(p=>[normalLink(p.url),p]))
      data.history=history
      data.posts=[...history.posts.map(p=>({...p,funnelId:previous.get(p.url)?.funnelId??null})),...data.posts.filter(p=>p.kind==='reply')]
      const tg=history.posts.find(p=>p.platform==='telegram')
      if(tg)data.accounts.push({platform:'telegram',account:new URL(tg.url).pathname.split('/')[1],followers:Object.entries(history.followers||{}).sort().at(-1)?.[1]?.telegram??null})
    }
    if(new URL(req.url||'/','https://local.invalid').searchParams.get('cut')==='1')return send(res,404,{error:'cut_not_ready'})
    if(pool)try{data.shop=await shopInsights(user,pool)}catch(e){
      if(e.code!=='ENOENT')data.shopUnavailable=true
    }
    return send(res, 200, data);
  } catch {
    return send(res, 503, { error: 'social_insights_unavailable' });
  }
}
