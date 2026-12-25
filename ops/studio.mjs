import {readEnv,databasePool} from './db-config.mjs'
import {updateWorkspace,readWorkspace,applyEditorial} from '../server/content-workspace.mjs'
import {verifyHistory} from '../server/history-model.mjs'
import {shopInsights} from '../server/shop-insights.mjs'
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {processDay,today,plan} from '../server/blog-cycle.mjs'
const env={...readEnv('/etc/kartakontenta/runtime.env'),...readEnv('/etc/kartakontenta/blog-history.env')}
const read=p=>JSON.parse(readFileSync(p,'utf8'))
const cfg=read('/etc/kartakontenta/blog-paths.json')
const h=verifyHistory(read(env.SOCIAL_INSIGHTS_SNAPSHOT_PATH))
if(!h||JSON.stringify(h.accounts)!==JSON.stringify(cfg.accounts)||Math.abs(Date.now()-Date.parse(h.at))>3*3600000)throw Error('feed mismatch or stale')
const pool=databasePool(env)
try{
 const telegramId=env.SOCIAL_INSIGHTS_OWNER_TELEGRAM_ID
 const owner=await pool.query('select "userId" from telegram_accounts where "telegramId"=$1',[telegramId])
 assert.equal(owner.rowCount,1)
 const id=owner.rows[0].userId
 assert.equal(createHash('sha256').update(String(id)).digest('hex'),cfg.owner)
 const original=await readWorkspace(pool,id)
 const filename='/var/lib/kartakontenta/.blog-home.json'
 const review=existsSync(filename)?read(filename):null
 if(review)assert.deepEqual(review.accounts,cfg.accounts)
 let shop
 try{shop=await shopInsights({id,telegramId},pool)}catch{console.log('shop unavailable')}
 if(shop&&Math.abs(Date.now()-Date.parse(shop.at))>1800000)shop=null
 const day=today()
 const apply=(main,publications)=>processDay({main,publications},h,review,shop,applyEditorial,day)
 const next=apply(original.main,original.publications)
 const m=next.main.editorial.studio
 assert.deepEqual(next.publications,original.publications)
 assert.deepEqual(next.main.products,original.main.products)
 const changed=JSON.stringify(next.main)!==JSON.stringify(original.main)
 if(changed&&process.argv.includes('--apply')){
  const backup='/var/lib/kartakontenta/studio-backups'
  mkdirSync(backup,{recursive:true,mode:0o700})
  const name=backup+'/'+day+'.json'
  if(!existsSync(name))writeFileSync(name,JSON.stringify(original),{flag:'wx',mode:0o600})
  await updateWorkspace(pool,id,{type:'studio.daily',revisions:original.revisions},{
   apply:(main,publications)=>{
    assert.deepEqual(main,original.main)
    assert.deepEqual(publications,original.publications)
    return next
   },afterApply:async(_,saved)=>{
    assert.equal(today(),day)
    assert.deepEqual(saved.publications,original.publications)
    assert.deepEqual(saved.main.products,original.main.products)
    const index=new Map(saved.main.topics.map(t=>[t.id,t]))
    for(const old of original.main.topics)assert.deepEqual(index.get(old.id),old)
    assert.equal(saved.main.topics.length,original.main.topics.length+(next.result.state==='drafted'?1:0))
    assert.deepEqual(saved.main,JSON.parse(JSON.stringify(next.main)))
   }
  })
 }
 console.log('studio',day,next.result.state,changed?'changed':'same',plan(next.main,day).route?.keyword,m.runs?.length||0,m.days?.length||0)
}finally{await pool.end()}
