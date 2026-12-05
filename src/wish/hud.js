(function(){
  // 05/12 (anh Thanh, mẫu 1): góc trái màn biển là hai viên kính mờ: xu | giỏ cá, và tâm tình Nhã + sức.
  const vi=()=>CV.i18n.lang()==='vi';
  let host, portrait, purse, mood, coins, basket, love, stamina, prev='';
  function span(parent,cls,html){const s=document.createElement('span');s.className=cls;if(html)s.innerHTML=html;parent.appendChild(s);return s;}
  function init(ui,row){
    host=ui;
    const I=TW.icons||{};
    const col=document.createElement('div');col.className='w-hudl';row.appendChild(col);
    purse=span(col,'k-pill w-purse');purse.setAttribute('role','status');
    span(purse,'k-coin');coins=span(purse,'w-num');span(purse,'k-sep');
    span(purse,'k-ic',I.basket||'');basket=span(purse,'w-num');
    mood=span(col,'k-pill k-pill-sm w-moodpill');
    span(mood,'k-ic',I.heart||'');love=span(mood,'w-num');span(mood,'k-sep');
    span(mood,'k-ic',I.bolt||'');stamina=span(mood,'w-num');
    col.hidden=true;
    portrait=col;
  }
  function update(p,hidden){
    portrait.hidden=hidden;
    if(hidden)return;
    const h=p.family,st=Math.ceil(h.stamina*100);
    const key=[p.coins,h.basket.length,Math.round(h.love),st,vi()].join('/');
    if(prev===key)return;prev=key;
    const short = p.coins >= 1e6 ? [1e6,'m'] : [1e3,'k'];
    coins.textContent=p.coins<1e4 ? String(p.coins)
      : (Math.floor(10*p.coins/short[0])/10).toFixed(1).replace('.',vi()?',':'.')+short[1];
    basket.textContent=String(h.basket.length);
    love.textContent=String(Math.round(h.love));stamina.textContent=st+'%';
    mood.classList.toggle('w-low',h.love<=20||st<=15);
    purse.setAttribute('aria-label',vi()?p.coins+' xu, '+h.basket.length+' cá trong giỏ':p.coins+' coins, '+h.basket.length+' fish in the basket');
    mood.setAttribute('aria-label',vi()?'Tâm tình Nhã '+Math.round(h.love)+', sức '+st+'%':'Nhã’s mood '+Math.round(h.love)+', stamina '+st+'%');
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
      const host2 = host || document.body;
      if (host2 && host2.appendChild) host2.appendChild(hint);
    }
    hint.textContent = tips[style][vi() ? 0 : 1];
    hint.hidden = false;
    clearTimeout(hideHint);
    hideHint = setTimeout(() => { hint.hidden = true; }, 2500);
  }
  TW.cleanHUD={init,update,reelHint};
})();