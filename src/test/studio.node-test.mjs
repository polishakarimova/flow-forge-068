import {test} from 'node:test'
import assert from 'node:assert/strict'
import {applyEditorial} from '../../server/content-workspace.mjs'
import {processDay,plan,measure} from '../../server/blog-cycle.mjs'
const date='2026-12-25',h={at:date+'T11:00:00Z',posts:[]}
const state={main:{topics:[],products:[{id:1002,status:'active',name:'Бесплатный разбор'}],funnels:[{id:'p',keyword:'РАЗБОР',leadMagnetId:1002,active:true}]},publications:{schema:1,items:[]}}
const daily={job:{productId:1002,funnelId:'p',keyword:'РАЗБОР'},date,key:'1'.repeat(24),headline:'Разбор',threads:'Пост',reels:'Ролик',text:'Разбор на практике',screens:['1','2','3','4','5','6']}
const run=(s,d=daily)=>processDay(s,h,d,{days:[]},applyEditorial,date)
test('A daily package produces four drafts exactly once. No new slots, no altered ideas and no external actions.',()=>{
 const a=run(state)
 assert.equal(a.result.state,'drafted')
 assert.deepEqual(plan(a.main,date).received,[daily.key])
 assert.equal(a.main.topics[0].isIdeaBank,false)
 assert.equal(a.main.topics[0].contentItems.length,4)
 assert.ok(a.main.topics[0].contentItems.every(m=>m.status==='in_progress'&&m.productId===1002&&m.funnelId==='p'))
 assert.equal(a.main.funnels[0].contentItemIds.length,4)
 assert.deepEqual(run(a).main,a.main)
 assert.deepEqual(a.publications,state.publications)
 assert.equal(run(a,{...daily,key:'3'.repeat(24)}).result.state,'already')
 assert.equal(run(a,{...daily,key:'3'.repeat(24),job:{...daily.job,voice:'voice-1'}}).main.topics.length,2)
 assert.equal(run(state,{...daily,job:{...daily.job,productId:1}}).result.state,'changed_route')
 assert.equal(state.main.topics.length,0)
})
test('Pause, archived or changed routes, notes and invalid settings',()=>{
 const a=run(state)
 const save=input=>applyEditorial(a.main,a.publications,{type:'studio.save',input})
 const settings={mode:'settings',enabled:false,amount:0,capacity:0,conversion:0,price:0}
 assert.equal(run(save(settings)).result.state,'paused')
 assert.throws(()=>save({...settings,enabled:true}))
 assert.throws(()=>save({...settings,conversion:110}))
 const b=save({mode:'note',date:'2025-01-01',note:'пример',verdict:'repeat',minutes:3,cost:0})
 assert.deepEqual(plan(b.main,date).lessons,['пример'])
 b.main.products[0].status='archived'
 assert.equal(run(b).result.state,'needs_route')
})

test('Daily report counts three canonical links and never joins a missing link',()=>{
 const urls=['https://www.instagram.com/reel/A1/','https://www.threads.net/@writer/post/A2/','https://t.me/test/12?single','bad']
 const main={topics:[{contentItems:urls.map(url=>({status:'published',metrics:{url}}))}]}
 const posts=['https://instagram.com/reel/A1','https://threads.com/@writer/post/A2','https://t.me/test/12',undefined].map(url=>({url,metrics:{}}))
 assert.equal(measure(main,{...h,posts},date).known,3)
})
