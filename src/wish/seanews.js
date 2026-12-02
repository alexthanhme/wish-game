// News is delivered by a passing boat and remains in the journal.
(function(){
  const letters=[
    ['Nhã nhắn: “Cơm vừa chín, ông về ăn nhé.”','Nhã says, “Rice is ready. Come home for dinner.”'],
    ['Tí nhắn: “Con buộc lại dây neo ở bến rồi!”','Tí says, “I tied a new mooring line for you!”'],
    ['Nhã nhắn: “Đêm nay tôi để đèn ngoài hiên.”','Nhã says, “I’ll leave the porch lamp on tonight.”']
  ];
  let strip,left=0;
  function init(ui){
    strip=document.createElement('div');strip.className='w-shore-note';strip.setAttribute('role','status');strip.hidden=true;ui.appendChild(strip);
  }
  function update(dt){
    const h=TW.game.prog().family,g=TW.game.state;
    if(h.news?.open)h.news.open=null;
    if(h.atHome || g.menu || g.photo || g.panel || g.tutStep || !['wait','sail'].includes(g.state) || TW.seaEvents.busy() || TW.tornado.phase!=='off'){
      strip.hidden=true;return;
    }
    if(left>0){left-=dt;strip.hidden=left<=0;return;}
    const hour=Math.floor(h.seaHours/6);
    if(!hour || hour===h.newsSlot)return;
    h.newsSlot=hour;
    const log=h.shoreLog ||= [],id=(log.length?h.shoreSequence+1:0)%letters.length;
    h.shoreSequence=id;log.push({day:h.day,id});if(log.length>24)log.shift();
    strip.textContent=(CV.i18n.lang()==='en'?'Passing boat · ':'Ghe ngang · ')+letters[id][CV.i18n.lang()==='en'?1:0];
    strip.hidden=false;left=5;TW.game.persist();
  }
  TW.seaNews={init,update,letters};
})();
