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
  function add(parent,tag,label,cls){
    const el=document.createElement(tag);el.textContent=label||'';if(cls)el.className=cls;
    parent.appendChild(el);return el;
  }
  const titles=()=>({seconds:lang('Trụ lâu nhất','Longest run'),grams:lang('Cá nặng nhất','Heaviest fish'),catches:lang('Tổng số cá','Most fish'),'hac-ngu':lang('Hắc Ngư','Blackfish'),'ca-kiem-anh-kim':lang('Cá Kiếm','Swordfish')});
  const kg=g=>(g/1000).toLocaleString(CV.i18n.lang(),{maximumFractionDigits:3})+' kg';
  async function entry(parent,p,fish,onSuccess){
    if(isTest() || !p.rankToken || p.rankEligible===false)return;
    if(fish ? fish.view || !['hac-ngu','ca-kiem-anh-kim'].includes(fish.fish.id) : false)return;
    const own={...scores(p),token:p.rankToken,fish:p.rankFish,mutant:p.rankMutant||null,perfect:!!p.rankPerfect,skipped:Math.ceil(p.rankSkipped||0)};
    if(fish)Object.assign(own,{kind:'legend',fish:fish.fish.id,grams:Math.round(fish.weightKg*1000),cm:fish.lengthCm,perfect:!!fish.perfect,mutant:fish.mutant||null});
    function error(err){
      if(!parent.isConnected)return;
      if(err.status===422 && err.reason==='implausible'){
        const note=add(parent,'p',lang('Hãy chơi vui vẻ, tận hưởng game. Đừng ăn gian nhé 😊','Play for fun and enjoy the game. No cheating, please 😊'));
        note.setAttribute('role','status');setTimeout(()=>note.remove(),4000);
      }else add(parent,'p',err.status===429?lang('Đã đạt giới hạn gửi trong giờ.','Hourly limit reached.'):lang('Chưa thể ghi tên.','Could not submit.'));
    }
    try{
      if(!(await fetchScores({...own,check:true})).eligible || !parent.isConnected)return;
      const update=!fish && !!p.rankName;
      add(parent,'strong',update?lang('Thành tích mới của ván này','New best for this run'):lang('Lọt top 10','Top 10 catch'));
      const field=add(parent,'input');field.maxLength=20;field.placeholder=lang('Tên trên bảng','Display name');
      if(p.rankName)field.value=p.rankName;
      field.setAttribute('aria-label',field.placeholder);
      const submit=add(parent,'button',update?lang('Cập nhật','Update'):lang('Ghi tên','Submit')),skip=add(parent,'button',lang('Bỏ qua','Skip'));
      skip.onclick=()=>parent.replaceChildren();
      submit.onclick=async()=>{
        submit.disabled=true;
        try{
          const result=await fetchScores({...own,name:field.value});
          if(result.accepted){p.rankName=field.value.normalize('NFKC').trim();TW.game.persist();}
          parent.replaceChildren();
          add(parent,'p',result.accepted?(update?lang('Đã cập nhật','Record updated'):lang('Đã ghi tên','Record saved')):lang('Bảng vừa có kỷ lục mới.','The standings have changed.'));
          if(result.accepted && onSuccess)await onSuccess();
        }catch(err){submit.disabled=false;if(err.field==='name')field.focus();else error(err);}
      };
    }catch(err){error(err);}
  }
  let dialog;
  async function open(p){
    if(dialog)return;
    const d=dialog=add(document.body,'dialog','','w-rank');
    const wrap=add(d,'article'),head=add(wrap,'header');
    add(head,'h2',lang('Bảng xếp hạng','Leaderboard'));
    const close=add(head,'button','×');close.setAttribute('aria-label',lang('Đóng','Close'));close.onclick=()=>d.close();
    d.onclose=()=>{dialog=null;d.remove();};
    d.onkeydown=d.onkeyup=e=>e.stopPropagation();
    d.showModal();
    const tabs=add(wrap,'nav'),sub=add(wrap,'nav'),list=add(wrap,'ol'),form=add(wrap,'div','','w-entry');
    const labels=titles(), buttons={};
    let tab='seconds',metric='grams',boards=null;
    function render(){
      for(const [key,button] of Object.entries(buttons))button.setAttribute('aria-pressed',String(key===tab));
      const legend=tab.includes('-');sub.replaceChildren();list.replaceChildren();
      if(legend)for(const [id,title] of [['grams',lang('Nặng nhất','Heaviest')],['cm',lang('Dài nhất','Longest')]]){
        const button=add(sub,'button',title);button.setAttribute('aria-pressed',String(id===metric));button.onclick=()=>{metric=id;render();};
      }
      const rows=boards?.[legend?tab+':'+metric:tab]||[];
      if(!rows.length)add(list,'li',boards?lang('Chưa có kỷ lục','No records yet'):lang('Đang tải…','Loading…'),'w-empty');
      rows.forEach((r,i)=>{const row=add(list,'li');add(row,'b',i+1);add(row,'span',r.name);
        add(row,'strong',legend?kg(r.grams)+' · '+r.cm+' cm':tab==='seconds'?duration(r.value):tab==='grams'?kg(r.value):String(r.value));});
    }
    for(const [id,title] of Object.entries(labels)){
      const button=buttons[id]=add(tabs,'button',title);button.onclick=()=>{tab=id;metric='grams';render();};
    }
    add(wrap,'h3',lang('Cách lên bảng','How to qualify'));
    add(wrap,'p',lang('Bắt đầu ván mới khi có mạng. Lọt top 10 là ghi tên được ngay tại đây, không cần chơi hết game. Mỗi ván một dòng: chơi tiếp rồi bấm cập nhật để nâng thành tích. Với Hắc Ngư và Cá Kiếm, ghi tên ngay khi câu được con lọt top 10 cân nặng hoặc chiều dài.','Start a new run online. Place in the top 10 and you can enter right here, no need to finish the game. One row per run: keep playing and update it with your new best. Enter a Blackfish or Swordfish on the catch screen if its weight or length makes the top 10.'));
    async function refresh(){boards=await fetchScores();render();}
    render();
    try{await refresh();if(d.isConnected)await entry(form,p,null,refresh);}
    catch{list.replaceChildren();add(list,'li',lang('Chưa kết nối được bảng xếp hạng.','Rankings are currently offline.'),'w-empty');}
  }
  TW.rankings={begin,open,entry,seconds,duration,get active(){return !!dialog;}};
})();
