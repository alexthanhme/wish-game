// Mô phỏng: người chơi nhìn kim trên màn hình, bấm khi thấy kim ở giữa vùng xanh.
// Trễ hệ thống L ms (cảm ứng + hiển thị) + run tay ngẫu nhiên N(0, jit) ms.
const fs=require('fs');global.CV={logic:{}};
eval(fs.readFileSync(process.argv[2],'utf8'));
const R=CV.logic.reel;
function gauss(){return Math.sqrt(-2*Math.log(Math.random()||1e-9))*Math.cos(2*Math.PI*Math.random());}
const rar={common:'Thường',uncommon:'Khá',rare:'Hiếm'};
function run(rarity,rough,L,fps,jit,N=4000){
  let land=0,hitOk=0,hitTot=0,inZoneMs=[];
  for(let n=0;n<N;n++){
    const s=R.timing({id:'x',rarity},0,0,false,rough,Math.random,1,8);
    const dt=1/fps;let t=0,hist=[];let plan=null;let zIn=null;
    while(!s.done&&t<40){
      // lịch sử vị trí đã vẽ
      hist.push({t,p:s.position,lo:s.lo,hi:s.hi});
      const inz=s.position>=s.lo&&s.position<=s.hi;
      if(inz&&zIn===null)zIn=t; if(!inz&&zIn!==null){inZoneMs.push((t-zIn)*1000);zIn=null;}
      // người chơi thấy khung hình cũ nhất trước đó (hiển thị trễ ~ đã gộp vào L); quyết định bấm khi kim đã đi vào 50% vùng
      if(plan===null){const mid=(s.lo+s.hi)/2, q=(s.hi-s.lo)*.25;
        if(Math.abs(s.position-mid)<q) plan=t+(L+jit*gauss()+40)/1000 - 0.04; }
      t+=dt; R.advance(s,dt);
      if(plan!==null&&t>=plan){hitTot++;const before=s.hits;const r=s.retries;R.judge(s,false,process.env.LAGP?+process.env.LAGP:undefined);if(s.hits>before||s.done==='landed')hitOk++;plan=null;zIn=null;}
    }
    if(s.done==='landed')land++;
  }
  inZoneMs.sort((a,b)=>a-b);
  return {land:Math.round(100*land/N),hit:Math.round(100*hitOk/hitTot),zone:Math.round(inZoneMs[inZoneMs.length>>1]||0)};
}
console.log('Hạng | Trời | fps | trễ | tỉ lệ trúng mỗi lần bấm | tỉ lệ kéo được cá | kim ở trong vùng xanh (trung vị ms)');
for(const rarity of ['common','uncommon','rare'])for(const rough of [false,true])for(const fps of [60,30])for(const L of [0,50,100,150]){
  const r=run(rarity,rough,L,fps,35);
  console.log([rar[rarity],rough?'bão':'êm',fps,L,r.hit+'%',r.land+'%',r.zone].join(' | '));
}
