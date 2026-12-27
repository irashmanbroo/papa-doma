// PapaDoma107aOrdersBot • Cloudflare Worker • GitHub Pages
const BOT='papadoma107aordersbot';
const states={fresh:'Новый заказ',yes:'Заказ принят',cook:'Готовится',done:'Готов к выдаче',no:'Отклонён'};
const keys={fresh:{yes:'✅ Принять',no:'❌ Отклонить'},yes:{cook:'👨‍🍳 Готовится',done:'✅ Готово'},cook:{done:'✅ Готово'},done:{},no:{}};
function card(id,s){
 const row=Object.entries(keys[s]).map(([to,text])=>({text,callback_data:[id,s,to].join(':')}));
 return {text:'🧪 ТЕСТ · Папа Дома №'+id+'\n'+states[s]+'\n\nМедовик с малиной · 500 г · 1 225 ₽\nЭклер со сливочным кремом · 2 шт. · 440 ₽\n\nИтого 1 665 ₽\nСамовывоз · 14:00\n\nПробный заказ. Не готовить.',reply_markup:{inline_keyboard:row.length?[row]:[]}}
}
async function handle(u,admin,tg){
 const m=u.message,q=u.callback_query;
 if(m?.chat?.type==='private'&&!m.from?.is_bot&&m.from?.id===m.chat.id){
  const chat_id=m.chat.id,cmd=(m.text||'').trim().split(/\s/)[0],mine=String(chat_id)===admin;
  if(cmd==='/start')return tg('sendMessage',{chat_id,text:mine?'Папа Дома · Заказы с сайта.\n/site — открыть сайт\n/test — пробный заказ.':'Ваш CHAT_ID — '+chat_id+'.\nДоступ к заказам закрыт.'});
  if(mine&&cmd==='/test')return tg('sendMessage',{chat_id,...card(u.update_id,'fresh')});
 }
 if(!q)return;
 const ack=text=>tg('answerCallbackQuery',{callback_query_id:q.id,text});
 const msg=q.message;
 if(!admin||String(q.from.id)!==admin||String(msg?.chat?.id)!==admin||msg?.chat?.type!=='private')return ack('Нет доступа');
 const a=/^(\d+):(fresh|yes|cook):(yes|no|cook|done)$/.exec(q.data||'');
 if(!a||!Object.hasOwn(keys[a[2]],a[3])||msg.text!==card(a[1],a[2]).text)return ack('Кнопка устарела');
 await tg('editMessageText',{chat_id:msg.chat.id,message_id:msg.message_id,...card(a[1],a[3])});
 return ack(states[a[3]])
}
async function digest(v){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
}
function receipt(order,menu,now=Date.now()){
 const {items,date,time,delivery}=order;
 if(!Array.isArray(items)||!items.length||items.length>menu.length||typeof delivery!=='boolean')throw Error('basket');
 if(typeof date!=='string'||typeof time!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date)||!/^(0[89]|1\d|2[01]):(00|30)$/.test(time))throw Error('time');
 const when=Date.parse(date+'T'+time+':00+03:00');
 if(!(when>now)||new Date(when+10800000).toISOString().slice(0,10)!==date)throw Error('time');
 let sum=0,from=false,seen=new Set;
 const lines=items.map(pair=>{
  if(!Array.isArray(pair)||pair.length!==2)throw Error('basket');
  const [i,n]=pair;
  if(!Number.isInteger(i)||!Number.isInteger(n)||n<1||n>999||!menu[i]||seen.has(i))throw Error('basket');
  seen.add(i);
  const [name,price,u]=menu[i],cost=n*Number(price);sum+=cost;
  const unit=Number(u)>1?n+' наб. × '+u+' шт.':Number(u)||i===18?n+' шт.':(n*100)+' г';
  if(u==='от')from=true;
  return '• '+name+' · '+unit+' · '+(u==='от'?'от ':'')+cost+' ₽'
 });
 const clean=(v,n)=>{if(typeof v!=='string'||v.length>n)throw Error('field');return v.replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').trim()};
 const addr=delivery?clean(order.address,160):'',name=clean(order.name,50),phone=clean(order.phone,24),note=clean(order.note,180);
 if(delivery&&(addr.length<4||!/\d/.test(addr)))throw Error('address');
 if(!name||!phone||(!/^\+?[\d ()-]+$/.test(phone)||!/^\d{10,15}$/.test(phone.replace(/\D/g,''))))throw Error('phone');
 const body=[...lines,'','За десерты — '+(from?'от ':'')+sum+' ₽',delivery?'Доставка оплачивается отдельно.':'Самовывоз',addr&&'Адрес — '+addr,date.split('-').reverse().join('.')+' в '+time+' мск',name&&'Имя — '+name,phone&&'Телефон — '+phone,note&&'Комментарий — '+note].filter(Boolean).join('\n');
 if(body.length>3850)throw Error('length');
 return body
}

