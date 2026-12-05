// CHỦ FILE: Gemini-Neon.
// Nhạc nền thư giãn kiểu "Relaxing Ocean Music" cho Wish:
//   - Đệm pad ấm (sine + tam giác lọc sâu < 680 Hz, tuyệt đối không dùng sóng răng cưa gắt)
//   - Đàn phím dạ (Felt Piano) & Đàn dây tơ trầm (Warm Silk Pluck) nhịp rất chậm (42–52 BPM), nhiều khoảng thở
//   - Âm lượng nhạc luôn nằm êm bên dưới tiếng sóng biển
//   - Đổi màu hòa âm & nhạc cụ theo 4 buổi: Bình minh (dawn), Trưa (noon), Hoàng hôn (dusk), Đêm (night)
//   - Biến tấu sinh tự động theo chu kỳ dài 4 chương × 16 ô nhịp (> 5 phút không lặp lộ liễu)
//   - Thời tiết xấu (rain, storm, squall): tự tắt mượt trong 6–8 giây (lọc tối dần rồi chìm vào tiếng mưa biển, không cắt cụt)
(function () {
  'use strict';

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // Hệ số âm lượng nhạc thư giãn theo thời tiết: mưa, giông, bão tắt hẳn nhạc để nhường trọn cho thiên nhiên
  var WEATHER_MUSIC = {
    calm: 1.0,
    wind: 0.72,
    fog: 0.56,
    rain: 0.60,
    storm: 0.45,
    squall: 0.50
  };

  // Thư viện hợp âm ấm (quãng trung trầm MIDI 38..74 = 73 Hz..587 Hz, không lên quãng chói)
  var CHORDS = {
    Dmaj9:  { b: 38, pad: [50, 57, 61, 66], notes: [50, 54, 57, 61, 62, 66, 69] },
    Dadd9:  { b: 38, pad: [50, 57, 62, 64], notes: [50, 54, 57, 62, 64, 66, 69] },
    D5:     { b: 38, pad: [45, 50, 57, 62], notes: [45, 50, 57, 62, 64, 69] },
    Gmaj7:  { b: 43, pad: [47, 55, 59, 66], notes: [47, 50, 55, 59, 62, 66, 67] },
    Gmaj11: { b: 43, pad: [50, 55, 59, 68], notes: [50, 55, 59, 62, 66, 68, 69] },
    G6:     { b: 43, pad: [47, 55, 59, 64], notes: [47, 52, 55, 59, 62, 64, 67] },
    Cadd9:  { b: 36, pad: [48, 55, 60, 62], notes: [48, 52, 55, 60, 62, 64, 67] },
    Bm9:    { b: 47, pad: [47, 54, 57, 62], notes: [47, 54, 57, 61, 62, 66, 69] },
    Bm11:   { b: 47, pad: [47, 54, 57, 64], notes: [47, 50, 54, 57, 62, 64, 66] },
    Fsm7:   { b: 42, pad: [45, 54, 57, 64], notes: [45, 49, 54, 57, 61, 64, 66] },
    Em9:    { b: 40, pad: [47, 55, 59, 66], notes: [47, 52, 55, 59, 62, 64, 66] },
    Em7:    { b: 40, pad: [47, 55, 59, 62], notes: [47, 50, 55, 59, 62, 64, 67] },
    Asus4:  { b: 45, pad: [45, 52, 57, 62], notes: [45, 52, 57, 62, 64, 69] },
    Asus2:  { b: 45, pad: [45, 52, 57, 59], notes: [45, 52, 57, 59, 64, 69] },
    A6:     { b: 45, pad: [45, 52, 57, 66], notes: [45, 52, 57, 61, 64, 66, 69] },
    Df:     { b: 42, pad: [50, 54, 57, 62], notes: [50, 54, 57, 62, 64, 66, 69] }
  };

  // Bốn bảng màu âm nhạc theo giờ trong ngày (mỗi ô nhịp gồm 8 phách chậm)
  var PERIODS = {
    // Bình minh (05:00 - 08:30): ấm trong trẻo, hơi hướng D Lydian / Major9 nắng sớm
    dawn: {
      bpm: 48,
      padCutoff: 640,
      padGain: 0.12,
      pianoProb: 0.58,
      silkProb: 0.34,
      noteCeil: 74,
      chords: [
        'Dmaj9', 'Gmaj11', 'Dmaj9', 'Asus4',
        'Bm9', 'Gmaj7', 'Df', 'Asus2',
        'Gmaj7', 'A6', 'Fsm7', 'Bm9',
        'Em9', 'Gmaj7', 'Asus4', 'Dmaj9'
      ],
      cells: [
        [[0, 66, 3.2], [3, 69, 2.8], [5, 62, 3.5]],
        [[1, 64, 2.8], [4, 66, 4.0]],
        [[0, 62, 4.5], [5, 69, 3.0]],
        [],
        [[0, 69, 3.0], [2, 66, 2.5], [4, 64, 3.8]],
        [[2, 62, 4.2]],
        [[0, 66, 3.4], [4, 61, 3.6]],
        []
      ]
    },
    // Trưa (08:30 - 16:00): thoáng đãng, đàn dây tơ nylon nhẹ nhàng dưới tiếng sóng và hải âu
    noon: {
      bpm: 52,
      padCutoff: 580,
      padGain: 0.095,
      pianoProb: 0.44,
      silkProb: 0.52,
      noteCeil: 71,
      chords: [
        'Dadd9', 'Cadd9', 'G6', 'Dadd9',
        'Bm11', 'G6', 'Em7', 'Asus4',
        'Dadd9', 'G6', 'Cadd9', 'Asus2',
        'Em9', 'G6', 'Asus4', 'Dadd9'
      ],
      cells: [
        [[0, 62, 3.0], [3, 64, 2.4], [6, 66, 2.8]],
        [[2, 67, 3.2], [5, 64, 3.2]],
        [],
        [[0, 62, 4.6]],
        [[1, 66, 2.6], [4, 64, 2.6], [6, 57, 3.2]],
        [],
        [[0, 64, 3.5], [4, 62, 3.8]],
        []
      ]
    },
    // Hoàng hôn (16:00 - 19:00): chiều tà trầm ấm, hoài niệm (Bm9 - Gmaj7 - D/F# - Em9)
    dusk: {
      bpm: 45,
      padCutoff: 500,
      padGain: 0.13,
      pianoProb: 0.60,
      silkProb: 0.24,
      noteCeil: 69,
      chords: [
        'Bm9', 'Gmaj7', 'Df', 'Em9',
        'Bm9', 'Fsm7', 'Gmaj7', 'Asus4',
        'Em9', 'Bm9', 'G6', 'Df',
        'Em9', 'Gmaj7', 'Asus2', 'Bm9'
      ],
      cells: [
        [[0, 66, 3.8], [4, 62, 4.0]],
        [[1, 64, 3.5], [5, 59, 3.8]],
        [],
        [[0, 61, 4.2], [5, 57, 3.5]],
        [[0, 62, 4.5]],
        [],
        [[2, 59, 3.4], [5, 62, 3.8]],
        []
      ]
    },
    // Đêm (19:00 - 05:00): tĩnh mịch, rất thưa, nốt trầm đơn lẻ ngân dài cùng côn trùng đêm và biển lặng
    night: {
      bpm: 41,
      padCutoff: 370,
      padGain: 0.11,
      pianoProb: 0.32,
      silkProb: 0.12,
      noteCeil: 64,
      chords: [
        'D5', 'Bm11', 'Em9', 'Asus2',
        'D5', 'Gmaj7', 'Em7', 'Asus4',
        'Bm11', 'Em9', 'G6', 'Asus2',
        'D5', 'Em7', 'Asus2', 'D5'
      ],
      cells: [
        [[0, 57, 5.2]],
        [],
        [[2, 62, 5.0]],
        [],
        [[0, 54, 4.8], [5, 57, 4.5]],
        [],
        [],
        [[1, 50, 6.0]]
      ]
    }
  };

  // Vực Sâu: bảng màu riêng, tối và trầm hơn (Bm làm chủ, ít nốt cao), nhịp chậm
  var DEEP = {
    bpm: 40,
    padCutoff: 420,
    padGain: 0.125,
    pianoProb: 0.36,
    silkProb: 0.22,
    noteCeil: 66,
    chords: [
      'Bm11', 'Em9', 'Bm9', 'Gmaj7',
      'Fsm7', 'Em7', 'Asus2', 'Bm9',
      'Bm11', 'Gmaj7', 'Em9', 'Fsm7',
      'Bm9', 'Em7', 'Asus2', 'Bm11'
    ],
    cells: [
      [[0, 54, 5.0]],
      [],
      [[2, 57, 4.5]],
      [[5, 50, 4.0]],
      [[0, 52, 5.5], [5, 54, 4.0]],
      [],
      [[3, 49, 4.4]],
      [[1, 47, 6.0]]
    ]
  };

  // Màu riêng từng cảnh: nhân nhịp, mật độ, và tỉ lệ dùng tiếng đàn tranh / đàn bầu / sáo trúc
  //  home: ấm, nhiều đàn tranh và đàn bầu; bay: như cũ, lác đác đàn tranh; open: thưa, rộng, sáo trúc xa;
  //  deep: bảng hợp âm tối riêng, đàn bầu luyến trầm.
  var SCENES = {
    home: { bpm: 0.94, piano: 1.0, silk: 1.15, zither: 0.8, bau: 0.55, flute: 0.12, cut: 1.0 },
    bay:  { bpm: 1.0,  piano: 1.0, silk: 1.0,  zither: 0.5, bau: 0.18, flute: 0.2,  cut: 1.0 },
    open: { bpm: 0.9,  piano: 0.55, silk: 0.6, zither: 0.35, bau: 0.12, flute: 0.5, cut: 1.1 },
    deep: { bpm: 1.0,  piano: 1.0, silk: 1.0,  zither: 0.3, bau: 0.45, flute: 0.18, cut: 0.85 }
  };

  // Nét chuông ngọc trầm ấm khi Quầng sáng Cá Vàng xuất hiện (giới hạn <= D5 = 587 Hz)
  var HALO_CELLS = [
    [[0, 62, 2.5], [3, 66, 2.5], [5, 69, 3.2]],
    [[0, 74, 4.0], [4, 68, 3.5]],
    [[1, 66, 2.5], [4, 73, 3.8]],
    [[0, 74, 5.0]]
  ];

  function periodOfHour(h) {
    var hr = ((+h || 0) % 24 + 24) % 24;
    if (hr >= 5.0 && hr < 8.5) return 'dawn';
    if (hr >= 8.5 && hr < 16.0) return 'noon';
    if (hr >= 16.0 && hr < 19.0) return 'dusk';
    return 'night';
  }

  function createDirector() {
    var ctx = null, outNode = null, revNode = null, musicBus = null, weatherGain = null;
    var padLP = null, padLP2 = null, padGain = null, padVoices = [], subOsc = null, subGain = null;
    var silkCache = Object.create(null);
    var hammerBuf = null;
    // Tiếng nhạc cụ thu thật (đàn tranh/đàn koto, sáo trúc), nạp sau từ 60-audio.js; chưa có thì dùng tiếng tổng hợp
    var SAMPLE_ROOT = { zither: [57, 60], flute: [55.13, 64.82] };
    var samples = Object.create(null);

    function profNow() {
      var base = state.scene === 'deep' ? DEEP : (PERIODS[state.period] || PERIODS.dawn);
      var sc = SCENES[state.scene] || SCENES.bay;
      var nightDeep = state.scene === 'deep' && state.period === 'night' ? 0.7 : 1;
      return {
        bpm: base.bpm * sc.bpm,
        padCutoff: base.padCutoff * sc.cut,
        padGain: base.padGain,
        pianoProb: base.pianoProb * sc.piano * nightDeep,
        silkProb: base.silkProb * sc.silk * nightDeep,
        noteCeil: base.noteCeil,
        chords: base.chords,
        cells: base.cells,
        sc: sc
      };
    }

    function sampleVoice(name, t, midi, vel, panVal, o) {
      var sm = samples[name];
      if (!sm || !ctx) return false;
      var roots = SAMPLE_ROOT[name], best = 0;
      for (var i = 1; i < roots.length; i++) if (Math.abs(midi - roots[i]) < Math.abs(midi - roots[best])) best = i;
      var rate = Math.pow(2, (midi - roots[best]) / 12);
      var sl = sm.slices[best];
      var len = Math.min(sl[1] / rate, o.maxDur || 4);
      var src = ctx.createBufferSource();
      src.buffer = sm.buf;
      src.playbackRate.setValueAtTime(rate, t);
      var flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(o.lp || 2000, t);
      flt.Q.setValueAtTime(0.5, t);
      var g = ctx.createGain(), atk = o.atk || 0.006, peak = vel * (o.gain || 0.17);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + atk);
      g.gain.setValueAtTime(peak, t + Math.max(atk + 0.01, len * 0.55));
      g.gain.exponentialRampToValueAtTime(0.0004, t + len);
      src.connect(flt);
      flt.connect(g);
      if (panVal && ctx.createStereoPanner) {
        var pn = ctx.createStereoPanner();
        pn.pan.setValueAtTime(clamp(panVal, -0.6, 0.6), t);
        g.connect(pn);
        pn.connect(weatherGain);
      } else {
        g.connect(weatherGain);
      }
      src.start(t, sl[0]);
      src.stop(t + len + 0.05);
      return true;
    }

    // Đàn bầu (tổng hợp): âm bội tròn, vào nốt luyến từ dưới lên, rung dần rồi buông xuống nhẹ
    function playBau(t, midi, dur, vel, panVal) {
      var m = clamp(midi | 0, 50, 69);
      var f = mtof(m), d = clamp(dur, 1.4, 5.0);
      var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
      var lfo = ctx.createOscillator(), lg1 = ctx.createGain(), lg2 = ctx.createGain();
      var flt = ctx.createBiquadFilter(), g = ctx.createGain();
      o1.type = 'sine'; o2.type = 'sine';
      o1.frequency.setValueAtTime(f * 0.89, t);
      o1.frequency.exponentialRampToValueAtTime(f, t + 0.24);
      o1.frequency.setValueAtTime(f, t + d * 0.78);
      o1.frequency.exponentialRampToValueAtTime(f * 0.94, t + d);
      o2.frequency.setValueAtTime(f * 1.78, t);
      o2.frequency.exponentialRampToValueAtTime(f * 2, t + 0.24);
      o2.frequency.setValueAtTime(f * 2, t + d * 0.78);
      o2.frequency.exponentialRampToValueAtTime(f * 1.88, t + d);
      g2.gain.value = 0.16;
      lfo.frequency.value = 5.3;
      lg1.gain.setValueAtTime(0, t);
      lg1.gain.linearRampToValueAtTime(0, t + 0.45);
      lg1.gain.linearRampToValueAtTime(f * 0.013, t + 1.1);
      lg2.gain.setValueAtTime(0, t);
      lg2.gain.linearRampToValueAtTime(0, t + 0.45);
      lg2.gain.linearRampToValueAtTime(f * 0.026, t + 1.1);
      lfo.connect(lg1); lg1.connect(o1.frequency);
      lfo.connect(lg2); lg2.connect(o2.frequency);
      flt.type = 'lowpass';
      flt.frequency.value = Math.min(1700, f * 4);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vel * 0.12, t + 0.05);
      g.gain.setTargetAtTime(vel * 0.07, t + 0.1, d * 0.3);
      g.gain.setTargetAtTime(0.0001, t + d * 0.8, d * 0.06);
      o1.connect(flt); o2.connect(g2); g2.connect(flt); flt.connect(g);
      if (panVal && ctx.createStereoPanner) {
        var pn = ctx.createStereoPanner();
        pn.pan.value = clamp(panVal, -0.5, 0.5);
        g.connect(pn); pn.connect(weatherGain);
      } else g.connect(weatherGain);
      o1.start(t); o2.start(t); lfo.start(t);
      o1.stop(t + d + 0.1); o2.stop(t + d + 0.1); lfo.stop(t + d + 0.1);
    }

    var state = {
      mood: 'calm',
      nextMood: 'calm',
      moodBlend: 0,
      hour: 6.5,
      period: 'dawn',
      wishes: 0,
      halo: false,
      haloProximity: 0,
      fighting: false,
      paused: false,
      muted: false,
      volume: 0.32,          // Giữ giai điệu nghe rõ trên loa nhỏ.
      scene: 'bay',
      weatherMix: 1.0,       // 1 = trời đẹp phát nhạc đầy đủ, 0 = mưa/bão tắt nhạc hoàn toàn
      firstFrame: true
    };

    var sched = {
      on: false,
      bar: 0,
      step: 0,
      nextTime: 0,
      stepDur: 0.62,
      chord: CHORDS.Dmaj9,
      haloBar: 0,
      wasHalo: false,
      seed: 19937
    };

    function nextRand() {
      sched.seed = (Math.imul(sched.seed, 1664525) + 1013904223) >>> 0;
      return sched.seed / 4294967296;
    }

    function getHammerBuf() {
      if (hammerBuf) return hammerBuf;
      var sr = ctx.sampleRate || 44100;
      var n = Math.max(32, Math.floor(sr * 0.022));
      var b = ctx.createBuffer(1, n, sr);
      var d = b.getChannelData(0), lp = 0, s = 918273;
      for (var i = 0; i < n; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        var w = (s / 4294967296) * 2 - 1;
        lp += 0.16 * (w - lp);
        d[i] = lp * Math.exp(-i / (n * 0.28)) * 0.35;
      }
      hammerBuf = b;
      return b;
    }

    // Dây tơ nylon/đàn tranh trầm ấm (Karplus-Strong giảm chấn cao, không chói kim loại)
    function getSilkBuffer(midi) {
      var m = clamp(midi | 0, 36, 76);
      if (silkCache[m]) return silkCache[m];
      var sr = ctx.sampleRate || 44100;
      var f = mtof(m);
      var period = Math.max(4, Math.round(sr / f));
      var dur = clamp(2.9 - (m - 45) * 0.028, 1.2, 2.8);
      var len = Math.max(period + 16, Math.floor(sr * dur));
      var buf = ctx.createBuffer(1, len, sr);
      var ch = buf.getChannelData(0);
      var lp = 0, lp2 = 0, seed = (m * 2654435761) >>> 0;
      for (var i = 0; i < period && i < len; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        var w = (seed / 4294967296) * 2 - 1;
        lp += 0.28 * (w - lp);
        lp2 += 0.32 * (lp - lp2);
        ch[i] = lp2 * Math.sin((i / period) * Math.PI) * 0.85;
      }
      var decay = Math.exp(-6.91 / (f * dur * 1.1));
      var dampFactor = m > 64 ? 0.48 : 0.44;
      for (var j = period; j < len; j++) {
        var a = ch[j - period], b = ch[j - period - 1] || a;
        ch[j] = decay * ((1 - dampFactor) * a + dampFactor * b);
      }
      var fadeIn = Math.min(period, Math.floor(sr * 0.008));
      for (var fi = 0; fi < fadeIn; fi++) ch[fi] *= fi / fadeIn;
      var tail = Math.min(512, Math.floor(len * 0.12));
      for (var k = 0; k < tail; k++) ch[len - 1 - k] *= k / tail;
      silkCache[m] = buf;
      return buf;
    }

    function ensureGraph(ac, dest, revDest) {
      if (ctx === ac && musicBus) {
        if (revDest) revNode = revDest;
        return true;
      }
      ctx = ac;
      outNode = dest || ac.destination;
      revNode = revDest || null;
      silkCache = Object.create(null);
      hammerBuf = null;
      state.firstFrame = true;

      musicBus = ctx.createGain();
      musicBus.gain.value = state.muted ? 0 : state.volume;

      weatherGain = ctx.createGain();
      weatherGain.gain.value = state.weatherMix;

      // Lọc gọt tổng riêng cho nhánh nhạc (< 2300 Hz, đảm bảo 100% êm như nhung)
      var musWarmLP = ctx.createBiquadFilter();
      musWarmLP.type = 'lowpass';
      musWarmLP.frequency.value = 2250;
      musWarmLP.Q.value = 0.5;

      weatherGain.connect(musWarmLP);
      musWarmLP.connect(musicBus);
      musicBus.connect(outNode);
      if (revNode) {
        var revSend = ctx.createGain();
        revSend.gain.value = 0.46;
        musicBus.connect(revSend);
        revSend.connect(revNode);
      }

      // Đệm Pad hai tầng lọc nối tiếp (24 dB/oct) cho chất âm cực ấm như nhạc thiền biển
      padLP = ctx.createBiquadFilter();
      padLP.type = 'lowpass';
      padLP.frequency.value = 580;
      padLP.Q.value = 0.55;

      padLP2 = ctx.createBiquadFilter();
      padLP2.type = 'lowpass';
      padLP2.frequency.value = 900;
      padLP2.Q.value = 0.5;

      padGain = ctx.createGain();
      padGain.gain.value = 0.0001;
      padLP.connect(padLP2);
      padLP2.connect(padGain);
      padGain.connect(weatherGain);

      padVoices = [50, 57, 61, 66].map(function (m, idx) {
        var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), vg = ctx.createGain();
        o1.type = 'sine';
        o2.type = 'triangle';
        var f = mtof(m);
        o1.frequency.value = f;
        o2.frequency.value = f;
        if (o2.detune) o2.detune.value = idx % 2 === 0 ? -4.5 : 4.5;
        vg.gain.value = idx === 0 ? 0.17 : 0.12;
        if (ctx.createStereoPanner) {
          var pn = ctx.createStereoPanner();
          pn.pan.value = [-0.35, 0.32, -0.18, 0.22][idx];
          o1.connect(vg);
          o2.connect(vg);
          vg.connect(pn);
          pn.connect(padLP);
        } else {
          o1.connect(vg);
          o2.connect(vg);
          vg.connect(padLP);
        }
        o1.start();
        o2.start();
        return { o1: o1, o2: o2, midi: m };
      });

      // Nốt nền Sub-Sine trầm sâu nâng đỡ đáy hòa âm
      subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.value = mtof(38);
      subGain = ctx.createGain();
      subGain.gain.value = 0.0001;
      subOsc.connect(subGain);
      subGain.connect(weatherGain);
      subOsc.start();

      sched.on = false;
      return true;
    }

    // Đàn phím dạ (Felt Piano) mềm mại, có tiếng dạ chạm dây trầm và tắt dần êm ái
    function playFeltPiano(t, midi, dur, vel, panVal) {
      var m = clamp(midi | 0, 38, 74);
      var f = mtof(m);
      var d = clamp(dur, 0.9, 5.5);
      var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
      var flt = ctx.createBiquadFilter(), g = ctx.createGain();
      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(f, t);
      o2.frequency.setValueAtTime(f * 2, t);
      g2.gain.setValueAtTime(0.11, t);
      g2.gain.exponentialRampToValueAtTime(0.015, t + d * 0.55);

      flt.type = 'lowpass';
      flt.Q.setValueAtTime(0.55, t);
      flt.frequency.setValueAtTime(Math.min(1650, f * 3.4), t);
      flt.frequency.exponentialRampToValueAtTime(Math.max(260, f * 1.25), t + d * 0.85);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vel * 0.19, t + 0.022);
      g.gain.exponentialRampToValueAtTime(vel * 0.075, t + d * 0.38);
      g.gain.exponentialRampToValueAtTime(0.0004, t + d);

      // Tiếng búa dạ trầm khẽ
      var hs = ctx.createBufferSource(), hg = ctx.createGain();
      hs.buffer = getHammerBuf();
      hg.gain.setValueAtTime(0, t);
      hg.gain.linearRampToValueAtTime(vel * 0.09, t + 0.008);
      hg.gain.linearRampToValueAtTime(0, t + hs.buffer.duration);
      hs.connect(hg);
      hg.connect(flt);

      o1.connect(flt);
      o2.connect(g2);
      g2.connect(flt);
      flt.connect(g);

      if (panVal && ctx.createStereoPanner) {
        var pn = ctx.createStereoPanner();
        pn.pan.setValueAtTime(clamp(panVal, -0.6, 0.6), t);
        g.connect(pn);
        pn.connect(weatherGain);
      } else {
        g.connect(weatherGain);
      }

      hs.start(t);
      o1.start(t);
      o2.start(t);
      o1.stop(t + d + 0.05);
      o2.stop(t + d + 0.05);
    }

    // Đàn dây tơ / guitar nylon gảy nhẹ bằng phần thịt ngón tay
    function playSilkPluck(t, midi, vel, panVal) {
      var m = clamp(midi | 0, 40, 74);
      var buf = getSilkBuffer(m);
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1480, t);
      flt.Q.setValueAtTime(0.5, t);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vel * 0.15, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0005, t + buf.duration * 0.95);

      src.connect(flt);
      flt.connect(g);
      if (panVal && ctx.createStereoPanner) {
        var pn = ctx.createStereoPanner();
        pn.pan.setValueAtTime(clamp(panVal, -0.55, 0.55), t);
        g.connect(pn);
        pn.connect(weatherGain);
      } else {
        g.connect(weatherGain);
      }
      src.start(t);
    }

    // Chuông gỗ ngọc ấm cho lớp Quầng sáng Cá Vàng
    function playHaloBell(t, midi, dur, vel) {
      var f = mtof(clamp(midi | 0, 50, 76));
      var d = clamp(dur, 1.0, 3.6);
      var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain();
      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(f, t);
      o2.frequency.setValueAtTime(f * 2, t);
      g2.gain.setValueAtTime(0.18, t);
      g2.gain.exponentialRampToValueAtTime(0.01, t + d * 0.6);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vel * 0.095, t + 0.016);
      g.gain.exponentialRampToValueAtTime(0.0004, t + d);
      o1.connect(g);
      o2.connect(g2);
      g2.connect(g);
      g.connect(weatherGain);
      o1.start(t);
      o2.start(t);
      o1.stop(t + d + 0.04);
      o2.stop(t + d + 0.04);
    }

    function updatePadForBar(chordObj, t, prof) {
      for (var i = 0; i < 4; i++) {
        var targetMidi = chordObj.pad[i];
        if (padVoices[i] && padVoices[i].midi !== targetMidi) {
          padVoices[i].midi = targetMidi;
          var f = mtof(targetMidi);
          padVoices[i].o1.frequency.setTargetAtTime(f, t, 0.85);
          padVoices[i].o2.frequency.setTargetAtTime(f, t, 0.85);
        }
      }
      if (subOsc) subOsc.frequency.setTargetAtTime(mtof(chordObj.b), t, 0.9);
      var wishWarm = 1 - Math.min(state.wishes, 5) * 0.035;
      var wDark = 0.45 + 0.55 * state.weatherMix;
      var cut = clamp(prof.padCutoff * wishWarm * wDark * (state.halo ? 1.15 : 1.0), 210, 820);
      padLP.frequency.setTargetAtTime(cut, t, 1.2);
      padLP2.frequency.setTargetAtTime(cut * 1.45, t, 1.2);
      var pGain = prof.padGain * (state.paused ? 0.5 : 1.0) * (state.fighting ? 0.72 : 1.0);
      padGain.gain.setTargetAtTime(Math.max(0.0001, pGain), t, 1.4);
      if (subGain) subGain.gain.setTargetAtTime(Math.max(0.0001, pGain * 0.52), t, 1.5);
    }

    function scheduleStep(t) {
      var prof = profNow();
      var chapter = Math.floor(sched.bar / 16) % 4; // 4 chương biến tấu dài (> 5 phút)

      if (sched.step === 0) {
        var chName = prof.chords[sched.bar % prof.chords.length];
        sched.chord = CHORDS[chName] || CHORDS.Dmaj9;
        var targetStep = 60 / (prof.bpm * 2); // 8 phách chậm mỗi ô nhịp (~4.8 - 5.8 giây/ô)
        sched.stepDur += (targetStep - sched.stepDur) * 0.25;
        updatePadForBar(sched.chord, t, prof);
      }

      // Khi thời tiết xấu đã dìm nhạc xuống thấp, ngưng gảy nốt mới để nhạc lặng tự nhiên vào tiếng mưa bão
      if (state.weatherMix < 0.16 || state.paused) {
        advanceStep();
        return;
      }

      var e = sched.stepDur;
      var step = sched.step;
      var ch = sched.chord;
      var fightDuck = state.fighting ? 0.62 : 1.0;
      var humanJit = (nextRand() - 0.5) * 0.028;
      var nt = Math.max(t, t + humanJit);

      // 1. Nốt gốc đàn phím dạ trầm đầu ô nhịp (chương 0, 2, hoặc ô chẵn)
      if (step === 0 && (chapter !== 1 || sched.bar % 2 === 0)) {
        var rootMidi = ch.b + 12; // D3..B3 ấm
        playFeltPiano(nt, rootMidi, e * 5.5, 0.58 * fightDuck, -0.15);
      }

      // 2. Rải dây tơ nhẹ nhàng và rất thưa (không rải liên hồi mỗi phách)
      var silkChance = prof.silkProb * (chapter === 1 ? 1.25 : chapter === 3 ? 0.45 : 0.85);
      if ((step === 2 || step === 5 || (step === 3 && chapter === 1)) && nextRand() < silkChance) {
        var pool = ch.notes;
        var pickIdx = (step + sched.bar * 2 + (nextRand() * 3 | 0)) % pool.length;
        var sMidi = Math.min(prof.noteCeil, pool[pickIdx]);
        var pan = ((pickIdx % 2) * 2 - 1) * 0.28;
        var sv = (0.48 + nextRand() * 0.22) * fightDuck * (state.halo ? 0.65 : 1);
        var zm = sMidi < 52 ? sMidi + 12 : sMidi;
        if (samples.zither && nextRand() < prof.sc.zither) {
          // Đàn tranh: thỉnh thoảng vuốt nốt luyến (gảy nốt dưới rồi nốt chính)
          if (nextRand() < 0.3) sampleVoice('zither', nt, zm - 2, sv * 0.55, pan, { maxDur: 0.5 });
          sampleVoice('zither', nt + (nextRand() < 0.3 ? 0.11 : 0), zm, sv, pan, { maxDur: 3.4 });
        } else {
          playSilkPluck(nt, sMidi, sv, pan);
        }
      }

      // 2b. Đàn bầu luyến một nốt dài (chủ yếu ở nhà và Vực Sâu)
      if (step === 4 && sched.bar % 4 === 1 && !state.halo && nextRand() < prof.sc.bau) {
        var bpool = ch.notes, bm = bpool[(sched.bar + 3) % bpool.length];
        while (bm < 55) bm += 12;
        while (bm > 67) bm -= 12;
        playBau(nt, bm, e * 6, 0.85 * fightDuck, 0.2);
      }

      // 2c. Sáo trúc ngân xa (Khơi xa nhiều nhất), chỉ khi đã có tiếng sáo thu thật
      if (samples.flute && step === 1 && sched.bar % 4 === 2 && !state.halo && nextRand() < prof.sc.flute) {
        var fpool = ch.notes, fm = fpool[(sched.bar * 5 + 2) % fpool.length];
        while (fm < 57) fm += 12;
        while (fm > 69) fm -= 12;
        sampleVoice('flute', nt, fm, 0.9 * fightDuck, -0.25, { atk: 0.28, gain: 0.13, lp: 2100, maxDur: 3.6 });
      }

      // 3. Giai điệu Felt Piano thư giãn thưa thoáng (chừa nhiều ô nghỉ cho tiếng sóng biển thở)
      if (!state.halo && chapter !== 1) {
        var cellIdx = (sched.bar + (chapter === 2 ? 3 : 0)) % prof.cells.length;
        var cell = prof.cells[cellIdx];
        if (cell && cell.length) {
          for (var i = 0; i < cell.length; i++) {
            var n = cell[i];
            if (n[0] === step && nextRand() < prof.pianoProb + 0.25) {
              var mNote = n[1];
              // Chương 2 hạ nhẹ màu âm hoặc chọn nốt hòa âm lân cận để không lặp giống hệt
              if (chapter === 2 && nextRand() < 0.45) {
                mNote = ch.notes[(i + sched.bar) % ch.notes.length];
              }
              mNote = clamp(mNote, 48, prof.noteCeil);
              playFeltPiano(nt, mNote, n[2] * e, (0.62 + nextRand() * 0.16) * fightDuck, 0.16);
            }
          }
        }
      }

      // 4. Lớp chuông ngọc êm dịu khi Quầng sáng Cá Vàng hiện lên
      if (state.halo) {
        var prox = clamp(state.haloProximity || 0, 0, 1);
        var hCell = HALO_CELLS[sched.haloBar % HALO_CELLS.length];
        for (var j = 0; j < hCell.length; j++) {
          var hn = hCell[j];
          if (hn[0] === step) {
            var hv = (0.58 + 0.32 * prox) * fightDuck;
            playHaloBell(nt, hn[1], hn[2] * e, hv);
            if (step === 0) playSilkPluck(nt + 0.02, hn[1] - 12, hv * 0.55, -0.2);
          }
        }
      }

      advanceStep();
    }

    function advanceStep() {
      sched.step++;
      if (sched.step >= 8) {
        sched.step = 0;
        sched.bar++;
        if (state.halo) sched.haloBar++;
      }
    }

    function targetWeatherMix() {
      var a = WEATHER_MUSIC[state.mood] !== undefined ? WEATHER_MUSIC[state.mood] : 1.0;
      var b = WEATHER_MUSIC[state.nextMood] !== undefined ? WEATHER_MUSIC[state.nextMood] : a;
      return lerp(a, b, clamp(state.moodBlend || 0, 0, 1));
    }

    var api = {
      periods: PERIODS,
      weatherMusic: WEATHER_MUSIC,

      attach: function (ac, dest, twTaps, revDest) {
        if (!ac) return false;
        ensureGraph(ac, dest, revDest);
        return true;
      },

      setMood: function (moodId, wishCount, nextMoodId, blend01) {
        if (moodId && WEATHER_MUSIC[moodId] !== undefined) {
          state.mood = moodId;
          state.nextMood = nextMoodId && WEATHER_MUSIC[nextMoodId] !== undefined ? nextMoodId : moodId;
          state.moodBlend = blend01 !== undefined ? clamp(+blend01 || 0, 0, 1) : 0;
        }
        if (wishCount !== undefined) state.wishes = Math.max(0, wishCount | 0);
      },

      setHour: function (hour) {
        if (typeof hour === 'number' && isFinite(hour)) {
          state.hour = ((hour % 24) + 24) % 24;
          state.period = periodOfHour(state.hour);
        }
      },

      setHalo: function (active, proximity01) {
        var next = !!active;
        if (next && !sched.wasHalo) sched.haloBar = 0;
        sched.wasHalo = next;
        state.halo = next;
        if (proximity01 !== undefined) state.haloProximity = clamp(+proximity01 || 0, 0, 1);
      },

      triggerHalo: function (ac, dest) {
        if (ac) ensureGraph(ac, dest);
        sched.wasHalo = false;
        api.setHalo(true, state.haloProximity);
      },

      setVolume: function (v) {
        state.volume = clamp(+v || 0, 0, 1.0);
        if (musicBus && ctx && !state.muted) {
          musicBus.gain.setTargetAtTime(state.volume, ctx.currentTime, 0.12);
        }
      },

      setMuted: function (m) {
        state.muted = !!m;
        if (musicBus && ctx) {
          musicBus.gain.setTargetAtTime(state.muted ? 0 : state.volume, ctx.currentTime, 0.08);
        }
      },

      isMuted: function () { return state.muted; },

      update: function (dt, ext) {
        var d = Math.min(Math.max(+dt || 0.016, 0.001), 0.25);
        if (ext) {
          if (ext.mood && WEATHER_MUSIC[ext.mood] !== undefined) {
            state.mood = ext.mood;
            state.nextMood = ext.nextMood && WEATHER_MUSIC[ext.nextMood] !== undefined ? ext.nextMood : ext.mood;
            state.moodBlend = ext.moodBlend !== undefined ? clamp(+ext.moodBlend || 0, 0, 1) : 0;
          }
          if (ext.hour !== undefined) api.setHour(ext.hour);
          if (ext.wishes !== undefined) state.wishes = Math.max(0, ext.wishes | 0);
          if (ext.fighting !== undefined) state.fighting = !!ext.fighting;
          if (ext.paused !== undefined) state.paused = !!ext.paused;
          if (ext.scene && SCENES[ext.scene]) state.scene = ext.scene;
          if (ext.halo !== undefined) api.setHalo(ext.halo, ext.haloProximity);
          else if (ext.haloProximity !== undefined) state.haloProximity = clamp(+ext.haloProximity || 0, 0, 1);
        }

        // Chuyển cảnh mượt 5–8 giây (hằng số thời gian 1.85s -> ~5.5s đạt 95%, ~7.5s đạt 98.5%)
        var wantMix = targetWeatherMix();
        if (state.firstFrame) {
          state.weatherMix = wantMix;
          state.firstFrame = false;
        } else {
          var k = 1 - Math.exp(-d / 1.85);
          state.weatherMix += (wantMix - state.weatherMix) * k;
        }

        var isOffline = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;
        if (!ctx || ctx.state === 'closed' || (!isOffline && ctx.state !== 'running')) return;

        var now = ctx.currentTime;
        if (weatherGain) {
          weatherGain.gain.setTargetAtTime(Math.max(0, state.weatherMix), now, 0.25);
        }
        if (padLP && state.weatherMix < 0.85) {
          var pNow = profNow();
          var dynCut = clamp(pNow.padCutoff * (0.35 + 0.65 * state.weatherMix), 200, 820);
          padLP.frequency.setTargetAtTime(dynCut, now, 0.45);
        }

        if (state.muted) return;

        if (!sched.on) {
          sched.on = true;
          sched.nextTime = now + 0.12;
        }
        if (sched.nextTime < now + 0.10) sched.nextTime = now + 0.12;
        var lookahead = 0.35, guard = 0;
        while (sched.nextTime < now + lookahead && guard++ < 6) {
          scheduleStep(sched.nextTime);
          sched.nextTime += sched.stepDur;
        }
      },

      setSample: function (name, buf, slices) {
        if (SAMPLE_ROOT[name] && buf && slices) samples[name] = { buf: buf, slices: slices };
      },

      bindTW: function (TW) {
        if (!TW || !TW.audio || TW.audio._wishMusicBound) return false;
        TW.audio._wishMusicBound = true;
        if (TW.on) {
          TW.on('halo', function (d) { api.setHalo(!!(d && d.active !== false), d && d.proximity); });
        }
        return true;
      },

      info: function () {
        var prof = profNow();
        return {
          scene: state.scene,
          samples: Object.keys(samples),
          attached: !!ctx,
          mood: state.mood,
          nextMood: state.nextMood,
          moodBlend: Math.round(state.moodBlend * 100) / 100,
          weatherMix: Math.round(state.weatherMix * 1000) / 1000,
          hour: Math.round(state.hour * 100) / 100,
          period: state.period,
          wishes: state.wishes,
          halo: state.halo,
          muted: state.muted,
          bar: sched.bar,
          chapter: Math.floor(sched.bar / 16) % 4,
          bpm: prof.bpm,
          cachedSilks: Object.keys(silkCache).length
        };
      }
    };

    return api;
  }

  CV.audio.music = createDirector();
  if (typeof globalThis !== 'undefined' && globalThis.TW && globalThis.TW.audio) {
    CV.audio.music.bindTW(globalThis.TW);
  }
})();
