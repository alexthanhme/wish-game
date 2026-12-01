(function () {
  'use strict';
  const t = CV.i18n.t;
  const houses = ['Lều tranh','Nhà gỗ','Nhà ngói','Dinh thự'];
  const meals = [8,13,20,32], risks = [5,10,18,30], chances = [10,12,15,20];
  const prices = [36,80,160];
  const lines = {
    morning:'“Dậy rồi hả ông? Hôm nay nhớ mang cá to về nghe.”',
    visit:'“Đặt giỏ đây, để tui coi hôm nay biển cho nhà mình món gì.”',
    supper:'“Cá kho nay ngon ghê. Ông cũng được việc đó chớ.”',
    rice:'“Cơm nóng đây. Lại ngồi với tui chút đi.”',
    hungry:'“Nồi không. Tui lấy chồng chớ đâu phải đi tu.”',
    gift:'“Trời… ông mua cho tui hả? Lại đây coi.”',
    miss:'“Ông vừa ước cái gì ngoài biển đó?”',
    late:'“Đi đâu giờ này? Đèn dầu cháy gần hết rồi.”'
  };
  const game = () => TW.game, progress = () => game().prog(), family = () => progress().family;
  let sheet, dock, wishButton, content;
  function node(parent, tag, label) {
    const el = document.createElement(tag); parent.appendChild(el);
    if (label) el.textContent = label;
    return el;
  }
  function button(parent,label,fn,disabled=false) {
    const b = node(parent,'button',label);
    b.type = 'button'; b.disabled = disabled; b.onclick = fn; return b;
  }
  function affection(n) { const h=family(); h.love=Math.max(0,Math.min(100,h.love+n)); }
  function finish(ending) {
    const p=progress(), h=p.family;
    h.ending=ending; h.atHome=true;
    if (!p.endings.includes(ending)) p.endings.push(ending);
    game().dock();
  }
  function enter(late=false) {
    const h=family();
    if (h.atHome || (!late && !['sail','cast','wait'].includes(game().state.state))) return;
    h.atHome=true; h.scene=late?'late':'visit';
    if (late) affection(-5);
    if (!h.love) finish('Chiếc ghế trống');
    game().dock(); commit();
  }
  function commit() { game().persist(); render(); }
  function depart() {
    const h=family();
    if (h.ending || h.hour>=19) return;
    h.atHome=false; game().depart(); commit();
  }
  function basketFish(id) { return CV.data.fish.find(f => f.id === id.split(':')[0]); }
  function value(id) { return Math.max(1, Math.round((basketFish(id)?.sellPrice || 1) * (id.endsWith(':gold') ? 1.5 : 1))); }
  function settle(mode) {
    const p=progress(), h=p.family, cost=meals[h.house];
    if (h.meal || h.ending) return;
    if (mode==='fish') {
      if (!h.basket.length) return;
      const cheapest=h.basket.reduce((a,b)=>value(a)<=value(b)?a:b);
      h.basket.splice(h.basket.indexOf(cheapest),1);
    } else if (mode==='rice') {
      if (p.coins<cost) return;
      p.coins-=cost;
    }
    affection(mode==='hungry'?-25:5); h.meal=true; h.hour=19;
    h.scene=mode==='fish'?'supper':mode;
    if (h.due) {
      if (p.coins>=h.due) { p.coins-=h.due; affection(5); }
      else affection(-12);
      h.due=0;
    }
    if (!h.love) finish('Chiếc ghế trống');
    else {
      p.bestDays=Math.max(p.bestDays,h.day);
      h.due=h.day>=3 && Math.random()*100<risks[h.house]?10:0;
    }
    commit();
  }
  function nextDay() {
    const h=family(); if (!h.meal || h.ending) return;
    h.day++; h.hour=5.5; h.meal=false; h.scene='morning'; commit();
  }
  function familyWish() {
    if (game().state.state!=='wish') return;
    const h=family(), won=Math.random()*100<chances[h.house];
    game().answerWish(false);
    if (won) finish('Duyên mới bên bến nước');
    else {
      affection(-60); h.scene='miss'; h.atHome=true; game().dock();
      if (!h.love) finish('Lời ước lọt tai Nhã');
    }
    commit();
  }
  function reminder() {
    const p=progress(),h=p.family;
    if (h.love<30) return t('Nhã đang xếp đồ vào túi…');
    if (h.due) return t('Tối nay cần thêm 10 xu mua lễ.');
    if (h.basket.length) return t('Đã có cá cho bữa tối.');
    return p.coins<meals[h.house]?t('Bữa tối còn thiếu ')+(meals[h.house]-p.coins)+t(' xu hoặc một con cá.'):t('Nhã dặn: “Cá to thì về sớm.”');
  }
  function room(parent,h) {
    if (!h.ending) {
      const portrait=node(parent,'img');
      portrait.src='assets/nha.webp';
      portrait.alt=t('Nhã ngồi trên ghế tre bên cửa sổ nhìn ra biển');
      portrait.width=1000; portrait.height=563;
      return;
    }
    const canvas=node(parent,'canvas'); canvas.width=640;canvas.height=225;
    canvas.setAttribute('aria-label',t('Căn phòng bên biển, chiếc ghế tre và đèn dầu'));
    const c=canvas.getContext('2d'); if(!c)return;
    const dark=h.meal||h.ending||h.hour>16;
    function rect(x,y,w,d,color){c.fillStyle=color;c.fillRect(x,y,w,d);}
    function oval(x,y,w,d,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,d,0,0,Math.PI*2);c.fill();}
    rect(0,0,640,225,['#926343','#936c4b','#ae7961','#b98e61'][h.house]);
    for(let i=0;i<640;i+=23)rect(i,0,2,180,'#704d39');
    rect(40,10,257,157,'#422e26');rect(48,18,240,140,dark?'#697886':'#aacbba');
    oval(237,61,18,18,dark?'#edc88e':'#fbdb95');
    rect(48,106,240,52,dark?'#385d61':'#4f9292');
    for(let i=0;i<18;i++)rect(52+(i*71)%210,111+i%7*6,11+i%19,1,'#a5b3a0');
    rect(160,13,7,152,'#514536');rect(42,94,250,6,'#514536');
    rect(0,173,640,52,'#4b3730');
    rect(353,66,81,9,'#482d24');rect(353,68,7,141,'#482d24');rect(426,68,7,141,'#482d24');
    for(let i=367;i<427;i+=15)rect(i,72,5,61,'#69442e');
    rect(343,135,103,10,'#352a25');
    oval(143,166,94,12,'#422c27');rect(81,168,8,50,'#46322b');rect(206,168,8,50,'#46322b');
    oval(164,156,21,8,h.scene==='gift'?'#bd534a':'#c5b599');
    rect(526,153,50,45,'#604336');oval(550,148,16,6,'#423632');
    if (!h.ending || h.ending==='Duyên mới bên bến nước') {
      const glow=c.createRadialGradient(550,127,2,550,127,61);
      glow.addColorStop(0,'#ffe2a9');glow.addColorStop(1,'rgba(252,170,82,0)');oval(550,127,61,61,glow);
      oval(550,133,4,10,'#ffe5b6');
    }
  }
  function render() {
    const p=progress(),h=p.family;
    sheet.hidden=!h.atHome;
    if (!h.atHome) return;
    content.replaceChildren();
    const toggle = button(content,'VI / EN',()=>CV.i18n.set(CV.i18n.lang()==='vi'?'en':'vi'));
    toggle.className='w-home-lang';
    toggle.setAttribute('aria-label',CV.i18n.lang()==='vi'?'Switch to English':'Chuyển sang tiếng Việt');
    node(content,'h2',t(h.ending || houses[h.house])+t(' · Ngày ')+h.day);
    room(content,h);
    node(content,'p',t('Tâm tình của Nhã ')+h.love+'/100 · '+p.coins+t(' xu · Giỏ ')+h.basket.length+t(' cá'));
    if (h.ending || p.bestDays >= 1) {
      const share = button(content, t('Khoe kỷ lục'), async () => {
        const text = CV.i18n.record(p.bestDays);
        if (navigator.share) {
          try { await navigator.share({text}); return; }
          catch (error) { if (error.name === 'AbortError') return; }
        }
        try {
          await navigator.clipboard.writeText(text);
          share.textContent = t('Đã chép kỷ lục');
        } catch { window.prompt(t('Sao chép lời khoe kỷ lục'), text); }
      });
    }
    if(h.ending) {
      node(content,'p',h.ending==='Duyên mới bên bến nước'?t('Thắng! Cá vàng quẫy đuôi. Bên bến, người vợ mới chìa tay đón ông Tư.'):t('Nhã đã đi. Ông Tư về tới bếp, trên ghế chỉ còn chiếc khăn cũ.'));
      node(content,'p',t('Kỷ lục ')+p.bestDays+t(' ngày · Kết cục đã gặp: ')+p.endings.map(k=>t(k)).join(', '));
      button(content,t('Chơi lại'),()=>{game().restart();render();});return;
    }
    node(content,'p','Nhã · '+t(lines[h.scene]||lines.visit));
    if (h.due) node(content,'p',h.meal?t('“Mai giỗ má, nhớ để dành 10 xu mua lễ.”'):t('Tối nay cần thêm 10 xu mua lễ. Thiếu lễ mất 12 điểm.'));
    const nav=node(content,'nav');
    if(h.meal){button(nav,t('Sang ngày mới'),nextDay).className='primary';return;}
    if(h.hour<19)button(nav,t('Ra biển'),depart).className='primary';
    for(const id of new Set(h.basket)){
      const f=basketFish(id);
      button(nav,t('Bán ')+t(f.name)+' · '+value(id)+t(' xu'),()=>{h.basket.splice(h.basket.indexOf(id),1);p.coins+=value(id);commit();});
    }
    node(content,'p',t('Bữa tối kết thúc ngày. Cá còn lại giữ trong giỏ.'));
    const dinner=node(content,'nav');
    button(dinner,t('Nấu cá rẻ nhất'),()=>settle('fish'),!h.basket.length);
    button(dinner,t('Mua cơm · ')+meals[h.house]+t(' xu'),()=>settle('rice'),p.coins<meals[h.house]);
    button(dinner,t('Nhịn bữa · −25 lòng'),()=>settle('hungry'));
    node(content,'p',t('Chợ ven bến'));
    const shop=node(content,'nav');
    button(shop,t('Tặng quà · 8 xu (+10 lòng)'),()=>{p.coins-=8;affection(10);h.scene='gift';commit();},p.coins<8||h.love===100);
    for (const [k,label] of [['rod',t('Cần')],['line',t('Dây')]]) {
      const price=game().price(k);
      if(price)button(shop,label+t(' bậc ')+(p[k]+1)+' · '+price+t(' xu'),()=>{game().buy(k);commit();},p.coins<price);
    }
    if(p.boat!=='thuyen-go')button(shop,t('Thuyền gỗ · 90 xu'),()=>{p.coins-=90;p.boat='thuyen-go';commit();},p.coins<90);
    if(h.house<3){
      const n=h.house+1,cost=prices[h.house];
      node(content,'p',t(houses[n])+t(' · cơm ')+meals[n]+t(' xu · biến cố ')+risks[n]+t('% · ước đổi vợ ')+chances[n]+'%');
      button(content,t('Nâng nhà · ')+cost+t(' xu'),()=>{p.coins-=cost;h.house=n;commit();},p.coins<cost);
    }
  }
  function init(ui,row) {
    dock=button(ui,'🏠 ' + t('Về nhà'),()=>enter()); dock.className='w-housebtn';dock.setAttribute('aria-label',t('Về nhà'));
    sheet=node(ui,'section');sheet.className='w-home';content=node(sheet,'article');
    wishButton=button(row,'',familyWish);wishButton.className='w-btn w-gold';render();
    CV.i18n.onChange(()=>{dock.textContent='🏠 ' + t('Về nhà');dock.setAttribute('aria-label',t('Về nhà'));render();update();});
  }
  function update() {
    const g=game().state, atHome=!!family().atHome;
    if(sheet && sheet.hidden!==!atHome)render();
    dock.classList.toggle('w-ready', family().basket.length > 0 || family().hour >= 17);
    dock.hidden=atHome||g.panel||!['sail','cast','wait'].includes(g.state);
    if(g.state==='wish'){
      const label=t('Ước đổi vợ · thắng ')+chances[family().house]+t('% · hụt −60 lòng');
      if(wishButton.textContent!==label)wishButton.textContent=label;
    }
  }
  TW.home={init,update,enter,reminder};
})();
