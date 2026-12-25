import {Cut} from './Studio'
import type {Tab} from './Desk'
import {Desk} from './Desk'
import {PostSales,type Shop} from './Shop'
import {HistoryPanel,type History} from './History'
import React,{useEffect,useRef,useState} from 'react'
import {ArrowUpRight,BarChart3,CalendarDays,ChevronRight,ChevronLeft,Check,RefreshCw,Bookmark,Layers3,X,Eye,Users,MessageCircle,ShoppingBag,TrendingDown,Search} from 'lucide-react'
import './pulse.css'
type Metric='views'|'reach'|'responses'|'leads'|'sales'|'money'|'shares'|'saves'|'matches'|'comments'|'reactions'|'likes'|'reposts'|'quotes'|'follows'|'profileVisits'|'linkClicks'|'avgWatchSeconds'|'skipRate'
export type Row={manual?:boolean;saved?:boolean;conflict?:boolean;id:string;format:string;title:string;url?:string;date?:string;product?:number;funnel?:string;material?:number;metrics:Partial<Record<Metric,number>>;delta?:number;orders?:{id:string;net:number;paid?:boolean;funnel?:string;product?:number}[]}
type Item={id:number;name:string}
export type PulseData={shop?:Shop;shopUnavailable?:boolean;history?:History;saved?:number;ideas?:{id:number;title:string}[];notice?:string;recent?:NonNullable<PulseData['day']>[];prior?:number;name?:string;today:string;statsAt?:number;statsOld?:boolean;at?:number;stale?:boolean;products:Item[];funnels:{id:string;name:string;ids?:number[];products?:number[];cta?:string}[];rows:Row[];posts:{id:number;format:string;title:string;status?:string;topic?:string;idea?:number;product?:number;funnel?:string;cta?:string;metrics?:{url?:string}}[];plan:{title:string;date:string;id:string;contentItemId?:number;parts?:{contentItemId?:number}[]}[];tasks?:{id:string;title:string;checked:boolean}[];news?:{name:string;count:number}[];day?:{date?:string;reserve?:string;key?:string;headline:string;issues:string[];at:number;urls?:string[];text?:string;threads?:string;reels?:string;screens?:string[];job?:import('@/lib/editorial').Job;images?:string[];news?:{name:string;count:number}[]};goal?:string;unlinked?:number}
const names:Record<Metric,string>={views:'Просмотры',reach:'Охват',responses:'Обращения',leads:'Заявки',sales:'Продажи',money:'После возвратов',shares:'Отправки',saves:'Сохранения',matches:'Ответы с кодом',comments:'Комментарии и ответы',reactions:'Реакции',likes:'Лайки',reposts:'Репосты',quotes:'Цитаты',follows:'Подписки',profileVisits:'Визиты в профиль',linkClicks:'Клики',avgWatchSeconds:'Просмотр, сек',skipRate:'Пропуски, %'}
const formats:Record<string,string>={reels:'Reels',carousel:'Карусели',stories:'Сторис',threads:'Threads',tg_post:'Telegram',youtube:'YouTube',ig_post:'Посты Instagram',post:'Посты',vk:'ВКонтакте'}
const nf=(v?:number)=>v==null?'—':v.toLocaleString('ru-RU',{maximumFractionDigits:2})
const safe=(url?:string)=>url&&/^https:\/\//i.test(url)?url:undefined
const dt=(v?:string)=>v?v.slice(8,10)+'.'+v.slice(5,7):'Без даты'
const calc=(rows:Row[],k:Metric)=>{const a=rows.flatMap(r=>r.metrics[k]==null?[]:[r.metrics[k]!]);return a.length?a.reduce((s,x)=>s+x,0):undefined}
const shift=(d:string,n:number)=>new Date(Date.parse(d+'T12:00Z')+86400000*n).toISOString().slice(0,10)
const stamp=(n?:number)=>n?new Date(n).toLocaleString('ru-RU',{timeZone:'Europe/Kaliningrad',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'нет замера'
const metrics:Metric[]=['views','reach','responses','leads','sales']
type Props={bind?:React.ReactNode;entries?:{key:string;at:number;headline:string}[];archive?:string;pickArchive?:(v:string)=>void;planner?:React.ReactNode;data:PulseData;local?:boolean;update:(cmd?:string,payload?:unknown)=>Promise<void>;openCard:(id:number)=>void}
export default function PulseBoard({bind,entries,archive,pickArchive,planner,data:d,local,update,openCard}:Props){
 const q=new URLSearchParams(location.search)
 const [kind,chooseKind]=useState('contact'),[missing,inspect]=useState(''),[platform,setPlatform]=useState(''),[focus,setFocus]=useState(q.get('post')||''),[historyIndex,pickDay]=useState(0)
 const [days,setDays]=useState('all'),[form,setForm]=useState(''),[product,setProduct]=useState(q.get('product')||''),[funnel,setFunnel]=useState(q.get('funnel')||''),[measure,setMeasure]=useState<Metric>('views'),[query,setQuery]=useState(''),[rowId,select]=useState(''),[busy,wait]=useState(false),[msg,tell]=useState(''),[slide,setSlide]=useState(1),[page,setPage]=useState(0),[bucket,setBucket]=useState(''),[paid,setPaid]=useState(false)
 const pop=useRef<HTMLDialogElement>(null),chart=useRef<HTMLElement>(null)
 const cat=local?'https://kartakontenta.ru':''
 const net=(f:string)=>['reels','stories','carousel','ig_post'].includes(f)?'Instagram':formats[f]||f
 const pathFor=(id?:number,fid?:string)=>d.funnels.filter(f=>f.id===fid||id!=null&&f.ids?.includes(id))
 const fits=(id?:number,p?:number,fid?:string)=>{
  const routes=pathFor(id,fid)
  return (!focus||String(id)===focus)&&(!funnel||routes.some(f=>f.id===funnel))&&(!product||String(p)===product||p==null&&routes.some(f=>f.products?.includes(Number(product))))
 }
 const [drafts,toggleDrafts]=useState(false)
 const live=new Set(d.rows.filter(r=>r.url&&!r.conflict).map(r=>r.material))
 const related=d.posts.filter(p=>(drafts||live.has(p.id)||String(p.id)===focus)&&fits(p.id,p.product,p.funnel)&&(!form||p.format===form)&&(!platform||net(p.format)===platform))
 const byOrder=(r:Row,route:string,prod:string)=>{
  if(!route&&!prod)return r
  const paid=r.orders?.filter(o=>o.paid)||[]
  const match=paid.filter(o=>(!route||o.funnel===route)&&(!prod||String(o.product)===prod))
  if(!paid.length&&r.metrics.sales==null)return r
  return {...r,metrics:{...r.metrics,sales:match.length?match.filter(o=>o.net>0).length:undefined,money:match.length?match.reduce((n,o)=>n+o.net,0):undefined}}
 }
 const rows=d.rows.filter(r=>(days==='all'||r.date&&r.date>=shift(d.today,1-Number(days))&&r.date<=d.today)&&(!form||r.format===form)&&(!platform||net(r.format)===platform)&&(fits(r.material,r.product,r.funnel)||(!focus||String(r.material)===focus)&&r.orders?.some(o=>(!funnel||o.funnel===funnel)&&(!product||String(o.product)===product)))).map(r=>byOrder(r,funnel,product))
 const row=d.rows.find(x=>x.id===rowId)
 const material=d.posts.find(m=>m.id===row?.material)
 const gaps=[['url','Нет подтверждённой ссылки'],['product','Не указан продукт'],['funnel','Нет связи с воронкой'],['cta','Не заполнено поле призыва']]
 const absent=(m:PulseData['posts'][number],key:string)=>key==='url'?!d.rows.some(r=>r.material===m.id&&r.url&&!r.conflict):key==='product'?m.product==null:key==='funnel'?!pathFor(m.id,m.funnel).length:!m.cta?.trim()
 const picture=(i:number)=>local?'/files/'+day.key+'/'+i+'.png':'data:image/png;base64,'+day?.images?.[i-1]
 const measured=rows.filter(r=>r.delta!=null)
 const delta=measured.reduce((n,r)=>n+(r.delta||0),0)
 useEffect(()=>{if(location.hash==='#results'&&/[?&](product|funnel|post)=/.test(location.search))chart.current?.scrollIntoView()},[])
 const groups=[...new Set(rows.map(r=>r.format))].map(f=>({f,sum:calc(rows.filter(r=>r.format===f),measure)})).sort((a,b)=>(b.sum??-1)-(a.sum??-1))
 const list=rows.filter(r=>(!bucket||r.format===bucket)&&(!paid||(r.metrics.sales??0)>0)&&r.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a,b)=>(b.metrics[measure]??-1)-(a.metrics[measure]??-1))
 const plan=d.plan.filter(p=>p.date>=d.today).sort((a,b)=>a.date.localeCompare(b.date))
 const pending=d.tasks?.filter(x=>!x.checked)||[]
 const pairs=(['reach','responses','leads'] as Metric[]).map((m,i)=>{const k=metrics[i+2],rr=rows.filter(r=>r.metrics[m]!=null&&r.metrics[k]!=null),a=calc(rr,m),b=calc(rr,k);return {m,k,a,b,n:rr.length,pct:a&&b!=null?Math.round(b/a*10000)/100:undefined}})
 const complete=rows.filter(r=>r.metrics.responses!=null&&r.metrics.leads!=null&&r.metrics.sales!=null),worst=pairs.filter(x=>x.n===complete.length&&x.m!=='reach'&&x.pct!=null&&x.pct<=100).sort((x,y)=>x.pct!-y.pct!)[0]
 const sum=calc(rows,'money'),day=historyIndex?d.recent?.[historyIndex-1]:d.day,known=d.rows.filter(r=>r.material).length
 useEffect(()=>{setPage(0);setBucket('');setPaid(false)},[form,product,funnel,days,measure,platform,focus]);useEffect(()=>{if(page>0&&page*6>=list.length)setPage(0)},[page,list.length])
 function clear(){inspect('');setFocus('');setPlatform('');if(q.has('product')||q.has('funnel')||q.has('post'))window.history.replaceState(window.history.state,'',location.pathname+'#results');setDays('all');setForm('');setProduct('');setFunnel('');setQuery('');setPage(0);setBucket('');setPaid(false)}
 async function run(cmd?:string,v?:unknown){wait(true);tell('');try{await update(cmd,v);tell(cmd?'Сохранено':'Запрос завершён. Проверь время замера.');if(cmd==='connect'||cmd==='import')pop.current?.close()}catch(e){tell((e as Error).message)}finally{wait(false)}}
 const launch=(id:string)=>{chooseKind('contact');select(id);tell('');pop.current?.showModal()}
 const stats=metrics.map((m,i)=>{const I=[Eye,Users,MessageCircle,Bookmark,ShoppingBag][i],count=rows.filter(r=>r.metrics[m]!=null).length;return <button key={m} aria-pressed={m===measure} className="pb-kpi" onClick={()=>setMeasure(m)}><I size={19}/><span>{names[m]}</span><b>{nf(calc(rows,m))}</b><small>{count?count+' из '+rows.length+' материалов':'Нет замеров'}</small></button>})
 const activeTab=():Tab=>{
  const hash=location.hash.slice(1)
  if(['today','links','results','health','experiment','team','production','strategy'].includes(hash))return hash as Tab
  return /[?&](product|funnel|post)=/.test(location.search)?'results':'today'
 }
 const [tab,setTab]=useState<Tab>(activeTab)
 useEffect(()=>{const onChange=()=>{setTab(activeTab());window.scrollTo(0,0)};window.addEventListener('hashchange',onChange);return()=>window.removeEventListener('hashchange',onChange)},[])
 const change=(next:typeof tab)=>{
  setTab(next)
  if(next!=='results'){clear();window.history.replaceState(window.history.state,'',location.pathname+(next==='today'?'':'#'+next))}
  else window.history.replaceState(window.history.state,'',location.pathname+location.search+'#results')
 }
 return <div className={'pb'+(!local?' kd-board':'')}>{!local?<Desk board={d} tab={tab} change={change} busy={busy} refresh={()=>run()} preview={day?.images?.length?picture(1):undefined} archive={archive}/>:<><nav><a href={local?cat+'/home':'#plan'}>{local?'Карта контента':'На сегодня'}</a>{local&&<a href="/">Студия</a>}<a href={cat+'/products'}>Продукты</a><a href={cat+'/calendar'}>Календарь</a><a href={cat+'/content'}>Контент</a><a href={cat+'/dashboard'}>Воронки</a><button disabled={busy} onClick={()=>run()}><RefreshCw size={15}/>{busy?'Обновляю…':'Обновить'}</button></nav>
 <header><div><small>{new Date(d.today+'T12:00:00Z').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'})} · Мой блог</small><h1>{d.name||'друг'}, <em>привет</em></h1><p>{d.goal||day?.headline||'Какие публикации привели к заявкам и покупкам?'}</p></div><div className="pb-fan" aria-hidden="true">{[1,2,3].map(i=>day?.key?<img key={i} alt="" src={picture(i)}/>:<b key={i}>{i===2?'План':i===1?<Layers3/>:<BarChart3/>}</b>)}</div></header></>}
 {(local||tab==='today')&&<> <div className="pb-pair"><article><label><Layers3/>{pending.length?'Осталось задач · '+pending.length:'Вышло · '+d.rows.filter(r=>r.url&&!r.conflict).length}</label>{pending.length?pending.slice(0,2).map(t=><a className="pb-line" href={'/#'+t.id} key={t.id}>{t.title}<ChevronRight/></a>):related.slice().sort((a,b)=>(d.rows.find(r=>r.material===b.id)?.date||'').localeCompare(d.rows.find(r=>r.material===a.id)?.date||'')).slice(0,2).map(x=><button key={x.id} className="pb-line" onClick={()=>openCard(x.id)}>{x.title}<ChevronRight/></button>)}<a className="pb-go" href={local?'/#new':'/content'}>{local?'Подготовить черновики':'Открыть материалы'} <ArrowUpRight/></a></article>
 <article><label><CalendarDays/>Ближайший план · {plan.length}</label>{plan.length?plan.slice(0,3).map(p=><a key={p.id} className="pb-line" href={cat+'/calendar?date='+p.date}><b>{dt(p.date)}</b> {p.title}<ChevronRight/></a>):<p>На ближайшие дни ничего не запланировано.</p>}<a className="pb-go" href={cat+'/calendar'}>Открыть календарь <ArrowUpRight/></a></article></div>
 {(archive||!!entries?.length)&&<label className="pb-line">Выпуски блога<select style={{minWidth:0,maxWidth:'64%'}} aria-label="Выбрать выпуск" value={archive||''} onChange={e=>{pickArchive?.(e.target.value);setSlide(1)}}><option value="">Последний выпуск</option>{entries?.map(x=><option key={x.key} value={x.key}>{stamp(x.at)} · {x.headline}</option>)}</select></label>}
 {(local||day?.images)&&<details className="pb-daily issue-review"><summary>Утренняя сводка · {stamp(day?.at)} {day?.key?' · Открыть черновики':''}</summary><p>{day?.headline||'Сводка ожидает утреннего запуска.'}</p>{day?.issues?.map(i=><small key={i}>{i} · </small>)}{day?.key&&<div className="pb-pair"><div className="pb-slide"><a href={picture(slide)} download={'slide-'+slide+'.png'}><img src={picture(slide)} alt={'Слайд '+slide}/></a><div><button onClick={()=>setSlide(slide===1?6:slide-1)}><ChevronLeft/></button>{slide} / 6<button onClick={()=>setSlide(slide%6+1)}><ChevronRight/></button></div>{local?<a href={'/files/'+day.key+'/editor.html'} target="_blank" rel="noreferrer">Править карусель ↗</a>:<><a href={picture(slide)} download={'slide-'+slide+'.png'}>Скачать слайд {slide}</a>{!local&&day.key&&<Cut key={day.key} id={day.key}/>}{!d.saved&&bind}{d.saved?<a className="pb-go" href={day.job?'/home#production':'/content?mode=ideas&idea='+d.saved}>Открыть идею и черновики ↗</a>:<button disabled={busy} onClick={()=>run('saveDay')}>Сохранить 4 черновика в Карту</button>}<small>Тексты Telegram, Threads, план Reels и 6 экранов карусели. Без публикации.</small></>}</div><div><b>Telegram · на проверку</b><p style={{whiteSpace:'pre-line'}}>{day.text}</p><b>Threads</b><p>{day.threads}</p><b>Что снять для Reels</b><p>{day.reels}</p>{day.urls?.map((u,i)=><a key={i} className="pb-go" href={safe(u)} target="_blank" rel="noreferrer">Исходник {i+1} ↗</a>)}</div></div>}{day?.reserve&&<p>Эта пара уже была в выпуске {day.reserve}. Черновик доступен в истории.</p>}
 {!!d.recent?.length&&<select aria-label="Прошлые выпуски" value={historyIndex} onChange={e=>{pickDay(Number(e.target.value));setSlide(1)}}><option value="0">Сегодня</option>{d.recent.map((a,i)=><option key={a.date} value={i+1}>{a.date}</option>)}</select>}
  {!!day?.urls?.length&&<div className="pb-tools">{day.urls.filter(v=>/^https:\/\/(?:www\.)?(?:t\.me|instagram\.com|threads\.(?:com|net))\//i.test(v)).map((v,i)=><a key={v} href={v} target="_blank" rel="noreferrer">Источник {i+1} ↗</a>)}</div>}
 <h3>Темы из радара</h3>{(archive?day?.news:d.news)?.map((n:{name:string;count:number})=><div className="pb-line" key={n.name}>{n.name} · упоминаний {n.count}</div>)}{local&&<a className="pb-go" href="/#radar">Открыть все темы ↗</a>}</details>}
 {planner}</>}
 {(local||tab==='results')&&<> {d.shopUnavailable&&<p role="status">Не удалось обновить данные бота. Счётчики соцсетей доступны.</p>}
 {d.history&&<HistoryPanel history={d.history} shop={d.shop} compact/>}
 <section ref={chart} id="results"><h2>Что работает</h2>
 {d.shop&&<small>Заявки и продажи ниже внесены вручную. Отдельно учтены заказы с меткой публикации. При наличии метки они также видны в строке публикации.</small>}<small>{d.statsAt?'Замер '+stamp(d.statsAt)+(local?' · Карта '+stamp(d.at):''):'По заполненным результатам материалов'}{(d.stale||d.statsOld)?' · Данные требуют обновления':''}</small><p role="status">{msg||d.notice}</p>
 <div className="pb-tools"><select aria-label="Период" value={days} onChange={e=>setDays(e.target.value)}><option value="all">Всё время</option>{[7,14,30,90].map(n=><option key={n} value={n}>{n} дней</option>)}</select><select aria-label="Площадка" value={platform} onChange={e=>{setPlatform(e.target.value);setForm('')}}><option value="">Все площадки</option>{[...new Set([...d.rows,...d.posts].map(r=>net(r.format)))].map(f=><option key={f}>{f}</option>)}</select><select aria-label="Формат" value={form} onChange={e=>setForm(e.target.value)}><option value="">Все форматы</option>{[...new Set([...d.rows,...d.posts].filter(x=>!platform||net(x.format)===platform).map(x=>x.format))].map(f=><option key={f} value={f}>{formats[f]||f}</option>)}</select><select aria-label="Продукт" value={product} onChange={e=>setProduct(e.target.value)}><option value="">Все продукты</option>{d.products.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select><select aria-label="Воронка" value={funnel} onChange={e=>setFunnel(e.target.value)}><option value="">Все воронки</option>{d.funnels.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select><button onClick={clear}>Сбросить</button></div>
 {(product||funnel||focus)&&<article className="pb-context"><label>{focus?d.posts.find(m=>String(m.id)===focus)?.title:'Материалы по выбранным связям'}</label>
 <label><input type="checkbox" checked={drafts} onChange={e=>toggleDrafts(e.target.checked)}/> Включить черновики</label>
 <small>В Карте · {related.length} за всё время. С результатами в выборке · {rows.length}. Продукт учитывается по прямой связи. Если она не заполнена, показаны этапы воронки. Это не подтверждает, какой продукт куплен.</small>
 <details><summary>Открыть связанные материалы</summary>{related.map(m=><button className="pb-line" key={m.id} onClick={()=>openCard(m.id)}><span>{m.title}<small>{[m.topic,m.cta,...pathFor(m.id,m.funnel).map(f=>f.name),d.products.find(p=>p.id===m.product)?.name].filter(Boolean).join(' → ')}</small></span><ChevronRight/></button>)}</details></article>}
  {(funnel||product)&&<small>Продажи и деньги здесь только по заказам с явно указанным путём. Неизвестные остаются в общей сводке.</small>}<div className="pb-kpis">{stats}</div>
 <details className="pb-daily"><summary>Проверить связи · {d.rows.filter(r=>!r.material||r.conflict).length} публикаций без однозначной карточки</summary>
 <p>В выбранных материалах Карты. У черновиков ссылки появляются после выхода. Призыв может быть в самом тексте.</p>
 <div className="pb-tools">{gaps.map(([key,title])=><button key={key} aria-pressed={key===missing} onClick={()=>inspect(missing===key?'':key)}>{title} · {related.filter(m=>absent(m,key)).length}</button>)}</div>
 {missing&&related.filter(m=>absent(m,missing)).map(m=><button key={m.id} className="pb-line" onClick={()=>openCard(m.id)}><span>{m.title}<small>{m.topic}</small></span><ChevronRight/></button>)}
 {!missing&&d.rows.filter(r=>!r.material||r.conflict).map(r=><button key={r.id} className="pb-line" onClick={()=>launch(r.id)}><span>{r.title}<PostSales shop={d.shop} id={r.material}/><small>{formats[r.format]||r.format} · {dt(r.date)}</small></span>Сверить ↗</button>)}
 </details>
 <details className="pb-daily"><summary>Путь контента · от идеи до покупки</summary>
 <p>Черновики можно включить выше. У продажи может быть только одна публикация-источник. Этапы воронки показывают возможный путь.</p>
 {d.funnels.filter(f=>!funnel||f.id===funnel).map(f=>{
 const subset=rows.filter(r=>pathFor(r.material,r.funnel).some(v=>v.id===f.id)||r.orders?.some(o=>o.funnel===f.id)).map(r=>byOrder(r,f.id,product))
 return <button key={f.id} className="pb-line" onClick={()=>{setFunnel(f.id);chart.current?.scrollIntoView()}}><span>Кодовое слово · {f.name}<small>{f.cta}</small></span><b>Публикации {subset.length} · заявки {nf(calc(subset,'leads'))} · продажи {nf(calc(subset,'sales'))}</b></button>})}
 <small>Публикации и заявки могут пересекаться. В продажах по воронке учитываются только заказы, где она выбрана явно.</small>
 <h3>Материалы и связи · {related.length}</h3>
 {related.map(m=><button className="pb-line" key={m.id} onClick={()=>{const post=d.rows.find(x=>x.material===m.id);if(post)launch(post.id);else{setFocus(String(m.id));chart.current?.scrollIntoView()}}}><span>{m.title}<small>{[m.topic,formats[m.format]||m.format,...pathFor(m.id,m.funnel).map(f=>f.name),d.products.find(p=>p.id===m.product)?.name].filter(Boolean).join(' → ')}</small></span><ChevronRight/></button>)}</details>
  {measured.length>0&&<p className="pb-growth">{d.prior?'С '+stamp(d.prior):'С предыдущего замера'} · изменение просмотров {delta>0?'+':''}{nf(delta)} по тем же публикациям ({measured.length} из {rows.length})</p>}
 <div className="pb-pair"><article><label><BarChart3/>{names[measure]} по форматам</label>{groups.map(({f,sum})=><button key={f} className="pb-bar" aria-pressed={bucket===f} onClick={()=>{setBucket(bucket===f?'':f);setPage(0)}}><span>{formats[f]||f}</span><i><i style={{width:100*(sum||0)/Math.max(1,groups[0]?.sum||0)+'%'}}/></i><b>{nf(sum)}</b></button>)}{!groups.length&&<p>Для этого набора нет измеренных выпусков.</p>}<small>Нажми на формат, чтобы увидеть его материалы. Период относится к дате выхода. Охваты разных постов могут пересекаться.</small></article>
 <article><label><TrendingDown/>Где теряются обращения</label>{pairs.map(x=><div key={x.k} className="pb-line"><span>{names[x.m]} → {names[x.k]}<small>{x.n?nf(x.a)+' → '+nf(x.b)+' · общих материалов '+x.n:'Нет совместных замеров'}</small></span><b>{x.pct==null?'—':x.pct>100?'Сверить':nf(x.pct)+'%'}</b></div>)}<p>{worst&&pairs.slice(1).every(x=>x.n===complete.length&&x.pct!=null&&x.pct<=100)&&worst.pct!<100?'Проверь этап «'+names[worst.m]+' → '+names[worst.k]+'». Самая низкая доля переходов на одних и тех же материалах.':'Для вывода о потерях нужны сопоставимые данные о переходах.'}</p><small>Это соотношения сумм по публикациям с обоими полями. Путь каждого человека отдельно не установлен.</small></article></div>
 <article><div className="pb-line"><h3>{d.shop?'Публикации и ручные продажи':'Публикации и покупки'}</h3><button aria-pressed={paid} onClick={()=>{setPaid(!paid);setPage(0)}}>{paid?'Все материалы':'С продажами'}</button></div>
 <p>{'Сумма после возвратов '+(sum==null?'—':nf(sum)+' ₽')+' · Заказы без публикации во всей базе · '+(d.unlinked||0)+' · Есть карточка в Карте · '+known+' из '+d.rows.length}</p>
 <input type="search" value={query} aria-label="Найти публикацию" placeholder="Поиск по названию" onChange={e=>{setQuery(e.target.value);setPage(0)}}/>
 <div className="pb-row pb-col"><span>Публикация · {list.length}</span><span>{names[measure]}</span><span>Заявки</span><span>Продажи</span></div>
 {list.slice(page*6,page*6+6).map(r=><button key={r.id} className="pb-row" onClick={()=>launch(r.id)}><span>{r.title}<small>{formats[r.format]||r.format} · {dt(r.date)}</small></span><b data-label={names[measure]}>{nf(r.metrics[measure])}</b><span data-label="Заявки">{nf(r.metrics.leads)}</span><span data-label="Продажи">{nf(r.metrics.sales)}</span></button>)}
 {!list.length&&<p>{paid?'Подтверждённых продаж в выборке нет.':'В этой выборке нет материалов.'}</p>}
 {list.length>6&&<div className="pb-foot"><button disabled={!page} onClick={()=>setPage(page-1)}>Назад</button>{page+1} / {Math.ceil(list.length/6)}<button disabled={page*6+6>=list.length} onClick={()=>setPage(page+1)}>Дальше</button></div>}
 <small>Прочерк означает, что показатель неизвестен. Ноль — измеренное значение. Источник покупки нужно подтвердить отдельно.</small></article></section></>}
 <dialog ref={pop} onClose={()=>select('')}><button className="pb-x" aria-label="Закрыть" onClick={()=>pop.current?.close()}><X/></button>{row&&<><small>{formats[row.format]} · {dt(row.date)}</small><h3>{row.title}</h3>
 {row.conflict&&<p role="alert">Ссылка не совпала по формату или занята несколькими карточками. Требуется сверка.</p>}
 {row.saved&&<small>Этой публикации нет в последней выгрузке. Сохранена связь с результатом.</small>}
 {material&&<div className="pb-route">
 {material.topic&&<a href={cat+'/content?mode=ideas&idea='+material.idea}>Идея · {material.topic} ↗</a>}
 <b>{material.title}</b>
 {material.cta&&<span>Призыв · {material.cta}</span>}
 {pathFor(row.material,row.funnel).map(f=><div key={f.id}><a href={cat+'/dashboard?funnel='+encodeURIComponent(f.id)}>Воронка · {f.name} ↗</a>{f.cta&&<small>{f.cta}</small>}
 {f.products?.map(id=><a key={id} href={cat+'/products?product='+id}>Этап · {d.products.find(p=>p.id===id)?.name||id} ↗</a>)}</div>)}
 {!pathFor(row.material,row.funnel).length&&<small>Воронка не выбрана</small>}
 {row.product&&<a href={cat+'/products?product='+row.product}>Продукт · {d.products.find(p=>p.id===row.product)?.name||row.product} ↗</a>}
 {d.plan.filter(p=>row.material!=null&&(p.contentItemId===row.material||p.parts?.some(x=>x.contentItemId===row.material))).map(p=><a key={p.id} href={cat+'/calendar?date='+p.date+'&item='+encodeURIComponent(p.id)}>Календарь · {dt(p.date)} ↗</a>)}
 </div>}
 <PostSales shop={d.shop} id={row.material}/>
 <div className="pb-info">{(Object.keys(names) as Metric[]).map(k=><div key={k}><small>{names[k]}</small><b>{nf(row.metrics[k])}{k==='money'&&row.metrics[k]!=null?' ₽':''}</b></div>)}</div>
 {row.delta!=null&&<p>Изменение просмотров с предыдущего замера {row.delta>0?'+':''}{row.delta}</p>}
 {row.orders?.map(o=><p key={o.id}>Заказ {o.id} · {o.paid?'остаток '+nf(o.net)+' ₽':'нет оплаты'}<small>{d.products.find(p=>p.id===o.product)?.name||'Продукт не указан'} · {d.funnels.find(f=>f.id===o.funnel)?.name||'Путь неизвестен'}</small></p>)}{safe(row.url)&&<a className="pb-go" href={row.url} target="_blank" rel="noreferrer">Открыть публикацию ↗</a>}
 {row.material?<button className="pb-go" onClick={()=>{pop.current?.close();openCard(row.material!)}}>Карточка в Карте ↗</button>:!row.conflict&&<form onSubmit={e=>{e.preventDefault();const v=new FormData(e.currentTarget);run('connect',{source:row.id,card:Number(v.get('card'))})}}><p>{local?'Сверить с карточкой этого формата на этом компьютере. На сайте ссылка не изменится.':'Сохрани ссылку в карточке того же формата. Проверь совпадение перед записью.'}</p><select required name="card" aria-label="Карточка"><option value="">Выбери точное совпадение</option>{d.posts.filter(x=>x.format===row.format&&!x.metrics?.url&&!d.rows.some(v=>v.material===x.id&&v.url)).map(v=><option key={v.id} value={v.id}>{v.title}</option>)}</select><button disabled={busy}>Связать</button><a className="pb-go" href={cat+'/content?mode=ideas'} target="_blank" rel="noreferrer">Нет карточки · открыть идеи ↗</a></form>}
 {!local&&!row.material&&!row.conflict&&row.url&&row.date&&!!d.ideas?.length&&<details><summary>Это старый пост без карточки</summary><form onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);run('import',{source:row.id,idea:Number(fd.get('idea')),title:fd.get('title')})}}><small>Создаст одну карточку со ссылкой и датой выхода. Повторной публикации не будет. Сначала проверь, нет ли готовой карточки выше.</small><input name="title" required maxLength={500} defaultValue={row.title}/><select required name="idea" aria-label="Идея для публикации"><option value="">Выбери идею</option>{d.ideas.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select><button disabled={busy}>Сохранить как вышедшую публикацию</button></form></details>}
 {local&&row.manual&&<button disabled={busy} onClick={()=>run('connect',{source:row.id,card:null,expected:row.material})}>Снять связь, сохранить заказы</button>}
 {(local||!!row.material)&&!row.conflict&&<form key={row.id} onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);run('outcome',{source:row.id,kind:fd.get('kind'),product:fd.get('purchased')?Number(fd.get('purchased')):undefined,funnel:fd.get('route')||undefined,id:fd.get('code'),order:fd.get('order'),amount:Math.round(100*Number(fd.get('amount')) )})}}><h3>Записать результат</h3><small>Без имён. Для оплаты сначала внеси заказ. У каждого события свой код. При наличии событий их итоги имеют приоритет перед ручными числами в карточке.</small><select name="kind" value={kind} onChange={e=>chooseKind(e.target.value)} aria-label="Событие"><option value="contact">Обращение</option><option value="intent">Заявка</option><option value="order">Заказ</option><option value="paid">Оплата</option><option value="refund">Возврат</option><option value="delivered">Выдано</option></select>{kind==='order'&&<><select aria-label="Купленный продукт" name="purchased"><option value="">Продукт неизвестен</option>{d.products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select><select aria-label="Путь покупки" name="route"><option value="">Воронка неизвестна</option>{pathFor(row.material,row.funnel).map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></>}<input required name="code" placeholder="Уникальный код события" maxLength={70}/><input name="order" placeholder="Номер заказа для операций"/><input type="number" name="amount" min="0" step="0.01" placeholder="Рубли для оплаты или возврата"/><button disabled={busy}>Сохранить событие</button></form>}
 <p role="status">{d.notice||msg}</p></>}</dialog></div>
}
