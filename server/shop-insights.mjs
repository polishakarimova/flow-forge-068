import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {readWorkspace} from './content-workspace.mjs'
const digest=s=>createHash('sha256').update(String(s)).digest('hex')
export function shopProjection(raw,user,main){
 if(!user?.id||!user?.telegramId||raw.binding!==digest(user.telegramId)||!Number.isFinite(Date.parse(raw.at))||!/^\w+bot$/i.test(raw.bot))return
 const links={},lookup=new Map()
 for(const t of main.topics||[])for(const m of t.contentItems||[]){
  if(!Number.isSafeInteger(m.id))continue
  const tag='kk_'+digest('v1:'+user.id+':'+m.id).slice(0,20)
  lookup.set(tag,m.id)
  links[m.id]='https://t.me/'+raw.bot+'?start='+tag
 }
 const days=raw.days.map(row=>{
  if(!/^\d{4}-\d\d-\d\d$/.test(row.date))throw Error('Bad day')
  const safe={date:row.date,material:lookup.get(row.tag)}
  for(const k of ['orders','paid','gross','refunds','returned','starts']){
   if(!Number.isSafeInteger(row[k])||row[k]<0)throw Error('Invalid sum')
   safe[k]=row[k]
  }
  if(safe.refunds>safe.paid||safe.returned>safe.gross)throw Error('Inconsistent refund')
  return safe
 })
 return {days,links,at:raw.at,since:raw.since,missing:raw.missing,bot:raw.bot}
}
export async function shopInsights(user,pool){
 const raw=JSON.parse(await readFile('/var/lib/karta-shop-facts/totals.json','utf8'))
 if(raw.binding!==digest(user.telegramId))return
 const {main}=await readWorkspace(pool,user.id)
 return shopProjection(raw,user,main)
}
