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
    PULL_RATE: 1.2,    // căng thêm mỗi giây khi giữ, nhân với lực cá kéo
    PULL_IDLE: 0.25,   // cá kéo vẫn làm căng dây một chút dù đã nhả tay
    SLACK_RATE: 0.6,   // chùng đi mỗi giây khi nhả
    SNAP_MS: 500,
    SLACK_MS: 1200,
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

  // One clockwise revolution is one chance to hook the fish.
  function timing(fish, rod, line, novice) {
    const tier = { common: 0, uncommon: 1, rare: 2, golden: 3 }[fish.rarity];
    const width = (novice ? .42 : [.30, .22, .155, .135][tier]) * (1 + .10 * rod);
    return { position: 0, lo: .56 - width / 2, hi: .56 + width / 2,
      period: [2, 1.85, 1.65, 1.55][tier], needed: [1, 2, 3, 3][tier], elapsed: 0, direction: 1,
      hits: 0, retries: Math.floor((line + 1) / 2), done: null, feedback: '' };
  }
  function judge(s, timeout) {
    if (s.done) return;
    if (!timeout && s.position >= s.lo && s.position <= s.hi) {
      s.feedback = '';
      if (++s.hits >= s.needed) s.done = 'landed';
      else {
        const halfWidth = (s.hi - s.lo) / 2;
        const center = s.hits % 2 ? .34 : .66;
        s.lo = center - halfWidth;
        s.hi = center + halfWidth;
      }
    } else {
      s.feedback = !timeout && (s.direction > 0 ? s.position < s.lo : s.position > s.hi) ? 'Sớm quá' : 'Muộn quá';
      if (s.retries <= 0) s.done = 'escaped';
      else s.retries--;
    }
    s.position = 0;
    s.elapsed = 0;
    s.direction = 1;
  }
  function advance(s, dt) {
    if (s.done) return;
    s.elapsed += dt;
    const phase = (s.elapsed / s.period) % 2;
    s.direction = phase < 1 ? 1 : -1;
    s.position = phase < 1 ? phase : 2 - phase;
    if (s.elapsed >= 7) judge(s, true);
  }
  CV.logic.reel = { timing, judge, advance, TUNE: TUNE, create: create, step: step };
})();
