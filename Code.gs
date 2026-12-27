// Папа Дома • Google Apps Script. Не вставляйте сюда токен бота.
function doGet(){
 const url='https://raw.githubusercontent.com/irashmanbroo/papa-doma/4a885b9f7ff766597c18d1c24df996b76d35994f/index.html';
 let page=UrlFetchApp.fetch(url).getContentText('UTF-8');
 const start=page.indexOf('const endpoint='),end=page.indexOf('let access=',start);
 if(start<0||end<0)throw Error('Проверьте версию меню');
 page=page.slice(0,start)+`
 function bridge(path,data){
  return new Promise((ok,fail)=>{
   const timeout=setTimeout(()=>fail(Error('Нет связи')),25000);
   google.script.run.withSuccessHandler(r=>{
    clearTimeout(timeout);
    if(r.code>=400)fail(Object.assign(Error(r.body.error||'Проверьте связь'),{code:r.code}));
    else ok(r.body)
   }).withFailureHandler(()=>{clearTimeout(timeout);fail(Error('Нет связи'))}).shopApi(path,access,data)
  })
 }
 `+page.slice(end);
 page=page.replace("fetch(endpoint+'/availability',{cache:'no-store'}).then(r=>r.json())","bridge('/availability',{})")
 .replace(/async function api\(path,data\)\{[\s\S]*?function refreshReview/,'function api(path,data){return bridge(path,data)}\nfunction refreshReview')
 .replace('setTimeout(poll,5000)','setTimeout(poll,20000)');
 page=page.replace('Онлайн-оплаты нет. Дождитесь подтверждения заказа.','Тест. Не вводите реальные данные. Заказ не будет приготовлен.').replace('id="customer"', 'id="customer" readonly value="Тест"').replace('id="phone"', 'id="phone" readonly value="+70000000000"').replace('id="address"', 'id="address" readonly value="Тест 1"').replace('id="comment"', 'id="comment" readonly value="Не готовить"').replaceAll('Оформить заказ','Оформить тестовый заказ').replace('При оформлении имя, телефон, состав заказа и адрес доставки будут переданы сотруднику «Папа Дома» через Telegram для обработки заказа.','Проверяем доставку сообщения в Telegram. Не готовить.');
 if(page.includes('fetch(endpoint'))throw Error('Не удалось подключить корзину');
 return HtmlService.createHtmlOutput(page).setTitle('Папа Дома · Меню').addMetaTag('viewport','width=device-width, initial-scale=1, viewport-fit=cover');
}
function shopApi(path,access,data){
 if(!['/availability','/order','/status'].includes(path)||typeof access!=='string'||!/^[a-f0-9-]{36}$/.test(access))throw Error('Параметры');
 const key=PropertiesService.getScriptProperties().getProperty('BRIDGE_KEY');
 if((!key||key.length<32)&&path==='/availability')return {code:200,body:{open:false}};
 if(!key||key.length<32)return {code:409,body:{error:'Приём закрыт'}};
 const payload=JSON.stringify(data);
 if(payload.length>10000)throw Error('Размер');
 const result=UrlFetchApp.fetch('https://papa-doma-bot.gasoanirakli.workers.dev'+path,{
 method:'post',contentType:'application/json',headers:{Authorization:'Bearer '+access,'X-Shop-Key':key},
 payload:payload,followRedirects:false,muteHttpExceptions:true});
 return {code:result.getResponseCode(),body:JSON.parse(result.getContentText())};
}