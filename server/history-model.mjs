// Only authenticated network results. Titles, partial captions and suggestions are not identifiers.
const formats={reel:'reels',post:'ig_post',carousel:'carousel',thread:'threads',story:'stories',tg_post:'tg_post'}
const names={instagram:'Instagram',telegram:'Telegram',threads:'Threads'}
export function normalLink(raw){
 try{
  const u=new URL(raw),host=u.hostname.replace(/^www\./,'').replace(/^threads\.net$/,'threads.com')
  const path=u.pathname.replace(/^\/reels\//,'/reel/').replace(/\/$/,'')
  if(u.protocol!=='https:'||u.port||u.username||u.password)return
  if(host==='instagram.com'&&/^\/(?:(?:p|reel|tv)\/[\w-]+|stories\/[\w.]+\/\d+)$/.test(path)||host==='threads.com'&&/^\/@[\w.]+\/post\/[\w-]+$/.test(path)||host==='t.me'&&/^\/\w+\/\d+$/.test(path))return 'https://'+host+path
 }catch{}
}
const safeCount=x=>Number.isSafeInteger(x)&&x>=0
const localDay=t=>new Date(Date.parse(t)+7200000).toISOString().slice(0,10)
export function verifyHistory(raw){
 if(!raw?.history||!Array.isArray(raw.accounts))return null
 const h=raw.history,accounts=raw.accounts.map(a=>a.platform+':'+a.account).sort()
 if(!Array.isArray(h?.posts)||!h.posts.length||!accounts.length||JSON.stringify(accounts)!==JSON.stringify(h.accounts)||raw.collectedAt!==h.at)return null
 const valid=h.posts.filter(p=>normalLink(p.url)&&Number.isFinite(Date.parse(p.publishedAt))&&Object.hasOwn(formats,p.kind)&&Object.hasOwn(names,p.platform)&&normalLink(p.url).startsWith('https://'+({instagram:'instagram.com/',threads:'threads.com/',telegram:'t.me/'})[p.platform]))
 if(new Set(valid.map(p=>normalLink(p.url))).size!==valid.length||new Set(valid.map(p=>p.platform+':'+p.id)).size!==valid.length)return null
 return {...h,posts:valid}
}
export function syncHistory(main,history,paths={}){
 const doc=structuredClone(main),topics=doc.topics??=[],map=new Map(),sources=new Set()
 const old=topics.flatMap(t=>t.contentItems||[]),reserved=new Set([...topics,...old].map(x=>x.id))
 let seq=Date.now()
 const id=()=>{while(reserved.has(seq))seq++;reserved.add(seq);return seq++}
 for(const card of old){
  const url=normalLink(card.metrics?.url);if(url)map.set(url,card)
  if(card.sourceKey)sources.add(card.sourceKey)
 }
 let created=0,existing=0,conflicts=0
 for(const row of history.posts){
  const url=normalLink(row.url),format=formats[row.kind],date=localDay(row.publishedAt)
  if(!url||!format||row.stale)continue
  const sourceKey='network:'+row.platform+':'+row.id
  if(map.has(url)){if(map.get(url).platformId!==format)conflicts++;else existing++;continue}
  if(sources.has(sourceKey)){conflicts++;continue}
  const bucket='social-history:'+row.platform+':'+date.slice(0,7)
  let topic=topics.find(t=>t.sourceKey===bucket)
  if(!topic){
   topic={id:id(),title:names[row.platform]+' · '+date.slice(5,7)+'.'+date.slice(0,4),thesisPlan:'',isIdeaBank:false,source:'social-history',sourceKey:bucket,formatIds:[],contentItems:[],createdDate:date,revision:1}
   topics.push(topic)
  }
  const metrics={url,publishedDate:date}
  for(const k of ['views','reach','shares','saves'])if(safeCount(row.metrics[k]))metrics[k]=row.metrics[k]
  const body=String(row.body||'').trim(),route=paths[url]||{}
  const keyword=row.keyword&&String(row.keyword).slice(0,48)
  const bot=row.links?.find(l=>/^https:\/\/t.me\/\w+bot(?:\?start=[\w-]+)?$/i.test(l))
  const title=String(body||row.title||({story:'Сторис',tg_post:'Публикация с медиа'}[row.kind]||'Публикация')+' · '+date).replace(/\s+/g,' ').slice(0,125)
  const card={id:id(),title,platformId:format,status:'published',body,createdDate:date,publishDate:date,sourceKey,revision:1,metrics}
  if(keyword||bot||route.label){
   card.publicPath={keyword,bot,label:route.label,action:route.action}
   card.cta=route.action||(keyword?'Слово в комментарии «'+keyword+'»':'Перейти в бот')
  }
  if(route.productId&&doc.products?.some(p=>p.id===route.productId))card.productId=route.productId
  if(route.funnelId&&doc.funnels?.some(f=>f.id===route.funnelId)){
   card.funnelId=route.funnelId
   const f=doc.funnels.find(f=>f.id===route.funnelId)
   f.contentItemIds=[...new Set([...(f.contentItemIds||[]),card.id])];f.contentCount=f.contentItemIds.length
  }
  topic.contentItems.push(card);topic.formatIds=[...new Set([...topic.formatIds,format])]
  if(topic.contentItems.length>1)topic.revision=(topic.revision||1)+1
  sources.add(sourceKey);map.set(url,card);created++
 }
 if(topics.reduce((n,t)=>n+(t.contentItems?.length||0),0)>3000)throw Error('capacity')
 return {main:doc,result:{created,existing,conflicts}}
}


export function publicHistory(raw){
 const h=verifyHistory(raw)
 if(!h)return null
 const {at,fromDate,issues,igFlows,telegramJoins,followers}=h
 const posts=h.posts.map(({id,platform,kind,publishedAt,measured,url,title,metrics,matches,keyword,stale,prior,baseline,series})=>({
  id,platform,kind,publishedAt,measured,url:normalLink(url),title:String(title||(kind==='story'?'Сторис':'Публикация без подписи')+' · '+localDay(publishedAt)).slice(0,160),
  metrics:{...Object.fromEntries(Object.entries(metrics||{}).filter(([k,v])=>/^(views|reach|comments|likes|reactions|shares|saves|reposts|quotes|avgWatchSeconds|skipRate|follows|profileVisits|linkClicks)$/.test(k)&&Number.isFinite(v)&&v>=0)),matches:safeCount(matches)?matches:null},keyword,stale,prior,baseline,series
 }))
 return {at,fromDate,issues,igFlows,telegramJoins,followers,posts}
}
