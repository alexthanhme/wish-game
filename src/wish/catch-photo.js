(function(){
  // 05/12 (anh Thanh): nút "Khoe" mở bảng chia sẻ của điện thoại kèm ảnh cá; máy không hỗ trợ thì lưu ảnh như cũ.
  // Ảnh được chụp sẵn khi cá vừa hiện xong (canvas WebGL không giữ khung hình), nên lúc bấm "Khoe" chia sẻ được ngay
  // trong cùng lần chạm, đúng yêu cầu của Safari. Logo và địa chỉ trang chỉ có trong ảnh chia sẻ, không đè lên màn chơi.
  let pending=false, shot=null, shotFor=null, openedFor=null, openedAt=0;
  const logos={};
  function logo(){
    const lang=CV.i18n.lang();
    if(!logos[lang]){const img=new Image();img.src=lang==='vi'?'assets/wish-logo.svg':'assets/wish-logo-en.svg';logos[lang]=img;}
    return logos[lang];
  }
  // Ảnh lưu ghi kèm kiểu biến dị: "Cá vàng bạch tạng" / "Albino Goldfish".
  const MUT={albino:['bạch tạng','Albino'],giant:['khổng lồ','Giant'],iridescent:['ánh kim bảy màu','Iridescent'],rainbow:['ánh kim bảy màu','Iridescent'],glow:['dạ quang','Luminous']};
  function title(s){
    const name=CV.i18n.t(s.fish.name),m=s.mutant&&MUT[s.mutant];
    if(!m)return name;
    return CV.i18n.lang()==='en'?m[1]+' '+name:name+' '+m[0];
  }
  const sep=()=>CV.i18n.lang()==='vi'?',':'.';
  function size(s){
    const w=s.weightKg<1?Math.round(s.weightKg*1000)+' g':s.weightKg.toFixed(2).replace('.',sep())+' kg';
    const len=TW.game.catchLength?.(s.fish,s.weightKg,s.lengthCm)||s.lengthCm;
    return len?w+' · '+String(Math.round(len*10)/10).replace('.',sep())+' cm':w;
  }
  function save(file){
    const url=URL.createObjectURL(file);const a=document.createElement('a');
    a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),15000);
  }
  function deliver(file,s){
    const text=title(s)+' · '+size(s)+' · wish.games.nine.vn';
    if(navigator.canShare?.({files:[file]})){
      navigator.share({files:[file],title:'Wish',text}).catch(err=>{if(err?.name!=='AbortError')save(file);});
    }else save(file);
  }
  // Gọi khi bấm "Khoe".
  function request(){
    const s=TW.game.state.show;if(!s)return;
    if(shot&&shotFor===s){deliver(shot,s);return;}
    pending=true;
  }
  function render(s,then){
    const canvas=document.createElement('canvas'),src=TW.canvas;
    canvas.width=src.width;canvas.height=src.height;
    const ctx=canvas.getContext('2d');ctx.drawImage(src,0,0);
    const W=canvas.width,H=canvas.height;
    const gradient=ctx.createLinearGradient(0,H*.64,0,H);
    gradient.addColorStop(0,'transparent');gradient.addColorStop(1,'#0e1630');
    ctx.fillStyle=gradient;ctx.fillRect(0,H*.64,W,H*.36);ctx.fillStyle='#F4EFE6';ctx.textAlign='center';
    ctx.font='700 '+Math.round(W*.065)+'px "Be Vietnam Pro",system-ui,sans-serif';ctx.fillText(title(s),W/2,H*.84);
    ctx.font='500 '+Math.round(W*.036)+'px "Be Vietnam Pro",system-ui,sans-serif';ctx.fillText(size(s),W/2,H*.89);
    ctx.fillText('wish.games.nine.vn',W/2,H*.955);
    const img=logo();if(img.complete&&img.naturalWidth)ctx.drawImage(img,W*.035,H*.025,W*.25,W*.25*img.naturalHeight/img.naturalWidth);
    canvas.toBlob(blob=>{if(blob)then(new File([blob],'wish-'+s.fish.id+'.png',{type:'image/png'}));},'image/png');
  }
  // Gọi trong khung hình, ngay sau khi vẽ cá.
  function capture(){
    const G=TW.game.state,s=G.state==='show'?G.show:null;
    if(!s){shot=shotFor=openedFor=null;pending=false;return;}
    logo();
    if(openedFor!==s){openedFor=s;openedAt=performance.now();shot=null;shotFor=null;}
    // chụp sẵn khi cá đã vào khung và giãy xong
    const ready=performance.now()-openedAt>2300;
    if(!pending&&(shotFor===s||!ready))return;
    const wanted=pending;pending=false;shotFor=s;
    render(s,file=>{if(openedFor!==s)return;shot=file;if(wanted)deliver(file,s);});
  }
  TW.catchPhoto={request,capture};
})();
