import {normalLink} from './history-model.mjs'
// No privileged operations here. The server job runs only for a separately verified account.
const items=m=>(m.topics||[]).flatMap(t=>t.contentItems||[])
const slots=f=>[f.leadMagnetId,f.tripwireId,f.midTicketId,f.flagshipId,f.consultationId].filter(Number.isSafeInteger)
const numeric=(n,max=100000000)=>Number.isFinite(n)&&n>=0&&n<=max
const label=(s,n=180)=>typeof s==='string'?s.trim().slice(0,n):''
const valid=t=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t)&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString().slice(0,10)===t
export function pairs(m){
 return (m.funnels||[]).filter(f=>f.active).flatMap(f=>(m.products||[]).filter(p=>p.status==='active'&&slots(f).includes(p.id)).map(p=>({productId:p.id,funnelId:f.id,product:label(p.name),keyword:label(f.keyword,40),action:label(f.cta),next:slots(f).filter(x=>x!==p.id).map(id=>m.products.find(x=>x.id===id&&x.status==='active')?.name).filter(Boolean)})))
}
export const today=(at=Date.now())=>new Date(at+7200000).toISOString().slice(0,10)
const iso=(s,n)=>new Date(Date.parse(s)+n*86400000).toISOString().slice(0,10)
const tasks=[
 ['Как показать, сколько ручной работы снимает ИИ','Покажи одну задачу до и после. Укажи только замеренное время.','matches'],
 ['Разбор ошибки в тексте ИИ','Покажи первую версию, одну правку и новый результат.','saves'],
 ['С чего начинается система блога','Покажи одну связку от голосового до первого черновика.','comments'],
 ['Решение одной задачи подписчика','Покажи способ проверки результата. Не придумывай клиента.','matches']
]
export function plan(m,date=today()){
 const s=m.editorial?.studio||{}
 const pair=pairs(m).find(p=>p.productId===s.productId&&p.funnelId===s.funnelId)
 const start=valid(s.start)?s.start:date
 const n=Math.min(3,Math.max(0,Math.floor((Date.parse(date)-Date.parse(start))/604800000)))
 const test=tasks[n]
 return {enabled:s.enabled===true,route:pair||null,start,end:iso(start,29),day:Math.floor((Date.parse(date)-Date.parse(start))/86400000)+1,week:n+1,task:test[0],angle:test[1],metric:test[2],goal:s.goal||'',ideas:(m.topics||[]).filter(t=>!t.archived&&t.isIdeaBank!==false&&!t.sourceKey?.startsWith('review-')&&!['social-history','blog-run'].includes(t.source)&&(!t.productId||t.productId===pair?.productId)&&/нейросет|(?:^|\s)ии(?=\s|$|[.,!?])|блог|контент|агент|промпт|автоматизац|gpt|разбор/iu.test(t.title)).map(t=>label(t.title,120)).filter(x=>!/@|https?:|\d{8}/i.test(x)).slice(0,18),received:(s.runs||[]).slice(-12).map(r=>r.key),previous:(s.runs||[]).slice(-6).map(r=>r.headline),lessons:(s.notes||[]).filter(x=>x.verdict==='repeat').slice(-3).map(x=>label(x.note,150))}
}
export function editStudio(m,input,fail){
 const prev=m.editorial.studio||{}
 if(input.mode==='settings'){
  const {enabled,productId,funnelId,amount,price,capacity,conversion}=input
  if(typeof enabled!=='boolean'||![amount,price,capacity].every(x=>Number.isSafeInteger(x)&&numeric(x))||!numeric(conversion,100))fail('Сверь цель, количество мест, цену и процент.')
  if(enabled&&!pairs(m).some(x=>x.productId===productId&&x.funnelId===funnelId))fail('Выбери активный продукт из действующей воронки.')
  m.editorial.studio={...prev,enabled,productId:enabled?productId:prev.productId,funnelId:enabled?funnelId:prev.funnelId,goal:label(input.goal),amount,price,capacity,conversion}
 }else if(input.mode==='note'){
  if(!valid(input.date)||input.date>today()||!['repeat','change','stop','observe'].includes(input.verdict)||!numeric(input.minutes,1440)||!numeric(input.cost)||!label(input.note,600))fail('Укажи дату, вывод, минуты и расходы.')
  const note={date:input.date,note:label(input.note,600),minutes:input.minutes,cost:input.cost,verdict:input.verdict}
  m.editorial.studio={...prev,notes:[...(prev.notes||[]).filter(x=>x.date!==note.date),note].sort((a,b)=>a.date.localeCompare(b.date)).slice(-366)}
 }else fail('Неизвестный режим.')
}
export function measure(m,h,date,shop){
 const actual=h.posts.filter(x=>x.kind!=='reply')
 const map=new Set(items(m).filter(x=>x.status==='published').map(x=>normalLink(x.metrics?.url)).filter(Boolean))
 const paired=actual.flatMap(x=>{
  const series=x.series||[],a=series.find(r=>r[0]===iso(date,-1)),b=series.find(r=>r[0]===date)
  return !x.stale&&a&&b?[b[1]-a[1]]:[]
 })
 const byNetwork={}
 for(const key of ['instagram','threads','telegram']){
  const group=actual.filter(x=>x.platform===key)
  byNetwork[key]={followers:h.followers?.[date]?.[key]??null,posts:group.length,views:group.some(p=>p.metrics.views!=null)?group.reduce((n,p)=>n+(p.metrics.views||0),0):null}
 }
 const linked=shop?.days?.filter(x=>x.material!=null&&x.date===date)||[]
 return {date,at:h.at,networks:byNetwork,count:actual.length,coverage:paired.length,growth:paired.length?paired.reduce((n,v)=>n+v,0):null,known:actual.filter(x=>map.has(normalLink(x.url))).length,orders:shop?linked.reduce((n,x)=>n+x.paid,0):null,net:shop?linked.reduce((n,x)=>n+x.gross-x.returned,0):null}
}
export function processDay({main:original,publications},h,daily,shop,apply,date=today()){
 const main=structuredClone(original)
 main.editorial??={slots:[],weeks:{}}
 if(!main.editorial.studio){
  const preferred=pairs(main).find(p=>p.keyword==='РАЗБОР'&&/25.минут|бесплатн/i.test(p.product))
  main.editorial.studio={enabled:!!preferred,productId:preferred?.productId,funnelId:preferred?.funnelId,goal:'Проверить спрос на разбор одной задачи с ИИ',amount:0,capacity:0,conversion:0,price:0}
 }
 const s=main.editorial.studio
 s.start??=date
 const p=plan(main,date)
 if(!s.enabled)return {main,publications,result:{state:'paused'}}
 if(h.at&&today(Date.parse(h.at))===date){
  const snapshot=measure(main,h,date,shop)
  const last=s.days?.at(-1)
  if(!last||last.date!==date||last.at<snapshot.at||last.at===snapshot.at&&['known','orders','net'].some(key=>snapshot[key]!==last[key]))s.days=[...(s.days||[]).filter(x=>x.date!==date),snapshot].slice(-366)
 }
 const finish=state=>({main,publications,result:{state}})
 if(!p.route)return finish('needs_route')
 if(!daily||daily.date!==date||!daily.job)return finish('waiting')
 const job=daily.job
 if(job.productId!==p.route.productId||job.funnelId!==p.route.funnelId||job.keyword!==p.route.keyword)return finish('changed_route')
 if(!/^[0-9a-f]{24}$/.test(daily.key)||daily.screens?.length!==6||![daily.headline,daily.text,daily.threads,daily.reels,...daily.screens].every(v=>typeof v==='string'&&v.trim()&&v.length<3000))throw Error('bad draft')
 const k='review-'+daily.key
 if((s.runs||[]).some(x=>x.key===daily.key||x.date===date&&!job.voice&&!x.voice||job.voice&&job.voice===x.voice))return finish('already')
 const old=main.topics.find(t=>t.sourceKey===k)
 if(old&&old.contentItems?.length!==4)return finish('manual')
 const idea={title:daily.headline,sourceKey:k,source:'blog-run',productId:p.route.productId,materials:['tg_post','threads','reels','carousel'].map((platformId,i)=>({
  sourceKey:k+'-'+platformId,platformId,title:daily.headline,body:[daily.text,daily.threads,daily.reels,''][i],
  ...(i===3?{blocks:daily.screens.map(text=>({text}))}:{}),productId:p.route.productId,funnelId:p.route.funnelId,cta:p.route.action
 }))}
 const next=old?{main,publications}:apply(main,publications,{type:'bundle.import',input:{ideas:[idea]}})
 const topic=next.main.topics.find(t=>t.sourceKey===k)
 if(!old)topic.isIdeaBank=false
 const ids=topic.contentItems.map(m=>m.id)
 if(!old&&(ids.length!==4||topic.contentItems.some(m=>m.status!=='in_progress'||m.funnelId!==p.route.funnelId||m.productId!==p.route.productId)))throw Error('invalid route')
 const profile=next.main.editorial.studio
 profile.runs=[...(profile.runs||[]),{date,key:daily.key,ids,topic:topic.id,headline:daily.headline,voice:job.voice||undefined,task:label(job.task)||p.task,metric:p.metric,week:p.week,at:daily.at,productId:old?topic.contentItems[0]?.productId:p.route.productId,funnelId:old?topic.contentItems[0]?.funnelId:p.route.funnelId}].slice(-180)
 return {...next,result:{state:old?'manual':'drafted',ids}}
}
