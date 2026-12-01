// CHỦ FILE: Gemini-Neon.
// Hệ thống tiếng câu cá & nét nhạc khoe cá cho Wish — tổng hợp 100% Web Audio, ấm áp, không chói loa điện thoại.
// Mọi âm đều được gọt dưới ngưỡng êm tai (< 3.8 kHz), tái sử dụng bộ đệm nhiễu để không gây giật khung hình trên di động.
//
// Danh mục âm câu cá & sự kiện:
//   - cast(ctx, t, out)             : vung cần tre vút gió mềm + khớp tre bật nhẹ
//   - bobberDrop(ctx, t, out)       : phao gỗ chạm mặt nước "tõm" tròn + giọt nước nảy
//   - bite(ctx, t, out, rarity)     : cá cắn câu rút phao chìm sâu + giật thân cần tre (cá hiếm đầm trầm hơn)
//   - lineStrain(ctx, t, out, tens) : dây cước & thân cần tre căng uốn êm khi đang ghì
//   - lineZip(ctx, t, out)          : cảnh báo dây quá căng (ấm, rõ nhịp căng sợi tơ/tre, không rít chói tai)
//   - fishThrash(ctx, t, out, pull) : cá quẫy đạp mặt nước tung bọt khi giãy
//   - snap(ctx, t, out)             : đứt dây bật cành tre + nước chùng xuống
//   - escaped(ctx, t, out)          : cá sổng quẫy đuôi lặn mất
//   - landed(ctx, t, out, rarity)   : nhấc cá vọt mặt nước + cá rơi lộp bộp vào lòng thúng tre
//   - showcase(ctx, t, out, rarity) : mở màn khoe cá (tự rẽ nhánh common / uncommon / rare / golden)
//   - showcaseRare(ctx, t, out)     : tiếng chuông đồng trầm & sáo bầu riêng cho cá hiếm ('ca-thu', 'ca-bop')
//   - showcaseGolden(ctx, t, out)   : hòa âm tơ vàng & khánh ngọc riêng cho Cá Vàng huyền thoại
//   - newRecord(ctx, t, out)        : mộc cầm / khánh ngọc ấm báo phá kỷ lục
//   - goldenHalo(ctx, t, out)       : tiếng ngân Rê Lydian ấm báo Quầng sáng Cá Vàng hiện lên
//   - wishGrant(ctx, t, out)        : trao điều ước + tiếng trống sấm trầm xa báo biển dữ thêm một bậc
(function () {
  'use strict';

  function getNoiseBuffers(ctx) {
    if (ctx._wishBiteBufs) return ctx._wishBiteBufs;
    var sr = ctx.sampleRate || 44100;
    var len = Math.floor(sr * 1.8);
    var pink = ctx.createBuffer(1, len, sr);
    var pCh = pink.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    var seed = 2463534242;
    for (var i = 0; i < len; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      var w = (seed / 4294967296) * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      pCh[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.18;
      b6 = w * 0.115926;
    }
    ctx._wishBiteBufs = { pink: pink };
    return ctx._wishBiteBufs;
  }

  function musDest(ctx, fallbackOut) {
    var tw = typeof window !== 'undefined' && window.TW && window.TW.audio;
    if (tw && tw._musIn && tw._musIn.context === ctx) return tw._musIn;
    return fallbackOut;
  }

  function tone(ctx, t, out, type, f0, f1, dur, vol, atk, lpFreq) {
    if (!out || vol <= 0.0002) return;
    var t0 = Math.max(t, ctx.currentTime);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    var a = Math.max(0.008, atk || 0.008);
    o.type = type || 'sine';
    o.frequency.setValueAtTime(Math.max(24, f0), t0);
    if (f1 && f1 !== f0) {
      o.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
    if (lpFreq || type !== 'sine') {
      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(3400, lpFreq || 2200), t0);
      lp.Q.setValueAtTime(0.6, t0);
      o.connect(lp);
      lp.connect(g);
    } else {
      o.connect(g);
    }
    g.connect(out);
    o.start(t0);
    o.stop(t0 + dur + 0.025);
  }

  function filteredNoise(ctx, t, out, dur, vol, f0, f1, q, filterType, atk, panVal) {
    if (!out || vol <= 0.0002) return;
    var t0 = Math.max(t, ctx.currentTime);
    var bufs = getNoiseBuffers(ctx);
    var src = ctx.createBufferSource();
    src.buffer = bufs.pink;
    src.loop = true;
    var flt = ctx.createBiquadFilter();
    flt.type = filterType || 'bandpass';
    flt.Q.setValueAtTime(q || 1.4, t0);
    flt.frequency.setValueAtTime(Math.min(3200, Math.max(45, f0)), t0);
    if (f1 && f1 !== f0) {
      flt.frequency.exponentialRampToValueAtTime(Math.min(3200, Math.max(45, f1)), t0 + dur);
    }
    var safeLP = ctx.createBiquadFilter();
    safeLP.type = 'lowpass';
    safeLP.frequency.setValueAtTime(2800, t0);
    safeLP.Q.setValueAtTime(0.5, t0);
    var g = ctx.createGain();
    var a = Math.max(0.008, atk || Math.min(0.018, dur * 0.22));
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
    src.connect(flt);
    flt.connect(safeLP);
    safeLP.connect(g);
    if (panVal && ctx.createStereoPanner) {
      var p = ctx.createStereoPanner();
      p.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, panVal)), t0);
      g.connect(p);
      p.connect(out);
    } else {
      g.connect(out);
    }
    var offset = ((t0 * 1.37) % 1.4);
    src.start(t0, offset);
    src.stop(t0 + dur + 0.03);
  }

  // Đàn dây tơ / phím dạ ấm áp: không vượt quá 2.4 kHz
  function warmPluck(ctx, t, out, freq, dur, vol) {
    var f = Math.min(980, freq);
    tone(ctx, t, out, 'triangle', f, f, dur, vol, 0.010, Math.min(2100, f * 3.2));
    tone(ctx, t, out, 'sine', f * 2, f * 2, dur * 0.52, vol * 0.18, 0.008);
    filteredNoise(ctx, t, out, 0.018, vol * 0.14, 340, 180, 0.9, 'lowpass', 0.003);
  }

  // Tiếng sáo bầu / đàn bầu mềm mượt có luyến nhẹ, ngân ấm quãng trung trầm
  function warmFlute(ctx, t, out, f0, f1, dur, vol) {
    var t0 = Math.max(t, ctx.currentTime);
    var o1 = ctx.createOscillator();
    var o2 = ctx.createOscillator();
    var lp = ctx.createBiquadFilter();
    var g = ctx.createGain();
    var g2 = ctx.createGain();
    o1.type = 'sine';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(f0, t0);
    o2.frequency.setValueAtTime(f0 * 2, t0);
    if (f1 && f1 !== f0) {
      var gt = Math.min(0.14, dur * 0.35);
      o1.frequency.exponentialRampToValueAtTime(f1, t0 + gt);
      o2.frequency.exponentialRampToValueAtTime(f1 * 2, t0 + gt);
    }
    var tf = f1 || f0;
    if (dur > 0.4) {
      var lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(4.5, t0);
      lg.gain.setValueAtTime(0, t0);
      lg.gain.linearRampToValueAtTime(tf * 0.005, t0 + dur * 0.45);
      lfo.connect(lg);
      lg.connect(o1.frequency);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.04);
    }
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(2000, tf * 2.8), t0);
    g2.gain.setValueAtTime(0.14, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.065, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0006, t0 + dur);
    o1.connect(lp);
    o2.connect(g2);
    g2.connect(lp);
    lp.connect(g);
    g.connect(out);
    o1.start(t0);
    o2.start(t0);
    o1.stop(t0 + dur + 0.04);
    o2.stop(t0 + dur + 0.04);
  }

  // Tiếng khánh ngọc / mộc cầm trầm trong (giới hạn bồi âm < 2.6 kHz)
  function jadeChime(ctx, t, out, freq, dur, vol) {
    var f = Math.min(880, freq);
    tone(ctx, t, out, 'sine', f, f, dur, vol, 0.008);
    if (f * 2 < 2400) tone(ctx, t, out, 'sine', f * 2, f * 2, dur * 0.62, vol * 0.22, 0.006);
    tone(ctx, t, out, 'triangle', f * 0.5, f * 0.5, dur * 0.85, vol * 0.24, 0.015, 1200);
  }

  var api = {
    // 1. Vung cần tre: thân tre dẻo uốn + gió lướt ngọn cần êm ái
    cast: function (ctx, t, out) {
      tone(ctx, t, out, 'triangle', 135, 245, 0.14, 0.18, 0.015, 700);
      filteredNoise(ctx, t + 0.02, out, 0.28, 0.26, 220, 680, 1.1, 'bandpass', 0.05, 0.15);
      filteredNoise(ctx, t + 0.14, out, 0.22, 0.14, 720, 260, 1.3, 'bandpass', 0.03, 0.2);
    },

    // 2. Phao gỗ rơi chạm mặt nước: tiếng "tõm" tròn ấm + bọt nước nhỏ
    bobberDrop: function (ctx, t, out) {
      tone(ctx, t, out, 'sine', 330, 128, 0.11, 0.30, 0.005);
      tone(ctx, t + 0.045, out, 'sine', 240, 470, 0.065, 0.13, 0.005);
      filteredNoise(ctx, t + 0.008, out, 0.18, 0.20, 820, 290, 1.2, 'bandpass', 0.008, 0.12);
    },

    // 3. Cá cắn câu: phao bị giật chìm sâu "tõm" + cần tre nảy mạnh (cá hiếm có âm trầm sâu hơn)
    bite: function (ctx, t, out, rarity) {
      window.TW?.audio?.event('bite');
      var heavy = rarity === 'rare' || rarity === 'golden';
      tone(ctx, t, out, 'sine', heavy ? 220 : 265, heavy ? 58 : 76, heavy ? 0.22 : 0.17, 0.42, 0.005);
      tone(ctx, t + 0.035, out, 'sine', 165, 385, 0.075, 0.15, 0.006);
      tone(ctx, t, out, 'triangle', heavy ? 118 : 145, 56, 0.12, 0.30, 0.005, 520);
      filteredNoise(ctx, t + 0.01, out, 0.20, 0.24, 780, 260, 1.2, 'bandpass', 0.008);
    },

    // 4. Dây cước & thân cần tre căng khi giữ tay ghì cá (gọi định kỳ theo độ căng 0..1)
    lineStrain: function (ctx, t, out, tension) {
      var k = Math.max(0, Math.min(1, tension || 0.4));
      var baseF = 185 + k * 210;
      tone(ctx, t, out, 'triangle', baseF, baseF * (1.04 + 0.05 * k), 0.16, 0.07 + 0.09 * k, 0.025, 900);
      filteredNoise(ctx, t, out, 0.15, 0.06 + 0.08 * k, 360 + k * 420, 420 + k * 480, 3.2, 'bandpass', 0.025, 0.1);
    },

    // 5. Dây căng sát ngưỡng đứt (lõi gọi mỗi 140 ms khi quá SAFE_HI): tiếng cước căng + tre rên trầm ấm, KHÔNG rít chói
    lineZip: function (ctx, t, out) {
      filteredNoise(ctx, t, out, 0.10, 0.18, 560, 890, 3.4, 'bandpass', 0.012, 0.08);
      tone(ctx, t, out, 'triangle', 310, 430, 0.095, 0.14, 0.010, 1150);
      tone(ctx, t + 0.015, out, 'sine', 520, 680, 0.075, 0.07, 0.010);
    },

    // 6. Cá quẫy đạp mặt nước khi giãy mạnh
    fishThrash: function (ctx, t, out, pull) {
      var p = Math.max(0.25, Math.min(1, pull || 0.6));
      tone(ctx, t, out, 'sine', 128, 58, 0.14, 0.22 * p, 0.006);
      filteredNoise(ctx, t, out, 0.22, 0.28 * p, 680, 240, 1.0, 'bandpass', 0.012, (Math.random() - 0.5) * 0.4);
      filteredNoise(ctx, t + 0.085, out, 0.19, 0.22 * p, 860, 310, 1.2, 'bandpass', 0.010, (Math.random() - 0.5) * 0.4);
    },

    // 7. Đứt dây: tiếng bật cành tre gọn + nước chùng hụt (bỏ hẳn sóng răng cưa cao tần)
    snap: function (ctx, t, out) {
      filteredNoise(ctx, t, out, 0.055, 0.42, 1250, 420, 1.3, 'bandpass', 0.004);
      tone(ctx, t, out, 'triangle', 480, 145, 0.08, 0.28, 0.004, 1300);
      tone(ctx, t + 0.025, out, 'sine', 180, 54, 0.30, 0.32, 0.010);
      filteredNoise(ctx, t + 0.05, out, 0.22, 0.16, 480, 190, 0.9, 'lowpass', 0.015);
    },

    // 8. Cá sổng: dây chùng nhẹ + tiếng cá quẫy đuôi lặn xuống sâu
    escaped: function (ctx, t, out) {
      tone(ctx, t, out, 'sine', 240, 92, 0.24, 0.22, 0.012);
      filteredNoise(ctx, t + 0.02, out, 0.26, 0.18, 560, 180, 1.1, 'lowpass', 0.015);
    },

    // 9. Cá lên thúng: tiếng nhấc cá khỏi mặt nước + cá đáp lộp bộp xuống nan thúng tre + hợp âm tơ ấm
    landed: function (ctx, t, out, rarity) {
      // Nước bung khi cá rời mặt biển
      filteredNoise(ctx, t, out, 0.22, 0.26, 520, 1180, 1.1, 'bandpass', 0.012);
      tone(ctx, t, out, 'sine', 175, 340, 0.11, 0.20, 0.008);
      // Cá rơi và đập đuôi êm lên đáy thúng tre (2 nhịp trầm mộc)
      tone(ctx, t + 0.22, out, 'triangle', 152, 68, 0.12, 0.26, 0.005, 480);
      filteredNoise(ctx, t + 0.22, out, 0.09, 0.18, 420, 240, 2.2, 'bandpass', 0.005);
      tone(ctx, t + 0.37, out, 'triangle', 138, 64, 0.10, 0.17, 0.005, 440);
      // Nét tơ ngũ cung ấm áp (đi qua nhánh nhạc để tôn trọng nút tắt nhạc)
      var mOut = musDest(ctx, out);
      if (rarity === 'rare' || rarity === 'golden') {
        warmPluck(ctx, t + 0.08, mOut, 293.66, 0.55, 0.26); // D4
        warmPluck(ctx, t + 0.19, mOut, 440.00, 0.60, 0.28); // A4
        jadeChime(ctx, t + 0.31, mOut, 587.33, 0.85, 0.26); // D5
      } else {
        warmPluck(ctx, t + 0.08, mOut, 293.66, 0.42, 0.24); // D4
        warmPluck(ctx, t + 0.18, mOut, 369.99, 0.45, 0.24); // F#4
        warmPluck(ctx, t + 0.29, mOut, 440.00, 0.65, 0.26); // A4
      }
    },

    // 10. Mở màn khoe cá: cá thường nhã nhặn, cá hiếm & cá vàng có bản nhạc riêng biệt
    showcase: function (ctx, t, out, rarity) {
      if (rarity === 'golden') return api.showcaseGolden(ctx, t, out);
      if (rarity === 'rare') return api.showcaseRare(ctx, t, out);
      filteredNoise(ctx, t, out, 0.15, 0.11, 680, 1350, 1.5, 'bandpass', 0.015);
      var mOut = musDest(ctx, out);
      tone(ctx, t + 0.02, mOut, 'sine', 146.83, 146.83, 1.35, 0.18, 0.06); // D3 nền ấm
      var notes = rarity === 'uncommon'
        ? [293.66, 369.99, 440.00, 587.33] // D4 - F#4 - A4 - D5
        : [293.66, 329.63, 440.00];        // D4 - E4 - A4
      for (var i = 0; i < notes.length; i++) {
        warmPluck(ctx, t + 0.04 + i * 0.13, mOut, notes[i], 0.75 + i * 0.1, 0.22);
      }
      if (rarity === 'uncommon') {
        warmFlute(ctx, t + 0.42, mOut, 493.88, 587.33, 0.95, 0.16);
      }
    },

    // 11. Tiếng riêng cho CÁ HIẾM ('ca-thu', 'ca-bop'): đồng trầm ấm + đàn tơ & sáo bầu đầm lực (< 1.8 kHz)
    showcaseRare: function (ctx, t, out) {
      filteredNoise(ctx, t, out, 0.20, 0.14, 520, 1280, 1.4, 'bandpass', 0.018);
      var mOut = musDest(ctx, out);
      // Tiếng chuông đồng trầm D2 + A2 + D3
      tone(ctx, t, mOut, 'sine', 73.42, 73.42, 2.1, 0.22, 0.05);
      tone(ctx, t + 0.03, mOut, 'triangle', 146.83, 146.83, 1.95, 0.20, 0.06, 680);
      tone(ctx, t + 0.06, mOut, 'sine', 220.00, 220.00, 1.80, 0.14, 0.08);
      var arp = [220.00, 293.66, 369.99, 440.00, 587.33]; // A3 - D4 - F#4 - A4 - D5
      for (var i = 0; i < arp.length; i++) {
        warmPluck(ctx, t + 0.05 + i * 0.105, mOut, arp[i], 0.9 + i * 0.1, 0.22);
      }
      warmFlute(ctx, t + 0.54, mOut, 493.88, 587.33, 1.35, 0.20); // B4 -> D5 ấm dày
      jadeChime(ctx, t + 0.58, mOut, 587.33, 1.35, 0.18);
    },

    // 12. Tiếng riêng cho CÁ VÀNG huyền thoại: thảm lụa Rê Lydian trầm ấm + đàn tranh tơ & khánh ngọc cung đình
    showcaseGolden: function (ctx, t, out) {
      filteredNoise(ctx, t, out, 0.45, 0.09, 580, 1450, 1.5, 'bandpass', 0.04);
      var mOut = musDest(ctx, out);
      tone(ctx, t, mOut, 'sine', 146.83, 146.83, 2.9, 0.22, 0.18);          // D3
      tone(ctx, t + 0.05, mOut, 'sine', 220.00, 220.00, 2.75, 0.16, 0.22);   // A3
      tone(ctx, t + 0.10, mOut, 'triangle', 293.66, 293.66, 2.6, 0.12, 0.26, 900); // D4
      var silk = [293.66, 369.99, 415.30, 440.00, 493.88, 587.33]; // D4 - F#4 - G#4(Lydian) - A4 - B4 - D5
      for (var i = 0; i < silk.length; i++) {
        warmPluck(ctx, t + 0.05 + i * 0.095, mOut, silk[i], 1.15 + i * 0.08, 0.20);
      }
      warmFlute(ctx, t + 0.65, mOut, 554.37, 587.33, 0.75, 0.17); // C#5 -> D5
      jadeChime(ctx, t + 0.66, mOut, 587.33, 1.60, 0.20);
      warmFlute(ctx, t + 1.18, mOut, 659.25, 739.99, 1.45, 0.18); // E5 -> F#5 êm mượt
      jadeChime(ctx, t + 1.20, mOut, 739.99, 1.85, 0.20);
    },

    // 13. Kỷ lục mới: hai tiếng khánh gỗ ngọc ấm áp (A4 -> D5, bỏ hẳn quãng cao A6 chói tai)
    newRecord: function (ctx, t, out) {
      var mOut = musDest(ctx, out);
      jadeChime(ctx, t, mOut, 440.00, 0.85, 0.20);
      jadeChime(ctx, t + 0.16, mOut, 587.33, 1.15, 0.22);
    },

    // 14. Quầng sáng Cá Vàng hiện trên mặt nước: gợn chuông ngọc Rê Lydian trầm ấm
    goldenHalo: function (ctx, t, out) {
      var mOut = musDest(ctx, out);
      tone(ctx, t, mOut, 'sine', 146.83, 220.00, 1.5, 0.14, 0.30);
      var motif = [293.66, 369.99, 415.30, 493.88, 587.33]; // D4 - F#4 - G#4 - B4 - D5
      for (var i = 0; i < motif.length; i++) {
        jadeChime(ctx, t + i * 0.15, mOut, motif[i], 1.25 + i * 0.12, 0.17);
      }
    },

    // 15. Trao điều ước: khánh ngọc ấm + tiếng trống sấm trầm báo biển dữ thêm một bậc
    wishGrant: function (ctx, t, out) {
      var mOut = musDest(ctx, out);
      jadeChime(ctx, t, mOut, 293.66, 1.3, 0.20);
      jadeChime(ctx, t + 0.18, mOut, 440.00, 1.5, 0.19);
      jadeChime(ctx, t + 0.36, mOut, 587.33, 1.8, 0.18);
      // Dư âm sấm trầm trên kênh SFX
      tone(ctx, t + 0.45, out, 'sine', 98.0, 52.0, 1.9, 0.28, 0.22);
      filteredNoise(ctx, t + 0.48, out, 1.7, 0.22, 160, 68, 0.8, 'lowpass', 0.25);
    }
  };

  CV.audio.bite = api;
})();