const menu="Блинный торт шоколадный с вишней|249\nБлинный торт с клубникой|289|1\nЧиприани|275\nСмородиновый торт|275\nКлубничный торт|315\nШоколадно-вишнёвый торт|315|1\nБанан-карамель|315\nМалиновый пломбир|315\nАлая Роза|330\nЧерничный торт|289\nНепьяная вишня|285\nЗолотой стандарт «Папа Дома»|289\nСказка|225\nЧёрный лес с вишней|265\nМолочная девочка ягодная|275\nМолочная девочка карамельная|275\nМорковный торт|255\nМуссовые торты в ассортименте|249|от\nБенто-торты в ассортименте|1500|от\nЧизкейк творожный с клубникой|245|1\nТворожный торт с фисташкой и клубникой|249\nМуссовый торт «Папа Дома»|220\nТри шоколада|275\nВиктория|245\nПломбир-шоколад|275\nРафаэлло|349|1\nКрасный бархат|249\nЧизкейк Орео|375\nЧизкейк Сникерс|289\nНаполеон с кремом пломбир|245\nНаполеон с кремом пломбир и ягодами|275\nНаполеон с заварным кремом|230\nПтичье молоко|249\nФисташка с малиной|275\nТирамису|330\nМедовик с малиной|245\nФереро|289\nПрага|225\nПрага с малиной|245\nМишка на севере|245\nМеренговый торт с клубникой и голубикой|319|1\nМеренговый рулет манго-маракуйя с фисташкой|289\nМеренговый рулет с клубникой и голубикой|325\nБлинный рулет в ассортименте|290\nМиндальный рулет|289\nРулет фисташка-малина|330\nБлинный рулет Сникерс|289\nТрубочка со сливочным кремом|190|1\nЭклер со сливочным кремом|220|1\nКапкейки с ягодными начинками|290|1\nКапкейки с ягодными начинками|1590|6\nПодарочный набор «Мини-эклеры»|650|12\nМуссовое пирожное с вишней «Чёрный лес»|280|1\nПирожное «Павлова»|350|1\nПрофитроль со сливочным кремом|150|1\nШоколадная колбаса с арахисом и фисташкой|275\nОрешки с варёной сгущёнкой|220".split('\n').map(s=>s.split('|'));
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const DAY=86400000;
function dbtools(db){
 const sql=(q,...args)=>args.length?db.prepare(q).bind(...args):db.prepare(q);
 return {sql,init:async()=>{
 await db.batch([
 sql('CREATE TABLE IF NOT EXISTS pd_site (version TEXT PRIMARY KEY, html TEXT NOT NULL)'),
 sql('CREATE TABLE IF NOT EXISTS pd_session (sid TEXT PRIMARY KEY, expires INTEGER NOT NULL)'),
 sql('CREATE TABLE IF NOT EXISTS pd_order (id INTEGER PRIMARY KEY AUTOINCREMENT, ref TEXT UNIQUE, sid TEXT, state TEXT, delivery INTEGER, created INTEGER, mid INTEGER)'),
 sql('DELETE FROM pd_session WHERE expires<=?',Date.now()),
 sql('DELETE FROM pd_order WHERE created<=?',Date.now()-2*DAY)
 ])}}
}
const label=r=>r.state==='done'&&r.delivery?'Готов к доставке':states[r.state]||({sending:'Отправляем',unknown:'Проверьте Telegram',failed:'Ошибка отправки'})[r.state];
function webcard(r,body){
 const row=Object.entries(keys[r.state]||{}).map(([to,text])=>({text,callback_data:['w',r.id,r.state,to].join(':')}));
 return {text:'🧪 САЙТ · ТЕСТ №'+r.id+'\n'+label(r)+'\n\n'+body,reply_markup:{inline_keyboard:row.length?[row]:[]},link_preview_options:{is_disabled:true}}
}
async function incoming(u,admin,tg,db,SHOP){
 const m=u.message,q=u.callback_query;
 if(admin&&m?.chat?.type==='private'&&String(m.chat.id)===admin&&m.from?.id===m.chat.id&&m.text?.trim()==='/site'){
  const send=(text,extra={})=>tg('sendMessage',{chat_id:admin,text,link_preview_options:{is_disabled:true},...extra});
  return send('Меню «Папа Дома» '+SHOP)
 }
 if(!q||!q.data?.startsWith('w:'))return handle(u,admin,tg);
 const ack=text=>tg('answerCallbackQuery',{callback_query_id:q.id,text});
 const msg=q.message;
 if(!admin||String(q.from.id)!==admin||String(msg?.chat?.id)!==admin||msg?.chat?.type!=='private')return ack('Нет доступа');
 const a=/^w:(\d+):(fresh|yes|cook):(yes|no|cook|done)$/.exec(q.data);
 if(!db||!a||!Object.hasOwn(keys[a[2]],a[3]))return ack('Кнопка устарела');
 const {sql}=dbtools(db),id=Number(a[1]),mid=msg.message_id;
 const parsed=/^🧪 САЙТ · ТЕСТ №(\d+)\n[^\n]+\n\n([\s\S]+)$/.exec(msg.text||'');
 if(!parsed||parsed[1]!==a[1])return ack('Нет заказа');
 const rec=await sql('SELECT * FROM pd_order WHERE id=?',id).first();
 if(!rec||(rec.mid!=null&&rec.mid!==mid))return ack('Заказ не найден');
 if(rec.state===a[2]||(['sending','unknown'].includes(rec.state)&&a[2]==='fresh')){
  await sql('UPDATE pd_order SET state=?,mid=? WHERE id=? AND state=?',a[3],mid,id,rec.state).run()
 }
 const now=await sql('SELECT * FROM pd_order WHERE id=?',id).first();
 if(!now||now.mid!==mid)return ack('Повторите через секунду');
 await tg('editMessageText',{chat_id:admin,message_id:mid,...webcard(now,parsed[2])});
 return ack(label(now))
}
const common={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};
function json(o,status=200){return new Response(JSON.stringify(o),{status,headers:{...common,'Content-Type':'application/json;charset=utf-8'}})}
function reply(r){
 if(!r)return json({error:'Заказ не найден'},404);
 if(r.state==='sending'&&Date.now()-r.created>30000)r.state='unknown';
 return json({id:r.id,state:r.state,label:label(r),delivery:!!r.delivery})
}
async function siteApi(req,path,db,admin,tg){
 const auth=req.headers.get('Authorization')||'',key=auth.slice(7);
 if(!admin||!db||!auth.startsWith('Bearer ')||!UUID.test(key))return json({error:'Обновите страницу'},401);
 const {sql}=dbtools(db),sid=await digest(key+':'+admin);
 if(!await sql("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pd_order'").first())await dbtools(db).init();
  if(Number(req.headers.get('Content-Length'))>12000)return json({error:'Слишком большой заказ'},413);
 let o;try{o=await req.json()}catch{}
 if(!o||typeof o.ref!=='string'||!UUID.test(o.ref))return json({error:'Проверьте данные'},400);
 const byRef=()=>sql('SELECT * FROM pd_order WHERE ref=? AND sid=?',o.ref,sid).first();
 const prev=await byRef();
 if(path==='/status'||prev)return reply(prev);
 let body;
 try{body=receipt({...o,name:'Тест',phone:'+70000000000',note:'Не готовить',address:'Тест 1'},menu)+'\n\nПробный заказ. Не готовить.'}
 catch(e){return json({error:e.message==='length'?'Уменьшите число позиций.':'Проверьте дату, время, контакты и состав заказа.'},400)}
 const now=Date.now();
 const ip=await digest(sid+':'+Math.floor(now/DAY));
 await db.batch([sql('CREATE TABLE IF NOT EXISTS pd_limit (ip TEXT PRIMARY KEY, ts INTEGER)'),sql('DELETE FROM pd_limit WHERE ts<?',now-60000),sql('DELETE FROM pd_order WHERE created<?',now-2*DAY)]);
 if(!(await sql('INSERT OR IGNORE INTO pd_limit VALUES (?,?)',ip,now).run()).meta.changes)return json({error:'Подождите минуту перед новым заказом.'},429);
 const saved=await sql("INSERT OR IGNORE INTO pd_order(ref,sid,state,delivery,created) SELECT ?,?,'sending',?,? WHERE NOT EXISTS (SELECT 1 FROM pd_order WHERE sid=? AND created>?)",o.ref,sid,+o.delivery,now,sid,now-3000).run();
 const r=await byRef();
 if(!saved.meta.changes)return r?reply(r):json({error:'Подождите три секунды и повторите.'},429);
 let msg;
 try{msg=await tg('sendMessage',{chat_id:admin,...webcard({...r,state:'fresh'},body)})}
 catch{await sql("UPDATE pd_order SET state='unknown' WHERE id=? AND state='sending'",r.id).run();return reply(await byRef())}
 await sql("UPDATE pd_order SET state=?,mid=? WHERE id=? AND state='sending'",msg?.message_id?'fresh':'failed',msg?.message_id||null,r.id).run();
 return reply(await byRef())
}

