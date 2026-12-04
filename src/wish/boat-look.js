// Wish · Nâng cấp thấy được bằng 3D WebGL + khung xem trước SVG cho thuyền (3 cấp) và cần câu (5 cấp).
// API:
//   TW.boatLook.apply(level)          // 0 = thúng mộc, 1 = sơn viền + mắt thuyền, 2 = mui che + đèn bão đồng
//   TW.boatLook.level()               // trả cấp hiện tại (0..2)
//   TW.boatLook.previewSVG(level)     // chuỗi SVG minh họa để gắn vào khung xem trước lúc mua
//   TW.boatLook.renderPreview(el, lv) // gắn thẳng SVG vào phần tử DOM
//   TW.rodLook.apply(level)           // 0 = tre mộc, 1 = tre hun, 2 = gỗ lim khoen đồng, 3 = trúc khảm, 4 = cần ánh vàng
//   TW.rodLook.level()                // trả cấp hiện tại (0..4)
//   TW.rodLook.previewSVG(level)
//   TW.rodLook.renderPreview(el, lv)
// Thử nhanh bằng URL: ?boat=0|1|2&rod=0|1|2|3|4
(function () {
  'use strict';
  const TW = window.TW || (window.TW = {});

  const SC = 2.3, YS = 1.22, LIFT = 0.11;
  const R = 0.5 * SC;
  const FLOOR = -0.14 * SC * YS + LIFT, RIM = 0.105 * SC * YS + LIFT;
  const SEAT = FLOOR + 0.30, MZ = -0.30, LEAN = 0.17;

  const BOAT_META = [
    { level: 0, name: 'Thúng gỗ thô', desc: 'Thúng tre đan quét dầu rái truyền thống' },
    { level: 1, name: 'Sơn viền & mắt thuyền', desc: 'Sơn mạn đỏ-xanh nổi bật cùng đôi mắt thuyền miền Trung' },
    { level: 2, name: 'Mui che & đèn bão đồng', desc: 'Mui vòm chắn sóng gió trước mũi và đèn bão đồng sáng ấm' },
  ];

  const ROD_META = [
    { level: 0, name: 'Cần tre mộc', hex: '#b89452', node: '#7a5a2b', ring: '#8a7a60', glow: 0.0, main: [0.52, 0.36, 0.12], accent: [0.28, 0.18, 0.06], ringC: [0.35, 0.28, 0.18] },
    { level: 1, name: 'Cần tre hun', hex: '#7c4820', node: '#3f200c', ring: '#9c7848', glow: 0.0, main: [0.24, 0.09, 0.025], accent: [0.10, 0.035, 0.01], ringC: [0.42, 0.28, 0.10] },
    { level: 2, name: 'Gỗ lim khoen đồng', hex: '#542214', node: '#2a0f08', ring: '#e4a73c', glow: 0.12, main: [0.13, 0.028, 0.012], accent: [0.06, 0.012, 0.006], ringC: [0.85, 0.48, 0.09] },
    { level: 3, name: 'Trúc khảm xà cừ', hex: '#3d7c58', node: '#d7f4ee', ring: '#bfe7ff', glow: 0.22, main: [0.06, 0.24, 0.14], accent: [0.72, 0.90, 0.88], ringC: [0.75, 0.88, 0.98] },
    { level: 4, name: 'Cần ánh vàng', hex: '#ffd44c', node: '#fff2b0', ring: '#ffe87c', glow: 0.72, main: [0.95, 0.64, 0.10], accent: [1.0, 0.92, 0.48], ringC: [1.0, 0.84, 0.26] },
  ];

  const qInt = (k, def, min, max) => {
    try {
      const v = new URLSearchParams(location.search).get(k);
      if (v === null || v === '') return def;
      const n = parseInt(v, 10);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : def;
    } catch { return def; }
  };

  let boatLevel = qInt('boat', 0, 0, 2);
  let rodLevel = qInt('rod', 0, 0, 4);
  let explicitBoat = new URLSearchParams(location.search).has('boat');
  let explicitRod = new URLSearchParams(location.search).has('rod');

  // ---------------------------------------------------------------- WebGL shader (dùng chung ánh sáng & sương mù TW)
  const VS = `
#include <env>
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=3) in vec4 aCol; // rgb = linear albedo, a = emissive/metal boost (0..1)
uniform mat4 uModel;
out vec3 vW; out vec3 vN; out vec4 vC;
void main(){
  vec4 wp = uModel * vec4(aPos, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(uModel) * aNrm);
  vC = aCol;
  gl_Position = uViewProj * wp;
}`;

  const FS = `
#include <light>
#include <fog>
in vec3 vW; in vec3 vN; in vec4 vC; out vec4 o;
void main(){
  vec3 N = normalize(gl_FrontFacing ? vN : -vN);
  vec3 V = normalize(uCamPos.xyz - vW);
  float em = vC.a;
  float rough = mix(0.45, 0.16, clamp(em * 1.4, 0.0, 1.0));
  vec3 c = twLight(vW, N, V, vC.rgb, rough, 1.15);
  float fr = pow(1.0 - max(dot(N, V), 0.0), 2.8);
  c += vC.rgb * (em * 1.45 + fr * em * 0.85);
  o = vec4(twFog(c, vW), 1.0);
}`;

  function builder() {
    const p = [], n = [], c = [], idx = [];
    return {
      p, n, c, idx,
      clear() { p.length = 0; n.length = 0; c.length = 0; idx.length = 0; },
      v(x, y, z, nx, ny, nz, col, em) {
        p.push(x, y, z); n.push(nx, ny, nz); c.push(col[0], col[1], col[2], em || 0);
        return p.length / 3 - 1;
      },
      quad(a, b, d, e) { idx.push(a, b, d, a, d, e); },
      mesh(usage) {
        const u = usage || TW.gl.STATIC_DRAW;
        return TW.glx.mesh({
          attribs: [
            { loc: 0, size: 3, data: new Float32Array(p), usage: u },
            { loc: 1, size: 3, data: new Float32Array(n), usage: u },
            { loc: 3, size: 4, data: new Float32Array(c), usage: u },
          ],
          indices: new Uint16Array(idx),
        });
      },
    };
  }

  function tube(b, p0, p1, r0, r1, col, seg, em) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const tx = dx / len, ty = dy / len, tz = dz / len;
    const ux = Math.abs(ty) < 0.9 ? 0 : 1, uy = Math.abs(ty) < 0.9 ? 1 : 0, uz = 0;
    let bx = ty * uz - tz * uy, by = tz * ux - tx * uz, bz = tx * uy - ty * ux;
    const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
    const cx = by * tz - bz * ty, cy = bz * tx - bx * tz, cz = bx * ty - by * tx;
    const o = b.p.length / 3;
    for (let k = 0; k < 2; k++) {
      const P = k ? p1 : p0, rr = k ? r1 : r0;
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const nx = bx * ca + cx * sa, ny = by * ca + cy * sa, nz = bz * ca + cz * sa;
        b.v(P[0] + nx * rr, P[1] + ny * rr, P[2] + nz * rr, nx, ny, nz, col, em);
      }
    }
    const st = seg + 1;
    for (let s = 0; s < seg; s++) b.quad(o + s, o + st + s, o + st + s + 1, o + s + 1);
  }

  function lathe(b, prof, cx, cy, cz, col, seg, em) {
    const rows = [];
    for (let i = 0; i < prof.length; i++) {
      const a = prof[Math.max(0, i - 1)], d = prof[Math.min(prof.length - 1, i + 1)];
      let tr = d[0] - a[0], ty = d[1] - a[1]; const tl = Math.hypot(tr, ty) || 1; tr /= tl; ty /= tl;
      const row = [];
      for (let s = 0; s <= seg; s++) {
        const an = (s / seg) * Math.PI * 2, ca = Math.cos(an), sa = Math.sin(an);
        row.push(b.v(cx + prof[i][0] * ca, cy + prof[i][1], cz + prof[i][0] * sa, ty * ca, -tr, ty * sa, col, em));
      }
      rows.push(row);
    }
    for (let i = 0; i < rows.length - 1; i++) {
      for (let s = 0; s < seg; s++) {
        b.quad(rows[i][s], rows[i + 1][s], rows[i + 1][s + 1], rows[i][s + 1]);
      }
    }
  }

  // Đóng 1 miếng cong ôm ngoài mạn thúng (dùng cho sơn viền và mắt thuyền miền Trung)
  function hullPatch(b, a0, a1, y0, y1, rPad, col, em, segA) {
    const NA = segA || 8;
    const o = b.p.length / 3;
    for (let j = 0; j < 2; j++) {
      const y = j ? y1 : y0;
      const tY = Math.max(0, Math.min(1, (y - (FLOOR + 0.1)) / (RIM - FLOOR)));
      const rr = (R * (0.86 + 0.14 * tY)) + rPad;
      for (let i = 0; i <= NA; i++) {
        const a = a0 + (a1 - a0) * (i / NA);
        const sa = Math.sin(a), ca = Math.cos(a);
        b.v(rr * sa, y, rr * ca, sa, 0.12, ca, col, em);
      }
    }
    const st = NA + 1;
    for (let i = 0; i < NA; i++) b.quad(o + i, o + st + i, o + st + i + 1, o + i + 1);
  }

  // Đĩa bầu dục áp sát mạn cong của thúng (dùng cho mắt thuyền miền Trung)
  function hullOval(b, angCenter, yCenter, rxAng, ry, rPad, col, em, seg) {
    const N = seg || 14;
    const tY0 = Math.max(0, Math.min(1, (yCenter - (FLOOR + 0.1)) / (RIM - FLOOR)));
    const rr0 = R * (0.86 + 0.14 * tY0) + rPad;
    const sc0 = Math.sin(angCenter), cc0 = Math.cos(angCenter);
    const ctr = b.v(rr0 * sc0, yCenter, rr0 * cc0, sc0, 0.12, cc0, col, em);
    const o = b.p.length / 3;
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * Math.PI * 2;
      const a = angCenter + Math.cos(t) * rxAng;
      const y = yCenter + Math.sin(t) * ry;
      const tY = Math.max(0, Math.min(1, (y - (FLOOR + 0.1)) / (RIM - FLOOR)));
      const rr = R * (0.86 + 0.14 * tY) + rPad;
      const sa = Math.sin(a), ca = Math.cos(a);
      b.v(rr * sa, y, rr * ca, sa, 0.12, ca, col, em);
    }
    for (let i = 0; i < N; i++) b.idx.push(ctr, o + i, o + i + 1);
  }

  // ---------------------------------------------------------------- dựng mesh cấp 1 & cấp 2 cho thuyền
  function buildLv1Mesh() {
    const b = builder();
    const red = [0.68, 0.08, 0.05];
    const teal = [0.05, 0.34, 0.42];
    const gold = [0.85, 0.56, 0.10];
    const white = [0.92, 0.90, 0.84];
    const black = [0.02, 0.025, 0.035];

    // 1. Vành sơn viền mạn đỏ son & xanh lam bọc gọn vành cạp trên (nhìn rõ từ mọi góc kể cả sau lưng)
    const bandTop = [];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      bandTop.push([R + 0.050 * Math.cos(a), RIM + 0.044 * Math.sin(a) + 0.005]);
    }
    lathe(b, bandTop, 0, 0, 0, red, 48, 0.05);
    // Dải sơn xanh biển chạy vòng quanh sát dưới cạp
    hullPatch(b, 0, Math.PI * 2, RIM - 0.16, RIM - 0.04, 0.028, teal, 0.06, 44);
    // Chỉ vàng mảnh giữa hai lớp sơn
    hullPatch(b, 0, Math.PI * 2, RIM - 0.045, RIM - 0.015, 0.034, gold, 0.18, 44);

    // 2. Đôi mắt thuyền miền Trung đặt hai bên mạn trước/chéo (±62° và ±125° để góc sau lưng vẫn thấy hé mắt & mũi đỏ)
    for (const sgn of [-1, 1]) {
      const ang = sgn * 0.92; // hai bên mạn trước
      const yc = RIM - 0.11;
      hullOval(b, ang, yc, 0.17, 0.062, 0.036, red, 0.06, 16);        // viền mí đỏ
      hullOval(b, ang, yc, 0.135, 0.046, 0.041, white, 0.12, 16);     // tròng trắng
      hullOval(b, ang - sgn * 0.025, yc, 0.062, 0.036, 0.046, black, 0.0, 12); // con ngươi đen nhìn tới trước
      hullOval(b, ang - sgn * 0.045, yc + 0.012, 0.018, 0.012, 0.050, white, 0.55, 8); // điểm sáng mắt
    }
    return b.mesh();
  }

  function buildLv2Mesh() {
    const b = builder();
    const bamboo = [0.46, 0.28, 0.09];
    const canopy = [0.06, 0.22, 0.30];
    const trim = [0.76, 0.16, 0.08];
    const brass = [0.92, 0.62, 0.14];
    const flame = [1.0, 0.80, 0.28];

    // 1. Mui che vòm nan tre gọn phía mũi thuyền (z: +0.34 .. +1.06) — chắn gió bão, không che ông Tư hay tầm nhìn phao
    const zSlices = [0.32, 0.56, 0.80, 1.02];
    const hSlices = [0.50, 0.46, 0.36, 0.18];
    const NS = 14;
    const rows = [];
    for (let k = 0; k < zSlices.length; k++) {
      const z = zSlices[k];
      const hw = Math.sqrt(Math.max(0.05, R * R - z * z)) * 0.98;
      const archH = hSlices[k];
      const row = [];
      for (let i = 0; i <= NS; i++) {
        const u = i / NS;
        const th = u * Math.PI; // 0 (phải) -> PI (trái)
        const x = Math.cos(th) * hw;
        const y = RIM + 0.02 + Math.sin(th) * archH;
        const nx = Math.cos(th) * 0.7, ny = Math.sin(th) * 0.85 + 0.2;
        const col = (k === 0 || k === zSlices.length - 1) ? trim : canopy;
        row.push(b.v(x, y, z, nx, ny, 0.15, col, k === 0 ? 0.06 : 0.02));
      }
      rows.push(row);
      // Nan tre uốn cong đỡ mui ở từng khớp
      for (let i = 0; i < NS; i++) {
        const u0 = i / NS, u1 = (i + 1) / NS;
        const th0 = u0 * Math.PI, th1 = u1 * Math.PI;
        tube(
          b,
          [Math.cos(th0) * hw, RIM + 0.015 + Math.sin(th0) * archH, z],
          [Math.cos(th1) * hw, RIM + 0.015 + Math.sin(th1) * archH, z],
          0.018, 0.018, bamboo, 5, 0.04
        );
      }
    }
    for (let k = 0; k < rows.length - 1; k++) {
      for (let i = 0; i < NS; i++) {
        b.quad(rows[k][i], rows[k + 1][i], rows[k + 1][i + 1], rows[k][i + 1]);
      }
    }

    // 2. Đèn bão đồng sáng ấm đặt đúng vị trí TW.env.lanternLocal (chụp đồng lớn hơn + lồng kính sáng ấm nổi bật)
    const L = (TW.env && TW.env.lanternLocal) ? TW.env.lanternLocal : [0.88, RIM + 0.18, -0.35];
    // Chao trên & đế đèn bằng đồng thau bóng
    lathe(b, [[0.001, 0.19], [0.045, 0.16], [0.115, 0.095], [0.092, 0.082]], L[0], L[1], L[2], brass, 12, 0.35);
    lathe(b, [[0.001, -0.13], [0.072, -0.12], [0.088, -0.075], [0.062, -0.070]], L[0], L[1], L[2], brass, 12, 0.30);
    // Bầu kính đèn phát sáng vàng ấm rực
    lathe(b, [[0.001, -0.072], [0.068, -0.062], [0.084, 0.01], [0.068, 0.082], [0.001, 0.090]], L[0], L[1], L[2], flame, 12, 0.95);
    // Hai thanh đồng bảo vệ hai bên bầu đèn
    for (const sgn of [-1, 1]) {
      tube(b, [L[0] + sgn * 0.086, L[1] - 0.08, L[2]], [L[0] + sgn * 0.086, L[1] + 0.095, L[2]], 0.009, 0.009, brass, 5, 0.35);
    }
    return b.mesh();
  }

  // ---------------------------------------------------------------- dựng cần câu nâng cấp 3D khớp từng mm với boat.js
  let gl, prog, lv1Mesh, lv2Mesh, rodB, rodMesh, rodIdxBuf;
  let rodYawSt = -0.34, hoistSt = 0, restKSt = 1;
  const model = new Float32Array(16);

  function rebuildRodOverlay(dt) {
    if (!rodMesh || !rodB || rodLevel <= 0) {
      if (rodMesh) rodMesh.setCount(0);
      return;
    }
    const meta = ROD_META[rodLevel] || ROD_META[0];
    const S = TW.state;
    const rg = (TW.game && TW.game.rig) || null;
    const on = !!(rg && rg.active);
    const tens = on && rg.fighting ? (rg.tension || 0) : 0;
    let targetYaw = -0.34;
    if (on && Number.isFinite(rg.rx) && Number.isFinite(rg.rz)) {
      targetYaw = TW.clamp(TW.wrapAngle(Math.atan2(rg.rx - S.boat.x, rg.rz - S.boat.z) - S.boat.heading), -0.62, 0.62);
    }
    rodYawSt = TW.damp(rodYawSt, targetYaw, 8, dt);
    const ld = on && rg.landed ? rg.landed : null;
    hoistSt = TW.damp(hoistSt, ld ? 1 : 0, 6, dt);
    restKSt = TW.damp(restKSt, on ? 0 : 1, 6, dt);

    const castSwing = on && rg.flight < 1 ? Math.sin(rg.flight * Math.PI) * -0.26 : 0;
    const elev = TW.lerp(0.79 + castSwing, 0.74 + 0.03 * Math.sin(S.time * 1.6), restKSt) * (1 - hoistSt) + 1.12 * hoistSt;
    const sy = Math.sin(rodYawSt), cy = Math.cos(rodYawSt), ce = Math.cos(elev), se = Math.sin(elev);
    const axX = sy * ce, axY = se, axZ = cy * ce;

    const sy0 = SEAT;
    const butt = [0.06 + sy * 0.08, sy0 + 0.24, MZ + 0.30];
    const hdL = [butt[0] + axX * 0.11, butt[1] + axY * 0.11, butt[2] + axZ * 0.11];
    const hdR = [butt[0] + axX * 0.37, butt[1] + axY * 0.37, butt[2] + axZ * 0.37];

    const pullLoad = on ? (rg.fighting ? 0.22 + 0.72 * tens + 0.24 * (rg.pull || 0) : rg.grace ? 0.52 : ld ? 0.32 : 0.04) : 0.02;
    const throb = rg && rg.fighting ? Math.sin(S.time * (11 + 8 * (rg.pull || 0))) * 0.06 * (rg.pull || 0) : 0;
    const bend = TW.clamp(pullLoad + throb, 0, 1.18);

    const rodLen = 2.22;
    const p0 = hdR;
    const p1 = [p0[0] + axX * (rodLen * 0.38), p0[1] + axY * (rodLen * 0.38), p0[2] + axZ * (rodLen * 0.38)];
    const sideBend = on && rg.fighting ? (TW.boat.bobber.sideBend || 0) : 0;
    const p2 = [p0[0] + axX * (rodLen * 0.74) + cy * sideBend * 0.5, p0[1] + axY * (rodLen * 0.74) - bend * 0.44, p0[2] + axZ * (rodLen * 0.74) - sy * sideBend * 0.5];
    const p3 = [p0[0] + axX * (rodLen * (1 - 0.11 * bend)) + cy * sideBend, p0[1] + axY * (rodLen * (1 - 0.08 * bend)) - bend * 1.12, p0[2] + axZ * (rodLen * (1 - 0.11 * bend)) - sy * sideBend];

    rodB.clear();
    // Ốp thân cần nâng cấp ôm khít trục gốc boat.js (dày hơn 4mm để phủ sạch màu tre mộc, không bao giờ bị 2 cần)
    tube(rodB, butt, hdL, 0.024, 0.023, meta.accent, 7, meta.glow * 0.5);
    tube(rodB, hdL, hdR, 0.023, 0.021, meta.ringC, 7, Math.max(0.18, meta.glow * 0.6));
    let prev = p0, prevR = 0.021;
    const NSEG = 14;
    for (let i = 1; i <= NSEG; i++) {
      const t = i / NSEG, u = 1 - t;
      const cur = [
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
        u * u * u * p0[2] + 3 * u * u * t * p1[2] + 3 * u * t * t * p2[2] + t * t * t * p3[2],
      ];
      const r = 0.021 * Math.pow(1 - t * 0.78, 1.12);
      tube(rodB, prev, cur, prevR, r, meta.main, 6, meta.glow);
      if (i % 3 === 0 && i < NSEG) {
        const nd = [prev[0] + (cur[0] - prev[0]) * 0.78, prev[1] + (cur[1] - prev[1]) * 0.78, prev[2] + (cur[2] - prev[2]) * 0.78];
        const ringScale = rodLevel >= 2 ? 1.55 : 1.32;
        const ringCol = rodLevel >= 2 ? meta.ringC : meta.accent;
        tube(rodB, nd, cur, r * ringScale, r * ringScale, ringCol, 6, rodLevel >= 2 ? 0.52 : 0.08);
      }
      prev = cur; prevR = r;
    }
    if (rodLevel >= 2) {
      tube(rodB, [p3[0], p3[1] - 0.01, p3[2]], [p3[0], p3[1] + 0.032, p3[2]], 0.015, 0.015, meta.ringC, 6, 0.75);
    }

    rodMesh.update(0, new Float32Array(rodB.p));
    rodMesh.update(1, new Float32Array(rodB.n));
    rodMesh.update(2, new Float32Array(rodB.c));
    gl.bindVertexArray(rodMesh.vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, rodIdxBuf);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, new Uint16Array(rodB.idx));
    gl.bindVertexArray(null);
    rodMesh.setCount(rodB.idx.length);

    if (rodLevel >= 4 && TW.fx && TW.fx.emit && Math.random() < 0.14 && TW.boatMatrix) {
      TW.boatMatrix(model);
      const wt = TW.M.transformPoint(model, p3);
      TW.fx.emit('spray', wt[0], wt[1], wt[2], { n: 1, up: 0.35, spread: 0.22, size: 0.45, life: 0.55 });
    }
  }

  // Đồng bộ tự động với dữ liệu save nếu Sol đã lưu prog.boat / prog.rod mà chưa gọi apply()
  function syncFromProg() {
    if (!TW.game || !TW.game.prog) return;
    const pr = TW.game.prog();
    if (!pr) return;
    if (!explicitBoat && pr.boat != null) {
      if (typeof pr.boat === 'number') boatLevel = Math.max(0, Math.min(2, pr.boat));
      else if (pr.boat === 'thuyen-mui' || pr.boat === 'mui-den') boatLevel = 2;
      else if (pr.boat === 'thuyen-go' || pr.boat === 'son-mat') boatLevel = 1;
    }
    if (!explicitRod && pr.rod != null && typeof pr.rod === 'number') {
      rodLevel = Math.max(0, Math.min(4, pr.rod));
    }
  }

  // ---------------------------------------------------------------- Khung xem trước SVG cho cửa hàng nâng cấp
  function boatPreviewSVG(lv) {
    const level = Math.max(0, Math.min(2, lv | 0));
    const meta = BOAT_META[level];
    const body = level === 0
      ? `<path d="M22 72 Q90 104 158 72 L150 52 Q90 66 30 52 Z" fill="#4f3620" stroke="#22140a" stroke-width="2.5"/>` +
        `<ellipse cx="90" cy="52" rx="62" ry="12" fill="#705132" stroke="#362211" stroke-width="3"/>`
      : `<path d="M22 72 Q90 104 158 72 L150 52 Q90 66 30 52 Z" fill="#3a2818" stroke="#182730" stroke-width="2.5"/>` +
        `<path d="M25 60 Q90 75 155 60 L152 52 Q90 66 28 52 Z" fill="#17788a"/>` +
        `<ellipse cx="90" cy="52" rx="62" ry="12" fill="#8b6238" stroke="#c82d1d" stroke-width="4.2"/>` +
        `<ellipse cx="90" cy="52" rx="60" ry="10.5" fill="none" stroke="#f0c451" stroke-width="1.4"/>` +
        // Đôi mắt thuyền miền Trung
        `<g transform="translate(50 66)"><ellipse rx="10" ry="5.5" fill="#c82d1d"/><ellipse rx="7.6" ry="3.8" fill="#faf6ea"/><circle cx="-1.8" cy="0" r="2.8" fill="#111"/><circle cx="-2.8" cy="-1" r="1" fill="#fff"/></g>` +
        `<g transform="translate(130 66)"><ellipse rx="10" ry="5.5" fill="#c82d1d"/><ellipse rx="7.6" ry="3.8" fill="#faf6ea"/><circle cx="1.8" cy="0" r="2.8" fill="#111"/><circle cx="0.8" cy="-1" r="1" fill="#fff"/></g>`;
    const canopy = level >= 2
      ? `<path d="M96 52 Q125 14 152 50 Q126 59 96 52 Z" fill="#174c63" stroke="#d43e25" stroke-width="2.4"/>` +
        `<path d="M110 53 Q125 22 140 52 M122 54 Q134 28 147 51" fill="none" stroke="#b67d39" stroke-width="1.8"/>` +
        // Đèn bão đồng sáng ấm
        `<g transform="translate(36 30)"><circle r="13" fill="#ffcf54" opacity=".28"/><path d="M0-10 L0-6 M-7 10 L7 10" stroke="#e4a73c" stroke-width="2.4"/><rect x="-5" y="-5" width="10" height="13" rx="4" fill="#ffe785" stroke="#d18e22" stroke-width="1.8"/><path d="M-8-5 L8-5 L4-10 L-4-10 Z" fill="#d18e22"/></g>`
      : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 110" role="img" aria-label="${meta.name}">` +
      `<defs><linearGradient id="bgb${level}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#123147"/><stop offset="1" stop-color="#0b1e2d"/></linearGradient></defs>` +
      `<rect width="180" height="110" rx="12" fill="url(#bgb${level})"/>` +
      `<path d="M8 84 Q45 78 90 84 T172 84 L172 110 L8 110 Z" fill="#174b66" opacity=".65"/>` +
      body + canopy +
      `</svg>`;
  }

  function rodPreviewSVG(lv) {
    const level = Math.max(0, Math.min(4, lv | 0));
    const m = ROD_META[level];
    const glow = level >= 4 ? `<path d="M24 90 Q88 54 158 20" fill="none" stroke="#ffd859" stroke-width="11" stroke-linecap="round" opacity=".32"/>` : '';
    const rings = [0.35, 0.56, 0.76, 0.94].map((t) => {
      const u = 1 - t;
      const x = u * u * 24 + 2 * u * t * 88 + t * t * 158;
      const y = u * u * 90 + 2 * u * t * 54 + t * t * 20;
      const r = level >= 2 ? 3.4 : 2.3;
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${level >= 2 ? m.ring : m.node}" stroke="#10202b" stroke-width="1"/>`;
    }).join('');
    const sparkles = level >= 4
      ? `<g fill="#fff4b8"><circle cx="152" cy="14" r="2.2"/><circle cx="165" cy="24" r="1.6"/><circle cx="136" cy="24" r="1.5"/></g>`
      : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 110" role="img" aria-label="${m.name}">` +
      `<defs><linearGradient id="bgr${level}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#123147"/><stop offset="1" stop-color="#0b1e2d"/></linearGradient></defs>` +
      `<rect width="180" height="110" rx="12" fill="url(#bgr${level})"/>` +
      glow +
      `<path d="M24 90 Q88 54 158 20" fill="none" stroke="#0c1822" stroke-width="8.5" stroke-linecap="round"/>` +
      `<path d="M24 90 Q88 54 158 20" fill="none" stroke="${m.hex}" stroke-width="5.2" stroke-linecap="round"/>` +
      `<path d="M24 90 Q42 79 52 73" fill="none" stroke="${m.node}" stroke-width="7.2" stroke-linecap="round"/>` +
      rings + sparkles +
      `</svg>`;
  }

  // ---------------------------------------------------------------- đăng ký hệ thống vẽ 3D TW
  if (TW.register) {
    TW.register('boatLook', {
      init() {
        gl = TW.gl;
        prog = TW.glx.program(VS, FS, 'wish-boat-look');
        lv1Mesh = buildLv1Mesh();
        lv2Mesh = buildLv2Mesh();
        rodB = builder();
        const MAXV = 520, MAXI = 1800;
        rodMesh = TW.glx.mesh({
          attribs: [
            { loc: 0, size: 3, data: new Float32Array(MAXV * 3), usage: gl.DYNAMIC_DRAW },
            { loc: 1, size: 3, data: new Float32Array(MAXV * 3), usage: gl.DYNAMIC_DRAW },
            { loc: 3, size: 4, data: new Float32Array(MAXV * 4), usage: gl.DYNAMIC_DRAW },
          ],
          indices: new Uint16Array(MAXI),
        });
        rodIdxBuf = rodMesh.ibo;
        rodMesh.setCount(0);
      },
      update(dt) {
        syncFromProg();
        rebuildRodOverlay(dt || 0.016);
      },
      render() {
        if (!prog || (boatLevel <= 0 && rodLevel <= 0)) return;
        if (!TW.boatMatrix) return;
        TW.boatMatrix(model);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.DEPTH_TEST);
        prog.use().setMat4('uModel', model);
        if (boatLevel >= 1 && lv1Mesh) lv1Mesh.draw();
        if (boatLevel >= 2 && lv2Mesh) lv2Mesh.draw();
        if (rodLevel >= 1 && rodMesh && rodMesh.count > 0) rodMesh.draw();
      },
    });
  }

  TW.boatLook = {
    apply(level) {
      explicitBoat = true;
      boatLevel = Math.max(0, Math.min(2, Number(level) | 0));
      return boatLevel;
    },
    level() { return boatLevel; },
    meta(level) { return BOAT_META[Math.max(0, Math.min(2, (level == null ? boatLevel : level) | 0))]; },
    previewSVG: boatPreviewSVG,
    renderPreview(el, level) {
      if (el) el.innerHTML = boatPreviewSVG(level == null ? boatLevel : level);
    },
  };

  TW.rodLook = {
    apply(level) {
      explicitRod = true;
      rodLevel = Math.max(0, Math.min(4, Number(level) | 0));
      return rodLevel;
    },
    level() { return rodLevel; },
    meta(level) { return ROD_META[Math.max(0, Math.min(4, (level == null ? rodLevel : level) | 0))]; },
    previewSVG: rodPreviewSVG,
    renderPreview(el, level) {
      if (el) el.innerHTML = rodPreviewSVG(level == null ? rodLevel : level);
    },
  };
})();
