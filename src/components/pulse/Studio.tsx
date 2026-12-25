import {useState,useEffect} from 'react'
import {useEditorial} from '@/lib/editorialContext'
import {useAuth} from '@/lib/authContext'
import {GoalPlan} from './GoalPlan'
import type {PulseData} from './PulseBoard'
import type {Studio, StudioNote} from '@/lib/editorial'
import './studio.css'

const n=(x?:number|null)=>x==null?'—':x.toLocaleString('ru-RU')
const day=(d:string)=>d?.slice(8,10)+'.'+d?.slice(5,7)
const track=['Ручная работа и ИИ','Правка текста','От голосового до поста','Разбор задачи']
const week=(s:Studio,date:string)=>s.start?Math.floor((Date.parse(date)-Date.parse(s.start))/86400000)+1:0
const labels=['Покажи одну задачу до и после. Сколько людей откликнется на предложение разобрать свою?','Покажи исходный текст и одну правку. Сравни сохранения каруселей.','Разбери путь от голосового сообщения до поста. Сравни число комментариев.','Покажи проверку результата на задаче читателя. Считай отклики по слову.']
const stage=(s:Studio,date:string)=>Math.max(0,Math.min(3,Math.floor((week(s,date)-1)/7)))
function useCycle(b:PulseData){
 const {data,command,busy}=useEditorial()
 const studio=data?.main.editorial?.studio||{}
 const routes=b.funnels.filter(f=>data?.main.funnels?.some(x=>x.id===f.id&&x.active)).flatMap(f=>data?.main.products?.filter(p=>p.status==='active'&&f.products?.includes(p.id)).map(p=>({id:f.id+'|'+p.id,f,p}))||[])
 const pair=routes.find(r=>r.f.id===studio.funnelId&&r.p.id===studio.productId)
 return {data,studio,routes,pair,busy,command}
}
export function Priorities({b}:{b:PulseData}){
 const {studio:s,pair,data}=useCycle(b)
 const keyword=data?.main.funnels?.find(f=>f.id===pair?.f.id)?.keyword
 if(!s.start)return null
 const job=b.day?.job
 const posts=b.history?.posts||[]
 const rich=posts.filter(p=>p.keyword&&p.keyword===keyword&&p.metrics.matches!=null&&p.metrics.matches>0).sort((a,b)=>b.metrics.matches!-a.metrics.matches!)[0]
 const ready=s.runs?.slice(-1)[0]
 const p=ready?.ids.find(id=>b.posts.some(m=>m.id===id&&m.status==='in_progress'))
 return <div className="st-prior"><div className="kd-title"><h2>Три шага на сегодня</h2><a href="/home#strategy">Стратегия ↗</a></div>
 <div className="st-cards">
 <a href="/home#strategy"><span>01 · Задача</span><strong>{!s.enabled?'Подготовка приостановлена':pair?.p.name||'Проверь воронку'}</strong>{s.goal||'Выбери цель и продукт'}</a>
 <a href={p?'/content?material='+p:'/home#production'}><span>02 · Выпуск</span><strong>{p?'Проверь черновик':'Сверь план публикаций'}</strong>{p?ready?.headline:job?.task||'Открой очередь и выбери следующий материал'}</a>
 <a href={rich?.url||'/home#results'} target={rich?'_blank':undefined} rel="noreferrer"><span>03 · Отклики</span><strong>{rich?'Проверь ответы «'+rich.keyword+'» · '+rich.metrics.matches:keyword?'Проверить «'+keyword+'»':'Сравни отклики'}</strong>{rich?rich.title.slice(0,72)+'…':keyword?'По этому слову пока нет подтверждённых откликов.':'Посмотри, где читатели сделали следующий шаг.'}</a>
 </div></div>
}

