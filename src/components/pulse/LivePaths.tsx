import {PostSales} from './Shop'
import {useState} from 'react'
import {useEditorial} from '@/lib/editorialContext'
import {useQuery} from '@tanstack/react-query'
import {useAuth} from '@/lib/authContext'
import {report} from './join'
import {todayKey} from '@/lib/editorial'
import './history.css'
const fmt:Record<string,string>={reels:'Instagram · Reels',carousel:'Instagram · карусель',stories:'Instagram · сторис',threads:'Threads',tg_post:'Telegram',ig_post:'Instagram'}
export function LivePaths(){
 const {data}=useEditorial(),{user}=useAuth()
 const [filter,set]=useState(''),[q,find]=useState(''),[limit,more]=useState(12)
 const stats=useQuery({queryKey:['live-links',user?.id],enabled:!!user?.isAdmin,queryFn:async()=>{const r=await fetch('/api/social-insights',{credentials:'same-origin',cache:'no-store',headers:{'x-karta-account':user?.id||''}});return r.ok?r.json():null},refetchInterval:900000,retry:false})
 if(!data)return <p>Загружаю материалы…</p>
 const all=data.main.topics?.flatMap(t=>t.contentItems)||[],d=report(data,todayKey(),'',stats.data)
 const paths=d.rows.flatMap(r=>{
  const card=all.find(m=>m.id===r.material)
  if(!card||r.conflict||!r.url||!/^https:\/\//i.test(r.url)||!(card.status==='published'||card.metrics?.publishedDate))return []
  const p=card.publicPath,funnels=d.funnels.filter(f=>f.id===card.funnelId||f.ids?.includes(card.id))
  const product=d.products.find(x=>x.id===r.product)
  const guided=!!(p||funnels.length||card.cta?.trim()||d.shop?.days.some(x=>x.material===card.id))
  return [{r,card,p,funnels,product,guided}]
 }).sort((a,b)=>Number(b.guided)-Number(a.guided)||(b.r.date||'').localeCompare(a.r.date||''))
 const list=paths.filter(x=>(!filter||(filter==='guided'?x.guided:filter==='unlinked'?!x.guided:x.r.format===filter))&&[x.card.title,x.p?.keyword,x.p?.label,x.card.cta,x.product?.name,...x.funnels.map(f=>f.name)].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 const guided=paths.filter(x=>x.guided).length
 return <section className="history w-full max-w-5xl px-4 pb-24">
 <div className="history-top"><h2>От публикации к покупке</h2><a href="/home#results">К цифрам ↗</a></div>
 <p>Только вышедшие материалы с подтверждённой ссылкой. Стрелки показывают, что предложено читателю. Фактические ответы и оплаты указаны отдельно.</p>
 <div className="history-tools">{[['','Все · '+paths.length],['guided','С призывом · '+guided],['unlinked','Без связки · '+(paths.length-guided)]].map(([key,label])=><button key={key} aria-pressed={filter===key} onClick={()=>{set(key);more(12)}}>{label}</button>)}
 <input aria-label="Поиск пути" placeholder="Слово, пост, продукт" type="search" value={q} onChange={e=>find(e.target.value)}/></div>
 {list.slice(0,limit).map(({r,card,p,product,funnels,guided})=><article className="history-post" key={r.id}>
 <div className="history-top"><small>{fmt[r.format]||r.format} · {r.date} · просмотры {r.metrics.views??'—'}</small><a href={r.url} target="_blank" rel="noreferrer">Оригинал ↗</a></div>
 <div className="journey">
 <div><a href={'/content?material='+card.id}>{card.title}</a></div><i>→</i>
 <div>{p?.keyword&&<strong>{p.keyword}</strong>} {card.cta||funnels[0]?.name||'Нет подтверждённого призыва'}{r.metrics.matches!=null&&<small>Ответы с кодом · {r.metrics.matches}</small>}</div><i>→</i>
 <div>{p?.label||product?.name||(!guided?'Связь не выбрана':'Назначение не указано')}{p?.bot&&/^https:\/\/t\.me\/\w+bot(?:\?start=[\w-]+)?$/i.test(p.bot)&&<a href={p.bot} target="_blank" rel="noreferrer">Открыть бота ↗</a>}{funnels.map(f=><div key={f.id}><a href={'/dashboard?funnel='+encodeURIComponent(f.id)}>{f.name} ↗</a></div>)}
 <PostSales shop={d.shop} id={card.id}/><small>Вручную · заявки {r.metrics.leads??'—'} · покупки {r.metrics.sales??'—'}</small></div></div>
 <div className="history-tools"><a href={'/home?post='+card.id+'#results'}>Записать результат ↗</a>{product&&<a href={'/products?product='+product.id}>Продукт ↗</a>}</div>
 </article>)}
 {!list.length&&<p>Совпадений нет. Добавь ссылку в результаты вышедшего материала.</p>}
 {list.length>limit&&<button onClick={()=>more(limit+16)}>Ещё · {list.length-limit}</button>}
 </section>
}
