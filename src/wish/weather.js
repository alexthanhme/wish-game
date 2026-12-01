// LÕI (Wish). Đạo diễn thời tiết & bầu trời theo giờ: đọc lịch CV.logic.clock / CV.logic.sky (Sol),
// chuyển mượt liên tục giữa 6 kiểu thời tiết (calm, wind, fog, rain, storm, squall) và chu kỳ ngày đêm 24 giờ.
(function () {
  'use strict';
  const TW = window.TW, S = TW.state;
  const LOOK = {
    calm:   { storm: 0.04, rain: 0.00, wind: 2.8,  bolts: 0.0,  gust: 0.00, fog: 0.00, cloudDim: 0.00 },
    wind:   { storm: 0.34, rain: 0.00, wind: 8.8,  bolts: 0.0,  gust: 0.26, fog: 0.04, cloudDim: 0.16 },
    fog:    { storm: 0.16, rain: 0.00, wind: 4.0,  bolts: 0.0,  gust: 0.08, fog: 0.85, cloudDim: 0.44 },
    rain:   { storm: 0.54, rain: 0.82, wind: 11.5, bolts: 0.0,  gust: 0.32, fog: 0.25, cloudDim: 0.66 },
    storm:  { storm: 0.90, rain: 0.95, wind: 19.5, bolts: 0.85, gust: 0.48, fog: 0.35, cloudDim: 0.88 },
    squall: { storm: 0.98, rain: 1.00, wind: 23.5, bolts: 1.55, gust: 0.68, fog: 0.35, cloudDim: 0.95 },
  };
  const W = {
    mood: null, manual: null, look: LOOK.calm, first: true,
    boltT: 5, flashT: -1, flashAmp: 1, flashN: 2, f1: 0.08, f2: 0.2,
    gustT: -1, gustDur: 6, gustPeak: 0.3, nextGust: 10, lastId: '',
  };

  function byId(id) {
    return CV.data.weather.find((x) => x.id === id) || CV.data.weather[0];
  }
  function applyMoodObj(m, silent) {
    if (!m) return;
    W.mood = m;
    if (m.id !== W.lastId) {
      W.lastId = m.id;
      if (!silent) TW.emit('mood', m);
    }
  }
  function set(id) {
    const m = CV.data.weather.find((x) => x.id === id);
    if (!m) return false;
    W.manual = m.id;
    applyMoodObj(m, false);
    if (TW.audio && TW.audio.setMood) TW.audio.setMood(m.id);
    return true;
  }
  function roll() {
    W.manual = null;
    const clk = CV.logic.clock.now(), sky = CV.logic.sky.at(clk.hour, clk.day);
    applyMoodObj(byId(sky.mood), false);
  }

  // Độ sáng ban ngày theo giờ (0 = đêm, 1 = ban ngày; bình minh 04:45-07:00, hoàng hôn 16:45-19:30)
  function dayLightAt(hr) {
    if (hr >= 4.75 && hr < 7) return TW.smoothstep(4.75, 7, hr);
    if (hr >= 7 && hr <= 16.75) return 1.0;
    if (hr > 16.75 && hr <= 19.5) return 1.0 - TW.smoothstep(16.75, 19.5, hr);
    return 0.0;
  }

  function strike() {
    const c = S.cam, b = S.boat, yaw = Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]);
    const front = Math.random() < 0.88, ang = front ? yaw + (Math.random() - 0.5) * 0.95 : Math.random() * 6.283;
    const dist = 360 + Math.random() * 620, x = b.x + Math.sin(ang) * dist, z = b.z + Math.cos(ang) * dist;
    const lt = S.lightning; lt.x = x; lt.y = 0; lt.z = z; lt.seed = 1 + ((Math.random() * 9973) | 0);
    W.flashT = 0; W.flashAmp = 1.05 + Math.random() * 0.45; W.flashN = Math.random() < 0.5 ? 3 : 2;
    W.f1 = 0.06 + Math.random() * 0.05; W.f2 = 0.15 + Math.random() * 0.08;
    TW.emit('lightning', { x, y: 0, z, dist });
  }

  function init() {
    if (TW.q.has('mood')) {
      const m = CV.data.weather.find((x) => x.id === TW.q.get('mood'));
      if (m) { W.manual = m.id; applyMoodObj(m, false); return; }
    }
    const clk = CV.logic.clock.now(), sky = CV.logic.sky.at(clk.hour, clk.day);
    applyMoodObj(byId(sky.mood), false);
  }

  const curL = { storm: 0.04, rain: 0, wind: 2.8, bolts: 0, gust: 0, fog: 0, cloudDim: 0 };
  const lookFields = Object.keys(curL);
  function update(dt) {
    if (S.phase === 'paused') return;
    const clk = CV.logic.clock.now();
    let hr = clk.hour;
    if (TW.q.has('night') && TW.qf('night', 0) > 0) hr = 22.0;
    S.hour = hr; // clock.now() đã áp dụng giờ xuất bến ?hour=.
    S.day = clk.day;

    let blend = 0, a = LOOK.calm, b = LOOK.calm;
    if (W.manual) {
      a = b = LOOK[W.manual] || LOOK.calm;
    } else {
      const sky = CV.logic.sky.at(hr, clk.day);
      a = LOOK[sky.mood] || LOOK.calm;
      b = LOOK[sky.next] || a;
      blend = sky.blend || 0;
      const domId = sky.mood;
      if (domId !== W.lastId) applyMoodObj(byId(domId), false);
    }

    S.weatherMood = W.mood.id;
    const k = W.first ? 1 : 1 - Math.exp(-dt / 3.0);
    W.first = false;
    for (const field of lookFields) {
      const target = TW.lerp(a[field], b[field], blend);
      curL[field] += (target - curL[field]) * k;
    }
    W.look = curL;
    S.storm = curL.storm;
    S.rain = curL.rain;
    S.wind.speed = curL.wind;
    S.fog = S.fogMood = curL.fog;
    S.cloudDim = curL.cloudDim;
    const sunDay = dayLightAt(hr);
    S.dawn = TW.qf('dawn', sunDay * (1 - .55 * curL.storm));

    // Đèn bão cạp sau: sáng ấm về đêm, trong sương mù dày hoặc mưa bão tối trời; dịu hẳn giữa ngày nắng
    const needLamp = Math.max(1 - sunDay, curL.fog * 0.75, curL.cloudDim * 0.8);
    const li = TW.lerp(0.08, 1.05, TW.smoothstep(0.15, 0.75, needLamp));
    S.lantern.intensity = TW.damp(S.lantern.intensity, li, 2.2, dt);
    S.lantern.flicker = 0.91 + 0.09 * Math.sin(S.time * 8.7) * Math.sin(S.time * 3.5 + 1.3);

    // Gió giật từng cơn
    if (W.gustT >= 0) {
      W.gustT += dt; const q = W.gustT, D = W.gustDur;
      S.wind.gust = W.gustPeak * TW.smoothstep(0, 1.4, q) * (1 - TW.smoothstep(D - 3.2, D, q));
      if (q >= D) { W.gustT = -1; S.wind.gust = 0; W.nextGust = 11 + Math.random() * 20; }
    } else if (curL.gust > 0.04) {
      W.nextGust -= dt;
      if (W.nextGust <= 0) {
        W.gustT = 0; W.gustDur = 4.5 + Math.random() * 3.5;
        W.gustPeak = curL.gust * (0.75 + 0.55 * Math.random());
        TW.emit('gust');
      }
    }

    // Sấm sét: đánh trong cả bão đêm lẫn giông giật / bão tối trời ban ngày
    if ((S.weatherMood === 'storm' || S.weatherMood === 'squall') && S.storm > 0.65) {
      W.boltT -= dt * curL.bolts;
      if (W.boltT <= 0) { W.boltT = 5.5 + 9.5 * Math.random(); strike(); }
    }
    if (W.flashT >= 0) {
      W.flashT += dt; const ft = W.flashT;
      let f = Math.exp(-ft * 15);
      if (ft >= W.f1) f = Math.max(f, 0.62 * Math.exp(-(ft - W.f1) * 15));
      if (W.flashN > 2 && ft >= W.f2) f = Math.max(f, 0.88 * Math.exp(-(ft - W.f2) * 13));
      S.flash = W.flashAmp * f;
      if (ft > 1.2) { W.flashT = -1; S.flash = 0; }
    }
  }

  TW.weather = { init, update, set, roll, state: W, looks: LOOK, get mood() { return W.mood; } };
})();
