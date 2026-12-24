// Invoked only by the site's service account after the authenticated feed is received.
import {readEnv,databasePool} from './db-config.mjs'
import {updateWorkspace,readWorkspace} from '../server/content-workspace.mjs'
import {verifyHistory,syncHistory} from '../server/history-model.mjs'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const env={...readEnv('/etc/kartakontenta/runtime.env'),...readEnv('/etc/kartakontenta/blog-history.env')}
const read=p=>JSON.parse(readFileSync(p,'utf8'))
const cfg=read('/etc/kartakontenta/blog-paths.json')
const h=verifyHistory(read(env.SOCIAL_INSIGHTS_SNAPSHOT_PATH))
if(!h||JSON.stringify(h.accounts)!==JSON.stringify(cfg.accounts))throw Error('feed does not match owner')
const pool=databasePool(env)
try{
 const owner=await pool.query('select "userId" from telegram_accounts where "telegramId"=$1',[env.SOCIAL_INSIGHTS_OWNER_TELEGRAM_ID])
 if(owner.rowCount!==1)throw Error('no unique owner')
 const id=owner.rows[0].userId
 if(createHash('sha256').update(String(id)).digest('hex')!==cfg.owner)throw Error('changed owner')
 const original=await readWorkspace(pool,id)
 const next=syncHistory(original.main,h,cfg.paths)
 if(next.result.created&&process.argv.includes('--apply')){
  if(next.result.conflicts||next.result.created>160)throw Error('review import')
  const name='/var/lib/kartakontenta/.before-publications-'+original.revisions.main+'.json'
  if(!existsSync(name))writeFileSync(name,JSON.stringify(original),{mode:0o600,flag:'wx'})
  const baseline=original.main.topics.flatMap(t=>t.contentItems||[])
  await updateWorkspace(pool,id,{type:'history.sync',revisions:original.revisions},{
   apply:(main,publications)=>{
    const n=syncHistory(main,h,cfg.paths)
    assert.deepEqual(n.result,next.result)
    return {...n,publications}
   },
   afterApply:async(_,saved)=>{
    const all=saved.main.topics.flatMap(t=>t.contentItems||[])
    assert.deepEqual(saved.publications,original.publications)
    assert.equal(all.length,baseline.length+next.result.created)
    for(const before of baseline)assert.deepEqual(all.find(m=>m.id===before.id),before)
    for(const t of original.main.topics.filter(t=>t.source!=='social-history'))assert.deepEqual(saved.main.topics.find(v=>v.id===t.id),t)
    assert.equal(syncHistory(saved.main,h,cfg.paths).result.created,0)
   }
  })
  console.log('import verified')
 }
 console.log(JSON.stringify(next.result))
}finally{await pool.end()}
