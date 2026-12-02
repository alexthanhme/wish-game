(function(){
  const lang=(vi,en)=>CV.i18n.lang()==='vi'?vi:en;
  function seconds(h){return Math.max(0,Math.floor(((h.day-1)*24+h.hour-5.5)*3600));}
  function duration(n){const time=[n/3600%24,n/60%60,n%60].map(x=>String(Math.floor(x)).padStart(2,'0'));return Math.floor(n/86400)+lang(' ngày ',' days ')+time.join(':');}
  function scores(p){return {seconds:seconds(p.family),grams:p.runGrams||0,catches:p.runCatches||0};}
  function isTest(){return Array.from(TW.q?.keys() || []).some(key=>!key.startsWith('utm_') && !['lang','ref','fbclid','gclid'].includes(key));}
  async function begin(p){
    if(isTest()){p.rankEligible=false;return;}
    if(p.rankEligible===false || p.rankToken)return;
    // An older save or an interrupted/offline start stays playable locally.
    if(p.rankStarted || p.family.day!==1 || p.family.hour!==5.5 || p.runCatches){p.rankEligible=false;return;}
    p.rankStarted=true;
    try{
      const r=await fetch('/api/run',{method:'POST'});
      if(!r.ok)throw Error();
      const {token}=await r.json();
      if(!token)throw Error();
      p.rankToken=token;
    }catch{p.rankEligible=false;}
    if(TW.game.prog()===p)TW.game.persist();
  }
  async function fetchScores(body){
    const r=await fetch('/api/scores',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
    if(!r.ok){
      const detail=await r.json().catch(()=>({}));
      throw Object.assign(new Error(String(r.status)),{status:r.status,reason:detail?.reason,field:detail?.error});
    }
    return r.json();
  }
  async function open(parent,p){
    const box=document.createElement('section');box.className='w-leaders';parent.replaceChildren(box);
    const add=(tag,label)=>{const el=document.createElement(tag);el.textContent=label;box.appendChild(el);return el;};
    add('h3',lang('Bảng xếp hạng','Leaderboard'));
    const own={...scores(p),token:p.rankToken,fish:p.rankFish,mutant:p.rankMutant||null,perfect:!!p.rankPerfect,skipped:Math.ceil(p.rankSkipped||0)};
    const testRun=isTest();
    add('p',lang('Ván này: ','This run: ')+duration(own.seconds)+' · '+own.grams+' g · '+own.catches+lang(' cá',' fish'));
    function rejected(err){
      if(!box.isConnected || testRun || p.rankEligible===false || err.status!==422 || err.reason!=='implausible')return;
      const notice=add('p',lang('Hãy chơi vui vẻ, tận hưởng game. Đừng ăn gian nhé 😊','Play for fun and enjoy the game. No cheating, please 😊'));
      notice.setAttribute('role','status');
      notice.style.cssText='position:fixed;z-index:100;bottom:calc(24px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:max-content;max-width:min(86vw,390px);box-sizing:border-box;padding:10px 16px;border-radius:14px;background:#203e42;color:#fff;text-align:center;pointer-events:none';
      setTimeout(()=>notice.remove(),4000);
    }
    let boards;
    try{boards=await fetchScores();}catch{
      add('p',lang('Chưa kết nối được bảng xếp hạng.','Rankings are currently offline.'));
      return;
    }
    try{
      for(const [k,title] of [['seconds',lang('Trụ lâu nhất','Longest run')],['grams',lang('Cá nặng nhất','Heaviest fish')],['catches',lang('Tổng số cá','Most fish')]]){
        add('h4',title);
        if(!boards[k].length)add('p',lang('Chưa có kỷ lục','No records yet'));
        boards[k].forEach((r,i)=>add('p',(i<3?'♛ ':'')+(i+1)+'. '+r.name+' · '+(k==='seconds'?duration(r.value):r.value+(k==='grams'?' g':''))));
      }
      if(!box.isConnected || testRun || p.rankEligible===false || !p.rankToken || !p.family.ending||p.rankSent||!(await fetchScores({...own,check:true})).eligible)return;
      const field=add('input','');field.placeholder=lang('Tên trên bảng','Display name');field.maxLength=20;
      const submit=add('button',lang('Ghi tên','Submit'));const skip=add('button',lang('Bỏ qua','Skip'));
      skip.onclick=()=>{field.remove();submit.remove();skip.remove();};
      submit.onclick=async()=>{submit.disabled=true;try{
        const result=await fetchScores({...own,name:field.value});
        if(result.accepted){p.rankSent=true;TW.game.persist();}
        open(parent,p);
      }catch(err){submit.disabled=false;if(err.field==='name')field.focus();else rejected(err);}};
    }catch(err){rejected(err);}
  }
  TW.rankings={begin,open,seconds,duration};
})();
