(function () {
  'use strict';
  const t = CV.i18n.t;
  const NHA = 'assets/nha.webp';
  const houses = ['Chòi lá','Vá mái','Nhà gạch','Nhà ngói'];
  // 02/12: mọi khoản tốn xu ở nhà đắt thêm 10%, làm tròn lên, tối thiểu +1 xu (trừ trả nợ)
  const fee = n => n>0 ? n+Math.max(1,Math.ceil(n*.1)) : 0;
  const meals = [12,18,24,36].map(fee), portions = [2,3,4,5], caps = [80,90,100,100], decay = [4,5,6,8], chances = [1,3,5,7];
  const prices = [50,250,600];
  // 03/12 anh Thanh: nhà càng giàu, sống càng tốn và Nhã càng khó chiều.
  const stageRice = d => d>=15 ? 2 : d>=8 ? 1.5 : 1;                 // giá gạo theo giai đoạn
  const mealCost = h => Math.round(meals[h.house]*stageRice(h.day)*(h.decor?.['xe-dap']?.75:1));
  const giftPrice = [1,1.3,1.8,2.5], giftLove = [1,.85,.7,.55];      // trang sức theo nhà
  const dailyDrop = [4,6,8,11];                                      // tình cảm tự giảm mỗi ngày
  const plainSupper = [5,4,2,0];                                     // bữa cá toàn cá thường
  const tierOf = id => { const f=basketFish(id), z=Number(/:z([012])$/.exec(id)?.[1]||0); return f ? (CV.logic.tierAt?.(f,z,CV.data.fish)||f.rarity) : 'common'; };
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
  let sheet, dock, wishOverlay, wishButton, content;
  function node(parent, tag, label) {
    const el = document.createElement(tag); parent.appendChild(el);
    if (label) el.textContent = label;
    return el;
  }
  function button(parent,label,fn,disabled=false) {
    const b = node(parent,'button',label);
    b.type = 'button'; b.disabled = disabled; b.onclick = fn; return b;
  }
  function feelings(n) { const h=family(); h.love=Math.max(0,Math.min(capOf(h),h.love+n)); }
  // 04/12 (Fable đề xuất 3): sắm sửa cuối mùa, mở từ ngày 10, mỗi món có hình và tác dụng lâu dài.
  const decor=[
    ['den-long','Đèn lồng hiên nhà','Porch lantern',150,6,'Tâm tình mỗi ngày giảm ít hơn 2','Affection fades 2 less each day','Đèn sáng rồi nè. Tối ông về khỏi lạc nhà.','There. Now you can’t miss the house at night.'],
    ['xe-dap','Xe đạp cho Nhã','A bicycle for Nhã',220,8,'Mua cơm rẻ hơn 25%','Rice costs 25% less','Đi chợ sớm giành được gạo rẻ. Ông khỏi lo.','I can beat the crowd to cheap rice now.'],
    ['ao-dai','Áo dài lụa','Silk áo dài',300,22,'Tâm tình tối đa +10','Max affection +10','Lụa mát quá. Ông đứng đó nhìn hoài vậy?','Silk feels so cool. Are you just going to stare?'],
    ['may-hat','Máy hát đĩa','Gramophone',450,15,'Mỗi bữa tối +3 ♥','+3 ♥ every supper','Có nhạc rồi, tối nào mình cũng nhảy một bài nha.','Music! Let’s dance one song every night.']
  ];
  const has=(h,id)=>!!h.decor?.[id];
  function capOf(h){ return caps[h.house]+(has(h,'ao-dai')?10:0); }
  let homeTab='dinner';
  function finish(ending) {
    const p=progress(), h=p.family;
    if(ending==='choi-la'){p.coins=0;p.rod=0;p.line=0;p.boat='thuyen-thung';h.boatLevel=0;h.house=0;h.love=70;h.basket=[];h.debt=113;h.jewels={};h.decor={};}
    h.ending=ending; h.atHome=true;
    if (!p.endings.includes(ending)) p.endings.push(ending);
    game().dock();
  }
  function requestVisit() { enter(); }
  function enter(late=false) {
    const h=family();
    if (h.atHome || (!late && game().blocked()) || (!late && !['sail','cast','wait'].includes(game().state.state))) return;
    h.atHome=true; homeTab='dinner'; h.scene=late?'late':h.hour<8?'morning':'visit';
    if(h.escapeReply){h.reply=local('“Về được là tốt rồi. Để tui hong khô áo cho ông.”','“You made it home. Let me dry your shirt.”');h.escapeReply=false;}
    if(late)h.reply=local('Thuyền dạt vào bờ. Sóng cuốn mất nửa giỏ cá.','Washed ashore. Half the catch went overboard.');
    // Ra khơi gặp bão/giông thì về phải sửa ghe: Khơi xa 20 xu, Vực Sâu 35 xu, mỗi ngày một lần.
    { const p=progress(), z=CV.logic.zones.current(p), md=CV.logic.sky?.at(12,h.day)?.mood;
      if(z>0 && ['storm','squall'].includes(md) && h.repairDay!==h.day){ const fee=Math.min(p.coins,z>=2?35:20); h.repairDay=h.day; p.coins-=fee;
        if(fee) h.reply=(h.reply?h.reply+' ':'')+local('Sóng to làm nứt mạn ghe, sửa hết '+fee+' xu.','The storm cracked the hull. Repairs cost '+fee+' coins.'); } }
    if (!h.love && !h.skippedMeals) finish('Chiếc ghế trống');
    game().dock(); commit();
  }
  function commit() { game().persist(); render(); }
  function depart() {
    const h=family();
    if (h.ending || h.meal || !game().strength()) return;
    delete h.giftScene;h.atHome=false; h.newsSlot=0; delete h.tripCapacity; game().depart(); commit();
  }
  function basketFish(id) { return CV.data.fish.find(f => f.id === String(id).split(':')[0]); }
  function value(id) { return Math.round(TW.seaEvents.price(family()) * Math.max(1, Math.round((basketFish(id)?.sellPrice || 1) * (Number(id.split(':')[3]) || 1) * (id.split(':').includes('gold') ? 1.5 : 1)) * CV.logic.zones.saleFactor(family(), id))); }
  const local = (vi,en) => CV.i18n.lang()==='en' ? en : vi;
  function message(value) { return typeof value==='string' ? t(value) : value?.[CV.i18n.lang()] || value?.vi || ''; }
  function ensureRequest() {
    const h=family();
    if (h.request || h.meal || h.ending) return;
    const pool=game().fishTable().filter(f=>f.rarity==='common' || f.rarity==='uncommon');
    h.request=pool.length && Math.random()<.5 ? {fish:pool[Math.floor(Math.random()*pool.length)].id} : {coins:fee(6+4*h.house)};
    game().persist();
  }
  function reminder() {
    const r=family().request;
    if (!r) return '';
    const item=r.fish ? t(basketFish(r.fish)?.name || r.fish) : r.coins+t(' xu');
    return (family().seaHours>5 ? local('Ông đi đâu mất biệt vậy? · ','Where have you been? · ') : '')+local('Nhã muốn ','Nhã wants ')+item;
  }
  function hunger(h) {
    const night=h.day-(h.hour<5.5?1:0);
    const streak=h.lastSkippedNight===night-1?h.skippedMeals+1:1;
    const penalty=streak>=2?30:20;
    const love=Math.min(h.love,penalty);
    const fatigue=Math.max(penalty-love,streak>=2?30:0);
    return {night,streak,love,fatigue};
  }
  function settle(mode) {
    const p=progress(), h=p.family, cost=mealCost(h), count=portions[h.house];
    if (h.meal || h.ending) return;
    game().tally?.(h.day-(h.hour<5.5?1:0),'c',p.coins); // 04/12: về sau nửa đêm thì bữa tối thuộc ngày hôm trước
    if (mode==='fish' && h.basket.length<count || mode==='rice' && p.coins<cost) return;
    ensureRequest();
    const r=h.request;
    if (mode==='rice') {TW.analytics?.choice(p,1);p.coins-=cost;}
    const skip=mode==='hungry'?hunger(h):null;
    const asked=r.fish && h.basket.findIndex(id=>id.split(':')[0]===r.fish);
    const met=!skip && (r.fish ? asked>=0 : p.coins>=r.coins);
    if (met && r.fish) h.basket.splice(asked,1);
    if (met && r.coins) p.coins-=r.coins;
    let supper=5;
    if (mode==='fish') {
      h.basket.sort((a,b)=>value(a)-value(b));
      const cooked=h.basket.splice(0,count-(met && r.fish ? 1 : 0));
      supper=cooked.some(id=>tierOf(id)!=='common') ? 5 : plainSupper[h.house];
    }
    if(skip){
      h.flags.starved=true; h.lastSkippedNight=skip.night; h.skippedMeals=skip.streak;
      h.nextFatigue=skip.fatigue; h.reaction=-skip.love; feelings(-skip.love);
      h.reply=skip.streak>=2?local('Nhã: Gạo hết rồi. Mai ông đi biển không có cơm mang theo.','Nhã: We’re out of rice. There’s no lunch for tomorrow.'):t(lines.hungry);
    } else {
      h.skippedMeals=0; delete h.lastSkippedNight; h.nextFatigue=0;
      h.reaction=met?15:-10; feelings(supper+h.reaction+(has(h,'may-hat')?3:0));
      h.reply=met ? local('Đúng ý Nhã (+15).','Request fulfilled (+15).') : local('Lỡ lời hẹn (−10).','Request missed (−10).');
    }
    if(h.hour>=5.5)p.rankSkipped=(p.rankSkipped||0)+Math.max(0,19-h.hour)*3600;
    h.wasLate=h.hour>=21||h.scene==='late';h.meal=true; if(h.hour>=5.5)h.hour=Math.max(19,h.hour); h.scene=mode==='fish'?'supper':mode;
    if(skip?.streak>=3) finish('ve-ngoai');
    else if (!h.love && !skip) finish('Chiếc ghế trống');
    else if (h.pendingEvent) { /* Finish an older saved choice. */ }
    else if (h.due && TW.data.events.some(e=>e.id==='gio-ma')) {
      h.pendingEvent='gio-ma'; h.seen['gio-ma']=h.day;
    } else h.storyPending=TW.story.chapter(p);
    h.due=0;
    if(h.day>=21 && !h.pendingEvent && !h.ending && !TW.arcNhaOm?.deadline(h))h.storyPending='final';
    if (!h.ending && !CV.logic.events.pending(h)) p.bestDays=Math.max(p.bestDays,h.day);
    commit();
  }
  function choose(event,index) {
    const p=progress(),h=p.family,c=event.choices[index];
    if (h.ending || CV.logic.events.pending(h)!==event || p.coins+(c.coin||0)<0) return;
    p.coins+=c.coin||0; feelings(c.love||0); h.reaction=c.love||0;
    if (c.flag) h.flags[c.flag]=true;
    h.reply=message(c.reply); h.pendingEvent=null;
    if (c.ending) finish(c.ending);
    else if (!h.love && !h.skippedMeals) finish('Chiếc ghế trống');
    else p.bestDays=Math.max(p.bestDays,h.day);
    commit();
  }
  function payDebt(p,amount){
    p.family.debt-=amount;
    if(amount>0 && p.family.debt===0)TW.analytics?.mark(p,'debt_paid',p.family.day);
  }
  function calendar(day){
    const h=family();
    if(h.lastCalendar>=day || h.ending)return;
    TW.analytics?.mark(progress(),'day_end',day);
    h.lastCalendar=day;CV.logic.zones.settleRent(progress(), day);
    feelings(-Math.max(0,dailyDrop[h.house]-(has(h,'den-long')?2:0)));
    const ending=TW.story.dayEnd(progress());
    if(ending)finish(ending);
    else if(day>=21 && !h.atHome){h.day=21;h.hour=23.99;h.atHome=true;h.meal=true;if(!TW.arcNhaOm?.deadline(h))h.storyPending='final';game().dock();commit();}
  }
  function nextDay() {
    const h=family(); if (!h.meal || h.ending || CV.logic.events.pending(h)) return;
    if(h.storyPending)return;
    if(h.day>=21){TW.analytics?.mark(progress(),'day_end',h.day);if(!TW.arcNhaOm?.deadline(h))h.storyPending='final';commit();return;}
    const skipHours=h.hour>=5.5?29.5-h.hour:5.5-h.hour;
    progress().rankSkipped=(progress().rankSkipped||0)+skipHours*3600;
    if(h.hour>=5.5){calendar(h.day);if(h.ending){commit();return;}h.day++;}
    h.seaHours=0; h.stamina=1-(h.nextFatigue||0)/100; delete h.tripCapacity; h.hour=5.5; h.meal=false; h.scene='morning'; h.reply=null; h.reaction=0;
    h.pendingEvent=null; h.request=null; if(!h.ending)ensureRequest();
    commit();
  }
  function familyWish() {
    if (game().state.state!=='wish' || !game().canWishFamily()) return;
    const h=family(), won=Math.random()*100<chances[h.house], angry=h.love<30;
    game().prog().lastWish='Ước đổi vợ';
    game().answerWish(false);
    if (won) finish('Duyên mới bên bến nước');
    else if (angry) { h.love=0; finish('mat-bong'); }
    else {
      feelings(-60); h.scene='miss';
      if (!h.love && !h.skippedMeals) finish('Chiếc ghế trống');
      else { h.atHome=true; game().dock(); }
    }
    commit();
  }
  // 04/12: kỷ lục ghi tên cá + kg thay vì gam thô
  function recordFish(p) {
    const f=CV.data.fish.find(x=>x.id===p.rankFish), kg=((p.runGrams||0)/1000).toLocaleString(CV.i18n.lang(),{maximumFractionDigits:2})+' kg';
    return f ? t(f.name)+' '+kg : kg;
  }
  function endingData(id) {
    const arc=TW.arcNhaOm?.endings?.[id]; if(arc) return arc;
    const entries=TW.data?.endings || {};
    return entries[id] || Object.values(entries).find(e=>e.title===id || e.title?.vi===id);
  }
  function mood() {
    const h=family();
    if (h.ending) return endingData(h.ending)?.win ? 'vui' : 'di';
    if (h.love<20 || h.scene==='miss') return 'gian';
    if (h.love<40 || h.reaction<0) return 'hon';
    return h.love>=65 || h.reaction>0 ? 'vui' : 'thuong';
  }
  const outfitDays=[3,5,8,11,14,18];
  const expressions={
    vui:['Nhã đang vui','Nhã is happy'], thuong:['Nhã đang thư thả','Nhã is at ease'],
    hon:['Nhã đang hờn','Nhã is sulking'], gian:['Nhã đang giận','Nhã is angry'],
    di:['Nhã đã rời nhà','Nhã has left home']
  };
  function outfitDay(day) {
    let latest=0;
    for (const milestone of outfitDays) { if (day<milestone) break; latest=milestone; }
    return latest;
  }
  function outfit(day) {
    const unlocked=outfitDay(day);
    return unlocked ? 'assets/nha-outfit-'+String(unlocked).padStart(2,'0')+'.webp' : NHA;
  }
  function expression(m,day) {
    return m==='thuong' ? outfit(day) : 'assets/nha-'+m+'.webp';
  }
  function setArt(img,src,fallback=NHA) {
    img.decoding='async';
    img.onerror=()=>{img.onerror=null; if(src!==fallback)img.src=fallback;};
    img.src=src;
  }
  // Mô tả ảnh riêng cho từng cảnh quà và sắm sửa (cho trình đọc màn hình).
  const sceneAlt={
    'dc:den-long':['Nhã treo đèn lồng đỏ trước hiên nhà lúc hoàng hôn trên biển','Nhã hangs red lanterns on the porch at sunset over the sea'],
    'dc:xe-dap':['Nhã đạp xe dọc đường ven biển, giỏ xe đầy cá và rau','Nhã rides her bicycle along the seaside road, basket full of fish and greens'],
    'dc:ao-dai':['Nhã mặc áo dài lụa xanh thêu sen, xoay người bên cửa sổ nhìn ra biển','Nhã twirls in a green silk áo dài embroidered with lotus, by a window over the sea'],
    'dc:may-hat':['Nhã nhảy múa trong nhà cạnh máy hát đĩa, ngoài cửa sổ là trăng trên biển','Nhã dances at home beside the gramophone, the moon over the sea outside'],
    'tram':['Nhã cài trâm bạc lên tóc','Nhã pins the silver hairpin into her hair'],
    'vong-ngoc':['Nhã ngắm chiếc vòng ngọc trên cổ tay','Nhã admires the jade bracelet on her wrist'],
    'ngoc-trai':['Nhã đeo chuỗi ngọc trai mới','Nhã wears her new pearl necklace'],
    'hoa-tai':['Nhã đeo đôi hoa tai vàng','Nhã wears the gold earrings']
  };
  function room(parent,h) {
    const ending=endingData(h.ending), departed=h.ending && !ending?.win;
    const portrait=node(parent,'img');
    const scene=departed ? 'assets/empty-home.webp' : outfit(h.day);
    setArt(portrait,ending?.img || scene,departed ? 'assets/empty-home.webp' : NHA);
    if(!h.ending){const pose=h.giftScene?(h.giftScene.startsWith('dc:')?'dc-'+h.giftScene.slice(3):'jw-'+h.giftScene):h.storyPending?'pose-'+TW.story.scenes[h.storyPending][0]:h.scene==='morning'?'pose-tien-ong':h.meal?'pose-nau-com':'pose-don-ben';
      TW.art.show(portrait,pose,scene);}
    portrait.alt=h.ending ? message(ending?.title || h.ending) : (sceneAlt[h.giftScene] ? local(...sceneAlt[h.giftScene]) : t('Nhã ngồi trên ghế tre bên cửa sổ nhìn ra biển'));
    portrait.width=1000; portrait.height=563;
    const m=mood(), caption=node(parent,'div');
    caption.className='w-home-mood';
    const face=node(caption,'img'); face.alt=''; setArt(face,expression(m,h.day));
    node(caption,'span',local(...expressions[m]));
    if (!h.ending && h.scene==='morning' && outfitDays.includes(h.day) && h.love>=40) {
      node(caption,'strong',local('Nhã có áo mới!','Nhã has a new outfit!'));
    }
  }
  let boardRow,recordsBox;
  function render() { boardRow=null; recordsBox=null; draw(); if (boardRow && !sheet.hidden) content.appendChild(boardRow); if (recordsBox && !sheet.hidden) content.appendChild(recordsBox); if (foot && !sheet.hidden) {footReset.hidden=!!family().ending; content.appendChild(foot);} }
  let packRequest, packReady=false;
  function loadStories() {
    if (packReady || packRequest || typeof fetch!=='function') return;
    const url='assets/home-events.json';
    const legacy=/^home-\d+$/.test(family().pendingEvent || '');
    const legacyUrl=location.pathname.endsWith('dev.html')?'src/data/home-events.json':'home-events.json';
    const read=url=>fetch(url).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).catch(()=>[]);
    packRequest=Promise.all([read(url),legacy ? read(legacyUrl) : []]).then(packs=>{
      const [current, old] = packs;
      const rows = Array.isArray(current) ? [...current] : [];
      const pending = Array.isArray(old) && old.find(e => e.id === family().pendingEvent);
      if (pending) rows.push(pending);
      const ids=new Set(TW.data.events.map(e=>e.id));
      for (const e of rows) {
        if (!e || typeof e.id!=='string' || ids.has(e.id) || !e.text || !(e.weight>0) ||
            !Array.isArray(e.choices) || !e.choices.every(c=>c && c.label)) continue;
        ids.add(e.id); TW.data.events.push(e === pending ? {...e, weight:0} : e);
      }
    }).catch(()=>{}).finally(()=>{packReady=true; render();});
  }
  function draw() {
    const p=progress(),h=p.family;
    sheet.hidden=!h.atHome;
    wishOverlay.hidden=h.atHome || game().state.state!=='wish';
    if (!h.atHome) return;
    if (TW.arcNhaOm?.prepare(h)) game().persist();
    loadStories();
    content.replaceChildren();
    footReset.textContent='↺ '+t('Chơi lại từ đầu'); footReset._sure=false;
    footLang.setAttribute('aria-label',CV.i18n.lang()==='vi'?'Switch to English':'Chuyển sang tiếng Việt');
    TW.brand(content);
    node(content,'h2',message(endingData(h.ending)?.title || h.ending || houses[h.house])+t(' · Ngày ')+(h.day-(h.hour<5.5?1:0)));
    if(!h.ending)node(content,'h3',t(['','Nợ','Điều ước','Mùa bão'][TW.story.act(p)])+' · '+t(h.meal?'Buổi tối':h.scene==='morning'?'Buổi sáng':'Về bến'));
    room(content,h);
    node(content,'p',t('Tâm tình của Nhã ')+h.love+'/'+capOf(h)+' · '+p.coins+t(' xu · Giỏ ')+h.basket.length+t(' cá'));
    if(h.giftScene&&!h.ending){
      const d=h.giftScene.startsWith('dc:')&&decor.find(x=>x[0]===h.giftScene.slice(3)), gift=d?[d[0],0,0,0,local(d[7],d[8])]:TW.story.gifts.find(g=>g[0]===h.giftScene);
      const box=node(content,'div');box.className='w-jewel';box.setAttribute('aria-hidden','true');
      node(box,'i');node(box,'b','✧');node(content,'p','Nhã · '+t(gift[4])).className='w-dialogue';
      button(content,t('Đóng'),()=>{delete h.giftScene;commit();}).className='primary';return;
    }
    if(!h.ending&&TW.arcNhaOm){
      const A=TW.arcNhaOm, warn=A.notice(h), hint=h.meal?A.mealHint(h):'';
      if(warn)node(content,'p',warn).className='w-dialogue';
      if(hint)node(content,'p',hint).className='w-dialogue';
      if(A.render(p,{parent:content,node,button,feelings,finish,commit}))return;
    }
    if(h.storyPending&&h.meal&&!h.ending){dialogue(content,p);return;}
    if(!h.ending&&!h.meal&&h.scene==='morning'&&h.morningDay!==h.day&&!(h.skippedMeals>=2)){
      node(content,'p',local('Nhã: Tui gói cơm cho ông nhé?','Nhã: Shall I pack your lunch?')).className='w-dialogue';
      for(const [vi,en,cost,love] of [['Ông Tư: Thêm miếng cá kho nghen.','Tư: Add a piece of braised fish.',fee(4),3],['Ông Tư: Để dành xu, trưa tui về.','Tư: Save our coins. I’ll come home for lunch.',0,0]]){
        const gain=Math.min(love,capOf(h)-h.love);
        button(content,local(vi,en)+' (+'+gain+' ♥'+(cost?', −'+cost+t(' xu'):'')+')',()=>{
          if(h.morningDay===h.day||p.coins<cost)return;
          h.morningDay=h.day;p.coins-=cost;feelings(gain);
          h.reply=cost?local('Nhã: Để tui lựa khúc ít xương.','Nhã: I’ll pick a piece with fewer bones.'):local('Nhã: Tui để cửa cho ông.','Nhã: I’ll leave the door open.');
          commit();
        },p.coins<cost);
      }
    }
    if(!h.ending && !h.meal && h.cakeDay!==h.day){
      const offer=node(content,'details');offer.className='w-dock';node(offer,'summary',local('Bà Ba ở bến','Mrs Ba at the dock'));
      node(offer,'p',local('“Bánh bò mới hấp đây, mua cho Nhã một gói nghen?”','“Fresh rice cakes! A packet for Nhã?”'));
      button(offer,local('Mua bánh · '+fee(3)+' xu','Buy cakes · '+fee(3)+' coins'),()=>{
        if(p.coins<fee(3) || h.cakeDay===h.day)return;
        h.cakeDay=h.day;p.coins-=fee(3);affect(3);commit();
      },p.coins<fee(3));
    }
    const records=document.createElement('details');records.className='w-records';recordsBox=records;
    const catalogue=[...Object.entries(TW.data.endings),...Object.entries(TW.arcNhaOm?.endings||{})].filter(([id])=>!['theo-cau-bay','Lời ước lọt tai Nhã'].includes(id));
    const known=catalogue.filter(([id])=>p.endings.includes(id)).length;
    node(records,'summary',local('Sổ kết cục','Ending journal')+' · '+known+'/'+catalogue.length);
    catalogue.forEach(([id,e],i)=>{
      const found=p.endings.includes(id);
      node(records,'p',found ? message(e.title) : local('Chưa mở · ','Locked · ')+({doi:local('Giữ gạo trong nhà.','Keep some food in reserve.'),'ca-xom':local('Nhớ mái đình.','Remember the village hall.'),'choi-la':local('Cá vàng cũng có giới hạn.','Even the Goldfish has limits.'),'nha-om-reunion':local('Khi Nhã đổ bệnh, đêm bão có lời giải.','When Nhã falls ill, a stormy night holds the cure.'),'nha-om-missed':local('Thuốc cho Nhã không chờ ai.','Nhã’s cure waits for no one.')}[id]||message(e.title))).className=found?'':'locked';
    });
    boardRow=document.createElement('nav');boardRow.className='w-home-board';
    button(boardRow,local('Bảng xếp hạng','Leaderboard'),()=>TW.rankings.open(p));
    if(h.ending) {
      const stats=TW.rankings;node(content,'p',stats.duration(stats.seconds(h))+' · '+recordFish(p)+' · '+(p.runCatches||0)+t(' cá'));
      node(content,'p',message(endingData(h.ending)?.text || h.ending));
      node(content,'p',t('Kỷ lục ')+p.bestDays+t(' ngày · Kết cục đã gặp: ')+p.endings.length+'/'+catalogue.length+' · '+p.endings.map(k=>message(endingData(k)?.title || k)).join(', '));
      button(node(content,'nav'),t('Chơi lại'),()=>{game().restart();TW.analytics?.mark(progress(),'start');game().persist();render();});return;
    }
    node(content,'p','Nhã · '+t(lines[h.scene]||lines.visit));
    if (!h.meal) node(content,'p',reminder());
    { const rent=CV.logic.zones.rent(h,h.day); if(rent||h.rentOwed) node(content,'p',local('Tiền nhà lớn: '+rent+' xu/ngày'+(h.rentOwed?' · còn nợ '+h.rentOwed+' xu':''),'Big house rent: '+rent+' coins/day'+(h.rentOwed?' · owed '+h.rentOwed:''))); }
    if (h.reply && h.reply!==t(lines[h.scene]||lines.visit)) node(content,'p',h.reply);
    const nav=node(content,'nav');
    if(!h.meal) {
      { const bye=TW.arcNhaOm?.farewell(h); if(bye) node(content,'p',bye).className='w-dialogue'; }
      TW.stages.departures(nav, p, depart, !game().strength());
      if(!game().strength()) node(content,'p',local('Ông Tư kiệt sức. Dùng bữa rồi nghỉ qua đêm.','Tư is exhausted. Have supper and rest overnight.'));
    }
    if(h.meal){
      if(h.storyPending)return;
      if (!packReady && packRequest && h.pendingEvent) return;
      const event=CV.logic.events.pending(h);
      if (event) {
        node(content,'p',message(event.text));
        const choices=node(content,'nav');
        event.choices.forEach((c,i)=>button(choices,message(c.label),()=>choose(event,i),p.coins+(c.coin||0)<0));
      } else {
        button(nav,t('Sang ngày mới'),nextDay).className='primary';
        if(h.skippedMeals===2 && !p.coins && !h.basket.length)
          button(nav,local('Rời làng kiếm việc · kết thúc ván','Leave to find work · end run'),()=>{finish('doi');commit();});
      }
      return;
    }

    // 04/12 (Fable đề xuất 2): màn Nhà chia 3 thẻ Bữa tối · Chợ · Sổ cho đỡ cuộn và bấm nhầm.
    const tabs=node(content,'div');tabs.className='w-tabs';tabs.setAttribute('role','tablist');
    for(const [id,label] of [['dinner',local('Bữa tối','Supper')+(h.basket.length?' · '+h.basket.length+' 🐟':'')],['market',local('Chợ','Market')],['book',local('Sổ','Journal')]]){
      const tb=button(tabs,label,()=>{homeTab=id;render();});tb._tab=true;tb.setAttribute('role','tab');tb.setAttribute('aria-selected',String(homeTab===id));if(homeTab===id)tb.className='on';
    }
    const pane=node(content,'div');pane.className='w-tab-pane';const board=boardRow;recordsBox=boardRow=null; // Sổ kết cục + bảng xếp hạng chỉ ở thẻ Sổ
    if(homeTab==='market'){market(pane,p);return;}
    if(homeTab==='book'){records.open=true;pane.appendChild(records);pane.appendChild(board);collection(pane,h);return;}
    const sell=node(pane,'nav');
    for(const id of new Set(h.basket)){
      const f=basketFish(id);
      button(sell,t('Bán ')+t(f.name)+' · '+value(id)+t(' xu'),()=>{h.basket.splice(h.basket.indexOf(id),1);p.coins+=value(id);commit();});
    }
    if(h.hour<15&&game().strength()) node(pane,'p',local('Trời còn sớm, ông Tư còn sức. Ra biển câu thêm rồi hãy ăn tối.','It’s still early and Tư has strength left. Fish more before supper.')).className='w-home-hint';
    node(pane,'p',t('Bữa tối kết thúc ngày. Cá còn lại giữ trong giỏ.'));
    const dinner=node(pane,'nav');
    function delta(mode){
      if(mode==='hungry'){
        const skip=hunger(h);
        const effects=[skip.love?'−'+skip.love+' ♥':local('♥ đã cạn','♥ depleted')];
        if(skip.streak>=3)effects.push(local('Nhã về nhà mẹ đẻ · kết thúc ván','Nhã goes home to her mother · run ends'));
        else {
          if(skip.fatigue)effects.push('−'+skip.fatigue+local('% sức mai','% stamina tomorrow'));
          if(skip.streak>=2)effects.push(local('không cơm mang theo','no packed lunch'));
        }
        return ' ('+effects.join(', ')+')';
      }
      const cost=mode==='rice'?mealCost(h):0,r=h.request;
      const met=r&&(r.fish?h.basket.some(id=>id.split(':')[0]===r.fish):p.coins-cost>=r.coins);
      const requested=met&&!r.fish?r.coins:0;
      const love=Math.max(-h.love,Math.min(capOf(h)-h.love,5+(met?15:-10)));
      return ' ('+(love>=0?'+':'')+love+' ♥'+(cost+requested?', −'+(cost+requested)+t(' xu'):'')+')';
    }
    button(dinner,local('Nấu '+portions[h.house]+' con cá','Cook '+portions[h.house]+' fish')+delta('fish'),()=>settle('fish'),h.basket.length<portions[h.house]);
    button(dinner,t('Mua cơm · ')+mealCost(h)+t(' xu')+delta('rice'),()=>settle('rice'),p.coins<mealCost(h));
    // Nhịn bữa phải bấm hai lần (lần đầu chỉ hỏi lại), tránh chạm nhầm trên điện thoại.
    const skipLabel=()=>local('Nhịn bữa','Skip dinner')+delta('hungry');
    const skipBtn=button(dinner,skipLabel(),()=>{
      if(!skipBtn._sure){skipBtn._sure=true;skipBtn.textContent=local('Bấm lần nữa để nhịn bữa','Tap again to skip dinner')+delta('hungry');skipBtn.classList.add('w-confirm');
        setTimeout(()=>{if(skipBtn._sure){skipBtn._sure=false;skipBtn.textContent=skipLabel();skipBtn.classList.remove('w-confirm');}},3000);return;}
      settle('hungry');
    });skipBtn._confirm=true;skipBtn.classList.add('w-skipmeal');
  }
  function collection(parent,h){
    const owned=decor.filter(d=>has(h,d[0])), jewels=TW.story.gifts.filter(g=>h.jewels?.[g[0]]);
    node(parent,'h4',local('Nhà mình','Our home')+' · '+(owned.length+jewels.length)+'/'+(decor.length+TW.story.gifts.length));
    node(parent,'p',[...jewels.map(g=>t(g[1])),...owned.map(d=>local(d[1],d[2]))].join(' · ')||local('Chưa sắm gì. Từ ngày 10, chợ có đồ sắm sửa cho nhà và cho Nhã.','Nothing yet. From day 10 the market sells things for the house and for Nhã.')).className='w-home-hint';
  }
  function dialogue(parent,p){
    const h=p.family,id=h.storyPending,scene=TW.story.scenes[id];
    node(parent,'p',id==='meal'?(h.mealText||=TW.story.mealLine(p)):t(id==='final'&&!p.goldenCaught?'Ông Tư: Bão sắp tới rồi. Mình về nhà thôi.':scene[1])).className='w-dialogue';
    for(const [label,love,base,action] of scene[2]){
      const actualLove=Math.max(-h.love,Math.min(love,capOf(h)-h.love));
      if(id==='final'&&p.goldenCaught&&p.wishes>=4&&action!=='wish')continue;
      if(action==='village'&&!h.flags.temple || id==='final'&&!p.goldenCaught&&action!=='home' || action==='roof'&&h.house>0)continue;
      const cost=action==='pay'?Math.min(h.debt,base):base;
      button(parent,t(label)+' ('+(actualLove>=0?'+':'')+actualLove+' ♥'+(cost?', −'+cost+t(' xu'):'')+')',()=>{
        if(h.storyPending!==id||p.coins<cost)return;
        p.coins-=cost;feelings(love);(h.storySeen||={})[id]=true;h.storyPending=null;h.mealText=null;
        if(action==='roof')h.house=Math.max(1,h.house);
        if(action==='pay')payDebt(p,cost);
        if(action==='interest')h.debt+=20;
        if(action==='ba'){h.baitUntil=h.day+3;h.flags.helpedBa=true;}
        if(action==='temple')h.flags.temple=true;
        if(action==='pin'){(h.jewels||={}).tram=true;h.giftScene='tram';}
        if(action==='promise')h.reply='Ông Tư: Mai tui ra khơi, gặp nó tui sẽ hỏi.';
        if(!h.love && !h.skippedMeals)finish('Chiếc ghế trống');
        else if(id==='final')finish(TW.story.conclusion(p,action));
        commit();
      },p.coins<cost).className='w-story-choice';
    }
  }
  function market(parent,p){
    const h=p.family;
    function group(title){const d=node(parent,'details');node(d,'summary',title);return d;}
    function buy(d,label,cost,affection,fn,owned=false,raw=false){
      if(!raw)cost=fee(cost);
      const gain=Math.min(affection,capOf(h)-h.love);
      button(d,t(label)+' ('+(gain>=0?'+':'')+gain+' ♥, −'+cost+t(' xu')+')',()=>{
        if(p.coins<cost||owned)return;
        p.coins-=cost;feelings(affection);fn();commit();if(h.giftScene)sheet.scrollTop=0;
      },owned||cost>p.coins);
    }
    const gear=group(local('Đồ nghề','Equipment'));
    TW.ui.renderGear(gear,render);
    buy(gear,'Mồi đặc biệt · một chuyến',15,0,()=>{h.baitReady=true;},h.baitReady);
    buy(gear,'Đèn câu đêm',50,0,()=>{h.nightLamp=true;},h.nightLamp);
    const house=group(local('Nhà cửa','House'));
    if(h.house<3)buy(house,local('Nâng nhà · ','Upgrade home · ')+t(houses[h.house+1])+local(' · bữa tối '+portions[h.house]+'→'+portions[h.house+1]+' con cá',' · dinner '+portions[h.house]+'→'+portions[h.house+1]+' fish'),prices[h.house],0,()=>{h.house++;});
    const gifts=group(local('Quà cho Nhã','Gifts for Nhã'));
    buy(gifts,'Tặng quà · vải hoa',8,5,()=>{h.scene='gift';});
    for(const [id,name,cost,love] of TW.story.gifts)buy(gifts,name,Math.round(cost*giftPrice[h.house]),Math.round(love*giftLove[h.house]),()=>{(h.jewels||={})[id]=true;h.giftScene=id;},h.jewels?.[id]);
    const shop=group(local('Sắm sửa cuối mùa','Late-season treats'));
    if(h.day<10) node(shop,'p',local('Mở từ ngày 10. Mỗi món giúp Nhã vui lâu dài.','Opens on day 10. Each item helps Nhã for good.')).className='w-home-hint';
    for(const [id,vi,en,cost,love,fxVi,fxEn] of decor)buy(shop,local(vi+' · '+fxVi,en+' · '+fxEn),cost,love,()=>{(h.decor||={})[id]=true;h.giftScene='dc:'+id;},has(h,id)||h.day<10);
    const village=group(local('Nợ và làng','Debt and village'));
    if(h.debt){const amount=Math.min(p.coins||h.debt,h.debt);buy(village,local('Trả nợ · còn ','Repay debt · balance ')+h.debt+t(' xu'),amount,0,()=>payDebt(p,amount),false,true);}
    buy(village,'Thuốc cho bà Ba',30,0,()=>{h.flags.helpedBa=true;h.baitUntil=h.day+3;},h.flags.helpedBa);
    if(h.day>=15)buy(village,'Góp sửa đình',100,0,()=>{h.flags.temple=true;},h.flags.temple);
  }
  let foot,footLang,footReset;
  function init(ui,row,overlay) {
    wishOverlay=overlay;
    dock=button(ui,t('Về nhà'),requestVisit); dock.className='w-housebtn';dock.setAttribute('aria-label',t('Về nhà'));
    sheet=node(ui,'section');sheet.className='w-home';content=node(sheet,'article');
    // chân trang nhỏ: đổi ngôn ngữ + chơi lại từ đầu (ít dùng nên để nhỏ, cuối trang)
    foot=node(sheet,'footer');foot.className='w-home-foot';
    footLang=button(foot,'VI / EN',()=>CV.i18n.set(CV.i18n.lang()==='vi'?'en':'vi'));
    footReset=button(foot,'',()=>{
      if(!footReset._sure){footReset._sure=true;footReset.textContent='OK?';return;}
      game().restart();location.reload();
    });
    wishButton=button(row,'',familyWish);wishButton.className='w-btn w-gold'; ensureRequest(); render();
    CV.i18n.onChange(()=>{dock.textContent=t('Về nhà');dock.setAttribute('aria-label',t('Về nhà'));render();update();});
  }
  function update() {
    const g=game().state, atHome=!!family().atHome;
    if(sheet && sheet.hidden!==!atHome)render();
    wishOverlay.hidden=atHome || g.state!=='wish';
    dock.classList.toggle('w-ready', family().basket.length > 0 || family().hour >= 17);
    dock.hidden=atHome||g.panel||!['sail','cast','wait'].includes(g.state);
    if (!family().request && !family().meal && !family().ending) ensureRequest();
    if(g.state==='wish'){
      wishButton.hidden=!game().canWishFamily();
      const h=family();
      const loss=h.love<30?'Nhã bỏ đi':h.love<=60 && !h.skippedMeals?'−60 Tâm tình, Nhã bỏ đi':'−60 Tâm tình';
      const label=t('Ước đổi vợ · ')+chances[h.house]+t('% có vợ mới · thua: ')+t(loss);
      if(wishButton.textContent!==label)wishButton.textContent=label;
    }
  }
  function affect(n){const h=family();if(!n||h.ending)return;feelings(n);h.reaction=n;if(!h.love && !h.skippedMeals){finish('Chiếc ghế trống');commit();}else game().persist();}
  TW.home={value,mealCost,finish,calendar,capsize(){finish('lat-thuyen');commit();},nha:NHA,expression,setArt,init,update,enter,requestVisit,reminder,mood,affect,portion:()=>portions[family().house],cap:()=>capOf(family())};
})();
