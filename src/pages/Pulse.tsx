import {NextIdea} from '@/components/pulse/NextIdea'
import React,{useCallback,useEffect,useState} from 'react'
import {useAuth} from '@/lib/authContext'
import {useEditorial} from '@/lib/editorialContext'
import {useCardNavigation} from '@/lib/editorialNavigation'
import {todayKey,weekStart} from '@/lib/editorial'
import PulseBoard from '@/components/pulse/PulseBoard'
import {report,canon,type PulseSource} from '@/components/pulse/join'

export default function Pulse(){
 const {data,error,refresh,command}=useEditorial(),{user}=useAuth(),cards=useCardNavigation()
 const [archive,setArchive]=useState('')
 const [selected,setPair]=useState('')
 const request=React.useRef(0)
 const [social,setSocial]=useState<PulseSource>(),[issue,setIssue]=useState('')
 const load=useCallback(async()=>{
  const seq=++request.current
  if(!user?.isAdmin)return
  try{
   const reply=await fetch('/api/social-insights'+(archive?'?review='+archive:''),{credentials:'include',cache:'no-store',headers:{'x-karta-account':user.id},signal:AbortSignal.timeout(14000)})
   if(!reply.ok)throw Error()
   const s=await reply.json()
   if(!Array.isArray(s.posts))throw Error()
   if(seq!==request.current)return
   setSocial({...s,owner:user.id,archive});setIssue('')
  }catch{if(seq!==request.current)return;setSocial(undefined);setIssue('Нет свежей выгрузки соцсетей. Показаны данные карточек Карты.')}
 },[user?.id,user?.isAdmin,archive])
 useEffect(()=>{void load();const t=setInterval(load,600000);return()=>clearInterval(t)},[load])
 if(!data)return <p className="p-5">{error||'Загружаю Карту…'}</p>
 const scoped=social?.owner===user?.id?social:undefined
 const draft=scoped?.archive===archive?scoped?.review:undefined
 const today=todayKey(),d=report(data,today,user?.name?.trim()?.split(' ')[0]||'друг',scoped)
 d.ideas=data.main.topics?.filter(t=>!t.archived&&t.source!=='social-history'&&t.source!=='blog-run').map(t=>({id:t.id,title:t.title}))
 if(draft){
  d.day={...draft,issues:[...(draft.issues||[]),...(archive?['Архив за '+draft.date]:draft.date!==today?['Последний готовый выпуск за '+draft.date]:[])]}
  d.news=archive?[]:draft.news||[]
  d.saved=data.main.topics?.find(t=>t.sourceKey==='review-'+draft.key)?.id
 }
 d.goal=data.main.editorial?.weeks?.[weekStart(today)]?.goal
 const options=d.funnels.filter(f=>data.main.funnels.some(x=>x.id===f.id&&x.active)).flatMap(f=>data.main.products.filter(p=>p.status==='active'&&f.products?.includes(p.id)).map(p=>({id:draft?.key+'|'+f.id+'|'+p.id,f,p})))
 const target=options.find(o=>o.id===selected)
 const bind=options.length?<label className="kd-bind">Куда ведёт выпуск
 <select aria-label="Продукт утреннего выпуска" value={target?.id||''} onChange={e=>setPair(e.target.value)}><option value="">Оставить без воронки</option>
 {options.map(o=><option key={o.id} value={o.id}>{o.f.name} → {o.p.name}</option>)}</select>
 {target&&<small>Для всех четырёх черновиков · {target.p.name}. Проверь призыв перед публикацией.</small>}</label>:null
 async function update(cmd?:string,x?:{source?:string;card?:number;idea?:number;title?:string;kind?:string;order?:string;amount?:number;id?:string;funnel?:string;product?:number}){
  if(!cmd){await Promise.all([load(),refresh()]);return}
  if(cmd==='saveDay'&&draft){
   const key='review-'+draft.key
   const materials=['tg_post','threads','reels','carousel'].map((platformId,i)=>({
    sourceKey:key+'-'+platformId,platformId,...(target?{funnelId:target.f.id,productId:target.p.id,cta:target.f.cta}:{}),title:draft.headline,body:[draft.text,draft.threads,draft.reels,''][i],
    ...(i===3?{blocks:draft.screens.map((text:string)=>({text}))}:{})
   }))
   await command('bundle.import',{ideas:[{title:draft.headline,sourceKey:key,source:(draft.urls||[]).join(' '),materials}]})
   return
  }
  const r=d.rows.find(r=>r.id===x.source)
  if(cmd==='import'&&r?.url&&canon(r.url)&&!r.conflict&&!r.material){
   await command('material.importPublished',{ideaId:x.idea,title:x.title,url:canon(r.url),platformId:r.format,publishedDate:r.date})
   return
  }
  const m=data!.main.topics?.flatMap(t=>t.contentItems).find(m=>m.id===(cmd==='connect'?x.card:r?.material))
  if(!m||!r)throw Error('Выбери публикацию в Карте.')
  if(cmd==='connect'){
   if(m.platformId!==r.format||!canon(r.url)||r.material||m.metrics?.url||r.conflict)throw Error('Сверь формат и ссылку в карточке.')
   await command('material.metrics',{id:m.id,revision:m.revision||1,metrics:{...m.metrics,url:r.url,publishedDate:r.date||m.metrics?.publishedDate}})
  }else if(cmd==='outcome'){
   await command('material.outcome',{id:m.id,revision:m.revision||1,kind:x.kind,order:x.order,amount:x.amount,code:x.id,funnel:x.funnel,product:x.product})
  }
 }
 if(!d.posts.length&&!d.products.length&&!d.rows.length&&!d.funnels.length)return <header className="px-6 pt-6 max-w-3xl mx-auto"><h1 className="text-2xl font-semibold">{d.name}, привет</h1><p className="py-2">Здесь появятся результаты твоих публикаций. Начни с продукта или идеи.</p><a className="text-primary" href="/products?action=new-product">Создать продукт ↗</a></header>
 return <>{(error||issue)&&<p className="px-5 pt-3 text-sm" role="status">{error||issue}</p>}<PulseBoard data={d} bind={bind} archive={archive} pickArchive={setArchive} entries={scoped?.reviewArchive} planner={<NextIdea board={d}/>} openCard={id=>cards.open({material:id})} update={update}/></>
}
