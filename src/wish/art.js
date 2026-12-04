(function(){
  const loaded=new Set(),tried=new Set(),queue=[];
  let busy=false;
  const url=id=>'assets/nha/'+id+'.webp';
  function queueArt(id,first=false){
    if(!id||tried.has(id))return;
    const i=queue.indexOf(id);if(i>=0)queue.splice(i,1);
    if(first)queue.unshift(id);else queue.push(id);
  }
  function tick(){
    if(busy||!queue.length||TW.awaitStart||document.hidden)return;
    const g=TW.game.state;
    if(!['sail','wait','home'].includes(g.state)||TW.seaEvents.busy())return;
    busy=true;
    (window.requestIdleCallback||((fn)=>setTimeout(fn,100)))(()=>{
      const id=queue.shift(),img=new Image();tried.add(id);
      img.onload=()=>{loaded.add(id);busy=false;for(const el of document.querySelectorAll('img[data-art]'))if(el.dataset.art===id)el.src=url(id);};
      img.onerror=()=>{busy=false;};img.src=url(id);
    });
  }
  function show(img,id,fallback){img.dataset.art=id;img.src=loaded.has(id)?url(id):fallback;queueArt(id,true);}
  for(const id of ['pose-don-ben','pose-tien-ong','pose-nau-com','pose-lo-lang','pose-cho-den-dau','pose-gian-doi','pose-ngoi-hien','pose-vui-qua','pose-thu-thai','pose-buon','jw-tram','jw-vong-ngoc','jw-ngoc-trai','jw-hoa-tai','dc-den-long','dc-xe-dap','dc-ao-dai','dc-may-hat'])queueArt(id);
  TW.art={show,tick,queue:queueArt};
  TW.brand=parent=>{const img=document.createElement('img');img.src=CV.i18n.lang()==='vi'?'assets/wish-logo.svg':'assets/wish-logo-en.svg';img.alt='Wish';img.className='w-logo';parent.appendChild(img);};
})();