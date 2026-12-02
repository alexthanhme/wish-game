(function(){
  const lang=(vi,en)=>CV.i18n.lang()==='vi'?vi:en;
  function seconds(h){return Math.max(0,Math.floor(((h.day-1)*24+h.hour-5.5)*3600));}
  function duration(n){const time=[n/3600%24,n/60%60,n%60].map(x=>String(Math.floor(x)).padStart(2,'0'));return Math.floor(n/86400)+lang(' ngày ',' days ')+time.join(':');}
  function scores(p){return {seconds:seconds(p.family),grams:p.runGrams||0,catches:p.runCatches||0};}
  async function fetchScores(body){
    const r=await fetch('/api/scores',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
    if(!r.ok)throw Error(r.status);return r.json();
  }
  async function open(parent,p){
    const box=document.createElement('section');box.className='w-leaders';parent.replaceChildren(box);
    const add=(tag,label)=>{const el=document.createElement(tag);el.textContent=label;box.appendChild(el);return el;};
    add('h3',lang('Bảng xếp hạng','Leaderboard'));
    const own=scores(p);
    add('p',lang('Ván này: ','This run: ')+duration(own.seconds)+' · '+own.grams+' g · '+own.catches+lang(' cá',' fish'));
    try{
      const boards=await fetchScores();
      for(const [k,title] of [['seconds',lang('Trụ lâu nhất','Longest run')],['grams',lang('Cá nặng nhất','Heaviest fish')],['catches',lang('Tổng số cá','Most fish')]]){
        add('h4',title);
        if(!boards[k].length)add('p',lang('Chưa có kỷ lục','No records yet'));
        boards[k].forEach((r,i)=>add('p',(i<3?'♛ ':'')+(i+1)+'. '+r.name+' · '+(k==='seconds'?duration(r.value):r.value+(k==='grams'?' g':''))));
      }
      if(!parent.isConnected || p.rankEligible===false || !p.family.ending||p.rankSent||!(await fetchScores({...own,check:true})).eligible)return;
      const field=add('input','');field.placeholder=lang('Tên trên bảng','Display name');field.maxLength=20;
      const submit=add('button',lang('Ghi tên','Submit'));const skip=add('button',lang('Bỏ qua','Skip'));
      skip.onclick=()=>{field.remove();submit.remove();skip.remove();};
      submit.onclick=async()=>{submit.disabled=true;try{
        p.rankId ||= crypto.randomUUID();TW.game.persist();
        const result=await fetchScores({...own,name:field.value,run:p.rankId});
        if(result.accepted){p.rankSent=true;TW.game.persist();}
        open(parent,p);
      }catch{submit.disabled=false;add('p',lang('Kiểm tra tên hoặc thử lại sau.','Check your name or try again later.'));}};
    }catch{add('p',lang('Chưa kết nối được bảng xếp hạng.','Rankings are currently offline.'));}
  }
  TW.rankings={open,seconds,duration};
})();
