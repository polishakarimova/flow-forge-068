import {useState} from 'react'
import {useEditorial} from '@/lib/editorialContext'
import {useCardNavigation} from '@/lib/editorialNavigation'
import type {PulseData} from './PulseBoard'
const terms=(s:string)=>new Set((s.toLowerCase().replace(/ё/g,'е').match(/[a-zа-я0-9]+/g)||[]).filter(x=>x==='ии'||x.length>=4&&!['когда','если','почему','себя','меня','этот','такой','чтобы','можно','который','через','которые'].includes(x)).map(x=>/^монт/.test(x)?'монт':x.slice(0,5)))
const overlap=(a:Set<string>,b:Set<string>)=>[...a].filter(x=>b.has(x)).length
export function NextIdea({board:b}:{board:PulseData}){
 const {data,command,busy}=useEditorial(),cards=useCardNavigation()
 const [product,pick]=useState(''),[route,choose]=useState(''),[format,change]=useState('tg_post'),[goal,aim]=useState('Обсуждение'),[err,say]=useState(''),[query,search]=useState(''),[selected,select]=useState('')
 if(!data)return null
 const products=(data.main.products||[]).filter(p=>p.status!=='archived').sort((a,b)=>Number(b.status==='active')-Number(a.status==='active'))
 const p=products.find(p=>String(p.id)===product)||products[0]
 if(!p)return null
 const funnels=b.funnels.filter(f=>f.products?.includes(p.id)),link=funnels.find(f=>f.id===route)
 const target=terms(p.name+' '+(p.description||''))
 const recent=b.day?.date===b.today?b.news||[]:[]
 const ranked=(data.main.topics||[]).filter(t=>!t.archived&&t.source!=='social-history'&&t.source!=='blog-run'&&(!t.productId||t.productId===p.id)&&t.title.toLowerCase().includes(query.toLowerCase().trim())).map(t=>{
  const tok=terms(t.title),fit=overlap(tok,target),signal=recent.find(n=>n.count>0&&overlap(terms(n.name),tok))
  const hits=b.rows.filter(r=>r.url&&!r.conflict&&r.metrics.views!=null&&overlap(tok,terms(r.title))>=2).sort((a,b)=>b.metrics.views!-a.metrics.views!)
  const score=(t.productId===p.id?8:0)+Math.min(4,fit)*2+Number(!!signal)*3+Number(!!hits.length)*2+Number(!t.contentItems.length)
  return {t,signal,fit,score,proof:hits[0]}
 }).filter(x=>x.score>1||query.trim()).sort((a,b)=>b.score-a.score)
 const item=ranked.find(x=>String(x.t.id)===selected)||ranked[0]
 const hook=item?.t.title.trim()||''
 const cta=link?.cta||(goal==='Обсуждение'?'Какой шаг у тебя занимает больше всего времени?':goal==='Заявки'?'Хочешь разобрать свой пример? Напиши мне, что за задача.':'')
 async function save(body:string){
  if(!item)return
  say('')
  try{
   const result=await command('material.suggest',{ideaId:item.t.id,productId:p.id,platformId:format,funnelId:link?.id,cta,body})
   if(result.id)cards.open({material:Number(result.id)})
  }catch(e){say(e instanceof Error?e.message:'Не удалось сохранить')}
 }
 return <details className="idea-planner history border rounded-xl p-4"><summary>Что выпустить дальше · {p.name}</summary>
 <div className="history-tools">
 <select aria-label="Для какого продукта" value={p.id} onChange={e=>{pick(e.target.value);choose('');select('');search('')}}>{products.map(p=><option key={p.id} value={p.id}>{p.name}{p.status!=='active'?' · на подготовке':''}</option>)}</select>
 <select aria-label="Зачем" value={goal} onChange={e=>{aim(e.target.value);choose('')}}>{['Обсуждение','Заявки','Охват'].map(s=><option key={s}>{s}</option>)}</select>
 <select aria-label="Куда вести" value={route} onChange={e=>choose(e.target.value)}><option value="">Без воронки</option>{funnels.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select>
 <select aria-label="Что подготовить" value={format} onChange={e=>change(e.target.value)}>{Object.entries({tg_post:'Telegram',reels:'Reels',threads:'Threads',carousel:'Карусель',stories:'Сторис'}).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
 <input aria-label="Искать в идеях" placeholder="Искать в своих идеях" value={query} onChange={e=>{search(e.target.value);select('')}}/>
 <div className="history-tools">{ranked.slice(0,4).map(({t})=><button key={t.id} aria-pressed={item?.t===t} onClick={()=>select(String(t.id))}>{t.title.slice(0,95)}</button>)}</div>
 {item?<><small>{item.t.productId===p.id?'Идея связана с продуктом':item.fit?'Совпали слова в теме и описании продукта':'Возможная тема для проверки'} · <button onClick={()=>cards.open({idea:item.t.id})}>Открыть исходную идею</button></small>
 {item.proof&&<p>Выходило по близкой теме · <a href={item.proof.url} target="_blank" rel="noreferrer">{item.proof.title.slice(0,75)} · {item.proof.metrics.views} просмотров ↗</a></p>}
 {item.signal&&<p>В сегодняшнем обзоре · {item.signal.name} · упоминаний {item.signal.count}</p>}
 <p>Варианты начала</p>
 {[hook,item.signal?'Что из новостей по теме «'+item.signal.name+'» пригодится на практике? Разберём «'+hook+'».':goal==='Заявки'?'Разберу на одном примере, с чего начать. Задача — «'+hook+'».':goal==='Обсуждение'?'А как это происходит у вас? Мой пример — «'+hook+'».':'С чего начать, если задача звучит так — «'+hook+'»?'].map(body=><div className="history-line" key={body}><span>{body}</span><button disabled={busy} onClick={()=>save(body)}>Открыть в черновике</button></div>)}
 <p>{cta||'Без призыва'}{link?' · '+link.name:''}</p><small>Только по кнопке создаётся черновик. Идея остаётся в банке. В расписание ничего не попадает.</small></>:<p>Нет совпадений. Попробуй другое слово или продукт.</p>}
 {err&&<p role="alert">{err}</p>}</details>
}
