import {Strategy,Production,Casebook,Team,Priorities} from './Studio'
import {useState} from 'react'
import {ArrowUpRight, ArrowRight, RefreshCw, Sparkles, CircleCheck, CircleAlert, ChevronRight, CalendarDays, Layers, Activity, ChartColumn, Network} from 'lucide-react'
import {useEditorial} from '@/lib/editorialContext'
import type {PulseData} from './PulseBoard'
import {networks} from './History'
import './desk.css'

export type Tab='today'|'links'|'results'|'health'|'strategy'|'production'|'experiment'|'team'
type Props={board:PulseData;tab:Tab;change:(t:Tab)=>void;refresh:()=>void;busy:boolean;preview?:string;archive?:string}
const num=(n:number)=>n.toLocaleString('ru-RU')
const stamp=(v?:string|number)=>v?new Date(v).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Kaliningrad'}):'нет данных'
const tabs=[['today','Сегодня',CalendarDays],['strategy','Стратегия',Sparkles],['production','Производство',Layers],['links','Связи',Network],['results','Показатели',ChartColumn],['experiment','Эксперимент',ChartColumn],['team','Команда',Network],['health','Автоматизация',Activity]] as const
function paths(d:PulseData){
 return d.posts.filter(m=>m.status==='published'&&m.metrics?.url).map(m=>{
  const row=d.rows.find(r=>r.material===m.id&&!r.conflict)
  const route=d.funnels.find(f=>f.id===m.funnel||f.ids?.includes(m.id))
  const p=d.products.find(p=>p.id===m.product)
  return {m,row,route,p}
 }).filter(x=>!!x.row)
}
export function Desk({board:d,tab,change,refresh,busy,preview,archive}:Props){
 const {data}=useEditorial()
 const h=d.history,live=paths(d),ps=h?.posts||[]
 const active=data?.main.products?.filter(p=>p.status==='active')||[]
 const stats=ps.filter(p=>p.metrics.views!=null)
 const names=['instagram','threads','telegram'] as const
 const money=(d.shop?.days||[]).filter(x=>x.material!=null&&x.paid)
 const launches=d.shop?.days.filter(x=>x.material!=null).reduce((n,x)=>n+x.starts,0)
 const day=d.day,ok=day?.date===d.today&&!archive
 const toDay=()=>{change('today');requestAnimationFrame(()=>{const el=document.querySelector<HTMLDetailsElement>('.pb .issue-review');if(el){el.open=true;el.scrollIntoView({block:'start'})}})}
 const ig=h?.igFlows.find(r=>r.days===30)
 return <div className="kd">
  <div className="kd-top"><div><span className="kd-date">{new Date(d.today+'T12:00:00Z').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'})}</span>
  <h1>{d.name||'друг'}, <em>привет</em></h1></div>
  <button className="kd-update" onClick={refresh} disabled={busy}><RefreshCw size={15}/>{busy?'Обновляю…':'Обновить'}</button></div>
  <div className="kd-tabs">{tabs.map(([key,title,Icon])=><button key={key} aria-pressed={tab===key} onClick={()=>change(key)}><Icon size={17}/>{title}</button>)}</div>
  {tab==='today'&&<>
   <div className="kd-head">
   <div className="kd-feature">
    <div><span className="kd-tag"><Sparkles size={14}/>{archive?'Архив':ok?'Выпуск готов':day?'Последний выпуск':'План на сегодня'}</span>
    <h2>{day?.headline||d.goal||'Что выпустить дальше?'}</h2>
    <p>{day?stamp(day.at)+' · '+(day.screens?.length||0)+' слайдов · 3 текста':active.length?'Выбери продукт и подготовь материал для него.':'Определи, к какому предложению будет вести публикация.'}</p>
    {day?<button className="kd-cta" onClick={toDay}>Открыть выпуск <ArrowRight size={16}/></button>:<a className="kd-cta" href={active.length?'/content':'/products'}>{active.length?'К материалам':'К продуктам'} <ArrowRight size={16}/></a>}{active.length>0&&day&&<button className="kd-idea" onClick={()=>{const x=document.querySelector<HTMLDetailsElement>('.pb details.idea-planner');if(x){x.open=true;x.scrollIntoView({block:'start'})}}}>Подобрать идею</button>}</div>
    {preview&&<button className="kd-print" aria-label="Посмотреть карусель" onClick={toDay}><img src={preview} alt="Обложка выпуска"/></button>}
   </div>
   <div className="kd-brief">
   <h2>В фокусе</h2>
   {ig?<a href="/analytics?network=instagram"><span>Instagram · 30 дней<strong>{ig.joined-ig.left>0?'+':''}{ig.joined-ig.left} подписчиков</strong><small>Пришли {ig.joined} · ушли {ig.left}</small></span><ArrowUpRight size={17}/></a>:<a href="/calendar">План публикаций <ArrowUpRight size={17}/></a>}
   <button onClick={()=>change('links')}><span>Путь к продукту<strong>{live.filter(x=>x.route&&x.p).length} из {live.length} с продуктом и воронкой</strong></span><ChevronRight size={17}/></button>
   <a href="/products"><span>Продуктовая линейка<strong>Активные · {active.length} &nbsp; Черновики · {data?.main.products?.filter(p=>p.status==='draft').length||0}</strong></span><ArrowUpRight size={17}/></a>
   </div></div>
   <Priorities b={d}/>{h&&<><div className="kd-title"><h2>Блог в цифрах</h2><span>с {h.fromDate.split('-').reverse().join('.')} · замер {stamp(h.at)}</span></div>
   <div className="kd-kpis">
   <button onClick={()=>change('results')}>Просмотры<strong>{stats.length?num(stats.reduce((n,p)=>n+(p.metrics.views||0),0)):'—'}</strong><small>{stats.length} из {ps.length} материалов</small></button>
   {names.map(n=>{const rows=ps.filter(p=>p.platform===n),counts=rows.filter(p=>p.metrics.views!=null);return <a key={n} href={'/analytics?network='+n}><i className={'kd-mark '+n}/>{networks[n]}<strong>{counts.length?num(counts.reduce((t,p)=>t+(p.metrics.views||0),0)):'—'}</strong><small>Публикаций · {rows.length}</small></a>})}
   </div></>}
   {d.shop&&<button className="kd-payment" onClick={()=>change('links')}><span>Покупки по ссылкам из блога<strong>{money.length?num(money.reduce((n,x)=>n+x.gross-x.returned,0))+' ₽':'Нет подтверждённых оплат по постам'}</strong></span><span>Запуски с меткой · {launches} <ChevronRight size={16}/></span></button>}
   {ps.some(p=>p.stale)&&<small className="kd-note">Для {ps.filter(p=>p.stale).length} из {ps.length} публикаций доступны только архивные данные. Их прирост не учитывается.</small>}
  </>}
  {tab==='results'&&h&&<Changes board={d} open={()=>change('links')}/>}
  {tab==='strategy'&&<Strategy b={d}/>}
  {tab==='production'&&<Production b={d}/>}
  {tab==='experiment'&&<Casebook b={d}/>}
  {tab==='team'&&<Team b={d}/>}
  {tab==='links'&&<Links board={d}/>}
  {tab==='health'&&<Health board={d} archive={archive}/>}
 </div>
}

function Health({board:d,archive}:{board:PulseData;archive?:string}){
 const h=d.history,s=d.shop,day=d.day
 const fresh=(t:string|undefined,min:number)=>!!t&&Date.now()-Date.parse(t)<min*60000
 const items=[
  ['Соцсети',fresh(h?.at,120)&&!h?.issues?.length,'Сбор каждый час · '+stamp(h?.at),'/analytics'],
  ['Выпуск и карусель',!archive&&day?.date===d.today&&day?.screens?.length===6,archive?'Выбран архив. Вернись к последнему выпуску.':'Ожидается к 09:00 · последний выпуск '+stamp(day?.at),'/home'],
  ['Радар тем',!archive&&day?.date===d.today&&!!d.news?.length,'Тем в выпуске · '+(archive?'архив':d.news?.length||0),'/home'],
  ['Заказы из Telegram',fresh(s?.at,30),'Проверка каждые 10 минут · '+stamp(s?.at),'/analytics'],
 ] as const
 if(!h&&!s&&!day)return <div className="kd-section"><h2>Данные автоматизации пока недоступны</h2><p>Проверить подключение можно в разделе агентов.</p><a className="kd-item" href="/agents">Агенты ↗</a></div>
 return <div className="kd-section"><h2>Что обновилось</h2><p>Проверка по времени последнего результата. Время Калининграда.</p>
 {items.map(([title,ok,detail,url])=><a className="kd-item" href={url} key={title}>{ok?<CircleCheck size={19} color="#34724e"/>:<CircleAlert size={19} color="#9b671e"/>}<span><strong>{title} · {ok?'есть данные':'проверить'}</strong>{detail}</span><ArrowUpRight size={16}/></a>)}
 {h?.issues?.map((issue,i)=><p key={i}>{issue}</p>)}
 <div className="kd-item"><CircleAlert size={19}/><span><strong>ChatPlace · запуск не подтверждён</strong>Проверь привязку Instagram и правило в кабинете. Текст и ссылка на бота доступны в карточке Reels.</span><a href="https://app.chatplace.io/" target="_blank" rel="noreferrer">Открыть ↗</a></div>
 <div className="kd-item"><Layers size={19}/><span><strong>Монтаж · локальная студия</strong>Видеоверсия слайдов собирается на сервере. Для исходников с компьютера нужен включённый ПК. Публикации требуют согласования.</span><a href="/calendar">Календарь ↗</a></div></div>
}

function Links({board:d}:{board:PulseData}){
 const {data,command,busy}=useEditorial()
 const [q,search]=useState(''),[mode,filter]=useState('all'),[max,more]=useState(8)
 const [pick,select]=useState(0),[pair,choose]=useState(''),[msg,tell]=useState('')
 if(!data)return null
 const posts=data.main.topics.flatMap(t=>t.contentItems||[]),byId=new Map(posts.map(m=>[m.id,m]))
 const all=paths(d).map(x=>({...x,raw:byId.get(x.m.id)}))
 const active=data.main.products.filter(p=>p.status==='active')
 const pairs=d.funnels.filter(f=>data.main.funnels.some(x=>x.id===f.id&&x.active)).flatMap(f=>active.filter(p=>f.products?.includes(p.id)).map(p=>({p,f})))
 const list=all.filter(x=>mode==='all'||(mode==='path'?x.raw?.publicPath||x.m.cta:mode==='done'?x.p&&x.route:!x.p||!x.route)).filter(x=>[x.m.title,x.raw?.publicPath?.label,x.raw?.publicPath?.keyword,x.route?.name,x.p?.name].join(' ').toLowerCase().includes(q.trim().toLowerCase())).sort((a,b)=>Number(!!b.raw?.publicPath)-Number(!!a.raw?.publicPath)||(b.row?.date||'').localeCompare(a.row?.date||''))
 return <div className="kd-section">
 <h2>От публикации до заказа</h2>
 <p>Публикаций с явным призывом · {all.filter(x=>x.raw?.publicPath||x.m.cta).length} из {all.length}. Выбирай продукт и воронку, только если пост действительно вёл к ним.</p>
 <div className="kd-picks">{d.funnels.map(f=><a href={'/home?funnel='+encodeURIComponent(f.id)+'#results'} key={f.id}><strong>{f.name}</strong>{f.cta||'Открыть результаты'} ↗</a>)}</div>
 <details><summary>Активные продукты · {active.length} и черновики · {data.main.products.filter(p=>p.status==='draft').length}</summary>
 {['active','draft'].map(status=><div key={status}><h3>{status==='active'?'Активные':'Черновики и идеи'}</h3>
 {data.main.products.filter(p=>p.status===status).map(p=><a className="kd-item" key={p.id} href={'/home?product='+p.id+'#results'}>{p.name} <ArrowUpRight size={15}/></a>)}</div>)}<a href="/products">Управлять продуктами ↗</a></details>
 <div className="kd-filter"><input type="search" aria-label="Поиск связей" placeholder="Пост, слово или продукт" value={q} onChange={e=>{search(e.target.value);more(8)}}/><select aria-label="Фильтр связей" value={mode} onChange={e=>{filter(e.target.value);more(8)}}><option value="all">Все публикации</option><option value="path">С призывом</option><option value="open">Без полной связки</option><option value="done">С продуктом и воронкой</option></select></div>
 <span role="status">{msg||'Найдено · '+list.length}</span>
 {list.slice(0,max).map(({m,raw,row,p,route})=>{
  const path=raw?.publicPath
  const s=d.shop?.days.filter(x=>x.material===m.id)
  const paid=s?.filter(x=>x.paid)
  const options=pairs.filter(o=>(!p||p.id===o.p.id)&&(!route||route.id===o.f.id))
  const selected=options.find(x=>x.f.id+'|'+x.p.id===pair)
  const save=async()=>{
   if(!selected||!raw)return
   try{
    await command('material.route',{id:m.id,revision:raw.revision||1,funnelId:selected.f.id,productId:selected.p.id})
    tell('Связь сохранена · '+selected.p.name);select(0)
   }catch{tell('Связь не сохранена. Обнови Карту и сверь карточку.')}
  }
  return <div className="kd-path" key={m.id}><div className="kd-flow">
   <span><small>{row?.date?.split('-').reverse().join('.')} · {({reels:'Reels',carousel:'Карусель',stories:'Сторис',tg_post:'Telegram',threads:'Threads'} as Record<string,string>)[m.format]||'Instagram'}</small><a href={'/content?material='+m.id}>{m.title.slice(0,98)} ↗</a></span>
   <span><small>{path?.keyword||'Действие'}</small>{path?.action||m.cta||'Без явного призыва'}{row?.metrics.matches!=null&&<small>Ответов · {row.metrics.matches}</small>}</span>
   <span><small>{route?.name||'Воронка не выбрана'}</small>{p?.name||path?.label||'Продукт не указан'}<small>{paid?.length?num(paid.reduce((n,x)=>n+x.gross-x.returned,0))+' ₽ по метке':'Нет связанных оплат бота'}</small></span>
   </div><div className="kd-actions"><a href={'/home?post='+m.id+'#results'}>Показатели ↗</a>{row?.url?.startsWith('https://')&&<a href={row.url} target="_blank" rel="noreferrer">Оригинал ↗</a>}
   {(!route||!p)&&!!options.length&&<button onClick={()=>{select(pick===m.id?0:m.id);choose('');tell('')}}>{pick===m.id?'Отмена':'Связать с продуктом'}</button>}</div>
   {pick===m.id&&<div className="kd-filter"><select aria-label="Воронка и продукт" value={pair} onChange={e=>choose(e.target.value)}><option value="">Выбери связку</option>{options.map(x=><option key={x.f.id+'|'+x.p.id} value={x.f.id+'|'+x.p.id}>{x.f.name} → {x.p.name}</option>)}</select>
   {selected&&<button className="kd-cta" onClick={save} disabled={busy}>Сохранить связь</button>}</div>}
  </div>
 })}
 {max<list.length&&<button onClick={()=>more(max+10)}>Показать ещё</button>}
 <a className="kd-item" href="/map">Посмотреть на карте связей <ArrowUpRight size={16}/></a></div>
}

function Changes({board:d,open}:{board:PulseData;open:()=>void}){
 const h=d.history!
 const [net,change]=useState('')
 const [period,look]=useState(1)
 const end=new Date(Date.parse(h.at)+7200000).toISOString().slice(0,10)
 const start=new Date(Date.parse(end+'T12:00Z')-period*86400000).toISOString().slice(0,10)
 const selected=h.posts.filter(p=>!net||p.platform===net)
 const rows=selected.flatMap(p=>{
  const a=p.series?.find(x=>x[0]===start)?.[1],b=p.series?.find(x=>x[0]===end)?.[1]
  if(p.stale||a==null||b==null)return []
  return [{p,delta:b-a}]
 }).sort((a,b)=>b.delta-a.delta)
 const best=selected.filter(p=>p.keyword&&p.metrics.matches!=null).sort((a,b)=>b.metrics.matches!-a.metrics.matches!)[0]
 const label=(v:number)=>(v>0?'+':'')+num(v)
 const day=(v:string)=>v.slice(8,10)+'.'+v.slice(5,7)
 return <div className="kd-section"><h2>Динамика просмотров</h2>
 <div className="kd-filter">
 <select aria-label="Площадка для сравнения" value={net} onChange={e=>change(e.target.value)}><option value="">Все площадки</option>{Object.entries(networks).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
 <select aria-label="Сравнить счётчики" value={period} onChange={e=>look(+e.target.value)}><option value="1">С предыдущим днём</option><option value="7">С неделей ранее</option><option value="30">С 30 днями ранее</option></select></div>
 {rows.length?<><strong>{label(rows.reduce((n,r)=>n+r.delta,0))} · изменения с {day(start)} по {day(end)}</strong>
 <small>Два замера есть у {rows.length} из {selected.length} публикаций. Сравниваем последние значения в эти даты.</small>
 {rows.slice(0,3).map(({p,delta})=><a key={p.url} className="kd-item" href={p.url} target="_blank" rel="noreferrer"><span>{networks[p.platform]} · {p.title.slice(0,90)}</span><strong>{label(delta)}</strong><ArrowUpRight size={14}/></a>)}</>:<p>Для {day(start)} и {day(end)} пока нет двух замеров одних и тех же публикаций.</p>}
 <Timeline key={net} h={h} net={net}/>
 {best&&<div className="kd-next"><strong>Отклики на кодовые слова за весь период</strong><p>{best.metrics.matches!>0?'Больше всего ответов под постом «'+best.title.slice(0,66)+'…» · '+best.metrics.matches+'. Проверь, сколько ответивших дошли до заявки.':'В доступных комментариях нет совпадений. Проверь, был ли понятен следующий шаг.'}</p><button onClick={open}>Сверить связки ↗</button></div>}
 </div>
}

function Timeline({h,net}:{h:NonNullable<PulseData['history']>;net:string}){
 const [days,range]=useState(30),[count,metric]=useState(false),[key,pick]=useState('')
 const end=new Date(Date.parse(h.at)+7200000).toISOString().slice(0,10)
 const start=Math.max(Date.parse(h.fromDate),Date.parse(end)-(days-1)*86400000)
 const posts=h.posts.filter(p=>!net||p.platform===net)
 const date=(v:string)=>new Date(Date.parse(v)+7200000).toISOString().slice(0,10)
 const label=(v:string)=>v.slice(8,10)+'.'+v.slice(5,7)
 const names=Object.keys(networks) as (keyof typeof networks)[]
 const points=Array.from({length:Math.max(0,Math.floor((Date.parse(end)-start)/86400000)+1)},(_,i)=>{
  const day=new Date(start+i*86400000).toISOString().slice(0,10)
  const items=posts.filter(p=>date(p.publishedAt)===day)
  const values=names.map(n=>{const a=items.filter(p=>p.platform===n)
   if(count)return a.length
   return a.some(p=>p.metrics.views!=null)?a.reduce((s,p)=>s+(p.metrics.views??0),0):null})
  return {day,items,values,total:values.reduce<number>((s,x)=>s+(x||0),0)}
 })
 const peak=points.reduce((a,b)=>a.total>=b.total?a:b,points[0])
 const active=points.find(x=>x.day===key)||peak
 if(!active)return null
 const fmt=(x:typeof peak)=>!x.items.length?'нет публикаций':!count&&x.values.every(v=>v==null)?'нет замеров':(count?'публикаций · ':'просмотров · ')+num(x.total)
 return <div className="time25">
  <div className="kd-title"><h3>По дате выхода</h3><select aria-label="Срок графика" value={days} onChange={e=>{range(+e.target.value);pick('')}}>{[7,30,60].map(x=><option key={x} value={x}>{x} дней</option>)}</select></div>
  <div className="time-switch">{['Просмотры','Публикации'].map((t,i)=><button key={t} aria-pressed={count===!!i} onClick={()=>{metric(!!i);pick('')}}>{t}</button>)}</div>
  <small>{count?'Количество вышедших материалов за день.':'Все просмотры материалов, вышедших в выбранную дату. Учитываются только известные значения.'}</small>
  <div className="time-scroll"><div className="time-bars" style={{minWidth:points.length*20}}>
   {points.map(x=><button key={x.day} aria-pressed={active===x} aria-label={label(x.day)+' · '+fmt(x)} title={label(x.day)+' · '+fmt(x)} onClick={()=>pick(x.day)}>
    {x.total?x.values.map((v,i)=>v?<i key={i} className={'kd-mark '+names[i]} style={{height:v/Math.max(1,peak.total)*100+'%'}}/>:null):<i className={x.items.length?'zero':'empty'}/>}
    {(x===active||points.indexOf(x)%5===0)&&<span>{x.day.slice(8)}</span>}</button>)}
  </div></div>
  <div className="time-axis"><small>{label(points[0].day)}</small><small>{label(end)}</small></div>
  <strong aria-live="polite">{label(active.day)} · {fmt(active)}</strong>
  <div className="time-legend">{names.map((n,i)=>(!net||net===n)&&<span key={n}><i className={'kd-mark '+n}/>{networks[n]} · {active.values[i]==null?'—':num(active.values[i]!)}</span>)}</div>
  {active.items.slice(0,4).map(p=><a className="kd-item" key={p.url} href={p.url} target="_blank" rel="noreferrer"><span>{p.title.slice(0,88)||networks[p.platform]}</span>{p.metrics.views!=null?num(p.metrics.views):'—'}<ArrowUpRight size={14}/></a>)}
  {active.items.length>4&&<a href="/analytics">Ещё {active.items.length-4} в аналитике ↗</a>}
 </div>
}
