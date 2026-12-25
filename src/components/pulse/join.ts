import type {Workspace} from '../../lib/editorial'
import type {PulseData,Row} from './PulseBoard'
export function canon(raw?:string){
 try{
 const u=new URL(raw||'')
 if(u.protocol!=='https:'||u.port||u.username||u.password)return ''
 const host=u.hostname.replace(/^www\./,'').replace(/^threads\.net$/,'threads.com'),path=u.pathname.replace(/^\/reels\//,'/reel/').replace(/\/$/,'')
 if(host==='instagram.com'&&/^\/(p|reel|tv)\/[\w-]+$|^\/stories\/[\w.]+\/\d+$/.test(path)||host==='threads.com'&&/^\/@[\w.]+\/post\/[\w-]+$/.test(path)||host==='t.me'&&/^\/\w+\/\d+$/.test(path))return 'https://'+host+path
 }catch{ /* No usable permalink */ }
 return ''
}
export type PulseSource=Pick<PulseData,'shop'|'shopUnavailable'|'history'> & {
 posts:Array<{url:string;kind:string;stale?:boolean;prior?:[string,number];publishedAt:string;reportingDate?:string;title?:string;metrics?:Record<string,number|null>}>
 owner?:string;archive?:string;collectedAt?:string;review?:PulseData['day'];reviewArchive?:{key:string;at:number;headline:string}[]
}
export function report(data:Workspace,today:string,name:string,social?:PulseSource):PulseData{
 const {main,publications}=data,events=main.blogEvents||[]
 const posts=(main.topics||[]).flatMap(t=>(t.contentItems||[]).map(m=>({...m,topic:t.title,idea:t.id,format:m.platformId,product:m.productId??t.productId,funnel:m.funnelId})))
 const products=main.products||[],funnels=(main.funnels||[]).map(f=>({id:f.id,name:f.keyword||f.product,ids:f.contentItemIds,cta:f.cta,products:[f.leadMagnetId,f.tripwireId,f.midTicketId,f.flagshipId,f.consultationId].filter(x=>x!=null) as number[]}))
 const rows:Row[]=[],seen=new Set<string>(),linked=new Set<number>()
 for(const p of social?.posts||[]){
  const url=canon(p.url)
  if(!url||seen.has(url)||p.kind==='reply')continue
  seen.add(url)
  const format=({thread:'threads',reel:'reels',post:'ig_post',story:'stories'} as Record<string,string>)[p.kind]||p.kind
  const match=posts.filter(m=>canon(m.metrics?.url)===url)
  const card=match.length===1&&match[0].format===format?match[0]:undefined
  if(card)linked.add(card.id)
  const metrics={...card?.metrics,...Object.fromEntries(Object.entries(p.metrics||{}).filter(([,v])=>typeof v==='number'&&Number.isFinite(v)&&v>=0))}
  rows.push({id:'net:'+url,url,delta:!p.stale&&p.prior&&p.metrics?.views!=null?p.metrics.views-p.prior[1]:undefined,conflict:!!match.length&&!card,material:card?.id,title:p.title||card?.title||'Без подписи',format,date:p.reportingDate||new Date(Date.parse(p.publishedAt)+7200000).toISOString().slice(0,10),metrics,product:card?.product,funnel:card?.funnel})
 }
 for(const m of posts){
  if(linked.has(m.id))continue
  const tracked=events.some(e=>e.id===m.id)
  if(!tracked&&m.status!=='published'&&!m.metrics?.url&&!m.metrics?.publishedDate&&!Object.values(m.metrics||{}).some(x=>typeof x==='number'))continue
  const conflict=seen.has(canon(m.metrics?.url))
  rows.push({id:'card:'+m.id,title:m.title,format:m.format,date:m.metrics?.publishedDate||(m.status==='published'?m.publishDate:''),url:m.metrics?.url,metrics:conflict?{}:{...m.metrics},material:m.id,product:m.product,funnel:m.funnel,conflict})
 }
 for(const r of rows){
  const list=events.filter(e=>e.id===r.material)
  const orders=new Map<string,number>()
  for(const {kind,order,amount} of list)if(order)orders.set(order,(orders.get(order)||0)+(kind==='paid'?amount:-amount))
  r.orders=Array.from(orders,([id,net])=>{
   const meta=list.find(e=>e.order===id&&e.kind==='order')
   return {id,net:net/100,paid:list.some(e=>e.order===id&&e.kind==='paid'),product:meta?.product,funnel:meta?.funnel}
  })
  if(list.some(e=>e.kind==='paid')){
   r.metrics.sales=r.orders.filter(o=>o.net>0).length
   r.metrics.money=Array.from(orders.values()).reduce((a,b)=>a+b,0)/100
  }
  for(const [field,kind] of [['responses','contact'],['leads','intent']] as const){
   const n=list.filter(e=>e.kind===kind).length
   if(n)r.metrics[field]=n
  }
 }
 const statsAt=Date.parse(social?.collectedAt)||undefined
 return {shop:social?.shop,shopUnavailable:social?.shopUnavailable,history:social?.history,name,today,posts,plan:publications.items||[],products,funnels,rows,statsAt,statsOld:!!statsAt&&Date.now()-statsAt>7200000,unlinked:new Set(events.filter(e=>e.order&&!posts.some(m=>m.id===e.id)).map(e=>e.order)).size}
}
