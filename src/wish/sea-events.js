// Biến cố ngoài biển. Lịch và hiệu lực thuộc về một ngày trong bản lưu.
(function () {
  'use strict';
  const stories = {
    wave: ['Sóng lật nghiêng thúng! Mất {n} cá.', 'A wave tips the boat! Lost {n} fish.',
      '<path d="M10 52Q25 55 44 32T82 28Q65 27 69 43T111 51Q84 70 57 53T10 52Z" fill="#85ddde"/>'],
    shark: ['Cá mập cắn đứt dây!', 'A shark bit through the line!',
      '<path d="M17 50Q47 46 70 14Q70 35 84 49Z" fill="#485868"/><path d="M9 52Q37 57 60 51T111 52" stroke="#a7e2da"/>'],
    squall: ['Giông kéo phao đi mất!', 'A squall swept the float away!',
      '<path d="M20 25Q20 16 31 17Q43 3 53 17Q68 14 69 27Z" fill="#99acbf"/><path d="M29 32l-8 10m26-11-8 11m17-8-7 9" stroke="#bcdeea"/><path d="m79 46 12-17" stroke="#f58c76" stroke-width="6"/>'],
    mermaid: ['Tiên cá ban phúc · Vùng xanh rộng hơn 30 giây.', 'Mermaid blessing · Wider target for 30 seconds.',
      '<path d="M35 51Q62 53 68 35Q56 28 58 17Q68 18 73 28Q79 15 93 16Q91 29 79 35Q72 61 35 51Z" fill="#7fdec8"/><path d="m36 19 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#ffdc92"/>'],
    rainbow: ['Cầu vồng! Bán cá hôm nay x2 xu.', 'Rainbow! Fish sell 2× today.',
      ['#ef998c','#f2cf87','#a1d8ba','#87c4de'].map((c,i)=>'<path d="M'+(15+i*5)+' 54a'+(45-i*5)+' '+(45-i*5)+' 0 0 1 '+(90-i*10)+' 0" fill="none" stroke="'+c+'" stroke-width="5"/>').join('')],
    gulls: ['Hải âu thấy đàn cá! Thả câu dưới cánh chim.', 'Gulls spotted a shoal! Cast beneath their wings.',
      '<path d="M12 34q10-8 18 3 6-12 18-10m7-8q7-6 14 2 5-8 13-7m-7 25q9-8 17 1 7-11 17-8" fill="none" stroke="#fff0cf" stroke-width="3"/>'],
    thief: ['Cướp vặt áp mạn! Cuỗm mất {n}.', 'Petty sea thieves! Snatched {n}.',
      '<path d="M16 41L104 38Q94 52 60 52Q28 52 16 41Z" fill="#2b3846" stroke="#e06b56" stroke-width="2"/><circle cx="54" cy="23" r="6" fill="#1e2833"/><path d="M48 21h13l-1 4H49Zm0 1-12-3 3 4-9 2 18-1Z" fill="#e06b56"/><path d="M47 40l6-11 11 4-4 7Z" fill="#3b4c5e"/><path d="M62 33l25-9" stroke="#e5cfa4" stroke-width="2.5" stroke-linecap="round"/><path d="M87 24c4-2 7 2 4 6-2 2-5 1-5-1" fill="none" stroke="#ffd778" stroke-width="2.3"/><circle cx="96" cy="20" r="3.8" fill="#ffd778"/><path d="M8 55Q36 50 64 55T112 53" fill="none" stroke="#85ddde" stroke-width="2.4"/>']
  };
  let card, lineEl, marker, lastShown;
  const art = id => '<svg viewBox="0 0 120 68" width="110" height="62" aria-hidden="true">'+stories[id][2]+'</svg>';
  function formatText(id, n) {
    const en = CV.i18n.lang() === 'en';
    const val = n && typeof n === 'object' ? (en ? n.en : n.vi) : n;
    return stories[id][en ? 1 : 0].replace('{n}', val);
  }
  function show(id,n) {
    lastShown = { id, n };
    if (!card) {
      card=document.createElement('div');
      card.setAttribute('role','status');
      card.style.cssText='position:absolute;top:30%;left:50%;transform:translateX(-50%);width:max-content;max-width:76%;text-align:center;pointer-events:none;z-index:4;color:#fff5dd;text-shadow:0 1px 5px #162e40;font:600 14px/1.4 system-ui';
      document.querySelector('#tw-root').appendChild(card);
      CV.i18n.onChange(() => {
        if (lineEl && lastShown) lineEl.textContent = formatText(lastShown.id, lastShown.n);
      });
    }
    card.innerHTML=art(id);
    const line=lineEl=document.createElement('div');
    line.style.cssText='padding:5px 11px;border-radius:10px;background:#15333de8';
    line.textContent=formatText(id,n);
    card.appendChild(line);
    card.animate([{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0'}],350);
  }
  function tick(h,g,dt,heading,loseLine,save) {
    if(h.atHome || g.panel || !['sail','cast','wait','fight'].includes(g.state) || g.tutStep) {hide();return;}
    let s=h.encounters;
    if(!s || s.day!==h.day) {
      const times=[.6+Math.random()*1.6];
      if(Math.random()<.65) times.push(3.8+Math.random()*2);
      s=h.encounters={day:h.day,times,used:[],blessing:0,notice:0};
      save();
    }
    s.blessing=Math.max(0,s.blessing-dt);
    s.notice=Math.max(0,s.notice-dt);
    if(card) card.hidden=!s.notice;
    if(marker) marker.hidden=true;
    if(s.shoal){
      const spot=s.shoal;
      spot.left-=dt;
      if(spot.left<=0) delete s.shoal;
      else {
        if(!marker){
          marker=document.createElement('div'); marker.innerHTML=art('gulls');
          marker.style.cssText='position:absolute;pointer-events:none;transform:translate(-50%,-90%);filter:drop-shadow(0 1px 2px #31525b)';
          document.querySelector('#tw-root').appendChild(marker);
        }
        const [x,y,w]=TW.env.project([spot.x,0,spot.z]);
        marker.hidden=!(w>0 && x>0 && x<1 && y>0 && y<1);
        marker.style.left=x*100+'%'; marker.style.top=y*100+'%';
      }
    }
    if(!s.times.length || h.seaHours<s.times[0]) return;
    const hooked=['wait','fight'].includes(g.state), p=TW.game?.prog?.();
    const hasCoins=!!(p && p.coins>0), hasFish=h.basket.length>0;
    const pool=Object.keys(stories).filter(id=>!s.used.includes(id) &&
      (id!=='wave'||hasFish) && (id!=='thief'||hasFish||hasCoins) &&
      (id!=='shark'||hooked) && (id!=='squall'||g.state==='wait'));
    const id=pool[Math.floor(Math.random()*pool.length)];
    let n=0;
    if(id==='wave'){n=Math.min(h.basket.length,1+Math.floor(Math.random()*2));h.basket.splice(-n);}
    if(id==='thief'){
      const takeCoins=hasCoins && (!hasFish || Math.random()<.5);
      if(takeCoins){
        const c=Math.min(p.coins,2+Math.floor(Math.random()*3));
        p.coins-=c;
        n={vi:c+' xu',en:c+(c===1?' coin':' coins')};
      } else {
        h.basket.pop();
        n={vi:'1 con cá',en:'1 fish'};
      }
      const b=TW.boat?.rest;
      if(b){
        try{
          TW.fx?.emit?.('spray',b.px+2,0.08,b.pz+1.5,{n:12,up:1.6,spread:1.5});
          TW.ocean?.addWake?.(b.px+2,b.pz+1.5,0.9,1.6);
        }catch(e){}
      }
    }
    if(id==='shark'||id==='squall') loseLine();
    if(id==='mermaid') s.blessing=30;
    if(id==='rainbow'){ s.doublePrice=true; TW.sky?.triggerRainbow?.(55); }
    if(id==='gulls'){
      const b=TW.boat.rest;
      s.shoal={x:b.px+Math.sin(heading)*7,z:b.pz+Math.cos(heading)*7,left:35};
    }
    s.times.shift(); s.used.push(id); s.notice=4.5; save();
    show(id,n); card.hidden=false;
  }
  function hide(){if(card)card.hidden=true;if(marker)marker.hidden=true;}
  function price(h){return h.encounters?.day===h.day && h.encounters.doublePrice ? 2 : 1;}
  TW.seaEvents={tick,hide,price};
})();
