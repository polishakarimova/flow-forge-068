import {ShopSummary,PostSales,type Shop} from './Shop'
import {useMemo,useState} from 'react'
import {useEditorial} from '@/lib/editorialContext'
import {canon} from './join'
import './history.css'
type Net='instagram'|'threads'|'telegram'
type Point=[string,number]
export type Observed={id:string;title:string;url:string;platform:Net;kind:string;publishedAt:string;measured:string;stale?:boolean;keyword?:string;prior?:Point;baseline?:Point;series?:Point[];metrics:Record<string,number|null>}
export type History={at:string;fromDate:string;posts:Observed[];issues:string[];followers:Record<string,Partial<Record<Net,number>>>;igFlows:{days:number;joined:number;left:number;start:string}[];telegramJoins?:{since:string;count:number}}
export const networks:Record<Net,string>={instagram:'Instagram',threads:'Threads',telegram:'Telegram'}
const channels=Object.keys(networks) as Net[]
const ru=(x?:number|null)=>x==null?'—':x.toLocaleString('ru-RU',{maximumFractionDigits:2})
const sign=(x?:number|null)=>x==null?'—':(x>0?'+':'')+ru(x)
const date=(x:string)=>new Date(Date.parse(x)+7200000).toISOString().slice(0,10)
const day=(x:string)=>x?.slice(8,10)+'.'+x?.slice(5,7)
const key=(n:Net)=>n==='telegram'?['reactions']:n==='instagram'?['likes','comments','shares','saves']:['likes','comments','reposts','quotes','shares']
const total=(p:Observed[],m:string)=>{
 const values=p.map(x=>x.metrics[m]).filter((v):v is number=>v!=null&&Number.isFinite(v))
 return values.length?values.reduce((a,b)=>a+b,0):null
}
function ratio(p:Observed[]){
 const base=p.filter(x=>x.kind!=='story'&&x.metrics.views!=null&&x.metrics.views>0&&key(x.platform).every(k=>x.metrics[k]!=null))
 const views=total(base,'views')
 const n=base.reduce((a,x)=>a+key(x.platform).reduce((b,k)=>b+Number(x.metrics[k]),0),0)
 return {value:views?ru(n/views*100)+'%':'—',n:base.length}
}
function Followers({h,net,start,end}:{h:History;net:Net;start:string;end:string}){
 const pp=Object.entries(h.followers||{}).filter(([d,x])=>d>=start&&d<=end&&x[net]!=null).sort(([a],[b])=>a.localeCompare(b)).map(([d,x])=>[d,x[net]!] as Point)
 const last=pp[pp.length-1],first=pp[0],vs=pp.map(v=>v[1]),min=Math.min(...vs),width=Math.max(1,Math.max(...vs)-min)
 const flow=net==='instagram'&&h.igFlows?.find(x=>x.start===start&&end===date(h.at))
 const coords=pp.map(([d,v])=>[4+(Date.parse(d)-Date.parse(first[0]))/Math.max(1,Date.parse(last![0])-Date.parse(first[0]))*272,47-(v-min)*41/width])
 return <div className="history-follow">
 <div>Подписчики <b>{ru(last?.[1])}</b> {pp.length>=2&&<strong>{sign(last![1]-first[1])}</strong>}</div>
 {pp.length>=2?<><svg viewBox="0 0 280 52" role="img" aria-label={'Подписчики '+net}><polyline fill="none" stroke="#7e48cf" strokeWidth="2.4" points={coords.map(v=>v.join(',')).join(' ')}/>{coords.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="3" fill="#56329b"><title>{day(pp[i][0])} · {pp[i][1]}</title></circle>)}</svg>
 <small>По замерам {day(first[0])}–{day(last![0])} · {first[1]} → {last![1]}</small>
 <details><summary>По дням</summary>{pp.map(([d,x],i)=><div className="history-line" key={d}><span>{day(d)}</span><b>{ru(x)}</b><span>{i?sign(x-pp[i-1][1]):'—'}</span></div>)}</details></>:<small>{last?'Один замер за '+day(last[0]):'Замеров за выбранные даты нет'}</small>}
 {flow?<div className="history-label">Подписки {ru(flow.joined)} · отписки {ru(flow.left)}<br/>За период с {day(flow.start)} · итог {sign(flow.joined-flow.left)}</div>:<small>Раздельные подписки и отписки за период недоступны.</small>}
 {net==='telegram'&&h.telegramJoins&&date(h.telegramJoins.since)>=start&&end===date(h.at)&&<small>Бот зафиксировал входов с {day(date(h.telegramJoins.since))} · {h.telegramJoins.count}. Это частичный учёт.</small>}
 </div>
}
const metrics=[['views','Просмотры'],['reach','Охват публикаций'],['comments','Комментарии / ответы'],['likes','Лайки'],['reactions','Реакции'],['saves','Сохранения'],['shares','Отправки'],['reposts','Репосты'],['quotes','Цитаты'],['follows','Подписки с поста'],['profileVisits','Визиты в профиль'],['linkClicks','Клики'],['matches','Ответы с кодом']]
export function HistoryPanel({history:h,shop,compact=false}:{history:History;shop?:Shop;compact?:boolean}){
 const {data}=useEditorial()
 const today=date(h.at)
 const [group,show]=useState('')
 const [from,begin]=useState(h.fromDate),[to,end]=useState(today),[platform,pick]=useState(new URLSearchParams(location.search).get('network')||''),[by,sort]=useState('views'),[limit,more]=useState(8)
 const cards=useMemo(()=>new Map(data?.main.topics?.flatMap(t=>t.contentItems.map(m=>[canon(m.metrics?.url),m] as const))),[data])
 const visible=h.posts.filter(p=>date(p.publishedAt)>=from&&date(p.publishedAt)<=to)
 const filtered=visible.filter(p=>(!platform||platform===p.platform)&&(!group||group===p.kind))
 const gains=(x:Observed)=>x.baseline&&x.metrics.views!=null&&!x.stale?x.metrics.views-x.baseline[1]:null
 const val=(x:Observed)=>by==='gain'?gains(x):by==='delta'?x.prior&&x.metrics.views!=null?x.metrics.views-x.prior[1]:null:x.metrics[by]
 const list=[...filtered].sort((a,b)=>(val(b)??-Infinity)-(val(a)??-Infinity))
 const page=(n:number)=>{begin(n?new Date(Date.parse(today)-(n-1)*86400000).toISOString().slice(0,10):h.fromDate);end(today);more(8)}
 const top=filtered.filter(p=>p.kind!=='story'&&p.metrics.views!=null).sort((a,b)=>Number(b.metrics.views)-Number(a.metrics.views))[0]
 return <section className="history" aria-label="Статистика соцсетей">
 <div className="history-top"><div><h2>Статистика соцсетей</h2><small>{day(from)} — {day(to)} · публикаций {visible.length} · замер {new Date(h.at).toLocaleString('ru-RU',{timeZone:'Europe/Kaliningrad',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</small></div>{compact?<a href="/analytics">Все показатели ↗</a>:<a href="/map">Путь до заявки ↗</a>}</div>
 {h.issues?.length>0&&<p>Часть данных требует обновления · {h.issues.map(s=>s.split(':')[0]).join(', ')}</p>}
 {Date.now()-Date.parse(h.at)>7200000&&<p role="status">Сводка старше двух часов. Показан последний доступный замер.</p>}
 {!compact&&<div className="history-tools">{[7,30,0].map(v=><button key={v} onClick={()=>page(v)}>{v?v+' дней':'Два месяца'}</button>)}<input aria-label="Начало периода" type="date" min={h.fromDate} max={to} value={from} onChange={e=>begin(e.target.value||h.fromDate)}/><input aria-label="Конец периода" min={from} max={today} type="date" value={to} onChange={e=>end(e.target.value||today)}/></div>}
 <div className="history-grid">{channels.map(n=>{
 const rows=visible.filter(p=>p.platform===n),rate=ratio(rows),delta=rows.filter(r=>r.prior&&r.metrics.views!=null&&!r.stale),key=n==='telegram'?'reactions':'comments'
 return <article key={n} className="history-channel" data-active={platform===n}>
 <a href={compact?'/analytics?network='+n:'#ranking'} onClick={()=>{pick(n);show("");more(8)}}>{networks[n]} ↗</a>
 <div className="history-number">{ru(total(rows,'views'))}</div>
 <small>просмотров · публикаций {rows.length}</small>
 <div className="history-label">{n==='telegram'?'Реакции':'Комментарии и ответы'} · {ru(total(rows,key))}</div>
 <small>С прошлого замера · {delta.length?sign(delta.reduce((a,x)=>a+x.metrics.views!-x.prior![1],0)):'—'} просмотров ({delta.length}/{rows.length})</small>
 {!compact&&<><div className="history-line"><span>Вовлечённость</span><b>{rate.value}</b></div><small>С полным набором метрик · {rate.n}/{rows.length}</small>
 <details><summary>Все показатели</summary>{metrics.map(([m,label])=><div className="history-line" key={m}><span>{label}<small>Есть данные · {rows.filter(p=>p.metrics[m]!=null).length}/{rows.length}</small></span><b>{ru(total(rows,m))}</b></div>)}</details></>}
 <Followers h={h} net={n} start={from} end={to}/></article>
 })}</div>
 {shop&&<ShopSummary shop={shop} from={from} to={to} short={compact}/>}
 <small>Период отбирает публикации по дате выхода. Просмотры накоплены к моменту замера. Охваты могут пересекаться. Прочерк означает отсутствие данных. В архиве сторис доступны только сохранённые выпуски.</small>
 {!compact&&<><details><summary>Как считается вовлечённость</summary><p>Действия делятся на просмотры тех же публикаций с полными счётчиками. Для Instagram учитываются лайки, комментарии, отправки и сохранения. Для Threads — лайки, ответы, репосты, цитаты и отправки. Для Telegram — реакции. Сторис считаются отдельно. Действия одного человека могут повторяться. Сравнивай показатели внутри одной площадки.</p></details>
 <h3 id="ranking">Результаты публикаций · {filtered.length}</h3>
 <div className="history-tools"><select aria-label="Канал" value={platform} onChange={e=>{pick(e.target.value);show("");more(8)}}><option value="">Все соцсети</option>{channels.map(n=><option key={n} value={n}>{networks[n]}</option>)}</select><select aria-label="Вид публикации" value={group} onChange={e=>{show(e.target.value);more(8)}}><option value="">Все форматы</option>{Object.entries({story:'Сторис',reel:'Reels',carousel:'Карусели',post:'Посты Instagram',thread:'Threads',tg_post:'Посты Telegram'}).filter(([k])=>h.posts.some(p=>(!platform||platform===p.platform)&&p.kind===k)).map(([k,t])=><option key={k} value={k}>{t}</option>)}</select><select value={by} aria-label="Сортировать по" onChange={e=>sort(e.target.value)}>{[...metrics,['delta','С предыдущего замера'],['gain','С первого замера']].map(([k,t])=><option key={k} value={k}>{t}</option>)}</select></div>
 {top&&<p>Больше всего просмотров среди постов и роликов · <a target="_blank" rel="noreferrer" href={top.url}>{top.title?.slice(0,110)||networks[top.platform]} ↗</a></p>}
 {list.slice(0,limit).map(p=>{const card=cards.get(canon(p.url))
 return <details className="history-post" key={p.platform+p.id}><summary><strong>{ru(val(p))}</strong> {p.title?.slice(0,105)||'Без подписи'}<small>{networks[p.platform]} · {day(date(p.publishedAt))} · {p.kind==='story'?'Сторис · ссылка может истечь':''} {p.stale?'Архивный замер':''}</small></summary>
 <PostSales shop={shop} id={card?.id}/>
 {p.prior&&p.metrics.views!=null&&<p>Просмотры · {ru(p.prior[1])} → {ru(p.metrics.views)} ({sign(p.metrics.views-p.prior[1])})</p>}
 {p.baseline&&gains(p)!=null&&<p>С первого замера {day(date(p.baseline[0]))} · {sign(gains(p))} просмотров</p>}
 {p.series&&p.series.length>1&&<p>{p.series.map(([d,v])=>day(d)+' · '+ru(v)).join('  /  ')}</p>}
 {metrics.filter(([m])=>p.metrics[m]!=null).map(([m,l])=><div className="history-line" key={m}><span>{l}</span><b>{ru(p.metrics[m])}</b></div>)}
 {p.metrics.avgWatchSeconds!=null&&<p>Средний просмотр · {ru(p.metrics.avgWatchSeconds)} с</p>}{p.metrics.skipRate!=null&&<p>Пропуски · {ru(p.metrics.skipRate)}%</p>}
 <div className="history-tools"><a target="_blank"  rel="noreferrer" href={p.url}>Оригинал ↗</a>{card&&<><a href={'/content?material='+card.id}>В Карте ↗</a><a href={'/home?post='+card.id+'#results'}>Заявки и покупки ↗</a></>}</div></details>})}
 {list.length>limit&&<button onClick={()=>more(limit+15)}>Ещё публикации · {list.length-limit}</button>}
 {!list.length&&<p>За эти даты публикаций в выгрузке нет.</p>}</>}
 </section>
}
