import {useQuery} from '@tanstack/react-query'
import {useAuth} from '@/lib/authContext'
import {canon} from './join'
import type {History} from './History'
export function ObservedResult({url}:{url?:string}){
 const {user}=useAuth()
 const q=useQuery({queryKey:['live-links',user?.id],enabled:!!user?.isAdmin&&!!url,retry:false,staleTime:60000,refetchInterval:900000,queryFn:async()=>{
  const r=await fetch('/api/social-insights',{credentials:'same-origin',cache:'no-store',headers:{'x-karta-account':user?.id||''}})
  return r.ok?r.json():null
 }})
 const h:History|undefined=q.data?.history
 const p=h?.posts.find(x=>canon(x.url)===canon(url))
 return <div className="border rounded-xl p-3 my-2">{p?<><strong>Замер {new Date(p.measured).toLocaleString('ru-RU',{timeZone:'Europe/Kaliningrad'})}</strong>
 <p>Просмотры {p.metrics.views??'—'} · {p.platform==='telegram'?'реакции '+(p.metrics.reactions??'—'):'комментарии и ответы '+(p.metrics.comments??'—')}</p>
 {p.metrics.matches!=null&&<p>Ответы с кодом · {p.metrics.matches}</p>}
 <a className="text-primary" href={'/analytics?network='+p.platform}>Сравнить на площадке ↗</a></>:<p>Текущий замер недоступен.</p>}
 <p className="ed-note">Ниже сохранены значения на момент импорта и ручные правки. В сводке приоритет у данных площадки.</p></div>
}
