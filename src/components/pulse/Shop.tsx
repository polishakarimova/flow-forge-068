import type {Material} from '@/lib/editorial'
import {ChatPlace} from './ChatPlace'
import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {useAuth} from '@/lib/authContext'
import {useEditorial} from '@/lib/editorialContext'
type Day={date:string;material?:number;orders:number;starts:number;paid:number;gross:number;refunds:number;returned:number}
export type Shop={at:string;since:string;days:Day[];unlinked?:{date:string;orders:number;notices:number}[];links:Record<number,string>;missing:number;bot:string}
const fmt=(x:number)=>x.toLocaleString('ru-RU')
const sum=(a:Day[])=>a.reduce((s,r)=>({orders:s.orders+r.orders,paid:s.paid+r.paid,net:s.net+r.gross-r.returned,refunds:s.refunds+r.refunds,starts:s.starts+r.starts}),{orders:0,paid:0,net:0,refunds:0,starts:0})
export function ShopSummary({shop,from,to,short=false}:{shop:Shop;from:string;to:string;short?:boolean}){
 const {data}=useEditorial()
 const range=shop.days.filter(r=>r.date>=from&&r.date<=to)
 const days=range.filter(r=>r.material!=null),all=sum(days)
 const unlinked=(shop.unlinked||[]).filter(r=>r.date>=from&&r.date<=to).reduce((n,r)=>n+r.notices,0)+sum(range.filter(r=>r.material==null)).paid
 const grouped=Array.from(new Set(days.map(r=>r.material).filter(Boolean)))
 const cards=data?.main.topics?.flatMap(t=>t.contentItems)
 return <article className="history-post">
 <div className="history-top"><h3>Заказы по ссылкам из блога · @{shop.bot}</h3><small>Обновлено {new Date(shop.at).toLocaleString('ru-RU',{timeZone:'Europe/Kaliningrad'})}</small></div>
 {Date.now()-Date.parse(shop.at)>1800000&&<p role="status">Данные магазина старше 30 минут.</p>}
 {days.length>0?<div className="history-line"><span>Создано заказов · {all.orders} &nbsp; Оплачено · {all.paid} &nbsp; Возвратов · {all.refunds}</span><strong>{fmt(all.net)} ₽</strong></div>:<p>Нет заказов или запусков, связанных с публикациями за этот период.</p>}
 {unlinked>0&&<small>Уведомлений об оплате в мастерской без метки публикации · {unlinked}. Они исключены из результатов блога.</small>}
 {shop.missing>0&&<small>Без даты оплаты · {shop.missing}. В период не вошли.</small>}
 <small>Источник — уведомления бота. Заказы по дате создания, суммы по дате уведомления с учётом возвратов. Ручные записи отдельно.</small>
 {grouped.map(id=>{const s=sum(days.filter(d=>d.material===id));return <div className="history-line" key={id}><a href={'/home?post='+id+'#results'}>{cards?.find(m=>m.id===id)?.title||'Материал '+id} ↗</a><span>Запуски {s.starts} → заказы {s.orders} → оплаты {s.paid} · {fmt(s.net)} ₽</span></div>})}
 {!short&&<details><summary>По дням и источникам</summary><p>Учитываем последний запуск бота за 48 часов до заказа. Если у него нет метки, источник остаётся неизвестным. Ссылка на конкретный пост доступна внутри карточки материала.</p>
 <small>Учёт запусков с {new Date(shop.since).toLocaleDateString('ru-RU')}. Запуски до подключения могли сохраниться частично.</small>
 {[...new Set(days.map(d=>d.date))].sort().reverse().map(d=>{const s=sum(days.filter(v=>v.date===d));return <div className="history-line" key={d}><span>{d.slice(8,10)}.{d.slice(5,7)} · запуски {s.starts} · заказы {s.orders} · оплаты {s.paid}</span><b>{fmt(s.net)} ₽</b></div>})}</details>}
 </article>
}
export function PostSales({shop,id}:{shop?:Shop;id?:number}){
 if(!shop||!id)return null
 const x=shop.days.filter(r=>r.material===id)
 if(!x.length)return null
 const s=sum(x)
 return <div className="history-label">В боте · запуски {s.starts} → заказы {s.orders} → оплаты {s.paid} · возвраты {s.refunds} · {fmt(s.net)} ₽</div>
}
export function SourceLink({id,card}:{id:number;card:Material}){
 const {user}=useAuth(),[msg,set]=useState('')
 const q=useQuery({queryKey:['live-links',user?.id],enabled:!!user?.isAdmin,retry:false,staleTime:60000,queryFn:async()=>{
 const r=await fetch('/api/social-insights',{credentials:'same-origin',cache:'no-store',headers:{'x-karta-account':user?.id||''}})
 return r.ok?r.json():null
 }})
 const shop:Shop|undefined=q.data?.shop,link=shop?.links?.[id]
 if(!shop)return null
 return <><ChatPlace card={card} link={link}/><details className="ed-details"><summary>Ссылка на бота с меткой публикации</summary>
 <p className="ed-note">Только для заказов через @{shop.bot}. Скопируй эту ссылку в кнопку или текст именно этого материала. После запуска бот привяжет заказ к последней ссылке в пределах 48 часов. Старые посты не меняются.</p>
 {link?<><input aria-label="Ссылка с меткой" className="ed-input" readOnly value={link} onFocus={e=>e.target.select()}/><button type="button" className="text-primary py-2" onClick={async()=>{try{await navigator.clipboard.writeText(link);set('Скопировано')}catch{set('Выдели ссылку в поле и скопируй её')}}}>{msg||'Скопировать ссылку'}</button></>:<button type="button" onClick={()=>void q.refetch()}>Получить ссылку</button>}
 <PostSales shop={shop} id={id}/></details></>
}
