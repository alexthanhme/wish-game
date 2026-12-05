(function(){
  const vi=()=>CV.i18n.lang()==='vi';
  let portrait, meters, timer, prev='', previousFace='';
  function init(ui){
    portrait=document.createElement('div');
    portrait.className='w-nha';
    const face=document.createElement('img');face.alt='Nhã';portrait.appendChild(face);
    ui.appendChild(portrait);
    meters=document.createElement('button');
    meters.type='button';meters.className='w-meters';
    for(const color of ['#65db95','#fac65a','#60baff']){
      const bar=document.createElement('span');
      bar.appendChild(document.createElement('i'));bar.appendChild(document.createElement('small'));
      bar.firstChild.style.background=color;
      meters.appendChild(bar);
    }
    meters.onclick=()=>{meters.classList.add('labels');clearTimeout(timer);timer=setTimeout(()=>meters.classList.remove('labels'),2000);};
    ui.appendChild(meters);
  }
  function update(p,hidden){
    meters.hidden=portrait.hidden=hidden;
    if(hidden)return;
    const h=p.family,face=TW.home.expression(TW.home.mood(),h.day);
    if(face!==previousFace){previousFace=face;TW.home.setArt(portrait.firstChild,face);}
    const goals=[h.debt,...['line','rod'].map(k=>TW.game.price(k)),[50,250,600][h.house],...TW.story.gifts.filter(g=>!h.jewels?.[g[0]]).map(g=>g[2])].filter(n=>n>0);
    const goal=h.debt||Math.min(...goals)||1;
    const values=[Math.ceil(h.stamina*100),p.coins,h.basket.length];
    const key=[...values,h.love,goal,vi()].join('/');
    if(prev===key)return;prev=key;
    portrait.style.setProperty('--love',h.love+'%');
    const labels=[(vi()?'Sức ':'Stamina ')+values[0]+'%',p.coins+(vi()?' xu':' coins'),(vi()?'Giỏ ':'Catch ')+values[2]];
    Array.from(meters.children).forEach((row,i)=>{
      row.firstChild.style.width=Math.min(100,100*values[i]/[100,goal,10][i])+'%';
      row.lastChild.textContent=labels[i];
    });
    meters.setAttribute('aria-label',labels.join(', '));
  }
  const tips = {
    drift: ['Vùng xanh trôi nhẹ. Chạm khi kim gặp vùng xanh.', 'The green arc drifts. Tap when the needle meets it.'],
    return: ['Kim có thể quay lại. Canh lượt về!', 'The needle can turn back. Catch the return pass!'],
    pulse: ['Kim chạy nhanh rồi chậm. Canh nhịp chậm!', 'The needle changes pace. Watch for the slow beat!']
  };
  let hint, hideHint;
  function reelHint(style, family) {
    if (!tips[style] || family.reelHints?.[style]) return;
    family.reelHints ||= {};
    family.reelHints[style] = true;
    if (!hint) {
      hint = document.createElement('div');
      hint.className = 'w-reel-tip';
      hint.setAttribute('role','status');
      const host = (portrait && portrait.parentNode) || document.body;
      if (host && host.appendChild) host.appendChild(hint);
    }
    hint.textContent = tips[style][vi() ? 0 : 1];
    hint.hidden = false;
    clearTimeout(hideHint);
    hideHint = setTimeout(() => { hint.hidden = true; }, 2500);
  }
  TW.cleanHUD={init,update,reelHint};
})();