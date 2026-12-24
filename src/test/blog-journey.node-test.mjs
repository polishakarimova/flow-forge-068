import {test} from 'node:test'
import assert from 'node:assert/strict'
import {applyEditorial} from '../../server/content-workspace.mjs'
import {normalizeSocialInsights,socialInsightsApi} from '../../server/social-insights.mjs'
const url='https://www.instagram.com/reels/A_1/'
function setup(){
 let main={topics:[{id:22,title:'Тема',contentItems:[{id:1,platformId:'reels',metrics:{url,views:1}},{id:2,platformId:'reels'}]}]}
 function send(type,input){const r=applyEditorial(main,null,{type,input});main=r.main;return r}
 const add=(kind,code,amount=0,id=1,order='A')=>send('material.outcome',{id,code,order,amount,kind})
 return {send,add}
}
test('Один заказ, две воронки, повторы, возврат и конфликт источника',()=>{
 const {add,send}=setup()
 assert.throws(()=>add('paid','e1',200))
 add('order','e2')
 const paid=add('paid','e3',200)
 assert.equal(paid.main.blogEvents.length,2)
 assert.equal(add('paid','e3',200).result.duplicate,true)
 assert.throws(()=>add('paid','e4',200))
 assert.throws(()=>add('refund','e5',201))
 assert.throws(()=>add('order','e6',0,2))
 assert.throws(()=>send('material.metrics',{id:1,metrics:{url:'https://instagram.com/reel/B'}}))
 assert.equal(add('refund','e7',200).main.blogEvents.length,3)
 assert.throws(()=>add('delivered','e8'))
})
test('Ссылка с параметрами не может быть вторым источником',()=>{
 const {send}=setup()
 assert.throws(()=>send('material.metrics',{id:2,metrics:{url:'https://instagram.com/reel/A_1?x=3'}}))
 assert.throws(()=>send('material.metrics',{id:2,metrics:{views:-5}}))
 assert.equal(send('material.metrics',{id:2,metrics:{views:100,shares:2,saves:4,reach:80}}).main.topics[0].contentItems[1].metrics.views,100)
})
test('Статистика другого владельца недоступна и недоступна без настройки',async()=>{
 for(const env of [{},{SOCIAL_INSIGHTS_OWNER_TELEGRAM_ID:'1'}]){
 const status=await socialInsightsApi({method:'GET'},{setHeader(){}},{requireUser:async()=>({telegramId:'2'}),env,send:(_,status)=>status})
 assert.equal(status,403)
 }
})


test('Историческая публикация сохраняется ровно один раз без очереди отправки',()=>{
 const {send}=setup(),post={title:'Пост',ideaId:22,url:'https://instagram.com/reel/First',platformId:'reels',publishedDate:'2026-11-01'}
 const x=send('material.importPublished',post)
 assert.equal(x.publications.items.length,0)
 assert.equal(x.main.topics[0].contentItems.at(-1).metrics.url,post.url)
 assert.throws(()=>send('material.importPublished',post))
})