export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname,db=env.DB;
 const token=String(env.BOT_TOKEN||'').trim(),admin=String(env.CHAT_ID||'').trim();
 if(req.method==='GET'&&path==='/')return new Response('OK');
 if(!token)return json({},503);
  async function tg(method,data={}){
  const r=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(9000)});
  const j=await r.json();if(!j.ok){if(method==='answerCallbackQuery'&&r.status===400)return false;if(method==='editMessageText'&&j.description?.includes('message is not modified'))return false;if(method==='sendMessage'&&[400,403,429].includes(r.status))return false;throw Error('Telegram')}return j.result
 }
 if(path==='/telegram'&&req.method==='POST'){
  const secret=await digest('papa-doma-hook:'+token);
  if(req.headers.get('X-Telegram-Bot-Api-Secret-Token')!==secret)return json({},403);
  try{await incoming(await req.json(),admin,tg,db,env.SHOP_URL||"Адрес пока не задан");return new Response('OK')}
  catch{return new Response('Retry',{status:503})}
 }
 const key=String(env.BRIDGE_KEY||'');
 if(key.length<32||req.headers.get('X-Shop-Key')!==key)return json({},403);
 if(req.method!=='POST')return json({},405);
 const open=!!admin&&!!db&&env.ORDERS_OPEN==='1';
 if(path==='/availability')return json({open});
 if(!['/order','/status'].includes(path))return json({},404);
 if(!open&&path==='/order')return json({error:'Приём закрыт'},409);
 try{return await siteApi(req,path,db,admin,tg)}
 catch{return json({error:'Нет ответа сервера. Проверьте статус.'},503)}
}}