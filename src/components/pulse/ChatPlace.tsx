import {useState} from 'react'
import type {Material} from '@/lib/editorial'
import {canon} from './join'
export function ChatPlace({card,link}:{card:Material;link:string}){
 const [copied,set]=useState(''),[code,setCode]=useState(card.publicPath?.keyword||'')
 if(!['reels','ig_post','carousel'].includes(card.platformId)||!link)return null
 const url=canon(card.metrics?.url)
 const word=code.normalize('NFKC').trim().toUpperCase()
 const valid=/^[А-ЯЁA-Z0-9_-]{3,28}$/.test(word)
 const message='Привет! Вот мастерская, где можно посмотреть варианты именных подарков для ребёнка и оформить заказ. Нажми на кнопку и запусти бота в Telegram.'
 const template=['Instagram · только комментарий к одной публикации',url,'Кодовое слово «'+word+'»','Первое сообщение',message,'Кнопка «Выбрать подарок»',link].join('\n')
 async function copy(k:string,s:string){
  try{await navigator.clipboard.writeText(s);set(k)}catch{set('error')}
 }
 return <details className="ed-details"><summary>Instagram · ответ по кодовому слову в ChatPlace</summary>
 <p className="ed-note">Заготовка для мастерской подарков. Не включает рассылку. Заполняй только для публикаций, которые ведут в этот бот.</p>
 {!url.startsWith('https://instagram.com/')?<p>После выхода вставь ссылку в результаты публикации.</p>:<>
 <p><a className="text-primary" target="_blank" rel="noreferrer" href={url}>Проверить оригинал ↗</a></p>
 <label className="ed-label">Код в комментарии<input className="ed-input" value={code} maxLength={28} onChange={e=>{setCode(e.target.value);set('')}} placeholder="Например, ПОДАРОК"/></label>
 {valid?<><p className="ed-note">Выбери в ChatPlace только триггер «Комментарий», эту публикацию и слово «{word}». Проверь пересечения с правилами на все посты. Входящие сообщения в директ настраиваются отдельно.</p>
 <p className="my-2">{message}</p><button className="text-primary" type="button" onClick={()=>copy('message',message)}>{copied==='message'?'Сообщение скопировано':'Скопировать сообщение'}</button>
 <p>Кнопка «Выбрать подарок»</p><input className="ed-input" readOnly value={link} onFocus={e=>e.currentTarget.select()} aria-label="Адрес кнопки ChatPlace"/>
 <div className="flex gap-3 flex-wrap py-2"><button className="text-primary" type="button" onClick={()=>copy('url',link)}>{copied==='url'?'Ссылка скопирована':'Скопировать адрес кнопки'}</button>
 <button className="text-primary" type="button" onClick={()=>copy('all',template)}>{copied==='all'?'Настройки скопированы':'Скопировать всё'}</button>
 <a target="_blank" rel="noreferrer" className="text-primary" href="https://app.chatplace.io/">Открыть ChatPlace ↗</a></div>
 {copied==='error'&&<small>Выдели нужный текст и скопируй вручную.</small>}
 <small>Поле меняет только текст для копирования. Для обычного сообщения в директ без подтверждённого источника используй общую ссылку без метки поста.</small></>:<p>Введи одно слово от трёх символов.</p>}</>}
 </details>
}
