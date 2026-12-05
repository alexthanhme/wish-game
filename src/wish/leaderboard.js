(function(){
  const lang=(vi,en)=>CV.i18n.lang()==='vi'?vi:en;
  function seconds(h){return Math.max(0,Math.floor(((h.day-1)*24+h.hour-5.5)*3600));}
  function duration(n){const time=[n/3600%24,n/60%60,n%60].map(x=>String(Math.floor(x)).padStart(2,'0'));return Math.floor(n/86400)+lang(' ngày ',' days ')+time.join(':');}
  function scores(p){return {seconds:seconds(p.family),grams:p.runGrams||0,catches:p.runCatches||0};}
  function isTest(){return Array.from(TW.q?.keys() || []).some(key=>!key.startsWith('utm_') && !['lang','ref','fbclid','gclid'].includes(key));}
  const mystery='mystery', mysteryLabel='???', memoryKey='wish.discovery';
  function remember(){try{localStorage.setItem(memoryKey,'1');}catch{}}
  function discovered(p){
    if(p.starJellySeen)return true;
    try{return localStorage.getItem(memoryKey)==='1';}catch{return false;}
  }
  async function begin(p){
    if(isTest()){p.rankEligible=false;return;}
    if(p.starJellySeen)remember();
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
  const titles=()=>({seconds:lang('Trụ lâu nhất','Longest run'),grams:lang('Cá nặng nhất','Heaviest fish'),catches:lang('Tổng số cá','Most fish'),'hac-ngu':lang('Hắc Ngư','Blackfish'),'ca-kiem-anh-kim':lang('Cá Kiếm','Swordfish'),[mystery]:mysteryLabel});
  const kg=g=>(g/1000).toLocaleString(CV.i18n.lang(),{maximumFractionDigits:3})+' kg';
  const profileKey='wish.ranking.player';
  let profile, editor, refreshBoard, lastAuto, chain=Promise.resolve();
  function player(p){
    if(!profile){
      try{profile=JSON.parse(localStorage.getItem(profileKey));}catch{}
      if(!profile?.owner)profile={owner:crypto.randomUUID(),name:wishRankName(p.rankName)};
      // 04/12 (anh Thanh): chưa có tên thì tự đặt, không bật khung chọn tên làm đứng game. Đổi tên trong menu ☰.
      if(!profile.name)profile.name=wishRankName((CV.i18n.lang()==='vi'?'Ngư thủ ':'Angler ')+(1000+Math.floor(Math.random()*9000)))||'Ngư thủ '+(1000+Math.floor(Math.random()*9000));
      if(p && !p.rankName)p.rankName=profile.name;
      storePlayer();
    }
    return profile;
  }
  function storePlayer(){try{localStorage.setItem(profileKey,JSON.stringify(profile));}catch{}}
  let pendingToast, activeToast;
  function toast(message){
    if(editor){pendingToast=message;return;}
    activeToast?.remove();
    const node=activeToast=add(dialog?.firstChild||document.body,'p',message,'w-rank-toast k-card');
    node.setAttribute('role','status');setTimeout(()=>{
      node.remove();
      if(activeToast===node)activeToast=null;
    },4000);
  }
  function nameDialog(initial,save,renaming=false,board=''){
    return new Promise(resolve=>{
      activeToast?.remove();activeToast=null;
      const d=editor=add(document.body,'dialog','','w-rank-name k-card');
      const title=add(d,'h2',renaming?lang('Đổi tên trên bảng','Rename player'):lang('Lọt top 10!','Top 10!'),'w-sheet-title');
      d.setAttribute('aria-label',title.textContent);
      if(board)add(d,'em',lang('Bảng: ','Board: ')+board,'w-rank-board');
      const input=add(d,'input');input.maxLength=20;input.placeholder=lang('Tên trên bảng','Display name');
      input.setAttribute('aria-label',input.placeholder);input.value=initial;
      const hint=add(d,'small');
      const submit=add(d,'button',renaming?lang('Lưu tên','Save name'):lang('Ghi tên','Submit'),'k-btn k-pri');
      const skip=add(d,'button',lang('Để sau','Later'),'k-btn k-sec');
      const viewport=window.visualViewport;
      function fitEditor(){
        if(!viewport)return;
        d.style.setProperty('--editor-height',viewport.height+'px');
        d.style.setProperty('--editor-top',viewport.offsetTop+'px');
      }
      let accepted=false;
      d.onclose=()=>{
        viewport?.removeEventListener('resize',fitEditor);
        viewport?.removeEventListener('scroll',fitEditor);
        editor=null;d.remove();
        if(pendingToast){toast(pendingToast);pendingToast=null;}
        resolve(accepted);
      };
      d.oncancel=e=>{if(submit.disabled)e.preventDefault();};
      skip.onclick=()=>d.close();
      submit.onclick=async()=>{
        const name=wishRankName(input.value);
        if(!name){hint.textContent=lang('Chọn tên lịch sự, từ 1 đến 20 ký tự.','Choose a respectful name, 1–20 characters.');input.focus?.();return;}
        submit.disabled=skip.disabled=true;
        try{
          accepted=await save(name);d.close();
        }catch(err){
          submit.disabled=skip.disabled=false;
          if(err.reason==='implausible'){toast(fairPlay());d.close();return;}
          hint.textContent=err.field==='name'?lang('Vui lòng chọn tên khác.','Please choose another name.'):
            err.status===429?lang('Đã đạt giới hạn trong giờ.','Hourly limit reached.'):lang('Chưa lưu được. Thử lại nhé.','Could not save. Please retry.');
        }
      };
      d.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&e.target===input&&!submit.disabled){e.preventDefault();submit.click();}};
      d.onkeyup=e=>e.stopPropagation();
      viewport?.addEventListener('resize',fitEditor);
      viewport?.addEventListener('scroll',fitEditor);
      fitEditor();
      if(renaming || board===mysteryLabel)d.showModal();else d.show();
    });
  }
  const fairPlay=()=>lang('Hãy chơi vui vẻ, tận hưởng game. Đừng ăn gian nhé 😊','Play for fun and enjoy the game. No cheating, please 😊');
  function rename(p){
    if(editor)return;
    const user=player(p);
    if(!user.name){toast(lang('Tên được chọn khi lần đầu lọt top 10.','Choose your name on your first top 10.'));return;}
    return nameDialog(user.name,async name=>{
      await fetchScores({action:'rename',owner:user.owner,name,token:p.rankToken});
      user.name=p.rankName=name;storePlayer();TW.game.persist();toast(lang('Đã đổi tên','Name updated'));return true;
    },true);
  }
  function scoreBody(p){
    return {...scores(p),token:p.rankToken,fish:p.rankFish,mutant:p.rankMutant||null,perfect:!!p.rankPerfect,skipped:Math.ceil(p.rankSkipped||0)};
  }
  function discovery(p){
    remember();
    if(!isTest() && p.rankToken && p.rankEligible!==false)
      p.rankDiscovery={...scoreBody(p),kind:mystery};
  }
  let checkingDiscovery=false, nextDiscoveryCheck=0;
  async function offerDiscovery(p){
    if(checkingDiscovery || editor || dialog || Date.now()<nextDiscoveryCheck)return;
    checkingDiscovery=true;
    const user=player(p), body={...p.rankDiscovery,owner:user.owner};
    try{
      const result=await fetchScores({...body,check:true});
      if(TW.game.prog()!==p)return;
      if(result.eligible){
        if(editor || dialog)return;
        await nameDialog(user.name,async name=>{
          const saved=await fetchScores({...body,name});
          if(!saved.accepted)return false;
          user.name=p.rankName=name;storePlayer();
          return true;
        },false,mysteryLabel);
      }
      delete p.rankDiscovery;
      TW.game.persist();
    }catch(err){
      if(err.status && err.status!==429 && err.status<500){
        delete p.rankDiscovery;
        if(TW.game.prog()===p)TW.game.persist();
      }else nextDiscoveryCheck=Date.now()+30000;
    }finally{checkingDiscovery=false;}
  }
  function entry(parent,p,fish){
    if(isTest() || !p.rankToken || p.rankEligible===false || fish?.view)return;
    const body=scoreBody(p);
    if(fish)Object.assign(body,{kind:'legend',fish:fish.fish.id,grams:Math.round(fish.weightKg*1000),cm:fish.lengthCm,perfect:!!fish.perfect,mutant:fish.mutant||null});
    if(!body.seconds && !body.catches)return;
    chain=chain.then(async()=>{
      if(TW.game.prog && TW.game.prog()!==p)return;
      const user=player(p);
      body.owner=user.owner;
      const submit=async name=>{
        const result=await fetchScores({...body,name});
        // 04/12: xét điểm tối đa 15 phút một lần, kể cả khi chưa lọt top (để không vượt 8 lần/giờ của máy chủ)
        if(!fish){lastGeneralToken=p.rankToken;nextGeneral=Date.now()+900000;}
        if(!result.accepted)return false;
        user.name=p.rankName=name;storePlayer();TW.game.persist();
        if(refreshBoard)await refreshBoard().catch(()=>{});
        toast(lang('Đã ghi tên lên bảng','Added to the leaderboard'));return true;
      };
      {
        if(user.pending?.length && Date.now()<user.retryAt){deferScore(user,body);return;}
        try{await submit(user.name);}
        catch(err){
          if(!err.status || err.status===429 || err.status>=500)deferScore(user,body,err.status);
          else throw err;
        }
        return;
      }
    }).catch(err=>{if(err.reason==='implausible')toast(fairPlay());});
    return chain;
  }
  function deferScore(user,body,status){
    const queue=user.pending ||= [];
    // 04/12: điểm chung chỉ giữ bản mới nhất, không xếp hàng nhiều bản (tránh 429 lặp lại)
    const same=row=>row.token===body.token && row.kind===body.kind && (!body.kind || row.fish===body.fish && row.grams===body.grams);
    const i=queue.findIndex(same);
    if(i>=0)queue[i]=body;else queue.push(body);
    if(status!==undefined || !user.retryAt || Date.now()>=user.retryAt)user.retryAt=status===429?(Math.floor(Date.now()/3600000)+1)*3600000+1000:Date.now()+30000;
    storePlayer();
  }
  let retrying=false;
  function retryScores(user){
    if(retrying || !user?.pending?.length || Date.now()<user.retryAt)return;
    retrying=true;
    chain=chain.then(async()=>{
      while(user.pending.length){
        const body=user.pending[0];
        try{
          const result=await fetchScores({...body,name:user.name});
          if(result.accepted)toast(lang('Đã ghi tên lên bảng','Added to the leaderboard'));
        }catch(err){
          if(!err.status || err.status===429 || err.status>=500){deferScore(user,body,err.status);break;}
        }
        user.pending.shift();storePlayer();
      }
    }).finally(()=>{retrying=false;});
  }
  let lastGeneralToken, nextGeneral=0, nextCheck=0;
  function checkpoint(p){
    if(!p?.rankToken || p.rankEligible===false)return;
    if(performance.now()<nextCheck)return;
    nextCheck=performance.now()+1000;
    if(p.rankDiscovery && !['star-jelly','show','result'].includes(TW.game.state?.state))void offerDiscovery(p);
    const user=player(p);
    retryScores(user);
    const stamp=[p.rankToken,p.family.day,p.family.atHome,p.family.ending||'',p.runCatches||0,Math.floor(seconds(p.family)/86400)].join('/');
    if(lastAuto===stamp || (!p.family.atHome && !p.runCatches && seconds(p.family)<3600))return;
    if(p.rankToken===lastGeneralToken && !p.family.ending && Date.now()<nextGeneral)return;
    lastAuto=stamp;entry(null,p);
  }
  function fishIcon(id){
    const sword=id==='ca-kiem-anh-kim';
    const body=sword?'M18 24Q33 10 56 19L89 12 60 23Q43 39 18 27L6 36 10 25 5 16Z':'M19 24Q28 13 40 13L47 5 48 13Q61 12 70 19L78 20 73 26Q58 38 34 33L20 28 7 37 10 25 5 14Z';
    const fins=sword?'M30 18Q35 6 45 4L42 17M40 27L28 38 48 29':'M30 17L33 8 35 15M43 28L35 36 51 30';
    return '<svg viewBox="0 0 94 44" width="76" height="40" fill="none"><defs><linearGradient id="scale" x2=".3" y2="1"><stop stop-color="'+(sword?'#ffe9a3':'#739b96')+'"/><stop offset=".55" stop-color="'+(sword?'#c48e41':'#243e50')+'"/><stop offset="1" stop-color="'+(sword?'#fff3ca':'#111e30')+'"/></linearGradient></defs><g stroke="#e5c77c" stroke-width="1.2" stroke-linejoin="round"><path fill="url(#scale)" d="'+body+'"/><path fill="'+(sword?'#d9aa57':'#364756')+'" d="'+fins+'"/><path opacity=".7" d="M23 25Q39 28 53 24"/></g><circle cx="'+(sword?54:66)+'" cy="20" r="2.4" fill="#ffe69b"/><circle cx="'+(sword?55:67)+'" cy="20" r="1" fill="#211e27"/></svg>';
  }
  let dialog;
  async function open(p){
    if(dialog)return;
    const d=dialog=add(document.body,'dialog','','w-rank');
    const wrap=add(d,'article','','w-sheet k-card'),head=add(wrap,'header','','w-sheet-head');
    add(head,'h2',lang('Bảng xếp hạng','Leaderboard'),'w-sheet-title');
    const close=add(head,'button','','w-sheet-close');close.innerHTML=TW.icons.close;
    close.setAttribute('aria-label',lang('Đóng','Close'));close.onclick=()=>d.close();
    d.onclose=()=>{dialog=null;refreshBoard=null;d.remove();};
    d.onkeydown=d.onkeyup=e=>e.stopPropagation();
    const tabs=add(wrap,'nav','','w-sheet-tabs'),body=add(wrap,'div','','w-sheet-scroll w-rank-body');
    const sub=add(body,'h3','','w-fish-head'),list=add(body,'ol'),state=add(body,'div','','w-rank-state');
    const form=add(wrap,'div','','w-entry'),mine=add(wrap,'aside','','w-standing w-sheet-row');
    const labels=titles(), buttons={};
    const format=n=>tab==='seconds'?duration(n):tab==='catches'?n.toLocaleString(CV.i18n.lang()):kg(n);
    let tab='seconds',boards=null,offline=false;
    d.setAttribute('aria-label',head.firstChild.textContent);
    function render(){
      const previousScroll=body.scrollTop;
      for(const [key,button] of Object.entries(buttons))button.setAttribute('aria-pressed',String(key===tab));
      const secret=tab===mystery, legend=tab.includes('-');sub.replaceChildren();list.replaceChildren();state.replaceChildren();
      help.hidden=secret;
      if(legend){
        const icon=add(sub,'span');icon.setAttribute('aria-hidden','true');icon.innerHTML=fishIcon(tab);
        add(sub,'span',lang('Nặng nhất','Heaviest'));
      }
      const records=boards?.[legend?tab+':grams':tab]||[];
      const rows=secret?Array.from({length:10},(_,i)=>records[i]||{name:mysteryLabel}):records;
      if(!rows.length || (secret && offline)){
        const loading=!offline && !boards;
        if(loading){
          const skeleton=add(state,'div','','w-rank-skeleton');skeleton.setAttribute('aria-hidden','true');
          for(let i=0;i<5;i++)add(skeleton,'i','','w-sheet-row');
        }else{
          const icon=add(state,'span','','w-rank-state-icon');icon.innerHTML=TW.icons.info;
        }
        const message=offline?lang('Chưa kết nối được bảng xếp hạng.','Rankings are currently offline.'):
          loading?lang('Đang tải…','Loading…'):lang('Chưa có kỷ lục','No records yet');
        add(state,'p',message,'w-empty').setAttribute('role','status');
        if(offline)add(state,'button',lang('Thử lại','Retry'),'k-btn k-sec').onclick=load;
      }
      rows.forEach((r,i)=>{
        const row=add(list,'li','','w-place w-sheet-row');
        add(row,'b',String(i+1),'w-medal');
        add(row,'span',r.name);
        if(!secret)add(row,'strong',format(r.value));
      });
      mine.replaceChildren();
      // Public scores contain no player identifier. Show the actual local run separately.
      if(!legend && !secret){
        const value=scores(p)[tab];
        add(mine,'span',lang('Ván của bạn','Your run'));
        add(mine,'strong',format(value));
        const above=rows.filter(r=>r.value>=value);
        if(above.length){
          const gap=above[above.length-1].value-value+1;
          add(mine,'small',lang('Thêm ','Improve by ')+format(gap)+lang(' để vượt mốc hạng ',' to beat the score at #')+above.length);
        }
      }
      body.scrollTop=previousScroll;
    }
    for(const [id,title] of Object.entries(labels)){
      const button=buttons[id]=add(tabs,'button',title);
      if(id===mystery && discovered(p)){
        button.setAttribute('aria-label',mysteryLabel);
        button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="none"><path d="M3 12a9 8 0 0 1 18 0Z" fill="#68d5cd" stroke="#154745" stroke-width="1.4"/><path d="M7 12c-3 4 3 4 0 8m5-8c-3 4 3 5 0 10m5-10c-3 4 3 4 0 8" stroke="#4fb9b3" stroke-width="1.6" stroke-linecap="round"/></svg>';
      }
      button.onclick=()=>{tab=id;body.scrollTop=0;render();};
    }
    const help=add(wrap,'details','','w-rank-help');
    const summary=add(help,'summary',lang('Cách lên bảng','How to qualify'));
    add(summary,'span').innerHTML=TW.icons.chevron;
    add(help,'p',lang('Bắt đầu ván khi có mạng. Điểm tự lên bảng, tối đa 15 phút một lần và ngay khi hết ván hay câu được cá huyền thoại. Đổi tên trong menu ☰.','Start online. Scores are submitted automatically, at most every 15 minutes and right away at the end of a run or on a legendary catch. Rename yourself in the ☰ menu.'));
    async function refresh(){boards=await fetchScores();offline=false;render();}
    let entered=false;
    async function load(){
      offline=false;render();
      try{await refresh();}
      catch{offline=true;render();}
      if(!entered && boards && d.isConnected){entered=true;entry(form,p);}
    }
    refreshBoard=refresh;d.showModal();
    await load();
  }
  TW.rankings={isTest,begin,open,entry,rename,checkpoint,discovery,seconds,duration,get active(){return !!(dialog||editor?.open&&editor.matches?.(':modal'));}};
})();