export function Strategy({b}:{b:PulseData}){
 const {command,busy,studio:s,routes,pair}=useCycle(b)
 const [selection,set]=useState(pair?.id||''),[goal,aim]=useState(s.goal||''),[msg,say]=useState('')
 const [figures,edit]=useState({amount:s.amount||0,price:s.price||0,capacity:s.capacity||0,conversion:s.conversion||0})
 const target=routes.find(x=>x.id===selection)
 const next=routes.filter(x=>x.f.id===target?.f.id&&x.p.id!==target?.p.id)
 async function save(enabled:boolean){
  try{await command('studio.save',{mode:'settings',...figures,goal,enabled,productId:target?.p.id,funnelId:target?.f.id});say(enabled?'План сохранён. Он применяется со следующего выпуска.':'Новые выпуски поставлены на паузу.')}
  catch(e){say(e instanceof Error?e.message:'Не удалось сохранить. Обнови страницу.')}
 }
 return <div className="kd-section st">
 <h2>Стратегия и цель</h2>
 <p>{s.start?(s.enabled&&pair?'Сервер готовит материалы по выбранной связке.':s.enabled?'Нет действующей связки. Выбери продукт.':'Генерация на паузе.'):'Здесь можно рассчитать план. Автоматический выпуск для этого профиля не подключён.'}</p>
 <div className="st-grid"><div>
 <label>Точка входа<select value={selection} onChange={e=>set(e.target.value)}><option value="">Выбери продукт</option>{routes.map(r=><option value={r.id} key={r.id}>{r.f.name} · {r.p.name}</option>)}</select></label>
 {target&&<div className="st-tip"><strong>{target.f.cta||target.f.name}</strong>{next.length>0&&<small>Также в этой воронке · {next.map(x=>x.p.name).join(', ')}</small>}<a href={'/home?funnel='+encodeURIComponent(target.f.id)+'#results'}>Проверить результаты ↗</a></div>}
 <label>Задача месяца<input value={goal} maxLength={180} onChange={e=>aim(e.target.value)} placeholder="Например, проверить спрос на разбор"/></label>
 <div className="st-numbers">{([['amount','Цель, ₽'],['price','Цена платного шага, ₽'],['capacity','Доступно мест'],['conversion','Из заявки в оплату, %']] as const).map(([k,title])=><label key={k}>{title}<input type="number" min={0} step={k==='conversion'?'0.1':'1'} max={k==='conversion'?100:100000000} value={figures[k]||''} placeholder="—" onChange={e=>edit({...figures,[k]:Number(e.target.value)})}/></label>)}</div>
 {s.start&&<div className="kd-actions"><button className="kd-cta" disabled={!target||busy} onClick={()=>save(true)}>{s.enabled?'Сохранить план':'Возобновить'}</button>{s.enabled&&<button disabled={busy} onClick={()=>save(false)}>Пауза</button>}</div>}
 <p role="status">{msg}</p>
 </div><div><GoalPlan {...figures}/><small>Сценарий зависит от твоей цены и конверсии. Уведомления магазина без метки поста в доход блога не входят.</small>
 <h3>Что проверяем</h3>{track.map((title,i)=><div className="st-line" key={title}><strong>{i*7+1}–{i===3?30:i*7+7} день · {title}</strong>{labels[i]}</div>)}</div></div>
 </div>
}

