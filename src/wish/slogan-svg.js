// Wish · Slogan SVG thuần nét <path> (không font ngoài), uốn nhẹ theo sóng, đồng bộ Logo C cá vàng.
// API: TW.sloganSVG(opts?) -> chuỗi <svg>...</svg>
//   opts có thể là chuỗi màu (vd '#f6ddae') hoặc object { color, outline, variant: 1|2|3, lang: 'vi'|'en', width, height }.
(function () {
  'use strict';
  const TW = window.TW || (window.TW = {});

  // Bảng nét chữ đơn thanh (x-height: 7..15, cap: 1..15, desc: 15..20.5)
  // Mỗi glyph: { w: chiều rộng, p: mảng lệnh nét đã chuẩn hóa theo góc tọa độ (0,0) }
  // Lệnh dùng: M, L, Q, C. Hàm biến đổi sẽ uốn từng điểm theo đường sóng y = y0 + amp*sin(...)
  const GLYPHS = {
    'O': { w: 13.5, p: [
      ['M', 6.8, 1.5], ['C', 11.4, 1.5, 12.6, 5.2, 12.4, 8.6],
      ['C', 12.2, 12.6, 10.2, 15.2, 6.6, 15.2], ['C', 2.4, 15.2, 0.9, 12.0, 1.1, 8.3],
      ['C', 1.3, 4.4, 3.2, 1.5, 6.8, 1.5]
    ]},
    'n': { w: 9.6, p: [
      ['M', 1.4, 7.4], ['L', 1.4, 15.0],
      ['M', 1.4, 9.6], ['C', 2.6, 7.2, 7.6, 6.8, 8.2, 9.8], ['L', 8.2, 15.0]
    ]},
    'g': { w: 9.6, p: [
      ['M', 8.1, 8.2], ['C', 6.8, 6.7, 2.2, 6.8, 1.4, 10.8],
      ['C', 0.9, 13.8, 3.4, 15.3, 5.8, 14.8], ['C', 7.1, 14.5, 7.9, 13.4, 8.2, 12.2],
      ['M', 8.3, 7.4], ['L', 8.3, 16.8], ['C', 8.3, 19.6, 5.6, 20.6, 2.4, 19.6]
    ]},
    'l': { w: 4.8, p: [
      ['M', 2.4, 1.4], ['L', 2.4, 13.6], ['Q', 2.4, 15.1, 3.9, 15.0]
    ]},
    'a': { w: 9.5, p: [
      ['M', 7.8, 8.3], ['C', 6.5, 6.8, 2.0, 6.9, 1.3, 11.0],
      ['C', 0.8, 14.0, 3.4, 15.4, 5.9, 14.8], ['C', 7.1, 14.5, 7.8, 13.5, 8.0, 12.4],
      ['M', 8.1, 7.4], ['L', 8.1, 13.9], ['Q', 8.1, 15.1, 9.1, 14.9]
    ]},
    'o': { w: 9.4, p: [
      ['M', 4.8, 7.2], ['C', 7.9, 7.2, 8.7, 9.4, 8.5, 11.4],
      ['C', 8.3, 13.8, 6.8, 15.2, 4.6, 15.2], ['C', 1.8, 15.2, 0.9, 13.1, 1.0, 11.0],
      ['C', 1.1, 8.7, 2.4, 7.2, 4.8, 7.2]
    ]},
    'd': { w: 9.8, p: [
      ['M', 8.1, 8.3], ['C', 6.8, 6.8, 2.1, 6.9, 1.3, 11.0],
      ['C', 0.8, 14.0, 3.4, 15.4, 5.9, 14.8], ['C', 7.2, 14.5, 7.9, 13.4, 8.2, 12.2],
      ['M', 8.3, 1.4], ['L', 8.3, 13.9], ['Q', 8.3, 15.1, 9.3, 14.9]
    ]},
    'đ': { w: 10.0, p: [
      ['M', 8.1, 8.3], ['C', 6.8, 6.8, 2.1, 6.9, 1.3, 11.0],
      ['C', 0.8, 14.0, 3.4, 15.4, 5.9, 14.8], ['C', 7.2, 14.5, 7.9, 13.4, 8.2, 12.2],
      ['M', 8.3, 1.4], ['L', 8.3, 13.9], ['Q', 8.3, 15.1, 9.3, 14.9],
      ['M', 5.6, 4.2], ['L', 10.2, 3.8]
    ]},
    'h': { w: 9.6, p: [
      ['M', 1.5, 1.4], ['L', 1.5, 15.0],
      ['M', 1.5, 9.7], ['C', 2.8, 7.2, 7.6, 6.9, 8.2, 9.9], ['L', 8.2, 15.0]
    ]},
    'c': { w: 8.6, p: [
      ['M', 7.7, 8.6], ['C', 6.5, 6.9, 2.2, 6.9, 1.3, 10.6],
      ['C', 0.6, 13.8, 3.2, 15.4, 6.2, 14.9], ['Q', 7.3, 14.7, 8.0, 13.9]
    ]},
    'v': { w: 9.0, p: [
      ['M', 1.1, 7.5], ['Q', 2.8, 11.8, 4.4, 15.0], ['Q', 6.3, 11.5, 8.0, 7.5]
    ]},
    'u': { w: 9.6, p: [
      ['M', 1.4, 7.5], ['L', 1.4, 12.6], ['C', 1.4, 15.3, 6.0, 15.5, 8.0, 12.8],
      ['M', 8.1, 7.5], ['L', 8.1, 13.9], ['Q', 8.1, 15.1, 9.1, 14.9]
    ]},
    'i': { w: 4.5, p: [
      ['M', 2.2, 7.6], ['L', 2.2, 13.9], ['Q', 2.2, 15.1, 3.3, 14.9],
      ['M', 2.2, 4.1], ['L', 2.3, 4.4]
    ]},
    'e': { w: 8.9, p: [
      ['M', 1.4, 11.1], ['L', 8.0, 10.7], ['C', 8.2, 8.2, 6.4, 7.1, 4.6, 7.2],
      ['C', 2.0, 7.3, 0.9, 9.5, 1.1, 11.8], ['C', 1.4, 14.4, 3.7, 15.4, 6.5, 14.9],
      ['Q', 7.5, 14.6, 8.1, 13.9]
    ]},
    'p': { w: 9.6, p: [
      ['M', 1.5, 7.4], ['L', 1.5, 20.2],
      ['M', 1.5, 9.1], ['C', 2.9, 7.0, 7.8, 7.0, 8.4, 10.7],
      ['C', 8.9, 13.9, 6.2, 15.4, 3.4, 14.8], ['Q', 2.2, 14.5, 1.5, 13.5]
    ]},
    'T': { w: 11.4, p: [
      ['M', 0.8, 2.0], ['Q', 5.7, 1.1, 10.6, 2.0],
      ['M', 5.7, 1.7], ['L', 5.7, 15.0]
    ]},
    'F': { w: 10.2, p: [
      ['M', 1.7, 1.6], ['L', 1.7, 15.0],
      ['M', 1.7, 1.8], ['Q', 5.8, 1.3, 9.4, 1.9],
      ['M', 1.7, 8.2], ['Q', 5.0, 7.9, 8.0, 8.2]
    ]},
    'H': { w: 11.6, p: [
      ['M', 1.6, 1.5], ['L', 1.6, 15.0],
      ['M', 10.0, 1.5], ['L', 10.0, 15.0],
      ['M', 1.6, 8.2], ['Q', 5.8, 7.8, 10.0, 8.2]
    ]},
    'B': { w: 11.0, p: [
      ['M', 1.6, 1.6], ['L', 1.6, 15.0],
      ['M', 1.6, 1.8], ['C', 6.4, 1.2, 9.4, 2.5, 9.2, 4.9], ['C', 9.0, 7.1, 6.1, 7.9, 1.7, 7.9],
      ['M', 1.7, 7.9], ['C', 7.0, 7.7, 10.1, 9.1, 9.8, 11.8], ['C', 9.5, 14.4, 6.2, 15.2, 1.6, 15.0]
    ]},
    'W': { w: 15.0, p: [
      ['M', 1.0, 1.7], ['Q', 2.4, 8.8, 4.0, 14.9],
      ['Q', 5.7, 10.2, 7.5, 5.2], ['Q', 9.3, 10.2, 11.0, 14.9],
      ['Q', 12.6, 8.8, 14.0, 1.7]
    ]},
    's': { w: 8.4, p: [
      ['M', 7.2, 8.6], ['C', 6.2, 7.0, 2.1, 6.9, 1.5, 9.0],
      ['C', 1.0, 10.9, 7.4, 10.6, 7.4, 13.0], ['C', 7.4, 15.2, 2.7, 15.5, 1.1, 13.9]
    ]},
    'r': { w: 7.0, p: [
      ['M', 1.5, 7.4], ['L', 1.5, 15.0],
      ['M', 1.5, 10.0], ['C', 2.5, 7.5, 4.7, 7.0, 6.2, 7.9]
    ]},
    'm': { w: 13.6, p: [
      ['M', 1.3, 7.4], ['L', 1.3, 15.0],
      ['M', 1.3, 9.6], ['C', 2.3, 7.2, 6.2, 6.9, 6.8, 9.8], ['L', 6.8, 15.0],
      ['M', 6.8, 9.6], ['C', 7.8, 7.2, 11.7, 6.9, 12.3, 9.8], ['L', 12.3, 15.0]
    ]},
    't': { w: 6.6, p: [
      ['M', 3.0, 3.6], ['L', 3.0, 13.6], ['Q', 3.0, 15.2, 5.6, 14.8],
      ['M', 0.9, 7.5], ['L', 5.6, 7.4]
    ]},
    'f': { w: 6.8, p: [
      ['M', 6.0, 2.3], ['C', 4.6, 1.1, 2.7, 1.9, 2.7, 4.4], ['L', 2.7, 15.0],
      ['M', 0.8, 7.6], ['L', 5.5, 7.5]
    ]},
    ' ': { w: 6.2, p: [] }
  };

  // Dấu tiếng Việt (vẽ tương đối theo hộp glyph)
  function addMark(list, type, cx, topY) {
    if (type === 'hat') {
      list.push(['M', cx - 2.3, topY + 1.6], ['L', cx, topY - 0.5], ['L', cx + 2.3, topY + 1.6]);
    } else if (type === 'tilde') {
      list.push(['M', cx - 2.6, topY + 1.1], ['C', cx - 1.2, topY - 0.8, cx + 1.2, topY + 2.6, cx + 2.6, topY + 0.6]);
    } else if (type === 'acute') {
      list.push(['M', cx - 0.8, topY + 1.5], ['L', cx + 1.9, topY - 0.9]);
    } else if (type === 'grave') {
      list.push(['M', cx + 0.9, topY + 1.5], ['L', cx - 1.9, topY - 0.9]);
    } else if (type === 'horn') {
      list.push(['M', cx + 2.7, topY + 4.4], ['C', cx + 4.5, topY + 3.4, cx + 4.6, topY + 1.6, cx + 3.0, topY + 1.9]);
    } else if (type === 'dot') {
      list.push(['M', cx, 17.6], ['L', cx + 0.1, 17.9]);
    }
  }

  // Phân rã ký tự tiếng Việt trong slogan -> { base, marks[] }
  const DECOMP = {
    'Ô': ['O', ['hat', 6.8, -1.5]],
    'ã': ['a', ['tilde', 4.8, 3.6]],
    'á': ['a', ['acute', 5.0, 3.5]],
    'à': ['a', ['grave', 4.6, 3.5]],
    'ư': ['u', ['horn', 5.2, 4.6]],
    'ờ': ['o', ['horn', 4.9, 4.6], ['grave', 4.2, 3.3]],
    'ợ': ['o', ['horn', 4.9, 4.6], ['dot', 4.7, 17.6]],
    'ẹ': ['e', ['dot', 4.6, 17.6]]
  };

  const TEXT_VI = 'Ông lão đánh cá và người vợ đẹp';
  const TEXT_EN = 'The Old Fisherman and His Beautiful Wife';

  // Tạo chuỗi path d đã uốn theo đường sóng
  function buildWavePath(text, opts) {
    const scale = opts.scale || 1.22;
    const track = opts.track || 1.4;
    const amp = opts.amp != null ? opts.amp : 4.2;
    const freq = opts.freq != null ? opts.freq : 0.0175;
    const phase = opts.phase != null ? opts.phase : -0.4;
    const slant = opts.slant || 0;

    // Tính tổng bề rộng trước để căn giữa
    let totalW = 0;
    const items = [];
    for (const ch of text) {
      const dec = DECOMP[ch];
      const base = dec ? dec[0] : ch;
      const g = GLYPHS[base] || GLYPHS[' '];
      items.push({ ch, g, dec, x: totalW });
      totalW += g.w + track;
    }
    totalW -= track;

    const vw = opts.vw || 440;
    const startX = (vw - totalW * scale) * 0.5;
    const baseY = opts.baseY != null ? opts.baseY : 20;
    const cx = vw * 0.5;

    function mapPt(lx, ly, gx) {
      const px = startX + (gx + lx + (12 - ly) * slant) * scale;
      const wave = Math.sin((px - cx) * freq + phase) * amp;
      const py = baseY + ly * scale + wave;
      return px.toFixed(1) + ' ' + py.toFixed(1);
    }

    const parts = [];
    for (const it of items) {
      const segs = it.g.p.slice();
      if (it.dec) {
        for (let k = 1; k < it.dec.length; k++) {
          const m = it.dec[k];
          addMark(segs, m[0], m[1], m[2]);
        }
      }
      for (const cmd of segs) {
        const op = cmd[0];
        if (op === 'M' || op === 'L') {
          parts.push(op + mapPt(cmd[1], cmd[2], it.x));
        } else if (op === 'Q') {
          parts.push('Q' + mapPt(cmd[1], cmd[2], it.x) + ' ' + mapPt(cmd[3], cmd[4], it.x));
        } else if (op === 'C') {
          parts.push('C' + mapPt(cmd[1], cmd[2], it.x) + ' ' + mapPt(cmd[3], cmd[4], it.x) + ' ' + mapPt(cmd[5], cmd[6], it.x));
        }
      }
    }
    return parts.join('');
  }

  // 3 mẫu slogan để duyệt; mẫu 2 là mặc định (đồng bộ nét 2 lớp Logo C cá vàng)
  function sloganSVG(opts) {
    const o = typeof opts === 'string' ? { color: opts } : (opts || {});
    const en = o.lang === 'en';
    const text = en ? TEXT_EN : TEXT_VI;
    const variant = o.variant || 2;
    const color = o.color || (variant === 1 ? '#f6ddae' : variant === 2 ? '#ffe39a' : '#fff0c2');
    const outline = o.outline || '#103749';
    const wAttr = o.width ? ` width="${o.width}"` : '';
    const hAttr = o.height ? ` height="${o.height}"` : '';
    const id = 'wsg' + variant;

    if (variant === 1) {
      // Mẫu 1: Sóng mảnh thư pháp — nét thanh nghiêng nhẹ, có hai gợn sóng nhỏ hai bên
      const d = buildWavePath(text, en
        ? { scale: 0.96, track: 0.95, amp: 3.6, freq: 0.016, phase: -0.35, slant: 0.12, baseY: 18, vw: 440 }
        : { scale: 1.12, track: 1.35, amp: 4.2, freq: 0.017, phase: -0.35, slant: 0.14, baseY: 16, vw: 440 });
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 54"${wAttr}${hAttr} role="img" aria-label="${text}">` +
        `<g fill="none" stroke-linecap="round" stroke-linejoin="round">` +
        `<path d="M10 31q8-5 16 0t16 0M398 27q8-5 16 0t16 0" stroke="#4db7a8" stroke-width="2" opacity=".82"/>` +
        `<path d="${d}" stroke="${outline}" stroke-width="${en ? 4.6 : 5.2}" opacity=".92"/>` +
        `<path d="${d}" stroke="${color}" stroke-width="${en ? 1.9 : 2.1}"/>` +
        `</g></svg>`;
    }

    if (variant === 3) {
      // Mẫu 3: Dải ruy-băng sóng vàng — nền dải sóng mờ tối + viền mảnh vàng cá vàng
      const d = buildWavePath(text, en
        ? { scale: 0.98, track: 0.95, amp: 3.2, freq: 0.0155, phase: -0.3, slant: 0.07, baseY: 19, vw: 440 }
        : { scale: 1.14, track: 1.35, amp: 3.6, freq: 0.016, phase: -0.3, slant: 0.08, baseY: 17, vw: 440 });
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 56"${wAttr}${hAttr} role="img" aria-label="${text}">` +
        `<defs><linearGradient id="${id}g" x1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d2838" stop-opacity="0"/><stop offset=".14" stop-color="#0d2838" stop-opacity=".78"/><stop offset=".86" stop-color="#0d2838" stop-opacity=".78"/><stop offset="1" stop-color="#0d2838" stop-opacity="0"/></linearGradient></defs>` +
        `<path d="M12 16Q120 4 220 14T428 12L428 42Q320 52 220 42T12 44Z" fill="url(#${id}g)"/>` +
        `<path d="M46 12Q135 4 220 12T394 10M46 46Q135 54 220 46T394 48" fill="none" stroke="#ffd33e" stroke-width="1.2" stroke-linecap="round" opacity=".62"/>` +
        `<g fill="none" stroke-linecap="round" stroke-linejoin="round">` +
        `<path d="${d}" stroke="${outline}" stroke-width="${en ? 4.1 : 4.6}"/>` +
        `<path d="${d}" stroke="${color}" stroke-width="${en ? 1.95 : 2.2}"/>` +
        `</g></svg>`;
    }

    // Mẫu 2 (MẶC ĐỊNH): Nét biển đồng bộ Logo C — viền đậm #103749 + ruột vàng ánh kem + gợn sóng dưới chữ
    const d = buildWavePath(text, en
      ? { scale: 1.03, track: 1.05, amp: 3.6, freq: 0.0165, phase: -0.35, slant: 0.07, baseY: 17, vw: 440 }
      : { scale: 1.18, track: 1.45, amp: 4.0, freq: 0.0175, phase: -0.35, slant: 0.08, baseY: 14, vw: 440 });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 58"${wAttr}${hAttr} role="img" aria-label="${text}">` +
      `<g fill="none" stroke-linecap="round" stroke-linejoin="round">` +
      `<path d="${d}" stroke="${outline}" stroke-width="${en ? 5.6 : 6.4}"/>` +
      `<path d="${d}" stroke="${color}" stroke-width="${en ? 2.4 : 2.75}"/>` +
      `<path d="M74 49q36-5 72 0t74 0 74 0 72 0" stroke="${outline}" stroke-width="3.6" opacity=".72"/>` +
      `<path d="M74 49q36-5 72 0t74 0 74 0 72 0" stroke="#7fe3cf" stroke-width="1.7" opacity=".90"/>` +
      `</g></svg>`;
  }

  TW.sloganSVG = sloganSVG;
})();
