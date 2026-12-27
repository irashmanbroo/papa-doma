// Папа Дома. Свойства проекта BOT_TOKEN, CHAT_ID. По умолчанию только демонстрация.
const PD_URL = "https://script.google.com/macros/s/AKfycbxj_qXUQIdoluSzdSHrWjRmnq4JXDKWPj6nuZmuzRSGezmWf18HOaJRa7K3Vr2tzC_8qA/exec";
const names_ = {fresh:"Ожидает подтверждения",yes:"Принят",cook:"Готовится",done:"Готов к выдаче",no:"Отклонён",sending:"Отправляется",failed:"Ошибка отправки",unknown:"Проверьте получение"};
const actions_ = {yes:"Принять",no:"Отклонить",cook:"Готовится",done:"Готов к выдаче"};
const next_ = {fresh:["yes","no"],yes:["cook","no"],cook:["done","no"]};
const props_ = () => PropertiesService.getScriptProperties();
const live_ = () => props_().getProperty("PD_MODE")==="LIVE";
const json_ = obj => ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
const uuid_ = s => typeof s==="string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s);
const valid_ = r => r && Date.now()-r.ts<172800000;
function page_(content) {
  return HtmlService.createHtmlOutput('<main style="font:20px system-ui;margin:12% 6%;color:#362313">'+content+'</main>').addMetaTag("viewport","width=device-width, initial-scale=1");
}
function doGet(e) {
  const p=e && e.parameter || {};
  if (!p.key) return ContentService.createTextOutput("Папа Дома — сервер работает!");
  const r=staffOrder_(p);
  if (!r) return page_("Действие недоступно или уже выполнено.");
  return page_('<h2>Папа Дома · №'+r.id+'</h2><p>'+(r.demo?'Тест · не готовить<br>':'')+names_[r.state]+'</p>'+
    '<form target="_top" method="post" action="'+PD_URL+'">'+
    ["ref","key","action"].map(k=>'<input type="hidden" name="'+k+'" value="'+p[k]+'">').join("")+
    '<button style="font:inherit;background:#54260e;color:white;border:0;border-radius:20px;padding:15px 25px">'+caption_(r,p.action)+'</button></form>');
}
function staffOrder_(p) {
  if(!uuid_(p.ref)||!uuid_(p.key)) return null;
  const r=JSON.parse(props_().getProperty("pd:"+p.ref)||"null");
  return valid_(r)&&r.key===p.key&&(next_[r.state]||[]).includes(p.action)?r:null;
}
function caption_(r,a){return a==="done"&&r.delivery?"Готов для курьера":actions_[a]}
function buttons_(r){
  return {inline_keyboard:(next_[r.state]||[]).map(a=>[{text:caption_(r,a),url:PD_URL+"?ref="+r.ref+"&key="+r.key+"&action="+a}])};
}
function telegram_(method,payload){
  const token=props_().getProperty("BOT_TOKEN");
  const res=UrlFetchApp.fetch("https://api.telegram.org/bot"+token+"/"+method,{
    method:"post",contentType:"application/json",muteHttpExceptions:true,
    payload:JSON.stringify(payload)
  });
  return JSON.parse(res.getContentText());
}
function result_(r){
  const state=r.state==="sending"&&Date.now()-r.ts>45000?"unknown":r.state;
  return json_({id:r.id,state:state,delivery:r.delivery,label:state==="done"&&r.delivery?"Готов для курьера":names_[state]});
}
function update_(p){
  const r=staffOrder_(p);
  if(!r)return page_("Статус уже изменился или ссылка устарела.");
  r.state=p.action;
  r.key=Utilities.getUuid();
  props_().setProperty("pd:"+r.ref,JSON.stringify(r));
  const markup=buttons_(r);
  markup.inline_keyboard.unshift([{text:"• "+(r.state==="done"&&r.delivery?"Готов для курьера":names_[r.state]),url:PD_URL}]);
  let ok=false;
  try { ok=telegram_("editMessageReplyMarkup",{chat_id:r.chat,message_id:r.mid,reply_markup:markup}).ok; }catch(err){}
  return page_("Заказ №"+r.id+" · "+names_[r.state]+(ok?". Вернитесь в Telegram.":". Кнопки в Telegram не обновились."));
}
function doPost(e){
  const lock=LockService.getScriptLock();
  const error=(code,error)=>json_({code,error});
  const invalid=()=>error(400,"Проверьте состав заказа и данные получения.");
  try {
    if(!e||!e.postData||e.postData.contents.length>6000)return invalid();
    if(e.parameter && e.parameter.key){
      if(!lock.tryLock(5000))return page_("Попробуйте ещё раз.");
      return update_(e.parameter);
    }
    const data=JSON.parse(e.postData.contents);
    if(!uuid_(data.ref)||!uuid_(data.access))return invalid();
    const props=props_(), k="pd:"+data.ref;
    function previous(){
      const r=JSON.parse(props.getProperty(k)||"null");
      return valid_(r)&&r.access===data.access?r:null;
    }
    if(data.path==="/status"){
      const r=previous();
      return r?result_(r):error(404,"Заказ не найден");
    }
    if(data.path!=="/order" || !Array.isArray(data.items)||!data.items.length||data.items.length>30)return invalid();
    const demo=!live_();
    if(data.demo!==demo)return error(403,"Эта версия сайта отключена.");
    if(typeof data.delivery!=="boolean"||!/^\d{4}-\d\d-\d\d$/.test(data.date)||!/^(0[89]|1\d|2[01]):(00|30)$/.test(data.time))return invalid();
    const when=Date.parse(data.date+"T"+data.time+":00+03:00");
    if(!(when>Date.now())||new Date(when+10800000).toISOString().slice(0,10)!==data.date)return invalid();
    const clean=(x,n)=>typeof x==="string"&&x.length<=n?x.replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g," ").trim():"";
    const name=demo?"Тест":clean(data.name,50), phone=demo?"0000000000":clean(data.phone,24);
    const address=demo?"Тестовая улица, 1":clean(data.address,160),note=demo?"":clean(data.note,180);
    if(!name||!/^\+?[\d ()-]+$/.test(phone)||!/^\d{10,15}$/.test(phone.replace(/\D/g,""))||(data.delivery&&(address.length<4||!/\d/.test(address))))return invalid();
    const reply=invalid;
    const menu = "Блинный торт шоколадный с вишней|249\nБлинный торт с клубникой|289|1\nЧиприани|275\nСмородиновый торт|275\nКлубничный торт|315\nШоколадно-вишнёвый торт|315|1\nБанан-карамель|315\nМалиновый пломбир|315\nАлая Роза|330\nЧерничный торт|289\nНепьяная вишня|285\nЗолотой стандарт «Папа Дома»|289\nСказка|225\nЧёрный лес с вишней|265\nМолочная девочка ягодная|275\nМолочная девочка карамельная|275\nМорковный торт|255\nМуссовые торты в ассортименте|249|от\nБенто-торты в ассортименте|1500|от\nЧизкейк творожный с клубникой|245|1\nТворожный торт с фисташкой и клубникой|249\nМуссовый торт «Папа Дома»|220\nТри шоколада|275\nВиктория|245\nПломбир-шоколад|275\nРафаэлло|349|1\nКрасный бархат|249\nЧизкейк Орео|375\nЧизкейк Сникерс|289\nНаполеон с кремом пломбир|245\nНаполеон с кремом пломбир и ягодами|275\nНаполеон с заварным кремом|230\nПтичье молоко|249\nФисташка с малиной|275\nТирамису|330\nМедовик с малиной|245\nФереро|289\nПрага|225\nПрага с малиной|245\nМишка на севере|245\nМеренговый торт с клубникой и голубикой|319|1\nМеренговый рулет манго-маракуйя с фисташкой|289\nМеренговый рулет с клубникой и голубикой|325\nБлинный рулет в ассортименте|290\nМиндальный рулет|289\nРулет фисташка-малина|330\nБлинный рулет Сникерс|289\nТрубочка со сливочным кремом|190|1\nЭклер со сливочным кремом|220|1\nКапкейки с ягодными начинками|290|1\nКапкейки с ягодными начинками|1590|6\nПодарочный набор «Мини-эклеры»|650|12\nМуссовое пирожное с вишней «Чёрный лес»|280|1\nПирожное «Павлова»|350|1\nПрофитроль со сливочным кремом|150|1\nШоколадная колбаса с арахисом и фисташкой|275\nОрешки с варёной сгущёнкой|220".split("\n");
    let sum = 0, estimate = false;
    const seen = new Set();
    const lines = [];
    for (const pair of data.items) {
      if (!Array.isArray(pair) || pair.length !== 2) return reply("invalid");
      const [i,n] = pair;
      if (!Number.isInteger(i) || !menu[i] || seen.has(i) ||
          !Number.isInteger(n) || n < 1 || n > 99) return reply("invalid");
      seen.add(i);
      const [name,price,pack] = menu[i].split("|");
      const unit = i === 18 ? n+" шт." : Number(pack) ? n*Number(pack)+" шт." : n*100+" г";
      const from = pack === "от";
      estimate = estimate || from;
      sum += n*Number(price);
      lines.push(name+" · "+unit+" · "+(from?"от ":"")+n*Number(price)+" ₽");
    }

    if(!lock.tryLock(6000))return error(429,"Повторите через минуту.");
    const old=previous();
    if(old)return result_(old);
    if(props.getProperty(k))return invalid();
    const ts=Date.now();
    if(ts-Number(props.getProperty("pdLast")||0)<(demo?30000:2000))return error(429,"Подождите немного перед отправкой.");
    const id=Number(props.getProperty("pdSeq")||0)+1;
    if(id%20===1){
      const all=props.getProperties();
      Object.keys(all).filter(x=>x.startsWith("pd:")&&!valid_(JSON.parse(all[x]))).forEach(x=>props.deleteProperty(x));
    }
    const r={id,ts,demo,access:data.access,ref:data.ref,key:Utilities.getUuid(),state:"sending",delivery:data.delivery,chat:props.getProperty("CHAT_ID")};
    const text=(demo?"🧪 ТЕСТ · НЕ ГОТОВИТЬ":"ПАПА ДОМА")+" · №"+id+"\n\n"+lines.join("\n")+
      "\nЗа десерты — "+(estimate?"от ":"")+sum+" ₽\n"+(data.delivery?"Доставка · стоимость отдельно\n"+address:"Самовывоз")+
      "\n"+data.date.split("-").reverse().join(".")+" в "+data.time+" МСК\nИмя — "+name+"\nТелефон — "+phone+(note?"\nКомментарий — "+note:"");
    if(text.length>4000)return invalid();
    props.setProperties({pdSeq:String(id),pdLast:String(ts),[k]:JSON.stringify(r)});
    try{
      r.state="fresh";
      const sent=telegram_("sendMessage",{chat_id:r.chat,text,reply_markup:buttons_(r),disable_web_page_preview:true});
      if(sent.ok)r.mid=sent.result.message_id;else r.state="failed";
    }catch(err){r.state="unknown"}
    props.setProperty(k,JSON.stringify(r));
    return result_(r);
  }catch(err){return error(500,"Не удалось проверить результат.")}
  finally{if(lock.hasLock())lock.releaseLock()}
}