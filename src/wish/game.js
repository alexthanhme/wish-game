// LÕI (Fable). Vòng chơi trên biển 3D, điều khiển một ngón và ống kính.
//
// Vòng trạng thái (giữ nguyên từ bản khung 2D):
//   sail (chèo) -> cast (phao bay) -> wait (chờ cá) -> fight (ghì dây, lõi reel.js) -> result
//   kéo được cá: result (nhấc cá lên) -> show (màn khoe cá) -> wish (chỉ khi là cá vàng) -> ...
// Quầng vàng: thỉnh thoảng một quầng sáng hiện trên mặt biển; thả câu vào đó thì gặp cá vàng.
// Một ngón tay:
//   cần trái   chèo thuyền về hướng kéo (đang thả câu thì thu dây rồi chèo)
//   nút phải   thả câu / câu tiếp
//   giữ, nhả   ghì dây, nhả dây khi cá đang giãy
// Bàn phím (máy tính): mũi tên hoặc WASD để chèo, phím cách thay cho ngón tay.
(function () {
  'use strict';
  const TW = window.TW, S = TW.state;
  const reel = CV.logic.reel, snd = CV.audio.bite;
  const CAST_DIST = 6.0;

  const G = { tutStep: 0, show: null, panel: false, wish: null, pending: null, inHalo: false, state: 'sail', t: 0, waitT: 0, fight: null, cast: null, dry: 0, caught: 0, lost: 0, msg: '', sub: '', last: null };
  const input = { mx: 0, mz: 0, anchored: false };
  const rig = { landed: null, grace: false, active: false, fighting: false, flight: 1, rx: 0, rz: 0, tension: 0, tell: null, pull: 0, shadow: { rx: 0, rz: 0, ang: 0, a: 0, len: 0.75, orbit: 0 } };
  const stick = { sx: 0, sy: 0 };
  let paddleSeconds = 0, splashDelay = 0;
  let tutorialReplay = TW.q.get('tut') === '1';
  const keys = {};
  const cam = { yaw: 0, fishK: 0, x: 0, y: 0, z: 0, init: false };

  function play(name, arg) {
    try { const a = TW.audio.raw && TW.audio.raw(); if (a && snd[name]) snd[name](a.ctx, a.ctx.currentTime, a.out, arg); } catch (e) { /* một tiếng lỗi thì bỏ qua tiếng đó */ }
  }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* máy không rung */ } }
  function go(state) { G.state = state; G.t = 0; }

  const tornado = TW.tornado = {phase:'off',x:0,z:0,dist01:1,t:0,dur:0};
  const preview=!!TW.sharkScene || TW.starJelly?.preview || ['tornado','event','goldglow'].some(key=>TW.q.has(key));
  let forceTornado = TW.q.has('tornado');
  function badDay(h) {
    if(h.forecastDay!==h.day){
      h.forecastDay=h.day;
      h.badDay=['storm','squall','rain'].includes(CV.logic.sky?.at(12,h.day).mood);
    }
    return h.badDay;
  }
  function spendSeaTime(hours) {
    const h=prog.family;
    while(hours>0 && !h.atHome){
      h.tripCapacity ??= badDay(h)?30.6:36;
      const capacity=h.tripCapacity;
      const step=Math.min(hours,24-h.hour,h.stamina*capacity);
      const before=h.seaHours, from=h.hour;
      h.seaHours+=step; h.hour+=step; hours-=step;
      h.stamina=Math.max(0,h.stamina-step/capacity);
      const late=Math.max(0,Math.floor(h.seaHours)-24)-Math.max(0,Math.floor(before)-24);
      if(from<21 && h.hour>=21) TW.home.affect(-2);
      if(late) TW.home.affect(-late);
      for(let hour=Math.floor(before)+1;hour<=Math.floor(h.seaHours);hour++){
        const risk=hour>=24?2.5:hour>=12?1.5:1;
        if(h.basket.length && !h.atHome && Math.random()<.04*risk){
          h.basket.pop();TW.emit('sea-warning');persist();
        }
      }
      if(h.hour>=24){h.hour=0;h.day++;TW.home.calendar(h.day-1);persist();}
      if(h.stamina<1e-8 && !h.atHome){
        h.stamina=0;h.basket.splice(Math.floor(h.basket.length/2));
        TW.home.enter(true);return;
      }
    }
  }
  function blocked(){return G.state === 'star-jelly' || G.menu || TW.seaEvents.busy() || ['warn','chase'].includes(tornado.phase);}
  function windWarning(){
    const audio=TW.audio?.raw?.();
    if(!audio)return;
    const {ctx,out}=audio, now=ctx.currentTime;
    const tone=ctx.createOscillator(), gain=ctx.createGain();
    tone.type='sine';tone.frequency.setValueAtTime(310,now);
    tone.frequency.exponentialRampToValueAtTime(720,now+2.1);
    gain.gain.setValueAtTime(.001,now);gain.gain.exponentialRampToValueAtTime(.075,now+1.5);
    gain.gain.exponentialRampToValueAtTime(.001,now+3.5);
    tone.connect(gain);gain.connect(out);tone.start();tone.stop(now+3.5);
    tone.onended=()=>{tone.disconnect();gain.disconnect();};
  }
  function race(dt) {
    const h=prog.family, b=TW.boat.rest, r=tornado;
    if(r.phase==='off'){
      if(!['sail','cast','wait'].includes(G.state) || G.panel || G.menu || TW.seaEvents.busy())return;
      if(!forceTornado && (G.tutStep || !badDay(h) || h.tornadoDay===h.day))return;
      h.tornadoDay=h.day;
      if(!forceTornado && Math.random()>=.2){persist();return;}
      forceTornado=false; reelIn(); TW.seaEvents.hide();
      Object.assign(r,{gust:false,phase:'warn',t:0,dur:5,dist01:.65,angle:cam.yaw+.45,weak:h.stamina<.2});
      h.race={...r};persist();windWarning();buzz(80);
    }
    r.t+=dt;
    if(r.phase==='warn' && r.t>=5){
      r.phase='chase';r.t=0;
      r.dur=Math.max(10,Math.min(24,12+Math.random()*8+(S.night||S.storm>.8?4:0)-(prog.boat==='thuyen-go'?4:0)));
    }
    if(r.phase==='chase'){
      if(!r.gust && r.t>=r.dur/2){r.gust=true;r.angle+=.85;buzz(60);}
      const away=-input.mx*Math.sin(r.angle)-input.mz*Math.cos(r.angle);
      r.dist01=Math.max(0,Math.min(1,r.dist01+(away*1.9-1)*dt/r.dur));
      if((r.dist01<=0 && r.t>=10) || r.t>=r.dur){
        const win=r.dist01>.15;
        r.phase=win?'win':'lose';r.t=0;r.dur=3;delete h.race;
        if(win){prog.escapedTornado=true;h.escapeReply=true;}
        else {if(!h.flags.temple)h.basket=[];h.stamina*=.5;if(CV.logic.save.seaLevel(prog)>=4 && !(h.boatLevel>=2))TW.home.capsize();}
        persist();
      }
    } else if((r.phase==='win'||r.phase==='lose') && r.t>3)r.phase='off';
    const distance=5+30*r.dist01+(r.phase==='warn'?25*(1-r.t/5):0);
    r.x=b.px+Math.sin(r.angle)*distance;r.z=b.pz+Math.cos(r.angle)*distance;
    r.arrow=(cam.yaw-r.angle+Math.PI)*180/Math.PI;
    if(r.phase==='warn'||r.phase==='chase')h.race={...r};
  }
  function castLine() {
    prog.rankSkipped=(prog.rankSkipped||0)+900;
    spendSeaTime(.25);
    if(prog.family.atHome)return;
    haloTick(0);
    persist();
    const b = TW.boat.rest; let h = b.heading, dist = CAST_DIST;
    // quầng vàng ở gần: ông lão tự nhắm vào quầng
    if (halo.on) { const dx = halo.x - b.px, dz = halo.z - b.pz, d = Math.hypot(dx, dz); if (d < 10.5) { h = Math.atan2(dx, dz); dist = Math.max(2.6, Math.min(8, d)); } }
    rig.rx = b.px + Math.sin(h) * dist; rig.rz = b.pz + Math.cos(h) * dist;
    const school = prog.family.encounters?.shoal;
    G.atSchool = !!school && school.day===prog.family.day && Math.hypot(b.px-school.x,b.pz-school.z)<10;
    G.inHalo = halo.on && Math.hypot(rig.rx - halo.x, rig.rz - halo.z) < 3;
    rig.active = true; rig.fighting = false; rig.landed = null; rig.grace = false; rig.flight = 0; rig.tension = 0; rig.tell = null; rig.pull = 0; rig.shadow.a = 0;
    G.msg = ''; G.sub = '';
    if (G.tutStep) G.tutStep = 3;
    go('cast');
  }
  function reelIn() { rig.active = false; rig.fighting = false; rig.landed = null; rig.shadow.a = 0; G.fight = null; go('sail'); }
  // 05/12 (anh Thanh): bỏ mục chỉnh độ trễ trong Cài đặt; bù trễ cố định 70 ms, không đọc mức đã lưu cũ.
  const LAG_MS = 70;
  function tap(ev) {
    if (blocked() || prog.family.atHome) return;
    if (G.state === 'sail') castLine();
    else if (G.state === 'wait' && rig.tell === 'bob') {
      reelIn(); rig.tell = null; G.lost++; G.msg = 'Cá chưa cắn!'; go('result');
    }
    else if ((G.state === 'wait' || G.state === 'cast') && !G.tutStep) reelIn();
    else if (G.state === 'fight') {
      // trễ = mức cố định + thời gian sự kiện chạm chờ trong hàng đợi trình duyệt
      const queued = ev && ev.timeStamp ? Math.max(0, Math.min(100, performance.now() - ev.timeStamp)) : 0;
      reel.judge(G.fight, false, (LAG_MS + queued) / 1000);
    }
    else if (G.state === 'result' && !rig.landed && G.t > 0.5) castLine();
    else if (G.state === 'show' && G.t > 0.9) closeShow();
  }

  // ---- màn khoe cá
  function catchLength(fish, kg, cm) {
    if (Number.isFinite(cm) && cm > 0) return cm;
    const estimate = fish.lengthAtKg?.(kg);
    if (Number.isFinite(estimate) && estimate > 0) return estimate;
    const [lo, hi] = fish.weightKg, [short, long] = fish.lengthCm;
    const ratio = Number.isFinite(kg) && hi > lo ? TW.saturate((kg - lo) / (hi - lo)) : .5;
    return TW.lerp(short, long, ratio);
  }
  function openShow(info) {
    info.lengthCm = catchLength(info.fish, info.weightKg, info.lengthCm);
    const tier = info.tier ?? info.fish.rarity;
    G.show = info; go('show');
    TW.safe('show.open', () => TW.show.open(info.fish.id, tier, info.lengthCm, info.mutant || info.fish.mutant));
    play('showcase', tier); if (info.record) setTimeout(() => play('newRecord'), 900);
  }
  function closeShow() {
    const info = G.show; G.show = null; TW.show.close();
    if (info && info.view) { reelIn(); G.panel = true; TW.emit('panel', true); return; }
    const next = info && info.fish.id === 'ca-vang' && prog ? homeWish(prog.wishes) : null;
    if (next) { reelIn(); G.wish = next; go('wish'); return; }
    reelIn();
  }
  // Mở lại một loài đã có trong sổ cá (con nặng nhất).
  function view(id) {
    const fish = CV.data.fish.find((f) => f.id === id), e = prog && (prog.journal[prog.packId] || {})[id];
    if (!fish || !e || (G.state !== 'sail' && G.state !== 'result')) return;
    G.panel = false; TW.emit('panel', false);
    openShow({ fish, mutant:e.bestMutant, weightKg: e.bestKg, lengthCm:e.bestCm, count: e.count, view: true });
  }
  // ---- điều ước của cá vàng
  function canWishFamily() { return prog.goldenCaught >= 2 && CV.logic.save.seaLevel(prog) > 0; }
  function fatalWish() { return prog.wishes >= 3 && CV.logic.save.seaLevel(prog) >= 3; }
  function homeWish(n){
    const items=[
      ['Nhà gạch','Mái chắc, tường vững.'],['Chuỗi ngọc trai','Nhã nhận chuỗi ngọc trai.'],['Nhà ngói','Có nhà ngói ngay hôm nay.'],['Làm bà lớn','Cả vùng gọi Nhã là bà lớn.'],['Cá vàng hầu Nhã','Điều ước cuối cùng.']
    ];
    const [name,reward]=items[Math.min(n,4)];
    return {name,reward,cost:fatalWish()?'Biển đã quá dữ. Nhận điều này, sóng sẽ cuốn ông đi.':n>=4?'Mất hết, về lại chòi lá.':'Biển dữ thêm một bậc.'};
  }
  function answerWish(yes) {
    if (G.state !== 'wish') return;
    if (yes === 'calm') {
      if (!canWishFamily()) return;
      prog.calm++;
      prog.lastWish = 'Xin biển yên';
      TW.home.affect(8);
    } else if (yes && prog) {
      const fatal = fatalWish();
      const h=prog.family;prog.lastWish=G.wish.name;prog.wishes++;
      if(fatal){TW.home.finish('mat-bong');persist();return;}
      if(prog.wishes===1)h.house=Math.max(2,h.house);
      if(prog.wishes===2){(h.jewels||={})['ngoc-trai']=true;h.giftScene='ngoc-trai';}
      if(prog.wishes===3)h.house=3;
      if(prog.wishes>=5){TW.home.finish('choi-la');persist();return;}
    }
    if (yes) {
      delete prog.family.forecastDay;
      persist();
      play('wishGrant');buzz([60,40,200]);
      TW.emit('wish',{wishes:CV.logic.save.seaLevel(prog),wish:G.wish,calm:yes==='calm'});
    }
    G.wish = null; go('sail');
  }
  // ---- mua bậc cần, bậc dây bằng xu
  const COST = { rod: 60, line: 40 };
  function price(k) { return prog && prog[k] < 5 ? COST[k] * (prog[k] + 1) : 0; }
  function buy(k) {
    const c = price(k); if (!c || prog.coins < c) return false;
    TW.analytics?.choice(prog,2);
    prog.coins -= c; prog[k]++; persist(); play('landed'); return true;
  }
  function pack() { return CV.data.packs[(prog && prog.packId) || 'vinh-nha'] || CV.data.packs['vinh-nha']; }

  // ---- quầng vàng
  const halo = { on: false, x: 0, z: 0, t: 0, left: 0, debugDelay: 1.5, k: 0, emitT: 0 };
  TW.goldGlow={on:false,x:0,z:0,strength:0};
  function bearing(){return cam.init ? cam.yaw : TW.boat.rest.heading || 0;}
  function lightGold(a){
    const d=14+2*Math.random();
    const b=TW.boat.rest;
    Object.assign(halo,{on:true,x:b.px+Math.sin(a)*d,z:b.pz+Math.cos(a)*d,t:0,left:haloEvent().durationSeconds,emitT:0});
    Object.assign(TW.goldGlow,{on:true,x:halo.x,z:halo.z,strength:1});
  }
  let dbgShow = TW.q.get('show');
  function haloEvent() { return (pack().events || []).find((e) => e.id === 'quang-vang') || { minMinutes: 30, maxMinutes: 40, durationSeconds: 28 }; }
  function haloTick(dt) {
    const b = TW.boat.rest, h = prog.family;
    const debug = TW.q.has('goldglow') || TW.q.get('halo') === '1';
    if (!debug && h.haloPlanDay !== h.day) {
      if (halo.on) haloEnd();
      CV.logic.planHalo(prog);
      persist();
    }
    halo.k = TW.damp(halo.k, halo.on ? 1 : 0, 2.5, dt);
    if (!halo.on) {
      if (debug) {
        halo.debugDelay -= dt;
        if (!TW.q.has('goldglow') && halo.debugDelay > 0) return;
        halo.debugDelay = 1.5;
      } else {
        if (!['sail','result'].includes(G.state) || rig.landed || !CV.logic.claimHalo(h)) return;
        persist();
      }
      lightGold(bearing() + (Math.random() - .5) * .3);
      play('goldenHalo'); buzz([40, 60, 40]);
    } else {
      halo.t += dt;
      const hooked = G.inHalo && (G.state === 'wait' || G.state === 'cast' || G.state === 'fight');
      if (!hooked) halo.left -= dt;
      halo.emitT -= dt;
      const prox = TW.saturate(1 - Math.hypot(halo.x - b.px, halo.z - b.pz) / 14);
      if (halo.left <= 0) { halo.on = false; TW.goldGlow.on=false; TW.goldGlow.strength=0; TW.emit('halo', { active: false, proximity: 0 }); }
      else if (halo.emitT <= 0) { halo.emitT = 0.5; TW.emit('halo', { active: true, proximity: prox }); }
    }
  }
  function haloEnd() { if (halo.on) { halo.on = false; TW.goldGlow.on=false; TW.goldGlow.strength=0; TW.emit('halo', { active: false, proximity: 0 }); } G.inHalo = false; }

  // Sổ cá (save.js của Sol): số cá đã kéo lên quyết định mức nương tay cho người mới.
  let prog = null;
  function loadProg() { try { prog = preview ? CV.logic.save.fresh() : CV.logic.save.load(); } catch (e) { prog = CV.logic.save.fresh(); } G.dry = prog.dryStreak || 0; }
  // 6 con đầu: dễ hẳn rồi bớt dần; lời nhắc GIỮ / NHẢ cũng mờ dần từ con thứ tư. ?ease= để thử.
  function easeNow() { if (TW.q.has('ease')) return TW.qf('ease', 0); return G.tutStep === 3 ? 0.25 : 0; }
  function record(cast,perfect) {
    if (!prog) return;
    try {
      const j = prog.journal[prog.packId] || (prog.journal[prog.packId] = {});
      const e = j[cast.fish.id] || (j[cast.fish.id] = { count: 0, bestKg: 0 });
      e.count++;prog.runCatches=(prog.runCatches||0)+1;
      const grams=Math.round(cast.weightKg*1000);
      if(grams>(prog.runGrams||0)){
        prog.runGrams=grams;prog.rankFish=cast.fish.id;prog.rankMutant=cast.mutant||cast.fish.mutant||null;
        prog.rankPerfect=!!perfect;
      }
      const mutant=cast.mutant || cast.fish.mutant;
      if(mutant){e.variants ||= {}; e.variants[mutant]=(e.variants[mutant]||0)+1;}
      if(cast.weightKg>e.bestKg){e.bestKg=cast.weightKg;e.bestCm=cast.lengthCm;e.bestMutant=mutant||null;}
    } catch (e) { /* sổ hỏng thì bỏ qua lượt ghi này */ }
  }
  function persist() { if (!prog || preview) return; try { prog.dryStreak = G.dry; CV.logic.save.save(prog); } catch (e) { /* máy không cho lưu */ } }

  function fishTable() {
    const want = TW.q.get('fish');   // ?fish=ca-nuc: chỉ để thử một loài
    return want ? CV.data.fish.filter((f) => f.id === want) : CV.logic.zones.fishTable(prog);
  }

  function update(dt) {
    if (TW.awaitStart || TW.sharkScene || G.photo || prog.family.atHome) return;
    if (G.state === 'star-jelly') {
      if (!TW.starJelly.advance(dt)) {
        const pending = G.pending;
        G.pending = null;
        if (pending) openShow(pending);
        else reelIn();
      }
      return;
    }
    if (G.state === 'sail' && TW.starJelly.takePreview()) { startStarJelly(); return; }
    const h = prog.family;
    const before = h.hour;
    const reading = G.panel || G.state === 'show' || G.state === 'wish';
    S.night=S.hour>=19.5 || S.hour<5;
    if(G.menu){input.mx=input.mz=0;return;}
    if(!reading && tornado.phase==='off') TW.seaEvents.tick(h,G,dt,bearing(),persist);
    if(TW.seaEvents.busy()){input.mx=input.mz=0;return;}
    const elapsed=(reading||G.tutStep) ? 0 : dt*CV.logic.clock.now().speed/3600;
    spendSeaTime(elapsed);
    if(h.atHome)return;
    if(Math.floor(before*6)!==Math.floor(h.hour*6))persist();
    G.t+=dt;if(!reading)haloTick(dt);
    // ?show=ca-bop: mở thẳng màn khoe cá của một loài, để chỉnh hình và chụp ảnh
    if (dbgShow && S.time > 0.3 && G.state === 'sail') { const f = CV.data.fish.find((x) => x.id === dbgShow) || (CV.data.previewFish || []).find((x) => x.id === dbgShow); dbgShow = null; if (f) openShow({ fish: f, mutant: TW.q.get('mutant') || null, weightKg: (f.weightKg[0] + f.weightKg[1]) / 2, lengthCm: 0, isNew: true, coins: Math.round(f.sellPrice || 0), view: false }); }
    // ---- hướng chèo, tính theo hướng ống kính
    let sx = stick.sx, sy = stick.sy;
    if (keys.ArrowLeft || keys.KeyA) sx -= 1; if (keys.ArrowRight || keys.KeyD) sx += 1;
    if (keys.ArrowUp || keys.KeyW) sy += 1; if (keys.ArrowDown || keys.KeyS) sy -= 1;
    const sl = Math.hypot(sx, sy); if (sl > 1) { sx /= sl; sy /= sl; }
    const paddling = sl > 0.08 && (G.tutStep !== 3 || tornado.phase==='chase') && G.state !== 'fight' && G.state !== 'show' && G.state !== 'wish' && !G.panel && !(G.state === 'result' && rig.landed);
    if (paddling && G.tutStep === 1) {
      paddleSeconds += dt;
      if (paddleSeconds >= 1.2) G.tutStep = 2;
    }
    if (paddling && G.state !== 'sail') reelIn();
    const fy = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
    input.mx = paddling ? fy * sy - fz * sx : 0;
    input.mz = paddling ? fz * sy + fy * sx : 0;
    input.anchored = G.state !== 'sail';

    if(!reading)race(dt);
    if(h.atHome || tornado.phase==='warn' || tornado.phase==='chase')return;
    const sd = rig.shadow;
    if (G.state === 'cast') {
      rig.flight = Math.min(1, G.t / 0.7);
      if (rig.flight >= 1) {
        G.waitT = G.tutStep === 3 ? 1.4 : (1.6 + Math.random() * 3.0) * (prog.family.seaHours>=12 ? 1.5 : 1);
        G.waitT /= Math.max(1,reel.comfort(h.day,h.stamina));
        if (G.atSchool) G.waitT *= .45;
        if (!G.tutStep && TW.seaEvents.useBoost(h,'bite')) G.waitT = Math.min(G.waitT, 0.7 + Math.random() * 0.6);
        const nibbles = G.tutStep ? 0 : Math.floor(Math.random() * 3);
        G.nibbles = Array.from({length: nibbles}, (_, i) => G.waitT * (i + .45 + .2 * Math.random()) / (nibbles + .35));
        sd.orbit = Math.random() * 6.283; go('wait');
        if (TW.fx && TW.fx.emit) TW.safe('fx.splash', () => TW.fx.emit('spray', TW.boat.bobber.wx, TW.boat.bobber.wy + 0.05, TW.boat.bobber.wz));
      }
    } else if (G.state === 'wait') {
      // bóng cá lượn lại gần phao trong giây cuối
      const left = G.waitT - G.t, near = TW.saturate(1 - left / 1.4);
      rig.tell = G.nibbles.some(t => G.t >= t && G.t < t + .22) ? 'bob' : null;
      const r = 2.6 - 2.1 * near;
      sd.orbit += dt * 0.9;
      sd.rx = rig.rx + Math.cos(sd.orbit) * r; sd.rz = rig.rz + Math.sin(sd.orbit) * r;
      sd.ang = Math.atan2(-Math.sin(sd.orbit), Math.cos(sd.orbit)) + Math.PI / 2 - near * 0.9;
      sd.a = 0.5 * near;
      if (left <= 0) {
        const mood = TW.weather && TW.weather.mood;
        G.cast = CV.logic.roll({ rod: prog.rod, zone: CV.logic.zones.current(prog), blackDry: h.blackDry||0 /* 04/12: bỏ bảo hiểm Hắc Ngư khi Nhã ốm */, rareRule:{bonus:((h.baitActive||h.nightLamp&&S.night)?.04:0)+(TW.seaEvents.useBoost(h,'rare')?.12:0)}, afterDolphins:CV.logic.afterDolphins(h), hour:S.hour, night:S.night, dryStreak: G.dry, rand: Math.random, fishTable: fishTable(), weather: mood || undefined, inHalo: !!G.inHalo });
        { const owe=h.legendOwed&&CV.data.fish.find(x=>x.id===h.legendOwed); if(owe&&!G.tutStep&&G.cast.fish.rarity!=='golden'&&CV.logic.zones.current(prog)>=1&&(h.day>=19||Math.random()<.1)) G.cast=CV.logic.roll({ rod: prog.rod, hour:S.hour, night:S.night, dryStreak:G.dry, rand:Math.random, fishTable:[owe], weather: mood || undefined, inHalo:false }); }
        G.dry = G.cast.dryStreak;
        // Chống xui Hắc Ngư: chỉ đếm lần cắn trong đêm bão/giông ở Khơi xa, Vực Sâu.
        if (G.cast.blackChance) h.blackDry = G.cast.fish.id === 'hac-ngu' ? 0 : (h.blackDry || 0) + 1;
        // Bão/giông: cá mập rình cá hiếm đang kéo (bão 12%, giông 18%), báo trước bằng vây quanh dây.
        { const md = mood && mood.id; G.cast.sharkBite = G.cast.tier === 'rare' && !G.tutStep && Math.random() < (md === 'squall' ? .18 : md === 'storm' ? .12 : 0); }
        if (G.cast.fish.id === 'ca-vang' && G.inHalo) haloEnd();
        { const fam = prog.family; if (fam.bitesDay !== fam.day) { fam.bitesDay = fam.day; fam.bites = 0; } fam.bites++; tally(fam.day,'b'); }
        G.fight = reel.timing({id:G.cast.fish.id, rarity:G.cast.tier}, prog.rod, prog.line, G.tutStep === 3, ['squall','storm'].includes(mood?.id), Math.random, reel.comfort(h.day,h.stamina), h.day, CV.logic.zones.current(prog), prog.goldenCaught);
        TW.cleanHUD.reelHint(G.fight.style, h);
        if (G.cast.sharkBite) buzz(80);
        if (TW.fx && TW.fx.emit) TW.safe('fx.splash', () => {
          const bx = TW.boat.bobber.wx, by = TW.boat.bobber.wy + 0.05, bz = TW.boat.bobber.wz;
          TW.fx.emit('splash', bx, by, bz, { n: 14, up: 2.4, spread: 1.5 });
          TW.fx.emit('spray', bx, by, bz, { n: 12, up: 1.8, spread: 1.4 });
        });
        if(h.seaHours>=24) G.fight.weather*=1.2;
        if (!G.tutStep) { G.fight.boostWide = TW.seaEvents.useBoost(h,'wide'); if (TW.seaEvents.useBoost(h,'slow')) G.fight.lineSpeed *= .72; }
        rig.grace = true; rig.fighting = true; rig.fishId = G.cast.fish.id; sd.len = 0.45 + Math.min(0.95, G.cast.weightKg * 0.32);
        splashDelay = .25;
        if (G.tutStep) G.tutStep = 4;
        go('fight'); play('bite', G.cast.tier); buzz([90, 60, 140]); persist();
      }
    } else if (G.state === 'fight') {
      const f = G.fight;
      rig.grace = G.t < .32;
      if(f.black)rig.tell=f.warning>0?'line':null;
      if(f.legend&&!(f.black&&f.warning>0))rig.tell=f.thrashTell>0?'line':null;
      reel.bless(f,!!f.boostWide);
      reel.advance(f, dt);
      rig.pull = .35 + .4 * Math.sin(f.position * Math.PI);
      rig.tension = rig.pull;
      // cá lượn quanh phao, giãy mạnh thì lượn rộng và nhanh
      sd.orbit += dt * (1.2 + 4.5 * rig.pull);
      const r = 0.45 + 0.75 * rig.pull;
      sd.rx = rig.rx + Math.cos(sd.orbit) * r; sd.rz = rig.rz + Math.sin(sd.orbit) * r;
      sd.ang = Math.atan2(-Math.sin(sd.orbit), Math.cos(sd.orbit)) + Math.PI / 2;
      sd.a = 0.6;
      splashDelay -= dt;
      if (!f.done && rig.pull > .65 && splashDelay <= 0 && TW.fx?.emit) {
        splashDelay = .25;
        const { wx, wy, wz } = TW.boat.bobber;
        TW.fx.emit('splash', wx, wy, wz, { n: 5, up: 1.5, spread: 1 });
        TW.fx.emit('spray', wx, wy, wz, { n: 4, up: 1, spread: .8 });
      }
      if (f.done) {
        if (f.done === 'landed' && G.cast.sharkBite) f.done = 'shark';
        const discoverJelly = !preview && f.done === 'landed' && !G.tutStep &&
          !G.inHalo && !f.legend && G.cast.fish.rarity !== 'golden' &&
          TW.starJelly.shouldAppear(prog);
        if (G.tutStep) finishTutorial();
        rig.fighting = false; rig.tell = null; rig.tension = 0; rig.pull = 0; rig.grace = false; sd.a = 0;
        if (f.done === 'landed' && f.perfect) {
          G.cast.weightKg *= 1.2;
          G.cast.lengthCm = 0;
        }
        const {fish, tier} = G.cast;
        let cmVal = catchLength(fish, G.cast.weightKg, G.cast.lengthCm);
        if(f.done==='landed' && ['hac-ngu','ca-kiem-anh-kim'].includes(fish.id)){
          const [min,max]=fish.lengthCm;
          cmVal=TW.clamp(Math.round(cmVal*(.95+.1*Math.random())),min,max);
        }
        G.cast.lengthCm=cmVal;
        rig.landed = f.done === 'landed' ? { len: sd.len, lengthCm: cmVal, rarity: tier, golden: fish.id === 'ca-vang', t: 0, id: fish.id } : null;
        G.last = { result: f.done, fish, weightKg: G.cast.weightKg };
        if (f.done === 'landed') {
          const old = prog && (prog.journal[prog.packId] || {})[fish.id], golden = fish.id === 'ca-vang';
          const mutant=G.cast.mutant||fish.mutant, mult=G.cast.mult||fish.mult||1;
          const coins = golden ? 0 : Math.max(1, Math.round((fish.sellPrice || 1) * mult * (f.perfect ? 1.5 : 1)));
          G.pending = { fish, tier, mutant, perfect: f.perfect, weightKg: G.cast.weightKg, lengthCm: cmVal, isNew: !old, record: !!old && G.cast.weightKg > old.bestKg, coins: coins * TW.seaEvents.price(h) };
          // Hiệu ứng cá phá mặt nước vọt lên: cột nước, bọt trắng loang rộng, giọt văng & đốm sáng cho cá hiếm/cá vàng
          if (!discoverJelly) TW.safe('fx.breach', () => {
            const bx = TW.boat.bobber.wx, by = TW.boat.bobber.wy + 0.06, bz = TW.boat.bobber.wz;
            const szK = TW.clamp((cmVal - 10) / 95, 0.15, 1.15);
            if (TW.fx && TW.fx.emit) {
              TW.fx.emit('splash', bx, by, bz, { n: Math.round(28 + szK * 38), up: 3.1 + szK * 2.5, spread: 2.1 + szK * 1.4, size: 1.15 });
              TW.fx.emit('spray', bx, by + 0.08, bz, { n: Math.round(24 + szK * 30), up: 2.2 + szK * 1.8, spread: 2.5, size: 1.05 });
              if (tier === 'rare' || tier === 'golden') {
                TW.fx.emit('sparkle', bx, by + 0.25, bz, { n: golden ? 42 : 24, up: 2.5, spread: 2.3 });
              }
            }
            if (TW.ocean && TW.ocean.addWake) TW.ocean.addWake(bx, bz, 1.0, 1.5 + szK * 1.2);
          });
          G.caught++;
          if (!discoverJelly) { play('fishThrash', G.cast.weightKg); setTimeout(() => play('landed'), 160); buzz(50); }
          record(G.cast,f.perfect); if (golden) { prog.goldenCaught++; h.goldCatchDay = h.day; h.haloDay = h.day; } if (prog && !golden) {const zn=CV.logic.zones.current(prog);prog.family.basket.push((mutant ? [fish.id,f.perfect?"gold":"",mutant,mult].join(":") : fish.id+(f.perfect?":gold":""))+(zn>0?':z'+zn:''));}
          if (discoverJelly) {
            prog.starJellySeen = true;
            TW.rankings.discovery(prog);
          }
          persist();
          G.msg = ''; if (G.inHalo) haloEnd();
        } else if (f.done === 'snapped') { G.lost++; play('snap'); buzz(200); G.msg = 'Đứt dây'; }
        else if (f.done === 'shark') { G.lost++; play('snap'); buzz(200); G.msg = CV.i18n.lang() === 'en' ? 'A shark snatched it off the hook!' : 'Cá mập đớp mất con cá!'; }
        else { G.lost++; G.msg = f.feedback || 'Cá sổng'; }
        if (prog) { tally(prog.family.day, f.done==='landed'?'l':'m'); if(['hac-ngu','ca-kiem-anh-kim'].includes(fish.id)) prog.family.legendOwed = f.done==='landed' ? null : fish.id; }
        if (f.done !== 'landed' && fish.rarity === 'golden') {
          const {wx:x,wz:z}=TW.boat.bobber;
          rig.escape={id:fish.id,x,z,t:0,len:TW.clamp(cmVal/65,1,2.6)};
        }
        if (G.inHalo) haloEnd();
        TW.emit('catch', G.last);
        if (discoverJelly) startStarJelly();
        else go('result');
      }
    } else if (G.state === 'result') {
      if (rig.landed) { rig.landed.t += dt; if (G.t > 1.0 && G.pending) { const p = G.pending; G.pending = null; openShow(p); } }
      else if (G.t > 6) reelIn();
    } else if (G.state === 'show') {
      if (rig.landed) rig.landed.t += dt;
    }
  }

  function startStarJelly() {
    reelIn();
    stick.sx = stick.sy = input.mx = input.mz = 0;
    input.anchored = true;
    TW.starJelly.start();
    go('star-jelly');
  }

  // Ống kính: lúc chèo nhìn từ sau lưng, lúc câu nhìn 3/4 từ trên xuống để thấy cả thuyền lẫn phao.
  function camera(dt) {
    if (TW.sharkScene) { TW.sharkScene.camera(); return; }
    const b = S.boat, c = S.cam;
    if (!cam.init) { cam.init = true; cam.yaw = b.heading; cam.x = b.x; cam.y = b.y; cam.z = b.z; }
    const cinematic = TW.starJelly.active();
    const fishing = G.state !== 'sail' && !cinematic;
    cam.fishK = TW.damp(cam.fishK, fishing ? 1 : 0, 2.4, dt);
    if (!fishing) cam.yaw += TW.wrapAngle(b.heading - cam.yaw) * (1 - Math.exp(-dt * 1.3));
    cam.x = TW.damp(cam.x, b.x, 5, dt); cam.z = TW.damp(cam.z, b.z, 5, dt); cam.y = TW.damp(cam.y, b.y, 1.5, dt);
    const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw), k = cam.fishK, e = k * k * (3 - 2 * k);
    const portrait = TW.env.sceneH > TW.env.sceneW;
    const back = TW.lerp(portrait ? 8.2 : 7.0, portrait ? 6.4 : 6.0, e), up = TW.lerp(3.4, portrait ? 6.0 : 5.6, e), ahead = TW.lerp(2.6, 3.0, e), ty = TW.lerp(0.9, 0.1, e);
    // Leave room for the blade on the left in portrait, without changing the steering bearing.
    const paddleRoom = cam.paddleRoom = TW.damp(cam.paddleRoom || 0, portrait && !TW.awaitStart ? .76 * (1 - e) : 0, 4.8, dt);
    const viewX = cam.x + fz * paddleRoom, viewZ = cam.z - fx * paddleRoom;
    // lúc câu, ống kính lệch sang trái để thấy ông lão nghiêng người và cần tre chĩa ra mạn
    const yv = cam.yaw - 0.5 * e, bx = Math.sin(yv), bz = Math.cos(yv);
    let py = cam.y + up;
    const eyeX = viewX - bx * back, eyeZ = viewZ - bz * back;
    const sea = TW.env.seaHeight(eyeX, eyeZ);
    if (py < sea + 1.2) py = sea + 1.2;
    // 05/12: sóng dựng giữa ống kính và thúng thì ống kính tự nâng, luôn thấy trọn thúng
    { let need = py; const hy = b.y + 0.05;
      for (const f of [0.3, 0.55, 0.8]) {
        const s2 = TW.env.seaHeight(eyeX * (1 - f) + b.x * f, eyeZ * (1 - f) + b.z * f);
        need = Math.max(need, (s2 + 0.38 - hy * f) / (1 - f));
      }
      cam.lift = TW.damp(cam.lift || 0, Math.min(6, need - py), need - py > (cam.lift || 0) ? 7 : 1.6, dt); py += cam.lift; }
    c.pos[0] = eyeX; c.pos[1] = py; c.pos[2] = eyeZ;
    if(tornado.phase==='chase')c.pos[0]+=.12*(1-tornado.dist01)*Math.sin(S.time*43);
    c.target[0] = viewX + fx * ahead; c.target[1] = cam.y + ty; c.target[2] = viewZ + fz * ahead;
    c.fov = portrait ? 60 : 48; c.near = 0.25;
    if (cinematic) TW.starJelly.camera(c, cam.yaw, b);
  }

  function init() {
    S.phase = 'sailing'; loadProg(); TW.rankings.begin(prog);
    if(prog.family.race)Object.assign(tornado,prog.family.race);
    prog.lang = CV.i18n.lang();
    persist();
    CV.i18n.onChange(lang => { prog.lang = lang; persist(); });
    if (prog.family.atHome) go('home');
    G.tutStep = !/probe/i.test(location.hash) && prog && (tutorialReplay || !prog.tutorialSeen) ? 1 : 0;
    const root = document.getElementById('tw-root');
    // Chỉ màn ngắm cá nhận cử chỉ trực tiếp trên mặt biển.
    let drag = null;
    root.addEventListener('pointerdown', ev => {
      // 04/12: khi đang kéo cá, chạm đâu trên mặt biển cũng tính là giật.
      if (G.state === 'fight' && ev.target === TW.canvas && ev.button === 0) { actionDown(ev); return; }
      if (G.state !== 'show' || ev.target !== TW.canvas || drag) return;
      root.setPointerCapture(ev.pointerId);
      drag = { id: ev.pointerId, start: ev.clientX, x: ev.clientX, moved: false };
    });
    root.addEventListener('pointermove', ev => {
      if (drag?.id !== ev.pointerId) return;
      if (Math.abs(ev.clientX - drag.start) > 6) drag.moved = true;
      TW.show.drag(ev.clientX - drag.x);
      drag.x = ev.clientX;
    });
    root.addEventListener('pointerup', ev => {
      if (drag?.id !== ev.pointerId) return;
      const quick = !drag.moved;
      drag = null;
      if (quick) tap();
    });
    root.addEventListener('lostpointercapture', ev => { if (drag?.id === ev.pointerId) drag = null; });
    root.addEventListener('contextmenu', (ev) => ev.preventDefault());
    window.addEventListener('keydown', (ev) => {
      if (TW.awaitStart)return;
      if (ev.target.closest?.('button,[role=button]') && ev.code === 'Space') return;
      keys[ev.code] = true;
      if (G.panel) return;
      if (ev.code === 'Space' && !ev.repeat) { ev.preventDefault(); actionDown(ev); }
    });
    window.addEventListener('keyup', (ev) => { keys[ev.code] = false; if (ev.code === 'Space') actionUp(); });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; drag = null; stick.sx = stick.sy = 0; });
  }

  function setStick(sx, sy, active) {
    stick.sx = active ? TW.clamp(sx, -1, 1) : 0;
    stick.sy = active ? TW.clamp(sy, -1, 1) : 0;
  }
  function actionDown(ev) {
    if (G.photo || G.panel) return;
    tap(ev);
  }
  function actionUp() {}
  function finishTutorial() {
    if (G.tutStep) { G.loveTip = true; G.loveTipAt = 0; }
    G.tutStep = 0;
    tutorialReplay = false;
    if (prog && !prog.tutorialSeen) {
      prog.tutorialSeen = true;
      persist();
    }
  }

  // 03/12: bộ đếm ngầm để chỉnh độ khó (cắn câu, trượt, lên cá, xu trước bữa tối), lưu trên máy
  function tally(day,key,n=1){try{const k='wish.tally',d=JSON.parse(localStorage.getItem(k)||'{}');const run=d.run||(d.run=Date.now());const r=(d[day]||(d[day]={b:0,m:0,l:0,c:null}));if(key==='c')r.c=n;else r[key]+=n;localStorage.setItem(k,JSON.stringify(d));}catch(e){}}
  function tallyReset(){try{const k='wish.tally',d=JSON.parse(localStorage.getItem(k)||'{}');const old=JSON.parse(localStorage.getItem('wish.tally.old')||'[]');if(d.run){old.unshift(d);localStorage.setItem('wish.tally.old',JSON.stringify(old.slice(0,5)));}localStorage.setItem(k,'{}');}catch(e){}}
  TW.game = { tally, tallyReset, init, update, camera, input, rig, stick, state: G, tap, halo, view, buy, price, answerWish, canWishFamily, fishTable,
    blocked, spendSeaTime, strength:()=>prog.family.stamina,
    prog() { return prog; }, pack, persist,
    dock() { TW.starJelly.stop(); tornado.phase='off'; delete prog.family.race; TW.seaEvents.hide(); rig.escape=null; reelIn(); haloEnd(); stick.sx = stick.sy = input.mx = input.mz = 0; input.anchored = true; G.panel = false; TW.emit('panel', false); G.wish = null; go('home'); },
    depart() { const h=prog.family;h.baitActive=h.baitReady||h.baitUntil>=h.day;h.baitReady=false; go('sail'); },
    restart() { TW.starJelly.stop(); tallyReset();
      const old = prog; prog = Object.assign(CV.logic.save.fresh(), { lang: old.lang, journal: old.journal, escapedTornado: old.escapedTornado, tutorialSeen: false, bestDays: old.bestDays, endings: old.endings });
      TW.rankings.begin(prog);
      TW.seaEvents.hide();rig.escape=null;haloEnd();tornado.phase='off';G.menu=false;G.caught = G.lost = G.dry = 0; G.show = G.wish = G.pending = null; G.tutStep = 1; paddleSeconds = 0; tutorialReplay = true; reelIn(); persist();
    },
    panel(v) { if(v && blocked())return; if (v && G.state !== 'sail' && G.state !== 'result') return; G.panel = v; TW.emit('panel', G.panel); },
    // cho việc thử tự động: giữ hoặc nhả dây mà không cần ngón tay
    setStick, actionDown, actionUp, catchLength, finishTutorial };
})();
