// Active sailing time, independent of the accelerated world clock.
(function(){
  'use strict';
  const visual=TW.seaEvent={type:null,phase:'off',x:0,z:0,t:0};
  const entries={
    shark:['Vây cá mập đang vòng lại!','A fin circles back!','Liều thả câu','Keep fishing'],
    siren:['Ai đang hát trên mỏm đá?','Who is singing on the reef?','Chèo lại nghe','Follow the song'],
    boat:['Thuyền bạn xin một con cá làm mồi.','A skipper asks for bait.','Chỉ cho họ đàn cá','Point out a shoal'],
    shoal:['Cá bạc đang sôi mặt nước!','Silver fish break the surface!','Bám theo đàn','Follow the shoal'],
    buoy:['Một túi vải mắc vào phao.','A pouch hangs off a buoy.','Gỡ túi','Retrieve the pouch'],
    birds:['Đàn nhạn sà xuống trước mũi.','Terns dive ahead.','Chèo theo chim','Follow the birds'],
    fog:['Sương đang nuốt mất luồng nước.','Fog hides the channel.','Dò luồng tắt','Scout a shortcut'],
    net:['Lưới rách mắc vào mạn.','A torn net catches on the hull.','Gỡ lưới tìm cá','Search the net'],
    rainbow:['Cầu vồng vừa chạm chân trời!','A rainbow touches the horizon!','Đón thuyền buôn','Meet the trader']
  };
  const signs={
    shark:'M3 22Q14 19 21 5Q20 15 27 22 M2 25Q9 22 16 25T30 25',
    siren:'M6 24Q12 16 16 21T26 18 M14 15V6L24 4V13 M10 16Q8 12 14 12 M20 14Q18 10 24 10',
    boat:'M2 19H30L24 26H9Z M16 17V4L26 15H16',
    shoal:'M2 11Q9 4 16 11Q9 18 2 11ZM16 11L20 7V15Z M13 22Q20 15 26 22Q20 29 13 22ZM26 22L30 18V26Z',
    buoy:'M10 20L13 9H19L22 20Z M8 22H24 M16 9V4 M3 26Q10 23 16 26T29 26',
    birds:'M2 11Q9 8 14 15Q18 8 24 8 M12 20Q18 18 21 23Q25 17 30 18',
    fog:'M3 10H21 M12 15H28 M4 20H23 M16 25H29',
    net:'M4 5L27 8L24 26L6 21Z M5 12L26 16 M6 17L24 22 M12 7L11 22 M19 8L18 24',
    rainbow:'M3 24C3 2 29 2 29 24 M8 24C8 9 24 9 24 24'
  };
  const danger=['shark','siren','fog','net'];
  const SHARK_CIRCLE=6;
  // Buff tính theo số lần câu, không theo giây: mỗi sự kiện một kiểu buff riêng.
  const BOOST={shark:'wide',siren:'slow',shoal:'bite',birds:'rare'},BOOST_COUNT=3;
  const BOOST_TEXT={
    wide:['vùng xanh rộng hơn 3 con cá','wider green zone for 3 fish','Vùng xanh rộng','Wide zone'],
    slow:['kim chậm lại 3 con cá','slower needle for 3 fish','Kim chậm','Slow needle'],
    bite:['cá cắn nhanh 3 lần thả','quick bites for 3 casts','Cá cắn nhanh','Quick bites'],
    rare:['dễ gặp cá hiếm 3 lần cắn','rare fish more likely for 3 bites','Dễ gặp cá hiếm','Rare luck']
  };
  // Trừ một lượt khi buff đúng loại thực sự được dùng; trả về true nếu có.
  function useBoost(h,kind){
    const b=h?.encounters?.boost;
    if(!b||b.kind!==kind||!(b.left>0))return false;
    b.left--;if(b.left<=0)delete h.encounters.boost;
    return true;
  }
  function boostLabel(h){
    const b=h?.encounters?.boost;if(!b||!(b.left>0)||!BOOST_TEXT[b.kind])return '';
    return '✦ '+local(BOOST_TEXT[b.kind][2],BOOST_TEXT[b.kind][3])+' ×'+b.left;
  }
  const local=(a,b)=>CV.i18n.lang()==='en'?b:a;
  const delay=(first,r=Math.random)=>first?45+45*r():90+90*r();
  const mood=()=>TW.weather?.mood?.id;
  const rough=()=>['rain','storm','squall'].includes(mood());
  // Cá mập xuất hiện nhiều hơn khi trời xấu: mưa ×1,5, bão ×2,5, giông ×3 (so với một sự kiện bất kỳ).
  const SHARK_WEIGHT={rain:1.5,storm:2.5,squall:3};
  let card, choices, forced=TW.q.get('event'), current=null;
  function hide(){
    current=null; Object.assign(visual,{phase:'off',type:null,t:0});
    if(card)card.hidden=true;
  }
  function busy(){return visual.phase==='warn'||visual.phase==='active';}
  function draw(title){
    if(!card){
      card=document.createElement('section');card.className='w-encounter';
      document.querySelector('#tw-ui').appendChild(card);
    }
    card.hidden=false;card.replaceChildren();
    const p=document.createElement('strong');p.textContent=title;card.appendChild(p);
  }
  function choice(label,fn){
    const b=document.createElement('button');b.type='button';b.textContent=label;
    b.onclick=e=>{e?.stopPropagation();if(visual.phase==='active') fn();};choices.appendChild(b);
  }
  function offer(h,s,save){
    const id=current,data=entries[id],p=TW.game.prog();
    draw(local(data[0],data[1]));
    choices=document.createElement('div');choices.className='w-encounter-choices';card.appendChild(choices);
    function finish(msg){
      visual.phase='leave';visual.t=0;draw(msg);save();
    }
    // Mưa/bão/giông: cá mập đòi con đắt nhất trong giỏ, không cho chọn con rẻ để ném.
    const greedy=id==='shark'&&rough();
    if((id==='shark'||id==='boat') && h.basket.length)choice(id==='shark'?(greedy?local('Ném con to nhất · mất cá đắt nhất','Throw the best fish · lose your priciest catch'):local('Ném một con cá · mất 1 cá','Throw one fish · lose 1 fish')):local('Đổi một con cá · +5 xu','Trade one fish · +5 coins'),()=>{
      if(greedy){let best=0,bv=-1;h.basket.forEach((fid,i)=>{const v=TW.home?.value?TW.home.value(fid):0;if(v>bv){bv=v;best=i;}});h.basket.splice(best,1);}else h.basket.pop();if(id==='boat')p.coins+=5;
      finish(id==='boat'?local('“Cảm ơn bác!” +5 xu.','“Thanks, skipper!” +5 coins.'):local('Cái vây quay đi. −1 cá.','The fin turns away. −1 fish.'));
    });
    const coins=['buoy','net','fog','boat'].includes(id);
    const kind=BOOST[id],reward=coins?local('+8 xu','+8 coins'):id==='rainbow'?local('giá cá ×2','double prices'):local(BOOST_TEXT[kind][0],BOOST_TEXT[kind][1]);
    choice(local(data[2],data[3])+' · '+reward+local(' / rủi ro −5% sức',' / risk −5% stamina'),()=>{
      if(Math.random()<.25){h.stamina=Math.max(0,h.stamina-.05);finish(local('Ông Tư chống chèo ngược sóng. −5% sức.','You paddle against the swell. −5% stamina.'));}
      else{if(coins)p.coins+=8;else if(id==='rainbow')s.doublePrice=true;else{s.boost={kind,left:BOOST_COUNT};delete s.blessing;if(id==='shoal'){const r=TW.boat?.rest;if(r)s.shoal={x:r.px,z:r.pz,day:h.day};}}finish(local('Thuận dòng! ','Fair current! ')+reward);}
    });
    choice(local('Chèo tránh · an toàn','Paddle clear · safe'),()=>finish(local('Thuyền đã qua an toàn.','Your boat passes safely.')));
  }
  function tick(h,g,dt,heading,save){
    if(visual.phase==='leave'){
      visual.t+=dt;
      if(visual.t>2.8 || !['sail','wait'].includes(g.state))hide();
      return;
    }
    if(h.atHome||g.panel||g.menu||g.photo||!['sail','wait'].includes(g.state)||g.tutStep&&!current&&!entries[forced]) return;
    const s=h.encounters ||= {};
    if(!Number.isFinite(s.remaining))s.remaining=delay(!s.last);
    if(s.day!==h.day)s.doublePrice=false;
    s.day=h.day;
    visual.t+=dt;
    if(visual.phase==='active')return;
    if(visual.phase==='warn'){
      if(visual.t>=(current==='shark'?SHARK_CIRCLE:2.5)){visual.phase='active';visual.t=0;offer(h,s,save);}return;
    }
    s.remaining-=dt;
    if(s.remaining>0 && !entries[forced])return;
    const pool=Object.keys(entries).filter(id=>id!==s.last && (!s.last || rough() || danger.includes(id)!==danger.includes(s.last)));
    const sw=SHARK_WEIGHT[mood()]||1,wsum=pool.reduce((a,id)=>a+(id==='shark'?sw:1),0);
    let pickAt=Math.random()*wsum,picked=pool[pool.length-1];
    for(const id of pool){pickAt-=id==='shark'?sw:1;if(pickAt<0){picked=id;break;}}
    current=entries[forced]?forced:picked;forced=null;
    s.last=current;s.remaining=delay(false);
    const b=TW.boat.rest;
    const side=(Math.random()<.5?-1:1)*0.9,ring=current==='shark';
    // Cá mập: tâm vòng lượn là chính chiếc thuyền, bảng sự kiện chỉ hiện sau khi vây lượn đủ một vòng.
    Object.assign(visual,{type:['siren','shark'].includes(current)?current:null,phase:'warn',t:0,x:ring?b.px:b.px+Math.sin(heading+side)*8,z:ring?b.pz:b.pz+Math.cos(heading+side)*8});
    if(ring){if(card)card.hidden=true;TW.emit('sea-cue',current);save();return;}
    draw(local(entries[current][0],entries[current][1]));
    const sign=document.createElement('span');
    sign.innerHTML='<svg viewBox="0 0 32 32" width="44" height="44" fill="none" stroke="#f3d591" stroke-width="1.8" aria-hidden="true"><path d="'+signs[current]+'"/></svg>';
    card.appendChild(sign);
    if(current==='rainbow')TW.sky?.triggerRainbow?.(55);
    TW.emit('sea-cue',current);save();
  }
  TW.seaEvents={tick,hide,busy,delay,useBoost,boostLabel,price:h=>h.encounters?.day===h.day && h.encounters.doublePrice?2:1};
})();
