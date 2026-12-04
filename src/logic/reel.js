// LÕI (Fable). Trò kéo dây, viết thuần để thử được bằng Node.
//
// Độ căng dây t chạy 0..1.
//   Giữ tay: dây căng dần, cá kéo càng mạnh thì căng càng nhanh.
//   Nhả tay: dây chùng dần.
//   Giữ độ căng trong vùng an toàn [SAFE_LO, SAFE_HI] thì cá mỏi dần; đủ stamina giây là kéo lên.
//   Căng tối đa quá SNAP_MS thì đứt dây. Chùng hẳn quá SLACK_MS thì cá sổng.
//   Ngay sau khi cá cắn có một quãng GRACE_MS dây đứng yên, nhịp giãy chưa chạy.
// Mọi con số chỉnh tay nằm trong TUNE để chỉnh trên điện thoại không phải lục code.
(function () {
  var TUNE = {
    SAFE_LO: 0.35,
    SAFE_HI: 0.8,
    REEL_RATE: 0.3,    // căng thêm mỗi giây khi giữ, cá đang nghỉ
    PULL_RATE: 1.14,   // 02/12: giảm 5% (1.2 -> 1.14)
    PULL_IDLE: 0.25,   // cá kéo vẫn làm căng dây một chút dù đã nhả tay
    SLACK_RATE: 0.6,   // chùng đi mỗi giây khi nhả
    SNAP_MS: 525,      // 02/12: tăng 5% (500 -> 525)
    SLACK_MS: 1260,    // 02/12: tăng 5% (1200 -> 1260)
    START: 0.45,
    GRACE_MS: 700,     // sau khi cá cắn: dây đứng yên chừng này để người chơi kịp đặt tay
    // Nương tay cho người mới (ease 0..1, lõi game tự giảm dần theo số cá đã kéo lên):
    EASE_GRACE_MS: 700,   // thêm thời gian đặt tay
    EASE_PULL: 0.4,       // cá kéo yếu đi tới 40%
    EASE_SNAP: 1.6,       // dây chịu căng tối đa lâu hơn tới 2,6 lần
    EASE_SLACK: 1.3,      // dây chùng lâu hơn tới 2,3 lần mới sổng
    EASE_STAMINA: 0.3     // cá mau mỏi hơn tới 30%
  };

  function create(fish, pattern, opts) {
    var ease = opts && opts.ease > 0 ? Math.min(1, opts.ease) : 0;
    // bậc cần: cá mau mỏi hơn 7% mỗi bậc; bậc dây: chịu căng lâu hơn 20% mỗi bậc (tối đa 5 bậc)
    var rod = Math.min(5, (opts && opts.rod) | 0), line = Math.min(5, (opts && opts.line) | 0);
    return {
      ease: ease,
      graceMs: TUNE.GRACE_MS + TUNE.EASE_GRACE_MS * ease,
      snapMs: TUNE.SNAP_MS * (1 + TUNE.EASE_SNAP * ease) * (1 + 0.2 * line),
      slackMs0: TUNE.SLACK_MS * (1 + TUNE.EASE_SLACK * ease),
      stamina: fish.stamina * (1 - TUNE.EASE_STAMINA * ease) * (1 - 0.07 * rod),
      fish: fish,
      pattern: pattern,
      seg: 0,          // đoạn đang chạy
      segMs: 0,        // đã chạy bao lâu trong đoạn
      tension: TUNE.START,
      tired: 0,        // số giây đã ghì trong vùng an toàn
      overMs: 0,
      slackMs: 0,
      tell: null,      // 'bob' | 'line' | null: dấu báo đang hiện
      pull: pattern.segments[0].pull,
      done: null       // 'landed' | 'snapped' | 'escaped'
    };
  }

  // Tiến một bước. Trả về trạng thái (sửa tại chỗ, không cấp phát mới).
  function step(s, dtMs, holding) {
    if (s.done) return s;
    if (s.graceMs > 0) { s.graceMs -= dtMs; s.pull = 0; s.tell = null; return s; }
    var segs = s.pattern.segments;
    s.segMs += dtMs;
    while (s.segMs >= segs[s.seg].ms) {
      s.segMs -= segs[s.seg].ms;
      s.seg = (s.seg + 1) % segs.length;
    }
    var cur = segs[s.seg];
    var next = segs[(s.seg + 1) % segs.length];
    s.pull = cur.pull * s.fish.strength * (1 - TUNE.EASE_PULL * s.ease);
    var left = cur.ms - s.segMs;
    s.tell = next.tell && left <= (next.tellMs || 0) ? next.tell : null;

    var dt = dtMs / 1000;
    if (holding) s.tension += (TUNE.REEL_RATE + TUNE.PULL_RATE * s.pull) * dt;
    else s.tension += (TUNE.PULL_IDLE * s.pull - TUNE.SLACK_RATE) * dt;
    if (s.tension > 1) s.tension = 1;
    if (s.tension < 0) s.tension = 0;

    if (s.tension >= 1) s.overMs += dtMs; else s.overMs = 0;
    if (s.tension <= 0) s.slackMs += dtMs; else s.slackMs = 0;
    if (s.tension >= TUNE.SAFE_LO && s.tension <= TUNE.SAFE_HI) s.tired += dt;

    if (s.overMs >= s.snapMs) s.done = 'snapped';
    else if (s.slackMs >= s.slackMs0) s.done = 'escaped';
    else if (s.tired >= s.stamina) s.done = 'landed';
    return s;
  }

  function comfort(day, stamina) {
    const early = Math.max(0, Math.min(1, (7-day)/4));
    const fatigue = Math.max(0, Math.min(1, (.10-stamina)/.05));
    return (1 + .25*early) / (1 + .10*fatigue);
  }
  function timing(fish, rod, line, novice, rough, random = Math.random, scale = 1, day = 8) {
    // 03/12 (anh Thanh): ngày 1-6 dễ hơn 5%, 7-10 giữ nguyên, 11-21 khó hơn 5%; mỗi bậc cần/dây dễ thêm 5,5%.
    const curve = day <= 6 ? 1.05 : day <= 10 ? 1 : .95;
    const tier = { common: 0, uncommon: 1, rare: 2, golden: 3 }[fish.rarity];
    // 02/12: giảm độ khó thêm ~5% cho toàn game (hệ số vùng xanh 1.06 -> 1.11, tốc độ kim giảm ~5%).
    // 04/12: có bù trễ nên vùng xanh hẹp lại 10% (×0.9) để game không thành quá dễ.
    const width = (novice ? .42 : [.141, .145, .132, .15][tier] * 1.11 * .9) * (1 + .10 * rod) * scale * (tier === 3 ? 1.015 : 1.04) * (tier === 3 ? 1.25 : 1) * (novice ? 1 : curve * (1 + .055 * rod));
    const s = { tier, width, novice, random, lineSpeed: (1 - .05 * line) / (novice ? 1 : curve * (1 + .055 * line)), weather: rough && !novice ? 1.15 : 1,
      position: 0, direction: 1, speed: .5, changeIn: 0, pause: 0, elapsed: 0,
      needed: novice ? 1 : [2, 3, 3, 3][tier], hits: 0, perfect: true,
      // 04/12 (anh Thanh): luôn có ít nhất 1 lượt bấm lại, kể cả dây bậc 0.
      retries: Math.max(1, Math.ceil(line / 2) + (tier === 3 ? 1 : 0)), done: null, feedback: '',
      clock: 0, hist: [], freeze: 0 };
    if(['hac-ngu','ca-kiem-anh-kim'].includes(fish.id)){s.legend=true;s.thrashIn=2.5+1.5*random();s.thrashTell=0;s.thrash=0;s.retries=Math.max(1,s.retries);}
    if(fish.id==='hac-ngu'){s.black=true;s.warning=.6;s.needed=5;s.width*=.75;}
    else if(fish.id==='ca-kiem-anh-kim'){s.needed=4;s.width*=.88;}
    setZone(s, .56);
    return s;
  }
  function setZone(s, center) {
    const width = s.width * (s.blessed ? 1.35 : 1) * (1 - .06 * Math.min(s.tier, 2) * s.hits);
    s.lo = center - width / 2;
    s.hi = center + width / 2;
    s.goldLo = center - width / 8;
    s.goldHi = center + width / 8;
  }
  // 04/12: bù trễ cảm ứng + màn hình. lag (giây) = trễ giả định giữa lúc mắt thấy kim và lúc game nhận chạm.
  // Không truyền lag thì chấm đúng vị trí hiện tại như cũ (dùng cho test).
  const TOL = .03;
  function seen(s, lag) {
    if (lag == null) return { pos: s.position, hit: s.position >= s.lo && s.position <= s.hi };
    const from = s.clock - lag - TOL, at = s.clock - lag;
    let hit = false, pos = s.position, best = Infinity;
    for (let i = 0; i < s.hist.length; i += 2) {
      const t = s.hist[i], p = s.hist[i + 1];
      if (t < from) continue;
      if (p >= s.lo && p <= s.hi) hit = true;
      if (Math.abs(t - at) < best) { best = Math.abs(t - at); pos = p; }
    }
    if (s.position >= s.lo && s.position <= s.hi) hit = true;
    if (hit && !(pos >= s.lo && pos <= s.hi)) pos = Math.max(s.lo, Math.min(s.hi, pos));
    return { pos, hit };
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
    s.elapsed += dt;
    s.clock += dt;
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
    const delta = Math.min(moving * s.speed * .95 * s.weather * s.lineSpeed, (s.hi - s.lo) * .85);
    s.position += s.direction * delta;
    if (s.position > 1 || s.position < 0) {
      s.position = s.position > 1 ? 2 - s.position : -s.position;
      s.direction *= -1;
    }
    s.hist.push(s.clock, s.position);
    while (s.hist.length > 2 && s.hist[0] < s.clock - .3) s.hist.splice(0, 2);
  }
  function bless(s,on) {
    if (!!s.blessed === on) return;
    s.blessed = on;
    setZone(s,(s.lo+s.hi)/2);
  }
  CV.logic.reel = { comfort, bless, timing, judge, advance, TUNE: TUNE, create: create, step: step };
})();