export function Production({b}:{b:PulseData}){
 const {data,studio}=useCycle(b)
 const [search,filter]=useState(''),[status,select]=useState('На проверке'),[max,more]=useState(10)
 const rows=(data?.main.topics||[]).flatMap(t=>t.contentItems.map(m=>{
  const planned=data?.publications.items.find(p=>p.contentItemId===m.id||p.parts?.some(x=>x.contentItemId===m.id))
  const issued=m.status==='published'||!!m.metrics?.publishedDate
  const step=issued?'Вышло':planned?'Календарь':m.status==='ready'?'Готово':m.body?.trim()||m.blocks?.length?'На проверке':'Нужен текст'
  return {m,step,planned,auto:studio.runs?.some(r=>r.ids.includes(m.id)),product:b.products.find(p=>p.id===m.productId)}
 })).sort((a,c)=>Number(!!c.auto)-Number(!!a.auto)||(c.m.createdDate||'').localeCompare(a.m.createdDate||''))
 const list=rows.filter(x=>(status==='Все'||status===x.step)&&x.m.title.toLowerCase().includes(search.trim().toLowerCase()))
 return <div className="kd-section st"><h2>Производство</h2><p>Идеи хранятся отдельно. Сценарии проверяй в карточке. Дата в календаре сама по себе не подтверждает выход.</p>
 <div className="st-steps"><a href="/content?mode=ideas">Банк идей · {b.ideas?.length}</a>{['Все','Нужен текст','На проверке','Готово','Календарь','Вышло'].map(key=><button key={key} aria-pressed={status===key} onClick={()=>{select(key);more(10)}}>{key} · {key==='Все'?rows.length:rows.filter(x=>x.step===key).length}</button>)}</div>
 <input type="search" aria-label="Найти материал в производстве" placeholder="Название публикации" value={search} onChange={e=>filter(e.target.value)}/>
 {list.slice(0,max).map(({m,step,planned,auto,product})=><div className="st-line" key={m.id}><small>{auto?'Из выпуска · ':''}{m.platformId} · {step} {planned?.date} · {product?.name||'Без продукта'}</small><a href={'/content?material='+m.id}>{m.title.slice(0,122)} ↗</a>{step==='Вышло'&&<a className="st-link" href={'/home?post='+m.id+'#results'}>Итоги ↗</a>}</div>)}
 {!list.length&&<p>В этой группе пока пусто.</p>}{max<list.length&&<button onClick={()=>more(max+12)}>Показать ещё</button>}</div>
}
export function Casebook({b}:{b:PulseData}){
 const {studio:s,command,busy}=useCycle(b)
 const prev=s.notes?.find(x=>x.date===b.today)
 const [note,set]=useState<StudioNote>(prev||{date:b.today,note:'',minutes:0,cost:0,verdict:'observe'})
 const [msg,say]=useState('')
 const days=s.days||[],base=days[0],last=days.slice(-1)[0]
 const tick=week(s,b.today),i=stage(s,b.today)
 const runs=s.runs||[],notes=s.notes||[]
 const measured=days.filter(x=>x.net!=null&&x.date>=String(s.start)&&week(s,x.date)<=30)
 const usable=notes.filter(x=>week(s,x.date)>0&&week(s,x.date)<=30)
 const late=days.filter(x=>x.growth!=null&&week(s,x.date)>1&&week(s,x.date)<=30)
 const experiment=runs.filter(x=>x.week===i+1&&week(s,x.date)<=30)
 const matched=experiment.flatMap(r=>b.rows.filter(x=>x.material&&r.ids.includes(x.material)&&!!x.url&&!x.conflict))
 const metric=(['matches','saves','comments','matches'] as const)[i]
 const reported=matched.filter(x=>x.metrics[metric]!=null)
 const learn=b.rows.filter(x=>x.url&&!x.conflict&&x.metrics.matches!=null&&x.metrics.views!=null).sort((a,c)=>(c.metrics.matches||0)-(a.metrics.matches||0))
 async function save(){
  try{await command('studio.save',{...note,mode:'note'});say('Итог дня сохранён.')}catch(e){say(e instanceof Error?e.message:'Обнови страницу.')}
 }
 return <div className="kd-section st"><h2>Мой эксперимент · 30 дней</h2>
 {s.start&&<><p>Старт {day(s.start)} · {tick>30?'период завершён':'день '+tick} · {experiment.length} выпусков по теме недели</p>
 {last&&last.known!=null&&<p>С карточками совпали {last.known} из {last.count} публикаций. Для {last.coverage} есть замеры за два дня подряд.</p>}
 <progress aria-label="Дни эксперимента" value={Math.min(tick,30)} max={30}/>
 <div className="st-cards"><div>Просмотры по парным замерам<strong>{late.length?n(late.reduce((a,r)=>a+(r.growth||0),0)):'—'}</strong>Дней сравнения · {late.length}</div>
 <div>Оплаты по меткам<strong>{measured.some(x=>x.orders)?n(measured.reduce((a,x)=>a+(x.net||0),0))+' ₽':'Нет подтверждённых'}</strong>Дней с данными · {measured.length}</div>
 <div>По дневнику<strong>{usable.length?n(usable.reduce((a,r)=>a+r.minutes,0))+' мин':'—'}</strong>{usable.length?'Расходы · '+n(usable.reduce((a,r)=>a+r.cost,0))+' ₽':'Запиши результат дня'}</div></div>
 {base&&last&&<div className="st-line"><strong>Аудитория · {day(base.date)} → {day(last.date)}</strong>{Object.keys(base.networks).map(k=><span className="st-chip" key={k}>{k} · {n(base.networks[k]?.followers)} → {n(last.networks[k]?.followers)}</span>)}<small>Итоги обновляются по доступным данным. Пропуски не считаются нулём.</small></div>}
 <div className="st-tip"><strong>Неделя {i+1} · {track[i]}</strong>{labels[i]}<p>Вышло по гипотезе · {matched.length}. Есть замеры · {reported.length}. {reported.length?'Всего действий · '+n(reported.reduce((a,x)=>a+(x.metrics[metric]||0),0)):'Для вывода ещё нет данных.'}</p></div></>}
 <h3>Какие призывы получили ответ</h3>
 {learn.slice(0,6).map(x=><a className="kd-item" key={x.id} href={'/home?post='+x.material+'#results'}><span>{x.title.slice(0,65)}</span><strong>{n(x.metrics.matches)} из {n(x.metrics.views)} просм.</strong></a>)}
 {!learn.length&&<p>Пока нет сравнимых откликов.</p>}
 <h3>Итоги за {day(b.today)}</h3>
 <div className="st-numbers">{(['minutes','cost'] as const).map(k=><label key={k}>{k==='cost'?'Расходы, ₽':'Время, мин'}<input type="number" min="0" value={note[k]||''} placeholder="0" onChange={e=>set({...note,[k]:Number(e.target.value)})}/></label>)}</div>
 <label>Решение<select value={note.verdict} onChange={e=>set({...note,verdict:e.target.value as StudioNote['verdict']})}><option value="observe">Наблюдать</option><option value="repeat">Повторить в новых выпусках</option><option value="change">Изменить</option><option value="stop">Отказаться от идеи</option></select></label>
 <textarea maxLength={600} placeholder="Что получилось и какой вывод сохранить" value={note.note} onChange={e=>set({...note,note:e.target.value})}/>
 <small>Для решения «Повторить» вывод попадёт в задание редактору. Не указывай личные данные. Сохранение заменяет запись за сегодня.</small>
 <button className="kd-cta" disabled={!note.note.trim()||busy} onClick={save}>Сохранить итог</button><p role="status">{msg}</p>
 {[...notes].reverse().slice(0,30).map(x=><div className="st-line" key={x.date}><small>{day(x.date)} · {x.minutes} мин · {x.cost} ₽</small>{x.note}</div>)}
 </div>
}

