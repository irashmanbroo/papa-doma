// Добавьте в отдельный файл Apps Script в проекте с sendTelegram(text).
function doPost(e) {
  function reply(status) {
    return ContentService.createTextOutput(JSON.stringify({status:status}))
      .setMimeType(ContentService.MimeType.JSON);
  }
  const lock = LockService.getScriptLock();
  try {
    if (!e || !e.postData || e.postData.contents.length > 2000) return reply("invalid");
    const data = JSON.parse(e.postData.contents);
    if (data.mode !== "cart-test" || !Array.isArray(data.items) ||
        !data.items.length || data.items.length > 30) return reply("invalid");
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
    if (!lock.tryLock(1000)) return reply("wait");
    const props = PropertiesService.getScriptProperties();
    const now = Date.now();
    const last = Number(props.getProperty("CART_TEST_LAST") || 0);
    if (now-last < 60000) return reply("wait");
    const count = Number(props.getProperty("CART_TEST_COUNT") || 0);
    if (count >= 5) return reply("limit");
    props.setProperties({CART_TEST_LAST:String(now),CART_TEST_COUNT:String(count+1)});
    sendTelegram("🧪 ПАПА ДОМА · ТЕСТ №"+(count+1)+" · НЕ ГОТОВИТЬ\n\n"+
      lines.join("\n")+"\n\nЗа десерты — "+(estimate?"от ":"")+sum+" ₽");
    return reply("sent");
  } catch (err) {
    return reply("error");
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
