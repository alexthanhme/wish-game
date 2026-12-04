(function () {
  function enabled() {
    return !(typeof process!=='undefined' && process.versions?.node) && typeof window !== 'undefined' && typeof document !== 'undefined' &&
      typeof location !== 'undefined' && /^https?:$/.test(location.protocol) &&
      !TW.rankings.isTest() && !/probe/i.test(location.hash);
  }
  function send(kind,value,choiceDay) {
    try {
      const source=TW.q.get('utm_source') || (document.referrer && new URL(document.referrer).hostname);
      const ref=String(source||'direct').toLowerCase();
      const device=/Mobi|Android|iPad/i.test(navigator.userAgent) ||
        (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1) ? 'mobile' : 'desktop';
      fetch('/api/event',{method:'POST',keepalive:true,credentials:'omit',referrerPolicy:'no-referrer',
        body:JSON.stringify({kind,value,choiceDay,ref,device,lang:CV.i18n.lang()})}).catch(()=>{});
    } catch {}
  }
  function visit() {
    if(!enabled())return;
    try {
      if(sessionStorage.getItem('wish.visit'))return;
      sessionStorage.setItem('wish.visit','1');
    } catch {}
    send('visit');
  }
  function mark(p,kind,value) {
    if(!enabled())return;
    const seen=p.analytics ||= {};
    if(kind==='day_end' ? seen[kind]>=value : seen[kind])return;
    seen[kind]=value??true;
    send(kind,value,kind==='first_choice'?p.family.day:undefined);
  }
  function choice(p,value) {
    if(!enabled() || p.analytics?.first_choice)return;
    const h=p.family;
    if(!h.atHome || h.meal || h.ending || p.coins<TW.home.mealCost(h))return;
    if(['rod','line'].some(k=>{const price=TW.game.price(k);return price>0 && price<=p.coins;}))
      mark(p,'first_choice',value);
  }
  TW.analytics={visit,mark,choice};
})();