export function Team({b}:{b:PulseData}){
 const job=b.day?.job
 const {studio:s,pair}=useCycle(b)
 const rows=[
 ['Продюсер',s.enabled&&pair?'Цель и план недели переданы в производство':'Требуется настройка цели'],
 ['Маркетолог',b.history?'Статистика с '+day(b.history.fromDate):'Нужна статистика'],
 ['Продуктолог',pair?pair.p.name:'Выбери точку входа'],
 ['Разведчик',job?'Источников проверено · '+job.checked:'Ожидается новый выпуск'],
 ['Радар',job?'Свежие данные · '+job.channels+' каналов':'Пока нет отчёта'],
 ['Архивариус',job?.voice?'Есть голосовая заметка':'В общей теме начни голосовое словами «В блог»'],
 ['Сценарист',b.day?.reels?'Сценарий Reels на проверке':'Ожидается сценарий'],
 ['Копирайтер',b.day?.text&&b.day?.threads?'Есть Telegram и Threads':'Ожидаются тексты'],
 ['Редактор','Автопроверка формата и повторов. Факты и голос проверь сама'],
 ['Дизайнер',b.day?.images?.length===6?'Шесть слайдов в выпуске':'Ожидает карусель'],
 ['Монтажёр','На сервере — черновая сборка из слайдов. Исходники телефона — в локальной студии'],
 ['Создатель продуктов','План и материалы доступны в разделе продуктов. Создание по запросу'],
 ['Публикатор','Согласованные публикации Threads идут через календарь. Остальные форматы вручную'],
 ['Воронки','Метки бота готовы. Активация Instagram в ChatPlace не подтверждена'],
 ['Аналитик',s.days?.length?'Дней наблюдений · '+s.days.length:'Сбор точки отсчёта']
 ]
 return <div className="kd-section st"><h2>Команда · 15 функций</h2><p>Задачи распределены между общими сервисами и редактором. Блок показывает доступный результат и ручные шаги.</p>
 <div className="st-cards">{rows.map(([name,desc])=><div key={name}><strong>{name}</strong>{desc}</div>)}</div>
 {job&&<><h3>Примеры из радара</h3><p>Сравнение с медианой доступных постов этого же канала. Охват и скорость распространения могут отличаться.</p>
 {job.proof.filter(p=>/^https:\/\/t\.me\/\w+\/\d+$/.test(p.url)).map(p=><a key={p.url} className="kd-item" target="_blank" rel="noreferrer" href={p.url}><span>@{p.source} · {day(p.date)}</span><b>{n(p.views)} просм. · {p.ratio!=null?n(p.ratio)+'×':'мало данных'} ↗</b></a>)}</>}
 </div>
}

export function Cut({id}:{id:string}){
 const {user}=useAuth()
 const [clip,set]=useState(''),[msg,say]=useState('')
 useEffect(()=>()=>{if(clip)URL.revokeObjectURL(clip)},[clip])
 if(!user?.isAdmin)return null
 async function load(){
  say('Проверяю ролик…')
  try{
   const r=await fetch('/api/social-insights?review='+encodeURIComponent(id)+'&cut=1',{credentials:'include',cache:'no-store',headers:{'x-karta-account':user!.id}})
   if(!r.ok)throw Error()
   const d=await r.json()
   if(d.key!==id||!d.clip)throw Error()
   set(URL.createObjectURL(new Blob([Uint8Array.from(atob(d.clip),c=>c.charCodeAt(0))],{type:'video/mp4'})));say('')
  }catch{say('Предпросмотр пока недоступен. Проверь позже.')}
 }
 return <div className="st-cut">{clip?<><video src={clip} playsInline controls muted/><a href={clip} download={'preview-'+id+'.mp4'}>Скачать черновик ↗</a></>:<button onClick={load}>Посмотреть видеоверсию слайдов</button>}<small>{msg}</small></div>
}
