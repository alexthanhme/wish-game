// LÕI (Fable). Trò giật cá theo nhịp kim: timing tạo một ván, advance quay kim, judge chấm lần bấm.
(function () {
  // Hai mốc màu dây câu (boat.js): dưới giữa vùng là chùng, trên SAFE_HI là căng báo động.
  var TUNE = { SAFE_LO: 0.35, SAFE_HI: 0.8 };

  function comfort(day, stamina) {
    const early = Math.max(0, Math.min(1, (7-day)/4));
    const fatigue = Math.max(0, Math.min(1, (.10-stamina)/.05));
    return (1 + .25*early) / (1 + .10*fatigue);
  }
  function timing(fish, rod, line, novice, rough, random = Math.random, scale = 1, day = 8, zone = 0, goldenCaught = 0) {
    // 05/12: Cá Vàng lần đầu dễ để ai cũng gặp được; từ lần hai khó hơn cá hiếm, đồ xịn chỉ giúp một nửa.
    const firstGold = fish.id === 'ca-vang' && !goldenCaught, repeatGold = fish.id === 'ca-vang' && !firstGold;
    const gear = repeatGold ? .5 : 1, gold = firstGold ? 1.9 : repeatGold ? .95 : 1.25;
    // 03/12 (anh Thanh): ngày 1-6 dễ hơn 5%, 7-10 giữ nguyên, 11-21 khó hơn 5%; mỗi bậc cần/dây dễ thêm 5,5%.
    const curve = day <= 6 ? 1.05 : day <= 10 ? 1 : .95;
    const tier = { common: 0, uncommon: 1, rare: 2, golden: 3 }[fish.rarity];
    // 02/12: giảm độ khó thêm ~5% cho toàn game (hệ số vùng xanh 1.06 -> 1.11, tốc độ kim giảm ~5%).
    // 04/12: có bù trễ nên vùng xanh hẹp lại 10% (×0.9) để game không thành quá dễ.
    const width = (novice ? .42 : [.141, .145, .132, .15][tier] * 1.11 * .9) * (1 + .10 * gear * rod) * scale * (tier === 3 ? 1.015 : 1.04) * (tier === 3 ? gold : 1) * (novice ? 1 : curve * (1 + .055 * gear * rod));
    const s = { tier, width, novice, random, lineSpeed: (1 - .05 * gear * line) / (novice ? 1 : curve * (1 + .055 * gear * line)), weather: rough && !novice ? 1.15 : 1,
      position: 0, direction: 1, speed: .5, changeIn: 0, pause: 0, elapsed: 0,
      needed: novice ? 1 : [2, 3, 3, 3][tier], hits: 0, perfect: true,
      // 04/12 (anh Thanh): luôn có ít nhất 1 lượt bấm lại, kể cả dây bậc 0.
      retries: Math.max(1, Math.ceil(line / 2) + (tier === 3 && !repeatGold ? 1 : 0)), done: null, feedback: '',
      clock: 0, hist: [], freeze: 0 };
    if(['hac-ngu','ca-kiem-anh-kim'].includes(fish.id)){s.legend=true;s.thrashIn=2.5+1.5*random();s.thrashTell=0;s.thrash=0;s.retries=Math.max(1,s.retries);}
    if(fish.id==='hac-ngu'){s.black=true;s.warning=.6;s.needed=5;s.width*=.75;}
    else if(fish.id==='ca-kiem-anh-kim'){s.needed=4;s.width*=.88;}
    // Inland common fish and the tutorial keep the original dial.
    s.style = novice ? 'classic' : tier === 3 ? 'pulse' : tier === 2 ? 'return' : zone > 0 ? 'drift' : 'classic';
    setZone(s, .56);
    return s;
  }
  function setZone(s, center) {
    s.anchor = center;
    s.returned = false;
    moveZone(s, center);
  }
  function moveZone(s, center) {
    const width = s.width * (s.blessed ? 1.35 : 1) * (1 - .06 * Math.min(s.tier, 2) * s.hits);
    s.lo = center - width / 2;
    s.hi = center + width / 2;
    s.goldLo = center - width / 8;
    s.goldHi = center + width / 8;
  }
  // 04/12: bù trễ cảm ứng + màn hình. lag (giây) = trễ giả định giữa lúc mắt thấy kim và lúc game nhận chạm.
  // Không truyền lag thì chấm đúng vị trí hiện tại như cũ (dùng cho test).
  const TOL = .015;
  function seen(s, lag) {
    const width = s.hi - s.lo;
    if (lag == null) {
      return { pos: s.position, hit: s.position >= s.lo && s.position <= s.hi };
    }
    const hist = s.hist;
    const at = s.clock - lag;
    if (!hist.length || at + TOL < hist[0]) return { pos: s.position, hit: false };
    const from = at - TOL, to = at + TOL;
    let offset = hist[1], hit = false;
    for (let i = 0; i < hist.length; i += 2) {
      const t = hist[i], p = hist[i + 1];
      if (t >= from && t <= to && p >= 0 && p <= width) hit = true;
      if (i < 2) continue;
      const prev = hist[i - 2], q = hist[i - 1];
      if (prev > to) break;
      if (t < from || t <= prev) continue;
      const slope = (p - q) / (t - prev);
      const a = q + slope * (Math.max(prev, from) - prev);
      const b = q + slope * (Math.min(t, to) - prev);
      if (Math.min(a,b) <= width && Math.max(a,b) >= 0) hit = true;
      if (prev <= at && at <= t) offset = q + slope * (at - prev);
    }
    if (hit) offset = Math.max(0, Math.min(width, offset));
    return { pos: Math.max(0, Math.min(1, s.lo + offset)), hit };
  }
  function judge(s, timeout, lag) {
    if (s.done) return;
    const v = timeout ? null : seen(s, lag);
    if (v) { s.position = v.pos; s.freeze = .15; }
    s.hist.length = 0;
    if (!timeout && v.hit) {
      s.feedback = '';
      s.perfect &&= s.position >= s.goldLo && s.position <= s.goldHi;
      if(s.black)s.warning=.6;
      if (++s.hits >= s.needed) s.done = 'landed';
      else setZone(s, (s.position < .5 ? .61 : .16) + .23 * s.random());
    } else {
      s.perfect = false;
      s.feedback = !timeout && (s.direction > 0 ? s.position < s.lo : s.position > s.hi) ? 'Sớm quá' : 'Muộn quá';
      if (!s.novice && s.retries <= 0) s.done = 'escaped';
      else if (!s.novice) {
        s.retries--;
        s.hits = 0;
        s.width *= .75;
        setZone(s, s.position < .5 ? .76 : .24);
      }
    }
    s.elapsed = 0;
  }
  function advance(s, dt) {
    if (s.done) return;
    if(s.black && s.warning>0){s.warning-=dt;return;}
    // 04/12: kim đứng lại 0,15 s ở chỗ vừa chấm để người chơi thấy mình sớm hay muộn.
    if (s.freeze > 0) { s.freeze -= dt; return; }
    if (!s.hist.length) s.hist.push(s.clock, s.position - s.lo);
    s.elapsed += dt;
    s.clock += dt;
    if (s.style === 'drift') {
      const half = (s.hi - s.lo) / 2;
      const center = s.anchor + .055 * Math.sin(s.elapsed * 1.8);
      moveZone(s, Math.max(half, Math.min(1 - half, center)));
    }
    if (s.legend) {
      if (s.thrash > 0) { s.thrash -= dt; s.position = Math.max(0, Math.min(1, s.position + Math.sin(s.elapsed * 38) * .012)); }
      else if (s.thrashTell > 0) { s.thrashTell -= dt; if (s.thrashTell <= 0) s.thrash = .55; }
      else if ((s.thrashIn -= dt) <= 0) { s.thrashTell = .45; s.thrashIn = 3.2 + 1.6 * s.random(); }
    }
    if (!s.novice && s.elapsed >= 7) { judge(s, true); return; }
    if (!s.novice && (s.changeIn -= dt) <= 0) {
      s.changeIn = .2 + .7 * s.random();
      s.speed = [.91, 1.06, 1.12, 1.12][s.tier] + (.5 + .15 * Math.min(s.tier, 2)) * s.random();
      if (s.random() < .08 + .09 * s.tier) s.direction *= -1;
      s.pause = s.random() < .08 + .04 * s.tier ? .035 + .06 * s.random() : 0;
    }
    const moving = Math.max(0, dt - s.pause);
    s.pause = Math.max(0, s.pause - dt);
    // Cap visible displacement even if the next frame arrives late.
    // 04/12 (anh Thanh): kim chạy chậm hơn 5% (×0.95).
    // Legendary fish alternate a measured sweep and a quicker beat.
    const pulse = s.style === 'pulse' ? .91 + .21 * Math.cos(s.clock * 5) : 1;
    const delta = Math.min(moving * pulse * s.speed * .95 * s.weather * s.lineSpeed, (s.hi - s.lo) * .85);
    s.position += s.direction * delta;
    if (s.position > 1 || s.position < 0) {
      s.position = s.position > 1 ? 2 - s.position : -s.position;
      s.direction *= -1;
    }
    // A rare fish doubles back once after the needle has cleared its target.
    if (s.style === 'return' && !s.returned &&
        ((s.direction > 0 && s.position >= s.hi + .07 && s.position - delta < s.hi + .07) ||
         (s.direction < 0 && s.position <= s.lo - .07 && s.position + delta > s.lo - .07))) {
      s.direction *= -1;
      s.returned = true;
    }
    s.hist.push(s.clock, s.position - s.lo);
    while (s.hist.length > 2 && s.hist[0] < s.clock - .34) s.hist.splice(0, 2);
  }
  function bless(s,on) {
    if (!!s.blessed === on) return;
    s.blessed = on;
    moveZone(s,(s.lo+s.hi)/2);
    s.hist.length = 0;
  }
  CV.logic.reel = { comfort, bless, timing, judge, advance, TUNE };
})();
