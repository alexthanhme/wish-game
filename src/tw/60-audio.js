// CHỦ FILE: Gemini-Neon.
// Bộ máy âm thanh biển Việt & thời tiết đa lớp cho Wish (thay thế hoàn toàn bản Bắc Âu cũ của Tidewright).
// Tổng hợp 100% bằng Web Audio API (chạy offline một file, không nhúng mp3):
//   - Giới hạn tai nghiêm ngặt: gọt mềm vùng chói 3 kHz, cắt mượt trên 5.2 kHz (không có âm nổi bật trên 6 kHz),
//     qua Compressor + Soft-Clipper Limiter tổng (trần 0.82) để nghe loa điện thoại lâu vẫn êm dịu.
//   - Đọc giờ & thời tiết từ CV.logic.clock.now() và CV.logic.sky.at(hour, day) (kèm ?mood=, ?day=, ?hour=, ?dawn=).
//   - Chuyển cảnh mượt 5–10 giây giữa trời đẹp và mưa bão, tự động tắt nhạc thư giãn khi mưa/bão.
//   - Đầy đủ 20 lớp âm thanh (nhạc 4 buổi, biển nhiều lớp, chèo thúng, kẽo kẹt tre, hải âu, côn trùng đêm,
//     mưa lộp độp nón lá/thúng, sóng lớn, sấm đồng bộ chớp sét, và trọn bộ tiếng câu cá).
//   - Nút tắt/bật Nhạc và Tiếng độc lập ngay trên giao diện (#tw-ui), vùng chạm >= 44px, nhớ trạng thái.
(function () {
  'use strict';
  const TW = window.TW;
  const clamp = TW.clamp, lerp = TW.lerp, sat = TW.saturate, sstep = TW.smoothstep, damp = TW.damp;
  const TAU = Math.PI * 2;
  const AUDIO_SAVE_KEY = 'wish.audio';

  // Cấu hình mục tiêu âm nền theo từng kiểu thời tiết trong CV.data.weather
  const WEATHER_PROFILES = {
    calm:   { sea: 0.46, lap: 0.34, breeze: 0.15, howl: 0.00, rain: 0.00, patter: 0.00, storm: 0.04 },
    wind:   { sea: 0.60, lap: 0.50, breeze: 0.44, howl: 0.16, rain: 0.00, patter: 0.00, storm: 0.30 },
    fog:    { sea: 0.26, lap: 0.22, breeze: 0.18, howl: 0.05, rain: 0.00, patter: 0.00, storm: 0.16 },
    rain:   { sea: 0.58, lap: 0.52, breeze: 0.42, howl: 0.24, rain: 0.76, patter: 0.86, storm: 0.55 },
    storm:  { sea: 0.92, lap: 0.82, breeze: 0.84, howl: 0.80, rain: 0.95, patter: 1.00, storm: 0.92 },
    squall: { sea: 1.00, lap: 0.92, breeze: 1.00, howl: 0.95, rain: 1.00, patter: 1.00, storm: 1.00 }
  };

  const TAPS = ['amb', 'sfx', 'mus', 'rev', 'sea', 'wind', 'rain', 'night'];

  function loadAudioPrefs() {
    try {
      const raw = localStorage.getItem(AUDIO_SAVE_KEY);
      if (!raw) return { musicMuted: true, sfxMuted: false };
      const p = JSON.parse(raw);
      return { musicMuted: p.musicMuted !== false, sfxMuted: !!p.sfxMuted };
    } catch (e) {
      return { musicMuted: true, sfxMuted: false };
    }
  }

  function saveAudioPrefs(musicMuted, sfxMuted) {
    try {
      localStorage.setItem(AUDIO_SAVE_KEY, JSON.stringify({ musicMuted: !!musicMuted, sfxMuted: !!sfxMuted }));
    } catch (e) {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }

  // Đọc giờ ảo đang chạy từ CV.logic.clock.now() (tham số ?hour= đã làm mốc xuất phát bên trong clock.js)
  function resolveClock(S) {
    const q = TW.q;
    const hasClock = !!(window.CV && CV.logic && CV.logic.clock && typeof CV.logic.clock.now === 'function');
    let clk = { hour: 6.5, day: 1, speed: 60 };
    if (hasClock) {
      try { clk = CV.logic.clock.now(); } catch (e) { /* giữ mặc định */ }
    } else if (S && typeof S.time === 'number') {
      const daySec = TW.qf ? TW.qf('day', 1440) : 1440;
      const hrs = 5.5 + (S.time / Math.max(1, daySec)) * 24;
      clk = { hour: hrs % 24, day: 1 + Math.floor(hrs / 24), speed: 86400 / Math.max(1, daySec) };
    }
    if (q) {
      if (!hasClock && q.has('hour')) {
        clk = { hour: ((TW.qf('hour', 6.5) % 24) + 24) % 24, day: clk.day, speed: clk.speed };
      } else if (q.get('night') === '1') {
        clk = { hour: 22.0, day: clk.day, speed: clk.speed };
      } else if (q.has('dawn')) {
        const dw = TW.qf('dawn', 1);
        if (dw <= 0.25) clk = { hour: 22.0, day: clk.day, speed: clk.speed };
        else if (dw <= 0.55) clk = { hour: 17.8, day: clk.day, speed: clk.speed };
      }
    }
    if (S && typeof S._testHour === 'number') {
      clk = { hour: ((S._testHour % 24) + 24) % 24, day: clk.day, speed: clk.speed };
    }
    return clk;
  }

  // Đọc thời tiết hiện tại và pha chuyển tiếp (ưu tiên override tay -> ?mood= -> CV.logic.sky.at(hour, day) -> TW.weather)
  function resolveSky(clk, manualMood, S) {
    if (manualMood && WEATHER_PROFILES[manualMood]) {
      return { mood: manualMood, next: manualMood, blend: 0, intensity: WEATHER_PROFILES[manualMood].storm };
    }
    const q = TW.q;
    if (q && q.has('mood')) {
      const m = q.get('mood');
      if (WEATHER_PROFILES[m]) {
        return { mood: m, next: m, blend: 0, intensity: WEATHER_PROFILES[m].storm };
      }
    }
    if (window.CV && CV.logic && CV.logic.sky && typeof CV.logic.sky.at === 'function') {
      try {
        const res = CV.logic.sky.at(clk.hour, clk.day);
        if (res && WEATHER_PROFILES[res.mood]) {
          return {
            mood: res.mood,
            next: WEATHER_PROFILES[res.next] ? res.next : res.mood,
            blend: clamp(+res.blend || 0, 0, 1),
            intensity: clamp(+res.intensity || 0, 0, 1)
          };
        }
      } catch (e) { /* lùi về TW.weather */ }
    }
    const wm = TW.weather && TW.weather.mood && TW.weather.mood.id;
    if (wm && WEATHER_PROFILES[wm]) {
      return { mood: wm, next: wm, blend: 0, intensity: WEATHER_PROFILES[wm].storm };
    }
    const st = S ? (S.storm || 0) : 0, rn = S ? (S.rain || 0) : 0;
    const fb = st >= 0.72 ? 'storm' : (rn >= 0.35 || st >= 0.48) ? 'rain' : st >= 0.22 ? 'wind' : 'calm';
    return { mood: fb, next: fb, blend: 0, intensity: st };
  }

  // Tính hệ số đêm (0 ban ngày .. 1 đêm sâu, chuyển mượt lúc chạng vạng 18:15-19:30 và rạng đông 04:30-05:45)
  function nightFactorOfHour(hour) {
    const h = ((hour % 24) + 24) % 24;
    if (h >= 19.5 || h <= 4.5) return 1.0;
    if (h > 4.5 && h < 5.75) return 1.0 - sstep(4.5, 5.75, h);
    if (h > 18.25 && h < 19.5) return sstep(18.25, 19.5, h);
    return 0.0;
  }

  // ===========================================================================
  // BỘ ĐỆM MỒI NGẦM (PREWARM PCM) — tránh khựng luồng chính ở cú nhấp chuột đầu tiên
  // ===========================================================================
  const RAW_CACHE = Object.create(null);

  function rawNoiseArray(kind, sr, secs, seed) {
    const key = 'n:' + kind + ':' + sr + ':' + secs + ':' + seed;
    if (RAW_CACHE[key]) return RAW_CACHE[key];
    const n = Math.floor(sr * secs), fade = Math.floor(sr * 0.30), tot = n + fade;
    const d = new Float32Array(tot), r = TW.rng(seed);
    if (kind === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < tot; i++) {
        const w = r() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
        d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
      }
    } else {
      let b = 0, lp = 0; const a = 1 - Math.exp(-TAU * 10 / sr);
      for (let i = 0; i < tot; i++) { b = (b + 0.022 * (r() * 2 - 1)) / 1.022; lp += a * (b - lp); d[i] = b - lp; }
    }
    const o = new Float32Array(n);
    for (let i = 0; i < n; i++) o[i] = d[i];
    for (let i = 0; i < fade; i++) { const t = i / fade; o[i] = d[i] * Math.sqrt(t) + d[n + i] * Math.sqrt(1 - t); }
    let mean = 0; for (let i = 0; i < n; i++) mean += o[i]; mean /= n;
    let e = 0; for (let i = 0; i < n; i++) { o[i] -= mean; e += o[i] * o[i]; }
    const k = 0.24 / Math.sqrt(e / n + 1e-12);
    for (let i = 0; i < n; i++) o[i] *= k;
    return (RAW_CACHE[key] = [o]);
  }

  function rawOceanIRArray(sr, secs) {
    const key = 'ir:' + sr + ':' + secs;
    if (RAW_CACHE[key]) return RAW_CACHE[key];
    const n = Math.floor(sr * secs), rt = secs * 0.8, pre = Math.floor(sr * 0.016), chans = [];
    for (let c = 0; c < 2; c++) {
      const d = new Float32Array(n), r = TW.rng(8191 + c * 613);
      let lp = 0, lp2 = 0, a = 0.35, k = 0;
      for (let i = pre; i < n; i++) {
        if (((i - pre) & 63) === 0) {
          const t = (i - pre) / sr;
          const fc = 2400 * Math.exp(-t * 1.6) + 320;
          a = 1 - Math.exp(-TAU * fc / sr);
          k = Math.exp(-6.91 * t / rt) * (1 - Math.exp(-t / 0.03));
        }
        lp += a * ((r() * 2 - 1) - lp);
        lp2 += a * (lp - lp2);
        d[i] = lp2 * k * 0.65;
      }
      const f = Math.max(16, Math.floor(n * 0.14));
      for (let i = 0; i < f; i++) d[n - 1 - i] *= i / f;
      chans.push(d);
    }
    return (RAW_CACHE[key] = chans);
  }

  function rawHatPatterArray(sr, secs) {
    const key = 'pat:' + sr + ':' + secs;
    if (RAW_CACHE[key]) return RAW_CACHE[key];
    const n = Math.floor(sr * secs), L = new Float32Array(n), R = new Float32Array(n);
    const r = TW.rng(5507), drops = Math.floor(secs * 54);
    for (let k = 0; k < drops; k++) {
      const onBamboo = r() < 0.42;
      const f = onBamboo ? (270 + r() * 340) : (520 + r() * 720);
      const w = TAU * f / sr, rad = onBamboo ? (0.88 + 0.07 * r()) : (0.83 + 0.09 * r());
      const a1 = 2 * rad * Math.cos(w), a2 = -rad * rad;
      const len = Math.floor(sr * (0.003 + 0.008 * r()));
      const amp = (0.18 + 0.72 * r() * r()) * (onBamboo ? 0.95 : 0.75);
      const pan = r() * Math.PI * 0.5, gl = Math.cos(pan), gr = Math.sin(pan);
      const start = Math.floor(r() * n);
      let y1 = 0, y2 = 0;
      for (let j = 0; j < len * 6; j++) {
        const x = j < len ? (r() * 2 - 1) * Math.exp(-j / (len * 0.38)) : 0;
        const y = x + a1 * y1 + a2 * y2;
        y2 = y1; y1 = y;
        const idx = (start + j) % n;
        L[idx] += y * amp * gl;
        R[idx] += y * amp * gr;
      }
    }
    let m = 1e-9;
    for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i]));
    for (let i = 0; i < n; i++) { L[i] *= 0.78 / m; R[i] *= 0.78 / m; }
    return (RAW_CACHE[key] = [L, R]);
  }

  function scheduleAudioPrewarm(sr) {
    const tasks = [
      () => rawNoiseArray('pink', sr, 3.6, 202),
      () => rawNoiseArray('brown', sr, 4.4, 303),
      () => rawHatPatterArray(sr, 3.4),
      () => rawOceanIRArray(sr, 1.6)
    ];
    let idx = 0;
    const step = () => {
      if (idx >= tasks.length) return;
      try { tasks[idx++](); } catch (e) { /* bỏ qua nếu thiếu bộ nhớ */ }
      if (idx < tasks.length) setTimeout(step, 45);
    };
    setTimeout(step, 320);
  }

  // ===========================================================================
  // ENGINE TỔNG HỢP ÂM THANH
  // ===========================================================================
  function Engine(ctx, opt) {
    opt = opt || {};
    const sr = ctx.sampleRate || 44100;
    const rnd = TW.rng(((TW.seed | 0) ^ 0x5eaf00d) >>> 0);
    const rr = (a, b) => a + (b - a) * rnd();
    const lowQ = TW.quality && TW.quality.level === 0;
    let nodeCount = 0, shots = 0, live = 0;

    let shotNodes = null;
    function track(node) {
      nodeCount++;
      if (shotNodes) shotNodes.push(node);
      return node;
    }
    const G = (v) => { const g = ctx.createGain(); g.gain.value = v; return track(g); };
    const BQ = (type, f, q, db) => {
      const b = ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      if (q !== undefined) b.Q.value = q;
      if (db !== undefined) b.gain.value = db;
      return track(b);
    };
    const hasPan = !!ctx.createStereoPanner;
    const PAN = (p) => {
      if (hasPan) { const n = ctx.createStereoPanner(); n.pan.value = clamp(p, -1, 1); return track(n); }
      return track(ctx.createGain());
    };
    const OSC = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return track(o); };
    const chain = function () {
      for (let i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]);
      return arguments[arguments.length - 1];
    };

    function toBuffer(chans) {
      const b = ctx.createBuffer(chans.length, chans[0].length, sr);
      for (let c = 0; c < chans.length; c++) b.getChannelData(c).set(chans[c]);
      return b;
    }

    const bufs = {
      pink: toBuffer(rawNoiseArray('pink', sr, 3.6, 202)),
      brown: toBuffer(rawNoiseArray('brown', sr, 4.4, 303)),
      patter: toBuffer(rawHatPatterArray(sr, 3.4))
    };

    // ---- Chuỗi xử lý tổng (Ear-Protection EQ + Compressor + Limiter 0.82) ----
    const preHP = BQ('highpass', 36, 0.7);
    const presenceDip = BQ('peaking', 3050, 1.1, -4.8); // Hõm nhẹ vùng 3 kHz để loa điện thoại tuyệt đối không chói
    const earShelf = BQ('highshelf', 4100, 0.7, -9.0);
    const earLP = BQ('lowpass', 5200, 0.54);            // Trần mềm dưới 6 kHz
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -9;
    comp.knee.value = 4;
    comp.ratio.value = 2;
    comp.attack.value = 0.005;
    comp.release.value = 0.24;
    const trim = G(0.84);
    const shaper = ctx.createWaveShaper();
    {
      const n = 4097, c = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
        const y = a < 0.48 ? a : 0.48 + 0.34 * Math.tanh((a - 0.48) / 0.34); // Giới hạn đỉnh tối đa ~0.82
        c[i] = x < 0 ? -y : y;
      }
      shaper.curve = c;
    }
    const master = G(0);
    chain(preHP, presenceDip, earShelf, earLP, G(0.28), comp, trim, shaper, master);
    if (!opt.offline) master.connect(ctx.destination);

    // Tách biệt nhánh Tiếng (amb + sfx -> sfxGate) và nhánh Nhạc (musIn -> musGate)
    const sfxGate = G(1), musGate = G(1);
    const amb = G(0.92), sfx = G(0.90), musIn = G(0.90);
    const revIn = G(1), conv = ctx.createConvolver(), revOut = G(0.65);
    conv.buffer = toBuffer(rawOceanIRArray(sr, 1.6));

    amb.connect(sfxGate);
    sfx.connect(sfxGate);
    sfxGate.connect(preHP);

    const musicDuck = G(1);
    chain(musIn, musicDuck, musGate);
    musGate.connect(preHP);

    // Reverb phục vụ cả nhạc lẫn tiếng vọng xa (hải âu, sấm)
    chain(revIn, conv, revOut, preHP);
    const sfxRev = G(1), musRev = G(1);
    sfxRev.connect(revIn);
    const wetDuck = G(1);
    chain(musRev, wetDuck, revIn);

    const bus = {
      sea: G(1.0),
      wind: G(0.9),
      rain: G(0.95),
      night: G(0.85)
    };
    Object.keys(bus).forEach((k) => bus[k].connect(amb));

    const taps = {
      amb, sfx, mus: musGate, rev: revOut,
      sea: bus.sea, wind: bus.wind, rain: bus.rain, night: bus.night
    };

    let analyser = null, meterBuf = null, meterOn = false;
    const meter = { peak: 0, sum: 0, n: 0, frames: 0 };
    if (!opt.offline && ctx.createAnalyser) {
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      trim.connect(analyser);
      meterBuf = new Float32Array(analyser.fftSize);
    }

    let duckUntil = 0;
    const lastV = Object.create(null);
    function drive(key, param, v, tc) {
      const l = lastV[key];
      if (l !== undefined && Math.abs(v - l) <= 0.01 * Math.abs(l) + 1e-5) return;
      lastV[key] = v;
      param.setTargetAtTime(v, ctx.currentTime, tc || 0.14);
    }

    const loopSrc = (name, rate, off) => {
      const s = ctx.createBufferSource();
      s.buffer = bufs[name];
      s.loop = true;
      s.playbackRate.value = rate || 1;
      s.start(0, (off || 0) % (s.buffer.duration - 0.05));
      nodeCount++;
      return s;
    };

    // ---- Công cụ phát tiếng lẻ (One-shot SFX) ----
    const T0 = (t) => Math.max(t || 0, ctx.currentTime + 0.004);
    function route(node, o) {
      let n = node;
      if (o.pan && hasPan) { const p = PAN(o.pan); n.connect(p); n = p; }
      n.connect(o.out || sfx);
      if (o.send) { const s = G(o.send); n.connect(s); s.connect(o.rev || sfxRev); }
      return n;
    }
    function endOf(src) {
      const nodes = shotNodes;
      shotNodes = null;
      live++; shots++;
      src.onended = () => {
        live--;
        for (const node of nodes) node.disconnect();
        nodeCount -= nodes.length;
      };
    }
    function envelope(g, t, o) {
      const atk = Math.max(0.008, o.atk || 0.008), hold = o.hold || 0;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, o.g), t + atk);
      g.gain.setTargetAtTime(0, t + atk + hold, Math.max(0.01, (o.dur - atk - hold) / 4.2));
    }
    function noiseShot(o) {
      shotNodes = [];
      const t = T0(o.t), s = track(ctx.createBufferSource());
      s.buffer = bufs[o.buf || 'pink'];
      s.loop = true;
      if (o.rate) s.playbackRate.value = o.rate;
      const f = BQ(o.type || 'lowpass', Math.min(3400, o.f0), o.q || 0.8);
      if (o.f1) {
        f.frequency.setValueAtTime(Math.min(3400, o.f0), t);
        if (o.fm) f.frequency.exponentialRampToValueAtTime(Math.min(3400, o.fm), t + o.dur * (o.tm || 0.35));
        f.frequency.exponentialRampToValueAtTime(Math.max(35, Math.min(3400, o.f1)), t + o.dur);
      }
      const g = G(0);
      envelope(g, t, o);
      s.connect(f);
      f.connect(g);
      let n = g;
      if (o.hp) { const h = BQ('highpass', o.hp, 0.7); g.connect(h); n = h; }
      route(n, o);
      s.start(t, rnd() * (s.buffer.duration - 0.1));
      s.stop(t + o.dur + 0.06);
      endOf(s);
    }
    function toneShot(o) {
      shotNodes = [];
      const t = T0(o.t), os = OSC(o.type || 'sine', o.f0);
      os.frequency.setValueAtTime(o.f0, t);
      if (o.f1) os.frequency.exponentialRampToValueAtTime(Math.max(24, o.f1), t + (o.glide || o.dur));
      const g = G(0);
      envelope(g, t, o);
      os.connect(g);
      let n = g;
      if (o.lp) { const f = BQ(o.lpType || 'lowpass', Math.min(3200, o.lp), o.q || 0.7); g.connect(f); n = f; }
      route(n, o);
      os.start(t);
      os.stop(t + o.dur + 0.06);
      endOf(os);
    }

    // =========================================================================
    // CÁC LỚP ÂM NỀN BIỂN & NGOẠI CẢNH LIÊN TỤC
    // =========================================================================
    const SEA = {}, WND = {}, RN = {}, NGT = {};
    (function buildAmbience() {
      const band = (srcName, rate, off, type, f, q, pan, out) => {
        const s = loopSrc(srcName, rate, off), flt = BQ(type, f, q), g = G(0), p = PAN(pan);
        chain(s, flt, g, p, out);
        return { f: flt, g, s };
      };
      // 1. Sóng vỗ xa & nước vỗ mạn thúng
      SEA.deep = band('brown', 1.0, 1.5, 'lowpass', 125, 0.7, 0, bus.sea);
      SEA.surfL = band('pink', 0.96, 0.8, 'lowpass', 780, 0.65, -0.58, bus.sea);
      SEA.surfR = band('pink', 1.03, 3.9, 'lowpass', 780, 0.65, 0.58, bus.sea);
      SEA.hull = band('pink', 1.08, 2.2, 'bandpass', 430, 2.2, -0.08, bus.sea);

      // 2. Gió nhẹ & gió rít trầm (tuyệt đối bỏ dải còi rít 2.4–3.5 kHz của bản cũ)
      WND.breeze = band('pink', 0.92, 0.4, 'bandpass', 230, 0.75, 0, bus.wind);
      WND.lowMoan = band('brown', 1.0, 2.6, 'bandpass', 145, 3.2, 0.12, bus.wind);
      WND.howlL = band('pink', 0.88, 1.9, 'bandpass', 390, 4.8, -0.45, bus.wind);
      WND.howlR = band('pink', 1.09, 4.3, 'bandpass', 560, 5.2, 0.48, bus.wind);

      // 3. Mưa rào ấm & mưa rơi lộp độp trên nón lá / mạn thúng
      RN.washL = band('pink', 0.98, 0.5, 'bandpass', 780, 0.6, -0.7, bus.rain);
      RN.washR = band('pink', 1.05, 3.1, 'bandpass', 860, 0.6, 0.7, bus.rain);
      RN.warmLP = BQ('lowpass', 2650, 0.55);
      bus.rain.disconnect();
      chain(bus.rain, RN.warmLP, amb);
      {
        const s = loopSrc('patter', 1.0, 0), bp = BQ('lowpass', 2300, 0.6), g = G(0);
        chain(s, bp, g, bus.rain);
        RN.patter = { g, s };
      }

      // 4. Côn trùng / dế đêm rả rích từ bờ vịnh xa (< 3.2 kHz, rất dịu, có nhịp thở tự nhiên)
      NGT.lp = BQ('lowpass', 3200, 0.6);
      NGT.out = G(0);
      chain(NGT.out, NGT.lp, bus.night);
      { const rs = G(0.45); NGT.lp.connect(rs); rs.connect(sfxRev); }
      NGT.v1 = G(0); NGT.v2 = G(0);
      const p1 = PAN(-0.62), p2 = PAN(0.58);
      chain(NGT.v1, p1, NGT.out);
      chain(NGT.v2, p2, NGT.out);
      const c1 = OSC('sine', 2680), c1b = OSC('sine', 2694);
      const c2 = OSC('sine', 2910), c2b = OSC('sine', 2925);
      const cg1 = G(0.5), cg2 = G(0.45);
      c1.connect(cg1); c1b.connect(cg1); cg1.connect(NGT.v1);
      c2.connect(cg2); c2b.connect(cg2); cg2.connect(NGT.v2);
      c1.start(); c1b.start(); c2.start(); c2b.start();
    })();

    // =========================================================================
    // CÁC TIẾNG ĐỘNG TỰ NHIÊN & CHÈO THUYỀN (PROCEDURAL SFX)
    // =========================================================================
    // Nước vỗ lẻ tẻ sát mạn thúng
    function waterLap(str) {
      const t = ctx.currentTime + 0.01, k = clamp(str || 0.4, 0.15, 1);
      const p = rr(-0.55, 0.55);
      noiseShot({ buf: 'pink', t, dur: rr(0.22, 0.42), type: 'bandpass', f0: rr(320, 620), f1: rr(190, 310), q: 1.8, g: 0.14 * k, atk: 0.03, pan: p });
      if (rnd() < 0.55) {
        toneShot({ type: 'sine', f0: rr(220, 340), f1: rr(140, 210), t: t + 0.04, dur: 0.09, g: 0.045 * k, atk: 0.008, pan: p });
      }
    }

    // Mái chèo khua nước khi người chơi kéo chèo
    function oarStroke(power, side) {
      const t = ctx.currentTime + 0.008, k = clamp(power || 0.7, 0.25, 1);
      const p = side * rr(0.28, 0.52);
      if (recShot('oar', -1, { g: 0.62 * k, rate: rr(0.92, 1.08), pan: p, send: 0.12, rel: 0.25 })) return;
      // Dầm chèo nhấn xuống nước ("bụp" ấm)
      toneShot({ type: 'sine', f0: rr(165, 210), f1: rr(78, 98), t, dur: 0.14, g: 0.15 * k, atk: 0.012, pan: p });
      // Quạt mái chèo đẩy nước trôi ra sau
      noiseShot({ buf: 'pink', t: t + 0.02, dur: 0.44, type: 'bandpass', f0: 260, fm: 740, tm: 0.35, f1: 220, q: 1.1, g: 0.22 * k, atk: 0.06, pan: p, send: 0.15 });
      // Vài giọt nước nhỏ khỏi mái chèo lúc nhấc lên
      if (rnd() < 0.75) {
        noiseShot({ buf: 'pink', t: t + 0.38, dur: 0.16, type: 'bandpass', f0: 920, f1: 420, q: 2.2, g: 0.07 * k, atk: 0.01, pan: p });
      }
    }

    // Thúng tre & lạt buộc kẽo kẹt trầm ấm
    function bambooCreak(str) {
      const k = clamp(str || 0.5, 0.2, 1);
      if (recShot('creak', -1, { g: 0.3 * (0.45 + 0.55 * k), rate: rr(0.88, 1.12), dur: rr(0.6, 1.4), pan: rr(-0.38, 0.38), send: 0.08, atk: 0.04, rel: 0.3 })) return;
      shotNodes = [];
      const t = ctx.currentTime + 0.01;
      const dur = rr(0.24, 0.52), p = rr(-0.38, 0.38), up = rnd() < 0.55;
      const p0 = rr(34, 62), fWood = rr(310, 520);
      const os = OSC('triangle', p0), flt1 = BQ('bandpass', fWood, 6.5), flt2 = BQ('bandpass', fWood * 1.85, 5.0);
      const g = G(0), g2 = G(0.28);
      os.frequency.setValueAtTime(p0, t);
      os.frequency.linearRampToValueAtTime(p0 * (up ? rr(1.2, 1.65) : rr(0.65, 0.85)), t + dur);
      flt1.frequency.setValueAtTime(fWood, t);
      flt1.frequency.linearRampToValueAtTime(fWood * (up ? 1.1 : 0.92), t + dur);
      const lvl = 0.13 * (0.45 + 0.55 * k);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(lvl, t + 0.045);
      g.gain.setTargetAtTime(0, t + dur * 0.65, dur * 0.14);
      os.connect(flt1); os.connect(flt2); flt2.connect(g2); g2.connect(g); flt1.connect(g);
      route(g, { pan: p, send: 0.08 });
      os.start(t); os.stop(t + dur + 0.12);
      endOf(os);
      noiseShot({ buf: 'pink', t, dur: dur * 0.85, type: 'bandpass', f0: fWood * 1.1, q: 7.0, g: lvl * 0.9, atk: 0.04, pan: p });
    }

    // Tiếng chim hải âu kêu xa xăm ngoài vịnh (vị trí trái/phải khác nhau, qua vang biển nên êm và thật)
    function seagullCall() {
      const baseT = ctx.currentTime + 0.02;
      const pan = (rnd() < 0.5 ? -1 : 1) * rr(0.28, 0.86);
      const distGain = rr(0.32, 0.78);
      if (recShot('gull', -1, { g: 0.42 * distGain, rate: rr(0.94, 1.06), lp: 3400, pan, send: 0.45, rel: 0.4 })) return;
      const calls = 1 + ((rnd() * 2.6) | 0);
      let ct = baseT;
      for (let i = 0; i < calls; i++) {
        shotNodes = [];
        const dur = i === 0 ? rr(0.34, 0.48) : rr(0.22, 0.34);
        const peakF = rr(860, 1180) * (1 - i * 0.05);
        const o = OSC('triangle', peakF * 0.74);
        const bp = BQ('bandpass', 1250, 2.8);
        const lp = BQ('lowpass', 2100, 0.7);
        const g = G(0);
        o.frequency.setValueAtTime(peakF * 0.74, ct);
        o.frequency.exponentialRampToValueAtTime(peakF, ct + dur * 0.32);
        o.frequency.exponentialRampToValueAtTime(peakF * 0.64, ct + dur);
        const amp = 0.052 * distGain * (1 - i * 0.14);
        g.gain.setValueAtTime(0.0001, ct);
        g.gain.linearRampToValueAtTime(amp, ct + dur * 0.22);
        g.gain.exponentialRampToValueAtTime(0.0004, ct + dur);
        chain(o, bp, lp, g);
        route(g, { pan, send: 0.68 });
        o.start(ct);
        o.stop(ct + dur + 0.05);
        endOf(o);
        ct += dur + rr(0.11, 0.22);
      }
    }

    // Cá voi xa dưới Vực Sâu: rất thưa, chìm trong vang
    function whaleCall() {
      const pan = rr(-0.7, 0.7);
      if (recShot('whale', -1, { g: rr(0.3, 0.45), rate: rr(0.78, 0.95), lp: 900, pan, send: 0.9, atk: 0.4, rel: 1.0 })) return;
      toneShot({ type: 'sine', f0: rr(150, 190), f1: rr(95, 120), dur: 2.6, g: 0.05, atk: 0.7, lp: 600, pan, send: 0.9 });
    }

    // Hạt mưa lớn gõ lẻ lên vành nón lá quanh đầu
    function hatDrop() {
      const t = ctx.currentTime + 0.005;
      const bamboo = rnd() < 0.4;
      const f = bamboo ? rr(290, 540) : rr(620, 1180);
      const p = rr(-0.75, 0.75);
      noiseShot({ buf: 'pink', t, dur: rr(0.025, 0.055), type: 'bandpass', f0: f, f1: f * 0.72, q: bamboo ? 4.5 : 3.5, g: rr(0.04, 0.09), atk: 0.008, pan: p });
    }

    // Sóng lớn đập mạn thúng khi biển động / bão
    function bigWave(str) {
      const t = ctx.currentTime + 0.005, k = 0.35 + 0.65 * sat(str === undefined ? 0.65 : str);
      toneShot({ type: 'sine', f0: 82, f1: 38, t, dur: 0.38, g: 0.36 * k, atk: 0.008 });
      noiseShot({ buf: 'brown', t, dur: 1.5, type: 'lowpass', f0: 145, g: 0.62 * k, atk: 0.04, hold: 0.1 });
      noiseShot({ buf: 'pink', t: t + 0.02, dur: 1.2 + 0.6 * k, type: 'lowpass', f0: 1650, f1: 420, hp: 160, g: 0.34 * k, atk: 0.05, pan: -0.48, send: 0.18 });
      noiseShot({ buf: 'pink', t: t + 0.07, dur: 1.3 + 0.6 * k, type: 'lowpass', f0: 1480, f1: 380, hp: 160, g: 0.32 * k, atk: 0.08, pan: 0.48, send: 0.18 });
    }

    // Gió giật mạnh từng cơn
    let gustKick = 0;
    function gustSfx() {
      gustKick = 1.0;
      noiseShot({ buf: 'pink', dur: 2.5, type: 'bandpass', f0: 210, fm: 620, tm: 0.42, f1: 260, q: 1.5, g: 0.28, atk: 0.75, hold: 0.25, pan: rr(-0.55, 0.55), send: 0.2 });
    }

    // Sấm rền & sét đánh đồng bộ khoảng cách tia chớp (mọi tần số đều ấm, trầm hùng dưới 1.9 kHz)
    function thunder(dist) {
      const d = clamp(dist || 950, 60, 4500);
      const delay = Math.min(d / 343, 2.8);
      duckUntil = Math.max(duckUntil, ctx.currentTime + delay + 3.5);
      const t0 = ctx.currentTime + delay;
      const near = d < 520;
      const prox = sat(1 - d / 2200);
      const g = 0.28 + 0.72 * prox;
      const mainPan = rr(-0.55, 0.55);

      toneShot({ type: 'sine', f0: near ? 68 : 54, f1: 34, t: t0, dur: 2.2, g: 0.34 * g, atk: near ? 0.03 : 0.25 });
      if (recShot('thunder', near ? 1 : 0, { t: t0, g: (near ? 0.95 : 0.8) * g, lp: near ? 2600 : lerp(1500, 520, sat((d - 520) / 2000)), atk: near ? 0.01 : 0.18, rel: 1.6, pan: mainPan * 0.6, send: 0.3 })) return;
      if (near) {
        // Tiếng xé mây gần nhưng lọc dưới 1850 Hz để không gắt tai
        noiseShot({ buf: 'pink', t: t0, dur: 0.38, type: 'bandpass', f0: 1450, f1: 380, q: 0.9, g: 0.55 * g, atk: 0.006, pan: mainPan, send: 0.35 });
      }
      const rolls = near ? 6 : 4;
      let ts = t0 + (near ? 0.05 : 0.02);
      for (let i = 0; i < rolls; i++) {
        const dur = rr(1.5, 3.4);
        const f = (near ? 280 : 190) * rr(0.65, 1.15);
        noiseShot({
          buf: 'brown', t: ts, dur, rate: rr(0.65, 1.05),
          type: 'lowpass', f0: f, f1: f * 0.45, q: 0.85,
          g: 1.65 * g * Math.pow(0.78, i) * rr(0.7, 1.0),
          atk: i === 0 && near ? 0.035 : rr(0.14, 0.45),
          hold: 0.16, pan: clamp(mainPan + rr(-0.35, 0.35), -0.8, 0.8), send: 0.35
        });
        ts += rr(0.24, 0.62);
      }
    }

    // =========================================================================
    // TIẾNG THU THẬT (CC0, xem docs/audio-licenses.md)
    // Tải ngầm từng file sau lần chạm đầu. Chưa tải xong hoặc lỗi thì giữ tiếng tổng hợp ở trên.
    // Vòng lặp: mỗi file có 0.3 s đệm vòng ở hai đầu, phát đoạn giữa nên không lộ chỗ nối.
    // Tiếng lẻ: nhiều đoạn gộp chung một file, [giây bắt đầu, độ dài].
    // =========================================================================
    const REC_LOOP = { 'sea-bay': 20, 'sea-open': 22, 'sea-storm': 22, deep: 22, wind: 22, rain: 14 };
    const REC_SPR = {
      gull: [[0.08, 2.9], [3.1, 2.45], [5.67, 5.3]],
      thunder: [[0.08, 13.0], [13.2, 11.0]],
      oar: [[0.08, 1.05], [1.25, 1.05], [2.42, 1.0], [3.54, 1.0]],
      reel: [[0.08, 1.45], [1.65, 1.55]],
      creak: [[0.08, 2.05], [2.25, 1.2], [3.57, 2.0]],
      splash: [[0.08, 3.9], [4.1, 1.0]],
      whale: [[0.08, 3.6], [3.8, 2.4]],
      zither: [[0.08, 3.6], [3.8, 3.4]],
      flute: [[0.08, 3.4], [3.6, 2.6]]
    };
    // Mức đặt cho từng nền (file đã chuẩn hóa RMS khoảng -19..-22 dBFS)
    const BED_K = { 'sea-bay': 0.62, 'sea-open': 0.62, 'sea-storm': 0.9, deep: 0.52, wind: 0.36, rain: 0.6 };
    const REC = { buf: Object.create(null), queue: null, loaded: [], failed: [], beds: Object.create(null), reelNext: 0 };
    const recOff = opt.offline || (TW.q && TW.q.has('norec')) || typeof fetch !== 'function' ||
      typeof location === 'undefined' || !/^https?:$/.test(location.protocol);
    const has = (n) => !!REC.buf[n];

    // Nhóm lọc cho nền: biển gần (bay/open/storm) mềm dần về đêm; Vực Sâu cắt gần hết dải cao và vọng như dưới nước
    const bedLP = BQ('lowpass', 5000, 0.6);
    bedLP.connect(bus.sea);
    const deepLP = BQ('lowpass', 950, 0.65);
    deepLP.connect(bus.sea);
    const deepSend = G(0.55);
    deepLP.connect(deepSend); deepSend.connect(sfxRev);
    const windLP = BQ('lowpass', 1600, 0.7);
    windLP.connect(bus.wind);

    function decodeRec(ab) {
      return new Promise((ok, no) => {
        let p;
        try { p = ctx.decodeAudioData(ab, ok, no); } catch (e) { no(e); return; }
        if (p && p.then) p.then(ok, no);
      });
    }
    function recQueue() {
      const z = zoneNow();
      const bed = ['sea-bay', 'sea-open', 'deep'][z.zone] || 'sea-bay';
      const all = [bed, 'splash', 'reel', 'wind', 'oar', 'sea-bay', 'sea-open', 'deep', 'sea-storm', 'rain',
        'gull', 'creak', 'thunder', 'whale', 'zither', 'flute'];
      return all.filter((n, i) => all.indexOf(n) === i);
    }
    function recNext() {
      if (!REC.queue.length) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') { setTimeout(recNext, 1500); return; }
      const name = REC.queue.shift();
      fetch('assets/audio/' + name + '.mp3')
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then(decodeRec)
        .then((b) => { REC.buf[name] = b; REC.loaded.push(name); recReady(name); })
        .catch(() => { REC.failed.push(name); })
        .then(() => { setTimeout(recNext, 160); });
    }
    function loadRec() {
      if (REC.queue || recOff) return;
      REC.queue = recQueue();
      setTimeout(recNext, 250); // nhường khung hình đầu sau cú chạm
    }
    function bedSrc(buf, L, off) {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      const pad = Math.max(0, (buf.duration - L) / 2);
      s.loop = true;
      s.loopStart = pad;
      s.loopEnd = pad + L;
      s.start(ctx.currentTime + 0.03, pad + (off % L));
      nodeCount++;
      return s;
    }
    function recReady(name) {
      if (REC_LOOP[name]) {
        const buf = REC.buf[name], L = Math.min(REC_LOOP[name], buf.duration - 0.05);
        const g = G(0), dest = name === 'deep' ? deepLP : name === 'wind' ? windLP : name === 'rain' ? bus.rain : bedLP;
        g.connect(dest);
        // Hai đầu phát lệch nhau nửa vòng, đặt trái/phải cho nền rộng mà vẫn chỉ một file mono
        const pair = name !== 'wind';
        const srcs = [];
        const a = bedSrc(buf, L, rnd() * L);
        if (pair && hasPan) {
          const pl = PAN(-0.5), pr = PAN(0.5), b2 = bedSrc(buf, L, rnd() * L + L * 0.5);
          a.connect(pl); pl.connect(g); b2.connect(pr); pr.connect(g); srcs.push(a, b2);
        } else { a.connect(g); srcs.push(a); }
        REC.beds[name] = { g, srcs };
      }
      const music = window.CV && CV.audio && CV.audio.music;
      if ((name === 'zither' || name === 'flute') && music && music.setSample) music.setSample(name, REC.buf[name], REC_SPR[name]);
    }
    // Phát một đoạn trong file tiếng lẻ. Trả về false nếu chưa có file (để dùng tiếng tổng hợp).
    function recShot(name, idx, o) {
      const b = REC.buf[name];
      if (!b) return false;
      const list = REC_SPR[name];
      const sl = list[idx == null || idx < 0 ? (rnd() * list.length) | 0 : Math.min(idx, list.length - 1)];
      shotNodes = [];
      const t = T0(o.t), s = track(ctx.createBufferSource());
      s.buffer = b;
      const rate = o.rate || 1;
      s.playbackRate.value = rate;
      const len = Math.min(sl[1], o.dur || sl[1]), end = t + len / rate;
      const atk = o.atk || 0.008, rel = Math.min(o.rel || 0.08, (end - t) * 0.5);
      const g = G(0);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(o.g, t + atk);
      g.gain.setValueAtTime(o.g, Math.max(t + atk + 0.001, end - rel));
      g.gain.linearRampToValueAtTime(0.0001, end);
      s.connect(g);
      let n = g;
      if (o.lp) { const f = BQ('lowpass', o.lp, 0.7); g.connect(f); n = f; }
      route(n, o);
      s.start(t, sl[0]);
      s.stop(end + 0.03);
      endOf(s);
      return true;
    }

    // Tiếng câu cá (bite.js) đi kèm tiếng thu thật khi đã tải; vẫn giữ một phần tiếng tổng hợp làm lõi.
    const softSfx = G(0.45);
    softSfx.connect(sfx);
    (function wrapBite() {
      const B = window.CV && CV.audio && CV.audio.bite;
      if (!B || B.__rec) return;
      const orig = {};
      ['cast', 'lineStrain', 'lineZip', 'fishThrash', 'landed', 'escaped'].forEach((k) => { if (B[k]) orig[k] = B[k]; });
      B.__rec = true;
      const soft = (out) => (out === sfx ? softSfx : out);
      const wrap = (k, fn) => {
        if (!orig[k]) return;
        B[k] = function (c, t, out, arg) {
          let hit = false;
          if (c === ctx) { try { hit = fn(out, arg); } catch (e) { hit = false; } }
          return orig[k].call(B, c, t, hit ? soft(out) : out, arg);
        };
      };
      wrap('cast', (out) => recShot('reel', 0, { g: 0.22, dur: 0.55, rate: 1.15, rel: 0.2, out, pan: 0.2 }));
      wrap('lineStrain', (out, ten) => {
        const k = sat(+ten || 0), now = ctx.currentTime;
        if (now < REC.reelNext) return has('reel');
        REC.reelNext = now + rr(0.55, 0.8);
        return recShot('reel', -1, { g: 0.2 + 0.32 * k, dur: rr(0.55, 0.8), rate: 0.85 + 0.35 * k, atk: 0.04, rel: 0.18, out, pan: rr(-0.15, 0.25) });
      });
      wrap('lineZip', (out) => recShot('reel', 0, { g: 0.5, dur: 0.5, rate: 1.3, rel: 0.12, out }));
      wrap('fishThrash', (out, pull) => recShot('splash', 1, { g: 0.5 + 0.4 * sat(pull || 0.6), dur: rr(0.55, 0.95), rate: rr(0.9, 1.2), rel: 0.2, out, pan: rr(-0.3, 0.3), send: 0.1 }));
      wrap('landed', (out) => recShot('splash', 0, { g: 0.62, dur: 2.4, rel: 0.6, out, send: 0.12 }));
      wrap('escaped', (out) => recShot('splash', 1, { g: 0.55, rate: 0.9, rel: 0.25, out, pan: rr(-0.4, 0.4), send: 0.15 }));
    })();

    // Vùng hiện tại (0 Vịnh nhà, 1 Khơi xa, 2 Vực Sâu) và ở nhà hay không
    function zoneNow() {
      let zone = 0, home = false;
      try { zone = TW.stages && TW.stages.current ? (TW.stages.current() | 0) : 0; } catch (e) { zone = 0; }
      try {
        const G0 = TW.game;
        home = !!((G0 && G0.prog && G0.prog() && G0.prog().family && G0.prog().family.atHome) || (G0 && G0.state && G0.state.state === 'home'));
      } catch (e) { home = false; }
      return { zone: clamp(zone, 0, 2), home };
    }

    // =========================================================================
    // TRẠNG THÁI CHUYỂN CẢNH THỜI TIẾT & THEO DÕI CÂU CÁ TỰ ĐỘNG
    // =========================================================================
    const sm = {
      first: true,
      sea: 0.38, lap: 0.30, breeze: 0.14, howl: 0.0, rain: 0.0, patter: 0.0, storm: 0.04,
      night: 0.0, gust: 0.0, speed: 0.0,
      z0: 1, z1: 0, z2: 0, home: 0, recSea: 0, recWind: 0, recRain: 0
    };
    const meta = {
      mood: 'calm', nextMood: 'calm', blend: 0, hour: 6.5, day: 1, manualMood: null
    };
    const timers = {
      surge: 0,
      nextLap: 1.5,
      nextGull: 5.5,
      nextCreak: 2.0,
      nextDrop: 0.4,
      nextWaveSlam: 7.0,
      nextAmbientThunder: 12.0,
      nextWhale: 14.0,
      oarCD: 0,
      oarSide: 1,
      lastRoll: 0,
      lastPitch: 0,
      lastFlash: 0
    };
    const fishWatch = {
      prevState: 'sail',
      prevFlight: 1,
      prevTell: null,
      strainCD: 0,
      thrashCD: 0
    };

    let T = 0, lastNow = -1;

    function watchFishing(h) {
      const game = TW.game;
      const biteApi = window.CV && CV.audio && CV.audio.bite;
      if (!game || !game.state || !biteApi) return;

      const Gst = game.state;
      const rig = game.rig || {};
      const st = Gst.state || 'sail';
      const now = ctx.currentTime;

      // 1. Vung cần tre khi vừa chuyển sang 'cast' (hoặc thả câu lại)
      if (st === 'cast' && (fishWatch.prevState !== 'cast' || rig.flight < fishWatch.prevFlight - 0.3)) {
        biteApi.cast(ctx, now, sfx);
      }

      // 2. Phao rơi chạm nước khi đường bay phao vừa hoàn tất (cast -> wait)
      if (st === 'wait' && fishWatch.prevState === 'cast') {
        biteApi.bobberDrop(ctx, now, sfx);
      }

      // 3. Trong lúc ghì cá ('fight'): tiếng dây căng êm + cá quẫy nước + thúng tre kẽo kẹt
      if (st === 'fight' && rig.fighting) {
        fishWatch.strainCD -= h;
        fishWatch.thrashCD -= h;
        const tens = rig.tension || 0;
        const pull = rig.pull || 0;

        const tellJustStarted = rig.tell && !fishWatch.prevTell;
        if ((tellJustStarted || pull > 0.62) && fishWatch.thrashCD <= 0) {
          biteApi.fishThrash(ctx, now, sfx, Math.max(pull, tellJustStarted ? 0.7 : 0.5));
          fishWatch.thrashCD = rr(0.48, 0.88);
          if (tens > 0.55 && rnd() < 0.45) bambooCreak(tens * 0.8);
        }
        fishWatch.prevTell = rig.tell;
      } else {
        fishWatch.prevTell = null;
      }

      // 4. Cá sổng khi kết thúc ghì dây mà không đứt dây, không lên thúng
      if (st === 'result' && fishWatch.prevState === 'fight') {
        if (Gst.last && Gst.last.result === 'escaped' && biteApi.escaped) {
          biteApi.escaped(ctx, now, sfx);
        }
      }

      fishWatch.prevState = st;
      fishWatch.prevFlight = rig.flight !== undefined ? rig.flight : 1;
    }

    function update(dt, S, hud) {
      S = S || TW.state || {};
      const now = ctx.currentTime;
      const fi = lastNow < 0 ? (dt || 0.016) : Math.max(0.001, now - lastNow);
      lastNow = now;
      const h = Math.min(fi, 0.25);
      T += h;

      // 1. Đọc đồng hồ ảo & thời tiết từ clock.js / sky.js (hoặc override)
      const clk = resolveClock(S);
      const sky = resolveSky(clk, meta.manualMood, S);
      meta.hour = clk.hour;
      meta.day = clk.day;
      meta.mood = sky.mood;
      meta.nextMood = sky.next;
      meta.blend = sky.blend;

      const pA = WEATHER_PROFILES[sky.mood] || WEATHER_PROFILES.calm;
      const pB = WEATHER_PROFILES[sky.next] || pA;
      const bl = sky.blend;

      let wantSea = lerp(pA.sea, pB.sea, bl);
      let wantLap = lerp(pA.lap, pB.lap, bl);
      let wantBreeze = lerp(pA.breeze, pB.breeze, bl);
      let wantHowl = lerp(pA.howl, pB.howl, bl);
      let wantRain = lerp(pA.rain, pB.rain, bl);
      let wantPatter = lerp(pA.patter, pB.patter, bl);
      let wantStorm = lerp(pA.storm, pB.storm, bl);

      // Hỗ trợ ghi đè trực tiếp ?storm= và ?rain= trên URL khi test đồ họa/âm thanh
      if (TW.q && TW.q.has('storm')) {
        wantStorm = sat(TW.qf('storm', wantStorm));
        wantSea = Math.max(wantSea, 0.35 + 0.65 * wantStorm);
        wantHowl = Math.max(wantHowl, sstep(0.35, 0.9, wantStorm));
      }
      if (TW.q && TW.q.has('rain')) {
        wantRain = sat(TW.qf('rain', wantRain));
        wantPatter = sat(wantRain * 1.1);
      }

      const wantNight = nightFactorOfHour(clk.hour);

      // Chuyển cảnh mượt 5–8 giây (tau = 1.85s -> ~5.5s đạt 95%, ~7.5s đạt 98.5%, không cắt cụt)
      if (sm.first) {
        sm.first = false;
        sm.sea = wantSea; sm.lap = wantLap; sm.breeze = wantBreeze; sm.howl = wantHowl;
        sm.rain = wantRain; sm.patter = wantPatter; sm.storm = wantStorm; sm.night = wantNight;
      } else {
        const kw = 1 - Math.exp(-h / 1.85);
        sm.sea += (wantSea - sm.sea) * kw;
        sm.lap += (wantLap - sm.lap) * kw;
        sm.breeze += (wantBreeze - sm.breeze) * kw;
        sm.howl += (wantHowl - sm.howl) * kw;
        sm.rain += (wantRain - sm.rain) * kw;
        sm.patter += (wantPatter - sm.patter) * kw;
        sm.storm += (wantStorm - sm.storm) * kw;
        sm.night += (wantNight - sm.night) * (1 - Math.exp(-h / 3.0));
      }

      const b = S.boat || {}, w = S.wind || {};
      const gustRaw = sat((w.gust || 0) * 2.2);
      sm.gust = damp(sm.gust, gustRaw, 2.5, h);
      sm.speed = damp(sm.speed, Math.abs(b.speed || 0), 3.0, h);
      gustKick *= Math.exp(-h / 1.4);
      const gust = Math.min(1.3, sm.gust + gustKick * 0.65);

      const nz = (rate, k) => TW.noise2(T * rate + k * 29.3, k * 7.1, 911);

      // Vùng biển: Vịnh nhà (0), Khơi xa (1), Vực Sâu (2); chuyển vùng hòa mượt ~3 giây
      const zn = zoneNow();
      const kz = 1 - Math.exp(-h / 1.1);
      sm.z0 += ((zn.zone === 0 ? 1 : 0) - sm.z0) * kz;
      sm.z1 += ((zn.zone === 1 ? 1 : 0) - sm.z1) * kz;
      sm.z2 += ((zn.zone === 2 ? 1 : 0) - sm.z2) * kz;
      sm.home += ((zn.home ? 1 : 0) - sm.home) * kz;
      // Tiếng thu thật hòa vào dần ~2 giây khi vừa tải xong; tiếng tổng hợp lùi lại tương ứng
      const kr = 1 - Math.exp(-h / 0.7);
      sm.recSea += ((has('sea-bay') || has('sea-open') || has('deep') || has('sea-storm') ? 1 : 0) - sm.recSea) * kr;
      sm.recWind += ((has('wind') ? 1 : 0) - sm.recWind) * kr;
      sm.recRain += ((has('rain') ? 1 : 0) - sm.recRain) * kr;
      const synSea = 1 - 0.82 * sm.recSea, synWind = 1 - 0.78 * sm.recWind, synRain = 1 - 0.85 * sm.recRain;

      // 2. Điều khiển lớp Biển (Sea Swell & Hull Lap) — đêm dịu xuống ~28% cho cảm giác biển đêm lặng
      const nightCalm = 1 - 0.28 * sm.night * (1 - sm.storm);
      const seaLvl = sm.sea * nightCalm;
      timers.surge += h * TAU / (8.4 * (0.85 + 0.35 * nz(0.05, 1)));
      const wL = Math.pow(0.5 + 0.5 * Math.sin(timers.surge), 2.1);
      const wR = Math.pow(0.5 + 0.5 * Math.sin(timers.surge - 0.85 - 0.4 * nz(0.06, 2)), 2.1);

      // Khi chưa có tiếng thu, tiếng tổng hợp cũng đổi màu theo vùng: Vực Sâu trầm tối, Khơi xa sóng dài hơn
      const zDark = 1 - 0.5 * sm.z2, zDeep = 1 + 0.9 * sm.z2 + 0.35 * sm.z1;
      drive('sea.d', SEA.deep.g.gain, 0.28 * Math.pow(seaLvl, 1.15) * (0.75 + 0.4 * wL) * zDeep * (1 - 0.6 * sm.recSea), 0.35);
      drive('sea.l', SEA.surfL.g.gain, 0.58 * seaLvl * (0.24 + 0.85 * wL) * synSea * (1 - 0.35 * sm.z2), 0.24);
      drive('sea.r', SEA.surfR.g.gain, 0.58 * seaLvl * (0.24 + 0.85 * wR) * synSea * (1 - 0.35 * sm.z2), 0.24);
      drive('sea.lf', SEA.surfL.f.frequency, (320 + (820 + 650 * sm.storm) * wL) * zDark, 0.28);
      drive('sea.rf', SEA.surfR.f.frequency, (320 + (820 + 650 * sm.storm) * wR) * zDark, 0.28);

      // Nền thu thật theo vùng + ngày/đêm + bão
      const stormK = sstep(0.25, 0.85, sm.storm);
      const nightK = sm.night * (1 - stormK);
      const nightSoft = 1 - 0.4 * nightK;
      const seaAmt = 0.72 + 0.5 * sm.sea;
      const homeK = 1 - 0.35 * sm.home;
      const bedGain = (name, v, tc) => { const bd = REC.beds[name]; if (bd) drive('bed.' + name, bd.g.gain, BED_K[name] * Math.max(0, v), tc || 0.3); };
      bedGain('sea-bay', sm.z0 * (1 - stormK) * seaAmt * nightSoft * homeK * (0.82 + 0.3 * wL));
      bedGain('sea-open', sm.z1 * (1 - 0.85 * stormK) * seaAmt * nightSoft * (0.5 + 0.75 * wL), 0.45);
      bedGain('deep', sm.z2 * (1 - 0.45 * stormK) * (1 - 0.3 * nightK) * (0.8 + 0.3 * wR), 0.6);
      bedGain('sea-storm', stormK * (0.7 * sm.z0 + sm.z1 + 0.75 * sm.z2) * (0.85 + 0.3 * wL));
      bedGain('wind', (0.12 * sm.z0 + 0.55 * sm.z1 + 0.25 * sm.z2 + 0.7 * sm.breeze + 1.1 * sm.howl) * (1 + 0.6 * gust) * (1 - 0.3 * nightK) * homeK, 0.35);
      bedGain('rain', sm.rain * 1.1, 0.4);
      drive('bed.lp', bedLP.frequency, lerp(5000, 2300, nightK) * (1 - 0.25 * sm.home), 0.8);
      drive('bed.dlp', deepLP.frequency, lerp(950, 720, nightK), 0.8);
      drive('bed.wlp', windLP.frequency, 900 + 1100 * sat(sm.howl + 0.5 * gust), 0.4);
      if (REC.beds.wind) for (const s of REC.beds.wind.srcs) drive('bed.wr', s.playbackRate, 0.92 + 0.14 * sat(gust), 0.6);

      const spNorm = sat(sm.speed / 4.5);
      drive('sea.h', SEA.hull.g.gain, (0.12 * sm.lap + 0.26 * spNorm) * (0.45 + 0.8 * nz(3.2, 3)), 0.12);
      drive('sea.hf', SEA.hull.f.frequency, 340 + 360 * nz(1.9, 4) + 180 * spNorm, 0.14);

      // 3. Điều khiển lớp Gió (Breeze & Storm Howl)
      drive('wnd.b', WND.breeze.g.gain, synWind * 0.36 * sm.breeze * (0.65 + 0.55 * nz(0.18, 5)) * (1 + 0.55 * gust), 0.28);
      drive('wnd.bf', WND.breeze.f.frequency, 195 + 170 * nz(0.12, 6) + 95 * gust, 0.32);
      drive('wnd.m', WND.lowMoan.g.gain, synWind * 0.55 * (sm.howl + 0.25 * sm.z1) * (0.45 + 0.65 * nz(0.09, 7)), 0.35);
      drive('wnd.hl', WND.howlL.g.gain, synWind * 0.95 * (sm.howl + 0.2 * sm.z1) * Math.pow(nz(0.15, 8), 1.6) * (1 + 0.7 * gust), 0.25);
      drive('wnd.hlf', WND.howlL.f.frequency, 310 + 280 * nz(0.08, 9) + 80 * gust, 0.35);
      drive('wnd.hr', WND.howlR.g.gain, synWind * 0.82 * (sm.howl + 0.2 * sm.z1) * Math.pow(nz(0.13, 10), 1.6) * (1 + 0.7 * gust), 0.25);
      drive('wnd.hrf', WND.howlR.f.frequency, 440 + 340 * nz(0.10, 11) + 90 * gust, 0.35);

      // 4. Điều khiển lớp Mưa rào & Lộp độp nón lá/thúng
      const rn = sm.rain;
      drive('rn.l', RN.washL.g.gain, synRain * 0.44 * rn * (0.85 + 0.25 * nz(0.25, 12)), 0.25);
      drive('rn.r', RN.washR.g.gain, synRain * 0.44 * rn * (0.85 + 0.25 * nz(0.28, 13)), 0.25);
      drive('rn.p', RN.patter.g.gain, 0.30 * sm.patter, 0.25);
      drive('rn.pr', RN.patter.s.playbackRate, 0.88 + 0.24 * sm.patter, 0.5);

      // 5. Điều khiển lớp Côn trùng đêm (chỉ ngân êm khi trời đêm và không mưa bão lớn)
      const family=TW.game?.prog?.()?.family, boat=TW.boat?.rest;
      const nearShore=family?.atHome ? 1 : boat && family ? sat(1-Math.max(Math.hypot(boat.px,boat.pz)/18,family.seaHours/.75)) : 0;
      timers.shoreCall=(timers.shoreCall ?? 12)-h;
      if(nearShore>.15 && timers.shoreCall<=0 && sm.storm<.25){
        timers.shoreCall=rr(45,90);
        const dawn=clk.hour>=4.8 && clk.hour<7;
        if(dawn || sm.night>.75){
          const notes=dawn?[410,525,640,490]:[175,148];
          notes.forEach((f,i)=>toneShot({type:'triangle',f0:f,f1:f*(dawn?.92:.66),t:ctx.currentTime+i*.2,dur:dawn&&i===3?.45:.14,g:.036*nearShore,atk:.03,lp:1200}));
        }
      }
      const nightClear = nearShore * sm.night * (1 - sat(sm.rain * 1.5)) * (1 - sat((sm.storm - 0.35) * 1.8));
      drive('ngt.o', NGT.out.gain, 0.032 * nightClear, 0.4);
      if (nightClear > 0.02) {
        const pulse1 = Math.pow(0.5 + 0.5 * Math.sin(T * 15.5), 2.0) * sstep(0.28, 0.62, nz(0.35, 14));
        const pulse2 = Math.pow(0.5 + 0.5 * Math.sin(T * 13.2 + 1.7), 2.0) * sstep(0.32, 0.66, nz(0.29, 15));
        drive('ngt.v1', NGT.v1.gain, pulse1, 0.04);
        drive('ngt.v2', NGT.v2.gain, pulse2, 0.04);
      }

      const paused = S.phase === 'paused';
      // Lúc ghì cá, nền biển lùi nhẹ để tiếng cá cắn / dây căng luôn nghe rõ
      const fightNow = !!(TW.game && TW.game.rig && TW.game.rig.fighting);
      const quiet = TW.starJelly?.quiet() || 0;
      drive('amb.g', amb.gain, paused ? 0.32 : fightNow ? 0.7 : 0.92 - .55 * quiet, fightNow ? 0.12 : 0.4);

      // 6. Kích hoạt các sự kiện tự nhiên theo thời gian thực
      if (!paused) {
        // Tiếng nước vỗ mạn thúng lẻ tẻ
        timers.nextLap -= h;
        if (timers.nextLap <= 0) {
          waterLap(0.35 + 0.65 * sm.lap);
          timers.nextLap = rr(1.3, 3.6) / (0.65 + sm.lap) * (1 + 0.8 * nightK + 0.6 * sm.z2);
        }

        // Tiếng mái chèo khua nước khi người chơi đang kéo chèo
        const gInp = TW.game && TW.game.input;
        const padMag = gInp ? Math.hypot(gInp.mx || 0, gInp.mz || 0) : 0;
        const pod=!!TW.seaFx?.pod?.active;
        if(pod&&!timers.pod)toneShot({type:'sine',f0:760,f1:1190,dur:.24,g:.04,atk:.065});
        timers.pod=pod;
        timers.oarCD -= h;
        if (padMag > 0.1 && timers.oarCD <= 0) {
          oarStroke(0.45 + 0.55 * sat(padMag), timers.oarSide);
          timers.oarSide = -timers.oarSide;
          timers.oarCD = lerp(1.38, 0.96, sat(padMag));
        }

        // Tiếng thúng tre kẽo kẹt khi nghiêng lắc trên sóng
        const dRoll = Math.abs((b.roll || 0) - timers.lastRoll);
        const dPitch = Math.abs((b.pitch || 0) - timers.lastPitch);
        timers.lastRoll = b.roll || 0;
        timers.lastPitch = b.pitch || 0;
        timers.nextCreak -= h * (0.4 + 1.2 * sm.storm + (dRoll + dPitch) * 14) * (1 - 0.4 * nightK);
        if (timers.nextCreak <= 0) {
          bambooCreak(0.3 + 0.7 * sm.storm);
          timers.nextCreak = rr(2.4, 5.8);
        }

        // Chim hải âu: ban ngày, trời êm, chủ yếu ở Vịnh nhà; Khơi xa rất hiếm; Vực Sâu và ban đêm không có
        const gullZone = sm.z0 + 0.12 * sm.z1;
        if (sm.night < 0.35 && sm.storm < 0.42 && sm.rain < 0.25 && gullZone > 0.1) {
          timers.nextGull -= h;
          if (timers.nextGull <= 0) {
            if (rnd() < gullZone) seagullCall();
            timers.nextGull = rr(14.0, 29.0) * (sm.z0 > 0.5 ? 0.75 : 1);
          }
        }

        // Vực Sâu: tiếng cá voi vọng xa thật thưa (ban đêm còn thưa hơn)
        if (sm.z2 > 0.5 && sm.storm < 0.6) {
          timers.nextWhale -= h;
          if (timers.nextWhale <= 0) {
            whaleCall();
            timers.nextWhale = rr(28, 55) * (1 + 0.6 * nightK);
          }
        }

        // Hạt mưa rơi điểm xuyết lên vành nón lá
        if (sm.patter > 0.15) {
          timers.nextDrop -= h * (0.6 + 2.4 * sm.patter);
          if (timers.nextDrop <= 0) {
            hatDrop();
            timers.nextDrop = rr(0.16, 0.52);
          }
        }

        // Sóng lớn đập mạn thúng khi biển động / bão
        if (sm.storm > 0.52) {
          timers.nextWaveSlam -= h * (0.5 + sm.storm);
          if (timers.nextWaveSlam <= 0) {
            bigWave(sm.storm);
            timers.nextWaveSlam = rr(5.5, 11.5);
          }
        }

        // Đồng bộ chớp sét nếu S.flash nháy sáng mà chưa qua sự kiện, kèm sấm rền xa khi đang bão
        const fl = S.flash || 0;
        if (fl > 0.65 && timers.lastFlash <= 0.2) {
          timers.nextAmbientThunder = rr(11.0, 20.0);
        }
        timers.lastFlash = fl;

        if (sm.storm > 0.68) {
          timers.nextAmbientThunder -= h;
          if (timers.nextAmbientThunder <= 0) {
            thunder(rr(1050, 2300));
            timers.nextAmbientThunder = rr(10.5, 19.5);
          }
        }

        // Theo dõi các trạng thái câu cá (vung cần, phao rơi, dây căng, cá quẫy, cá sổng)
        watchFishing(h);
      }

      // 7. Điều khiển Nhạc nền thư giãn (CV.audio.music)
      const inVortex = TW.tornado?.phase === 'warn' || TW.tornado?.phase === 'chase';
      const duck = now < duckUntil || inVortex ? 0.24 : 1 - 0.55 * sm.rain;
      drive('music.duck', musicDuck.gain, duck, duck < 0.5 ? 0.035 : 0.65);
      drive('music.wetDuck', wetDuck.gain, duck, duck < 0.5 ? 0.035 : 0.65);
      const music = window.CV && CV.audio && CV.audio.music;
      if (music && !opt.skipGlobalMusic) {
        music.attach(ctx, musIn, taps, musRev);
        let wishes = 0;
        try {
          const pr = TW.game && TW.game.prog && TW.game.prog();
          const sl = window.CV && CV.logic && CV.logic.save && CV.logic.save.seaLevel;
          wishes = pr ? (sl ? (sl(pr) | 0) : (pr.wishes | 0)) : 0;
        } catch (e) { wishes = 0; }
        const haloObj = TW.game && TW.game.halo;
        const fighting = !!(TW.game && TW.game.rig && TW.game.rig.fighting);
        music.update(h, {
          mood: meta.mood,
          nextMood: meta.nextMood,
          moodBlend: meta.blend,
          hour: meta.hour,
          wishes: wishes,
          halo: !!(haloObj && haloObj.on),
          haloProximity: haloObj && haloObj.on ? sat(haloObj.k || 0.5) : 0,
          fighting: fighting,
          paused: paused,
          scene: zn.home ? 'home' : ['bay', 'open', 'deep'][zn.zone]
        });
      }

      if (meterOn && analyser && analyser.getFloatTimeDomainData) {
        analyser.getFloatTimeDomainData(meterBuf);
        for (let i = 0; i < meterBuf.length; i++) {
          const a = Math.abs(meterBuf[i]);
          if (a > meter.peak) meter.peak = a;
          meter.sum += a * a;
        }
        meter.n += meterBuf.length;
        meter.frames++;
      }
    }

    function event(name, data) {
      data = data || {};
      switch (name) {
        case 'sea-cue':
          if(data==='siren'){
            [392,494,440].forEach((f,i)=>toneShot({type:'sine',f0:f*.96,f1:f,t:ctx.currentTime+i*.48,dur:.65,g:.055,atk:.16}));
          } else if(data==='boat')toneShot({type:'triangle',f0:156,f1:147,dur:.75,g:.055,atk:.15});
          break;
        case 'bite':
          duckUntil = Math.max(duckUntil, ctx.currentTime + 0.9);
          break;
        case 'lightning':
          timers.nextAmbientThunder = rr(11.0, 20.0);
          thunder(data.dist);
          break;
        case 'gust':
          gustSfx();
          break;
        case 'bigWave':
          bigWave(data.strength);
          break;
        case 'bump':
          bambooCreak(clamp(data.strength || 0.6, 0.3, 1));
          waterLap(0.8);
          break;
        case 'ui:click':
          toneShot({ type: 'sine', f0: 360, f1: 260, dur: 0.055, g: 0.09, atk: 0.004 });
          break;
        default:
          break;
      }
    }

    function setMaster(v, tc) {
      if (tc > 0) master.gain.setTargetAtTime(v, ctx.currentTime, tc);
      else master.gain.value = v;
    }
    function setSfxGate(on) {
      sfxRev.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.06);
      sfxGate.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.06);
    }
    function setMusGate(on) {
      musRev.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.08);
      musGate.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.08);
    }
    function setManualMood(m) {
      meta.manualMood = m && WEATHER_PROFILES[m] ? m : null;
    }

    function info() {
      const mInfo = window.CV && CV.audio && CV.audio.music ? CV.audio.music.info() : null;
      return {
        nodes: nodeCount,
        shots,
        liveShots: live,
        mood: meta.mood,
        nextMood: meta.nextMood,
        blend: Math.round(meta.blend * 100) / 100,
        hour: Math.round(meta.hour * 100) / 100,
        night: Math.round(sm.night * 100) / 100,
        levels: {
          sea: Math.round(sm.sea * 100) / 100,
          breeze: Math.round(sm.breeze * 100) / 100,
          howl: Math.round(sm.howl * 100) / 100,
          rain: Math.round(sm.rain * 100) / 100,
          patter: Math.round(sm.patter * 100) / 100,
          storm: Math.round(sm.storm * 100) / 100
        },
        music: mInfo,
        zone: { bay: Math.round(sm.z0 * 100) / 100, open: Math.round(sm.z1 * 100) / 100, deep: Math.round(sm.z2 * 100) / 100, home: Math.round(sm.home * 100) / 100 },
        rec: {
          off: !!recOff,
          loaded: REC.loaded.slice(),
          failed: REC.failed.slice(),
          pending: REC.queue ? REC.queue.length : -1,
          beds: Object.keys(REC.beds).reduce((o, k) => { o[k] = Math.round((lastV['bed.' + k] || 0) * 1000) / 1000; return o; }, {})
        },
        peak: Math.round(meter.peak * 1e4) / 1e4,
        rms: meter.n ? Math.round(Math.sqrt(meter.sum / meter.n) * 1e4) / 1e4 : 0
      };
    }

    return {
      ctx, update, event, setMaster, setSfxGate, setMusGate, setManualMood, info, loadRec,
      taps, master, sfxIn: sfx, musIn, revIn: musRev,
      meterOn(v) { meterOn = v; },
      meterReset() { meter.peak = 0; meter.sum = 0; meter.n = 0; meter.frames = 0; }
    };
  }

  // ===========================================================================
  // NÚT ICON BẬT/TẮT NHẠC & TIẾNG RIÊNG TRÊN GIAO DIỆN (#tw-ui, vùng chạm 44×44px)
  // ===========================================================================
  let btnMusic = null, btnSfx = null, audioWrap = null;
  const SVG_MUS_ON  = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>';
  const SVG_MUS_OFF = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V6l11-2v8"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/><line x1="3" y1="3" x2="21" y2="21"/></svg>';
  const SVG_SFX_ON  = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.8a9 9 0 0 1 0 12.4"/></svg>';
  const SVG_SFX_OFF = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>';

  function mountAudioButtons(A) {
    if (typeof document === 'undefined') return;
    const ui = document.getElementById('tw-ui');
    if (!ui || document.getElementById('tw-audio-ctl')) return;

    if (!document.getElementById('tw-audio-css')) {
      const st = document.createElement('style');
      st.id = 'tw-audio-css';
      st.textContent =
        '#tw-root #tw-audio-ctl{position:absolute;top:calc(10px + env(safe-area-inset-top,0px));right:calc(var(--hud-edge,12px) + 80px + env(safe-area-inset-right,0px));left:auto;bottom:auto;display:flex;gap:6px;z-index:5;pointer-events:none}' +
        '.w-abtn{pointer-events:auto;cursor:pointer;box-sizing:border-box;width:44px;height:44px;min-width:44px;min-height:44px;padding:0;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;border:1px solid rgba(224,205,168,.44);background:rgba(8,18,28,.62);color:#f0e6d2;text-shadow:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);transition:opacity .2s,background .2s,border-color .2s,transform .12s}' +
        '.w-abtn:hover{background:rgba(20,38,54,.82);border-color:#e0cda8}' +
        '.w-abtn:active{background:rgba(240,230,210,.24);transform:scale(.94)}' +
        '.w-abtn.w-off{opacity:.52;border-color:rgba(224,205,168,.22);background:rgba(8,18,28,.38)}' +
        '.w-showing .w-actl{visibility:hidden}';
      document.head.appendChild(st);
    }

    const wrap = audioWrap = document.createElement('div');
    wrap.id = 'tw-audio-ctl';
    wrap.className = 'w-actl';

    function makeBtn(id, onClick) {
      const b = document.createElement('button');
      b.id = id;
      b.type = 'button';
      b.className = 'w-abtn';
      const stop = (ev) => { ev.stopPropagation(); };
      b.addEventListener('pointerdown', stop);
      b.addEventListener('pointerup', stop);
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (!A._started) A.start();
        onClick();
      });
      wrap.appendChild(b);
      return b;
    }

    btnMusic = makeBtn('tw-btn-music', () => A.toggleMusic());
    btnSfx = makeBtn('tw-btn-sfx', () => A.toggleSfx());
    (document.getElementById('tw-top-actions') || ui).appendChild(wrap);
    if (window.CV && CV.i18n && CV.i18n.onChange) CV.i18n.onChange(() => syncAudioButtons(A));
    syncAudioButtons(A);
  }

  function syncAudioButtons(A) {
    const mOff = A.muted || A.musicMuted;
    const sOff = A.muted || A.sfxMuted;
    const en = !!(window.CV && CV.i18n && CV.i18n.lang() === 'en');
    if (btnMusic) {
      const ico = mOff ? SVG_MUS_OFF : SVG_MUS_ON;
      if (btnMusic._ico !== ico) { btnMusic._ico = ico; btnMusic.innerHTML = ico; }
      const lbl = mOff ? (en ? 'Music: Off' : 'Nhạc nền: Tắt') : (en ? 'Music: On' : 'Nhạc nền: Bật');
      btnMusic.title = lbl;
      btnMusic.setAttribute('aria-label', lbl);
      btnMusic.classList.toggle('w-off', mOff);
      btnMusic.setAttribute('aria-pressed', String(!mOff));
    }
    if (btnSfx) {
      const ico = sOff ? SVG_SFX_OFF : SVG_SFX_ON;
      if (btnSfx._ico !== ico) { btnSfx._ico = ico; btnSfx.innerHTML = ico; }
      const lbl = sOff ? (en ? 'Sea sounds: Off' : 'Tiếng biển: Tắt') : (en ? 'Sea sounds: On' : 'Tiếng biển: Bật');
      btnSfx.title = lbl;
      btnSfx.setAttribute('aria-label', lbl);
      btnSfx.classList.toggle('w-off', sOff);
      btnSfx.setAttribute('aria-pressed', String(!sOff));
    }
  }

  // ===========================================================================
  // PUBLIC API (TW.audio)
  // ===========================================================================
  const prefs = loadAudioPrefs();
  let ctx = null, eng = null, failed = false, inited = false, errors = 0, suspendTimer = 0, pendingMood = null;
  const EVENTS = ['sea-cue','lightning', 'gust', 'bigWave', 'bump', 'mood', 'ui:click'];
  const fail = (e) => { errors++; if (errors < 4 && window.console) console.warn('[TW.audio]', e && e.message ? e.message : e); };
  const hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';

  function shouldSleep() {
    return A.muted || (A.musicMuted && A.sfxMuted);
  }
  function wake() {
    if (ctx && ctx.state !== 'running' && !shouldSleep() && !hidden()) {
      try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { fail(e); }
    }
  }
  function sleep() {
    if (ctx && ctx.state === 'running') {
      try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) { fail(e); }
    }
  }

  const A = TW.audio = {
    muted: false,
    musicMuted: prefs.musicMuted,
    sfxMuted: prefs.sfxMuted,
    volume: 1,
    _started: false,
    _musIn: null,

    // Cho game.js gọi tiếng câu cá đi xuyên qua cổng tắt tiếng + bộ lọc êm tai + limiter tổng
    raw() {
      return eng && ctx && ctx.state === 'running'
        ? { ctx, out: eng.sfxIn, sfxOut: eng.sfxIn, musicOut: eng.musIn, taps: eng.taps }
        : null;
    },

    init() {
      if (inited) return;
      inited = true;
      EVENTS.forEach((n) => TW.on(n, (d) => A.event(n, d)));
      if (window.CV && CV.audio && CV.audio.music) {
        CV.audio.music.setMuted(A.muted || A.musicMuted);
      }
      mountAudioButtons(A);
      try {
        // Tính ngầm các mảng PCM rồi dựng sẵn đồ thị AudioContext ở trạng thái ngủ (0 tiếng động) ngay sau khi mở màn,
        // tránh hoàn toàn cú đơ ~560 ms của WASAPI Windows khi người chơi nhấp chuột lần đầu.
        scheduleAudioPrewarm(48000);
        setTimeout(() => {
          if (failed || eng || hidden() || TW.isTouch) return;
          try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            if (!ctx) { try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { ctx = new AC(); } }
            if (ctx && !eng) {
              eng = Engine(ctx, {});
              A._started = true;
              A._musIn = eng.musIn;
              if (pendingMood) eng.setManualMood(pendingMood);
              eng.setSfxGate(!(A.muted || A.sfxMuted));
              eng.setMusGate(!(A.muted || A.musicMuted));
              if (window.CV && CV.audio && CV.audio.music) CV.audio.music.setMuted(A.muted || A.musicMuted);
              eng.setMaster(shouldSleep() ? 0 : A.volume * 0.95, 0.35);
            }
          } catch (e) { /* trình duyệt chặn tạo sớm thì đợi cú chạm đầu */ }
        }, 520);
        document.addEventListener('visibilitychange', () => { if (hidden()) sleep(); else wake(); });
        const GEST = ['pointerdown', 'keydown', 'touchend'];
        const unlock = () => { if (failed) return; if (!eng) A.start(); else { wake(); try { eng.loadRec(); } catch (e) { /* bỏ qua */ } } };
        GEST.forEach((g) => window.addEventListener(g, unlock, true));
      } catch (e) { fail(e); }
    },

    start() {
      if (failed) return;
      try {
        if (!ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) { failed = true; return; }
          try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { ctx = new AC(); }
          try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* tùy trình duyệt */ }
        }
        wake(); // Xin phát ngay trong lần chạm, trước khi dựng đồ thị âm thanh.
        if (!eng) {
          eng = Engine(ctx, {});
          A._started = true;
          A._musIn = eng.musIn;
          if (pendingMood) eng.setManualMood(pendingMood);
          eng.setSfxGate(!(A.muted || A.sfxMuted));
          eng.setMusGate(!(A.muted || A.musicMuted));
          if (window.CV && CV.audio && CV.audio.music) {
            CV.audio.music.setMuted(A.muted || A.musicMuted);
          }
          eng.setMaster(shouldSleep() ? 0 : A.volume * 0.95, 0.35);
          if (TW.q && TW.q.has('audiodebug')) eng.meterOn(true);
        }
        eng.loadRec(); // Chỉ tải tiếng thu sau cú chạm đầu, từng file một, không chặn game
        mountAudioButtons(A);
        wake();
        if (shouldSleep()) sleep();
      } catch (e) { failed = true; eng = null; fail(e); }
    },

    update(dt) {
      if (!btnMusic && typeof document !== 'undefined') mountAudioButtons(A);
      if (audioWrap && TW.game && TW.game.state) {
        const G = TW.game.state;
        const atHome = !!(TW.game.prog && TW.game.prog()?.family?.atHome);
        const hide = !!(atHome || G.panel || G.state === 'show' || G.state === 'wish' || G.state === 'home');
        if (audioWrap.hidden !== hide) audioWrap.hidden = hide;
      }
      if (!eng || ctx.state !== 'running') return;
      try {
        eng.update(dt, TW.state);
      } catch (e) {
        fail(e);
        if (errors > 12) { eng = null; failed = true; sleep(); }
      }
    },

    event(name, data) {
      if (!eng || ctx.state !== 'running') return;
      try { eng.event(name, data); } catch (e) { fail(e); }
    },

    // Chuyển tâm trạng thời tiết trực tiếp (dùng để thử nghiệm hoặc gọi từ kịch bản: calm -> storm mượt 5-10s)
    setMood(moodId) {
      pendingMood = moodId || null;
      if (eng) eng.setManualMood(pendingMood);
      if (window.CV && CV.audio && CV.audio.music && moodId) {
        CV.audio.music.setMood(moodId);
      }
    },

    setMuted(b) {
      A.muted = !!b;
      syncAudioButtons(A);
      if (window.CV && CV.audio && CV.audio.music) {
        CV.audio.music.setMuted(A.muted || A.musicMuted);
      }
      if (!eng) return;
      try {
        clearTimeout(suspendTimer);
        if (shouldSleep()) {
          eng.setMaster(0, 0.05);
          suspendTimer = setTimeout(() => { if (shouldSleep()) sleep(); }, 400);
        } else {
          wake();
          eng.setSfxGate(!A.sfxMuted);
          eng.setMusGate(!A.musicMuted);
          eng.setMaster(A.volume * 0.95, 0.08);
        }
      } catch (e) { fail(e); }
    },

    setMusicMuted(b) {
      A.musicMuted = !!b;
      if (A.muted && !A.musicMuted) A.muted = false;
      saveAudioPrefs(A.musicMuted, A.sfxMuted);
      syncAudioButtons(A);
      if (window.CV && CV.audio && CV.audio.music) {
        CV.audio.music.setMuted(A.muted || A.musicMuted);
      }
      if (!eng) return;
      clearTimeout(suspendTimer);
      eng.setMusGate(!(A.muted || A.musicMuted));
      if (shouldSleep()) {
        eng.setMaster(0, 0.06);
        suspendTimer = setTimeout(() => { if (shouldSleep()) sleep(); }, 400);
      } else {
        wake();
        eng.setMaster(A.volume * 0.95, 0.08);
      }
    },

    setSfxMuted(b) {
      A.sfxMuted = !!b;
      if (A.muted && !A.sfxMuted) A.muted = false;
      saveAudioPrefs(A.musicMuted, A.sfxMuted);
      syncAudioButtons(A);
      if (!eng) return;
      clearTimeout(suspendTimer);
      eng.setSfxGate(!(A.muted || A.sfxMuted));
      if (shouldSleep()) {
        eng.setMaster(0, 0.06);
        suspendTimer = setTimeout(() => { if (shouldSleep()) sleep(); }, 400);
      } else {
        wake();
        eng.setMaster(A.volume * 0.95, 0.08);
      }
    },

    toggleMusic() { A.setMusicMuted(!A.musicMuted); return !A.musicMuted; },
    toggleSfx() { A.setSfxMuted(!A.sfxMuted); return !A.sfxMuted; },

    setVolume(v) {
      A.volume = sat(+v || 0);
      if (eng && !shouldSleep()) {
        try { eng.setMaster(A.volume * 0.95, 0.08); } catch (e) { fail(e); }
      }
    },

    debug(reset) {
      const d = {
        started: !!eng,
        failed,
        errors,
        muted: A.muted,
        musicMuted: A.musicMuted,
        sfxMuted: A.sfxMuted,
        volume: A.volume,
        state: ctx ? ctx.state : 'none',
        sampleRate: ctx ? ctx.sampleRate : 0,
        time: ctx ? Math.round(ctx.currentTime * 100) / 100 : 0
      };
      if (eng) {
        try {
          const i = eng.info();
          for (const k in i) d[k] = i[k];
          eng.meterOn(true);
          if (reset) eng.meterReset();
        } catch (e) { fail(e); }
      }
      return d;
    },
  };
})();
