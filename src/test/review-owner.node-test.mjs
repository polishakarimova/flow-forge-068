import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {socialInsightsApi} from '../../server/social-insights.mjs'

test('Сводка закрыта для чужого Telegram и отключается при смене привязанной соцсети',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'home-isolation-'))
 const path=join(dir,'sample.json'),file=join(dir,'.blog-home.json')
 const env={SOCIAL_INSIGHTS_OWNER_TELEGRAM_ID:'user-a',SOCIAL_INSIGHTS_SNAPSHOT_PATH:path}
 const read=(telegramId,url='/')=>socialInsightsApi({method:'GET',url},{setHeader(){}},{requireUser:async()=>({telegramId}),send:(_,status,data)=>({status,data}),env})
 await writeFile(path,JSON.stringify({accounts:[{platform:'instagram',account:'sample'}],collectedAt:new Date().toISOString(),posts:[]}))
 const packet={accounts:['instagram:sample'],images:Array(6).fill('iVBORtest'),screens:Array(6).fill('text'),key:'a'.repeat(24),at:Date.now(),headline:'secret-draft',internal:'not-for-client'}
 await writeFile(file,JSON.stringify(packet))
 const own=await read('user-a'),other=await read('user-b')
 assert.equal(own.data.review.headline,packet.headline);assert.equal(own.data.review.internal,undefined)
 assert.equal(other.status,403);assert(!JSON.stringify(other).includes('secret-draft'))
 await writeFile(file,JSON.stringify({...packet,accounts:['instagram:second']}))
 assert.equal((await read('user-a')).data.review,undefined)
 const folder=join(dir,'daily-reviews')
 await mkdir(folder)
 await writeFile(join(folder,'list.json'),JSON.stringify({accounts:packet.accounts,reviews:[packet]}))
 await writeFile(join(folder,packet.key+'.json'),JSON.stringify(packet))
 const route='/?review='+packet.key
 const archived=await read('user-a',route)
 assert.equal(archived.data.review.key,packet.key)
 assert.equal(archived.data.reviewArchive[0].images,undefined)
 assert.equal((await read('user-b',route)).status,403)
 assert.equal((await read('user-a','/?review=../foo')).status,400)
 await writeFile(join(folder,packet.key+'.json'),JSON.stringify({...packet,key:'b'.repeat(24)}))
 assert.equal((await read('user-a',route)).data.review,undefined)
 await writeFile(file,'not json');assert.equal((await read('user-a')).status,200)
})
