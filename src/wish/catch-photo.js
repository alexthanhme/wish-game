(function(){
  let pending=false;
  // Ảnh lưu ghi kèm kiểu biến dị: "Cá vàng bạch tạng" / "Albino Goldfish".
  const MUT={albino:['bạch tạng','Albino'],giant:['khổng lồ','Giant'],iridescent:['ánh kim bảy màu','Iridescent'],rainbow:['ánh kim bảy màu','Iridescent'],glow:['dạ quang','Luminous']};
  function title(s){
    const name=CV.i18n.t(s.fish.name),m=s.mutant&&MUT[s.mutant];
    if(!m)return name;
    return CV.i18n.lang()==='en'?m[1]+' '+name:name+' '+m[0];
  }
  function request(){pending=true;}
  function capture(){
    if(!pending)return;pending=false;
    const s=TW.game.state.show;if(!s)return;
    const canvas=document.createElement('canvas'),src=TW.canvas;
    canvas.width=src.width;canvas.height=src.height;
    const ctx=canvas.getContext('2d');ctx.drawImage(src,0,0);
    const W=canvas.width,H=canvas.height;
    const gradient=ctx.createLinearGradient(0,H*.64,0,H);
    gradient.addColorStop(0,'transparent');gradient.addColorStop(1,'#082028');
    ctx.fillStyle=gradient;ctx.fillRect(0,H*.64,W,H*.36);ctx.fillStyle='#fff5d9';ctx.textAlign='center';
    ctx.font='600 '+Math.round(W*.065)+'px "Be Vietnam Pro",Georgia,serif';ctx.fillText(title(s),W/2,H*.84);
    ctx.font=Math.round(W*.036)+'px system-ui';ctx.fillText(s.weightKg.toFixed(2)+' kg · '+Math.round(s.lengthCm)+' cm',W/2,H*.89);
    ctx.fillText('wish.games.nine.vn',W/2,H*.955);
    const logo=document.querySelector('.w-card .w-logo');if(logo?.naturalWidth)ctx.drawImage(logo,W*.035,H*.025,W*.25,W*.109);
    canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob);const a=document.createElement('a');
      a.href=url;a.download='wish-'+s.fish.id+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),15000);},'image/png');
  }
  TW.catchPhoto={request,capture};
})();