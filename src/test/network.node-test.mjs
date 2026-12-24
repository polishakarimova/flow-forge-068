import {test} from 'node:test'
import assert from 'node:assert/strict'
import {syncHistory,publicHistory,verifyHistory,normalLink} from '../../server/history-model.mjs'
import {applyEditorial} from '../../server/content-workspace.mjs'
const at='2026-12-24T12:10:00+02:00'
const raw={accounts:[{platform:'threads',account:'test'}],collectedAt:at,history:{accounts:['threads:test'],at,posts:[{platform:'threads',kind:'thread',id:'1',body:'private',url:'https://www.threads.net/@test/post/xx/',metrics:{views:8,foo:'bar'},matches:0,publishedAt:at}]}}
const main={topics:[{id:123,title:'Тема',contentItems:[]}],products:[{id:2,name:'Консультация',status:'active'}],funnels:[]}
test('New facts are isolated from the ideas and a second sync changes nothing',()=>{
 const next=syncHistory(main,verifyHistory(raw))
 assert.deepEqual(next.main.topics[0],main.topics[0])
 assert.equal(next.main.topics[1].contentItems[0].status,'published')
 assert.equal(syncHistory(next.main,verifyHistory(raw)).result.created,0)
 assert.deepEqual(syncHistory(next.main,verifyHistory(raw)).main,next.main)
})
test('Reject wrong channel, changed account and credentials. Keep zero and missing separate.',()=>{
 assert.equal(publicHistory({...raw,accounts:[]}),null)
 const p=publicHistory(raw).posts[0]
 assert.equal(p.body,undefined)
 assert.deepEqual(p.metrics,{views:8,matches:0})
 assert.equal(normalLink('https://a@t.me/a/55'),undefined)
 const wrong=structuredClone(raw)
 wrong.history.posts[0].url='https://t.me/a/55'
 assert.equal(publicHistory(wrong).posts.length,0)
})
test('Choose once, save only a draft, do not schedule it even on retry',()=>{
 const payload={type:'material.suggest',input:{ideaId:123,productId:2,body:'Начало',platformId:'reels'}}
 const result=applyEditorial(main,{schema:1,items:[]},payload)
 const again=applyEditorial(result.main,result.publications,payload)
 assert.equal(again.main.topics.length,1)
 const ms=again.main.topics[0].contentItems
 assert.equal(ms.length,1)
 assert.equal(ms[0].productId,2)
 assert.equal(ms[0].scriptApproval,'draft')
 assert.equal(ms[0].status,'in_progress')
 assert.equal(again.publications.items.length,0)
 assert.equal(again.result.id,result.result.id)
})

import {createHash} from 'node:crypto'
import {shopProjection} from '../../server/shop-insights.mjs'
test('One bot link per material, no attribution on untagged orders or another owner',()=>{
 const user={id:'test',telegramId:'123'}
 const data={at,bot:'sample_bot',binding:createHash('sha256').update('123').digest('hex'),days:[]}
 const main={topics:[{contentItems:[{id:13},{id:14}]}]}
 const links=shopProjection(data,user,main).links
 assert.notEqual(links[13],links[14])
 const row={date:'2026-12-24',orders:1,paid:1,gross:99,refunds:0,returned:0,starts:1}
 data.days=[{...row,tag:new URL(links[13]).searchParams.get('start')},row]
 const x=shopProjection(data,user,main)
 assert.equal(x.days[0].material,13)
 assert.equal(x.days[1].material,undefined)
 assert.equal(shopProjection(data,{id:'test',telegramId:'321'},main),undefined)
 assert.equal(x.binding,undefined)
 assert.equal(x.days[0].tag,undefined)
})
