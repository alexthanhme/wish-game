// Hiệu ứng ngoại cảnh 3D (Neon): Vòi rồng thủ tục (đọc TW.tornado) & Đàn cá heo nhảy sóng (1 draw call instanced).
(function () {
  'use strict';
  const TW = window.TW;
  let gl = null, ready = false;
  let tornProg = null, tornMesh = null;
  let dolProg = null, dolMesh = null;

  const qOn = (k) => !!(TW.q && TW.q.has(k) && TW.q.get(k) !== '0');
  const qVal = (k) => (TW.q && TW.q.has(k) ? TW.q.get(k) : '');

  // =========================================================================
  // 1. VÒI RỒNG (Waterspout) — chỉ hình, đọc TW.tornado do game.js duy trì
  // =========================================================================
  const TORN_VS = `
#include <env>
layout(location=0) in vec3 aP;   // x: cos(th), y: h (0..1), z: sin(th)
layout(location=1) in vec2 aUV;  // x: u (0..1), y: h (0..1)
uniform vec4 uTorn;   // x, z world pos, y = base sea Y, w = radius scale
uniform vec4 uTornP;  // x = height (m), y = sway amp, z = spin phase, w = vis (0..1)
out vec2 vUV; out vec3 vW; out vec3 vN;
float funnelR(float h){
  float baseFlare = 2.4*exp(-h*13.0);
  float waist = 1.65 + 1.45*smoothstep(0.06, 0.45, h);
  float topCone = 20.0*pow(max(h - 0.34, 0.0)/0.66, 2.35);
  return (waist + baseFlare + topCone)*uTorn.w;
}
void main(){
  float h = aP.y;
  float y = uTorn.y - 1.0 + h*uTornP.x;
  float r = funnelR(h);
  float sw = uTornP.y*sin(h*3.14159);
  float cx = uTorn.x + sw*sin(h*3.2 - uTime*1.4);
  float cz = uTorn.z + sw*cos(h*2.8 - uTime*1.1)*0.65;
  vec3 P = vec3(cx + aP.x*r, y, cz + aP.z*r);
  vW = P;
  vN = normalize(vec3(aP.x, -0.22*h, aP.z));
  vUV = aUV;
  gl_Position = uViewProj*vec4(P, 1.0);
}`;

  const TORN_FS = `
#include <noise>
#include <light>
#include <fog>
uniform vec4 uTornP;  // x = height, y = sway, z = spin, w = vis
in vec2 vUV; in vec3 vW; in vec3 vN; out vec4 o;
void main(){
  float h = vUV.y;
  vec3 V = normalize(uCamPos.xyz - vW);
  vec3 N = normalize(vN);
  float ndv = abs(dot(N, V));
  // Hai lớp nhiễu cuộn xoắn ốc mượt trên UV (không xoắn đỉnh mesh nên không bao giờ gãy nếp)
  vec2 uv1 = vec2(vUV.x*3.0 + h*4.2 - uTime*1.15, h*2.4 - uTime*0.55);
  vec2 uv2 = vec2(vUV.x*6.0 + h*7.5 - uTime*1.85, h*4.5 - uTime*0.90);
  vec4 n1 = twTexNoise(uv1);
  vec4 n2 = twTexNoise(uv2);
  float wisps = n1.r*0.58 + n2.g*0.42;
  float band = smoothstep(0.18, 0.82, wisps + 0.18*(1.0 - h));
  // Chân cột bụi nước trắng mờ ở sát mặt biển, thân phễu xám chì bão u ám, đỉnh hòa mượt vào trần mây
  float sprayBase = exp(-h*11.0);
  float topFade = 1.0 - smoothstep(0.72, 1.0, h);
  float botFade = smoothstep(0.0, 0.03, h);
  float edge = pow(clamp(ndv, 0.0, 1.0), 0.72);
  float a = edge*topFade*botFade*(0.58 + 0.42*band)*uTornP.w;
  a = clamp(a + sprayBase*edge*0.46*uTornP.w, 0.0, 0.95);
  vec3 stormCol = mix(vec3(0.045, 0.065, 0.095), vec3(0.18, 0.23, 0.29), smoothstep(0.20, 0.86, wisps));
  vec3 sprayCol = vec3(0.55, 0.65, 0.74);
  vec3 baseCol = mix(stormCol, sprayCol, sprayBase*0.85);
  vec3 lit = baseCol*(twIrradiance(vW, N)*0.58 + vec3(0.06, 0.08, 0.12));
  lit += vec3(0.50, 0.65, 1.0)*(uFlash*(0.40 + 0.75*n2.r));
  // Viền sáng bạc mờ ở mép ngoài phễu tạo chiều sâu khối trụ
  lit += (uAmbient.rgb*0.55 + uSunColor.rgb*0.09 + uMoonColor.rgb*0.25)*pow(1.0 - ndv, 2.2)*0.32;
  vec3 col = twFog(lit, vW);
  o = vec4(col*a, a);
}`;

  function buildFunnelMesh() {
    const NS = 24, NY = 18;
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= NY; j++) {
      const h = j / NY;
      for (let i = 0; i <= NS; i++) {
        const u = i / NS, a = u * Math.PI * 2;
        pos.push(Math.cos(a), h, Math.sin(a));
        uv.push(u, h);
      }
    }
    for (let j = 0; j < NY; j++) {
      for (let i = 0; i < NS; i++) {
        const a = j * (NS + 1) + i, b = a + NS + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    return TW.glx.mesh({
      attribs: [
        { loc: 0, size: 3, data: new Float32Array(pos) },
        { loc: 1, size: 2, data: new Float32Array(uv) },
      ],
      indices: new Uint16Array(idx),
    });
  }

  const torn = { vis: 0, x: 0, z: 0, dist01: 0.6, rScale: 1, h: 92, sprayAcc: 0, wakeAcc: 0, spin: 0, preview: false };

  function readTornado(dt) {
    const S = TW.state, b = S.boat, c = S.cam;
    const real = TW.tornado;
    let src = (real && real.phase && real.phase !== 'off') ? real : null;
    if (!src && qOn('tornado')) {
      const mode = qVal('tornado') === 'warn' ? 'warn' : 'chase';
      const yaw = Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]);
      const dist = mode === 'warn' ? 46 : 24;
      const ang = yaw + 0.16;
      src = {
        phase: mode,
        x: b.x + Math.sin(ang) * dist,
        z: b.z + Math.cos(ang) * dist,
        dist01: mode === 'warn' ? 0.85 : 0.48,
        t: S.time,
        dur: 20,
      };
      torn.preview = true;
    } else {
      torn.preview = false;
    }
    if (!src) {
      torn.vis = TW.damp(torn.vis, 0, 2.5, dt);
      S.vortexStrength = TW.damp(S.vortexStrength || 0, 0, 2.2, dt);
      return;
    }
    const ph = src.phase;
    const d01 = TW.clamp(src.dist01 !== undefined ? src.dist01 : 0.5, 0, 1);
    const targetVis = ph === 'warn' ? (0.35 + 0.45 * TW.saturate((src.t || 0) / 4))
      : ph === 'chase' ? 1.0
      : Math.max(0, 1 - (src.t || 0) / 2.5);
    torn.vis = TW.damp(torn.vis, targetVis, 4.0, dt);
    torn.dist01 = d01;
    torn.rScale = ph === 'warn' ? 0.72 : (0.95 + 0.28 * (1 - d01));
    torn.h = ph === 'warn' ? 88 : 96;
    torn.spin += dt * (ph === 'chase' ? 3.2 : 1.8);
    if (Number.isFinite(src.x) && Number.isFinite(src.z)) {
      torn.x = src.x; torn.z = src.z;
    } else {
      const yaw = Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]);
      const dist = 8 + 34 * d01;
      torn.x = b.x + Math.sin(yaw + 0.15) * dist;
      torn.z = b.z + Math.cos(yaw + 0.15) * dist;
    }

    // Kích hoạt xoáy nước uVortex có sẵn trong 10-env.js & 21-ocean.js
    if (TW.world) TW.world.vortex = { x: torn.x, z: torn.z, r: 13 + 7 * (1 - d01) };
    S.vortexStrength = TW.damp(S.vortexStrength || 0, torn.vis * (ph === 'chase' ? 0.88 : 0.38), 3.0, dt);

    // Bụi nước & sóng xoáy phun lên ở chân phễu từ pool hạt 41-fx sẵn có
    if (torn.vis > 0.12 && TW.fx && TW.fx.emit) {
      const seaY = TW.env && TW.env.seaHeight ? TW.env.seaHeight(torn.x, torn.z) : 0;
      torn.sprayAcc += dt * (ph === 'chase' ? 58 : 24) * torn.vis;
      let g = 0;
      while (torn.sprayAcc >= 1 && g++ < 8) {
        torn.sprayAcc -= 1;
        const a = Math.random() * 6.283, rad = (2.2 + Math.random() * 4.5) * torn.rScale;
        const sx = torn.x + Math.cos(a) * rad, sz = torn.z + Math.sin(a) * rad;
        const tang = ph === 'chase' ? 9.5 : 5.5;
        TW.fx.emit(g & 1 ? 'spindrift' : 'spray', sx, seaY + 0.25 + Math.random() * 1.4, sz, {
          n: 1, spread: 1.4, up: ph === 'chase' ? 5.2 : 3.0, size: 1.5 + Math.random() * 1.1, life: 1.1,
          vx: -Math.sin(a) * tang, vz: Math.cos(a) * tang,
        });
      }
      if (torn.sprayAcc > 6) torn.sprayAcc = 0;
      torn.wakeAcc += dt;
      if (torn.wakeAcc > 0.18 && TW.ocean && TW.ocean.addWake) {
        torn.wakeAcc = 0;
        const a = torn.spin * 1.7, r = 3.2 * torn.rScale;
        TW.ocean.addWake(torn.x + Math.cos(a) * r, torn.z + Math.sin(a) * r, 0.95 * torn.vis, 1.4);
      }
    }
  }

  // =========================================================================
  // 2. ĐÀN CÁ HEO NHẢY XA (3–5 con, instanced 1 draw call)
  // =========================================================================
  const MAX_DOLPHINS = 5;
  const DOL_VS = `
#include <env>
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in float aZone;   // 0 thân trên, 1 bụng sáng, 2 vây/đuôi
uniform vec4 uDolPos[5];   // xyz world pos, w = pitch (rad)
uniform vec4 uDolDir[5];   // x = yaw, y = scale, z = flex phase, w = vis (0..1)
out vec3 vW; out vec3 vN; out float vZone; out float vVis;
void main(){
  int id = gl_InstanceID;
  vec4 dp = uDolPos[id];
  vec4 dd = uDolDir[id];
  vec3 p = aPos * dd.y;
  vec3 n = aNrm;
  // Uốn thân & đập đuôi ngang tự nhiên khi bật khỏi mặt nước
  float tailK = smoothstep(-0.1, 1.0, -aPos.z);
  float bend = sin(dd.z + aPos.z*2.6)*0.22*tailK*dd.y;
  p.y += bend;
  // Xoay pitch (chúi/ngóc theo cung nhảy) rồi yaw (hướng bơi của đàn)
  float cp = cos(dp.w), sp = sin(dp.w);
  vec3 p1 = vec3(p.x, p.y*cp - p.z*sp, p.y*sp + p.z*cp);
  vec3 n1 = vec3(n.x, n.y*cp - n.z*sp, n.y*sp + n.z*cp);
  float cy = cos(dd.x), sy = sin(dd.x);
  vec3 pw = vec3(p1.x*cy + p1.z*sy, p1.y, -p1.x*sy + p1.z*cy) + dp.xyz;
  vec3 nw = normalize(vec3(n1.x*cy + n1.z*sy, n1.y, -n1.x*sy + n1.z*cy));
  vW = pw; vN = nw; vZone = aZone; vVis = dd.w;
  gl_Position = uViewProj*vec4(pw, 1.0);
}`;

  const DOL_FS = `
#include <light>
#include <fog>
in vec3 vW; in vec3 vN; in float vZone; in float vVis; out vec4 o;
void main(){
  if (vVis < 0.01) discard;
  vec3 N = normalize(vN);
  vec3 V = normalize(uCamPos.xyz - vW);
  // Da cá heo trơn ướt: lưng xanh xám ánh thép, bụng trắng bạc bắt nắng hoàng hôn
  vec3 backC = vec3(0.085, 0.145, 0.215);
  vec3 bellyC = vec3(0.58, 0.65, 0.72);
  vec3 finC = vec3(0.055, 0.095, 0.145);
  vec3 alb = vZone > 1.5 ? finC : mix(backC, bellyC, smoothstep(0.22, 0.78, vZone));
  vec3 lit = twLight(vW, N, V, alb, 0.14, 1.35);
  float fr = pow(1.0 - max(dot(N, V), 0.0), 3.2);
  lit += (uSunColor.rgb*0.35 + uAmbient.rgb*0.7 + vec3(0.35, 0.45, 0.6))*fr*0.42;
  vec3 col = twFog(lit, vW);
  o = vec4(col*vVis, vVis);
}`;

  function buildDolphinMesh() {
    const pos = [], nrm = [], zone = [], idx = [];
    // Thân cá heo theo trục Z: +1.15 (mũi/mỏ chai) -> -1.15 (cuống đuôi)
    const rings = [
      [1.15, 0.008, 0.010, -0.04],  // chóp mõm
      [0.98, 0.045, 0.042, -0.04],  // mõm chai
      [0.84, 0.105, 0.125,  0.02],  // trán phồng (melon)
      [0.58, 0.185, 0.210,  0.04],  // vai trước
      [0.24, 0.225, 0.245,  0.05],  // giữa lưng
      [-0.14, 0.195, 0.205, 0.03],  // hông
      [-0.54, 0.125, 0.140, 0.00],  // thuôn đuôi
      [-0.92, 0.058, 0.072, -0.01], // cuống đuôi
      [-1.12, 0.024, 0.032, -0.01], // gốc vây đuôi
    ];
    const NA = 12;
    for (let i = 0; i < rings.length; i++) {
      const [z, rx, ry, yc] = rings[i];
      for (let j = 0; j <= NA; j++) {
        const a = (j / NA) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        pos.push(c * rx, yc + s * ry, z);
        const nx = c / Math.max(rx, 0.01), ny = s / Math.max(ry, 0.01), nl = Math.hypot(nx, ny) || 1;
        nrm.push(nx / nl, ny / nl, 0);
        zone.push(s < -0.15 ? 1.0 : Math.max(0, (-s - 0.15) * 1.2));
      }
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < NA; j++) {
        const a = i * (NA + 1) + j, b = a + NA + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    function addTri(p0, p1, p2, zn) {
      const o = pos.length / 3;
      const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      for (const p of [p0, p1, p2]) { pos.push(p[0], p[1], p[2]); nrm.push(nx, ny, nz); zone.push(zn); }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 1);
    }
    // Vây lưng cong đặc trưng
    addTri([0, 0.25, 0.28], [0, 0.56, -0.08], [0, 0.21, -0.22], 2);
    addTri([0, 0.56, -0.08], [0, 0.42, -0.26], [0, 0.21, -0.22], 2);
    // Cặp vây ngực hai bên
    for (const s of [1, -1]) {
      addTri([s * 0.16, -0.08, 0.48], [s * 0.52, -0.24, 0.12], [s * 0.17, -0.10, 0.16], 2);
      addTri([s * 0.52, -0.24, 0.12], [s * 0.36, -0.20, 0.04], [s * 0.17, -0.10, 0.16], 2);
    }
    // Cánh đuôi nằm ngang (flukes)
    for (const s of [1, -1]) {
      addTri([0, -0.01, -1.04], [s * 0.46, 0.02, -1.36], [s * 0.08, 0.0, -1.24], 2);
      addTri([0, -0.01, -1.04], [s * 0.08, 0.0, -1.24], [0, -0.01, -1.22], 2);
    }
    return TW.glx.mesh({
      attribs: [
        { loc: 0, size: 3, data: new Float32Array(pos) },
        { loc: 1, size: 3, data: new Float32Array(nrm) },
        { loc: 2, size: 1, data: new Float32Array(zone) },
      ],
      indices: new Uint16Array(idx),
    });
  }

  const dolPos = new Float32Array(MAX_DOLPHINS * 4);
  const dolDir = new Float32Array(MAX_DOLPHINS * 4);
  const pod = {
    active: false, count: 4, t: 0, dur: 12, cx: 0, cz: 0, yaw: 0, rolledSlot: -1,
    prevY: new Float32Array(MAX_DOLPHINS).fill(-5),
    offs: [
      { delay: 0.0,  side:  0.0, fwd:  1.4, h: 3.0, sc: 1.42 },
      { delay: 0.32, side: -2.0, fwd: -0.4, h: 2.7, sc: 1.30 },
      { delay: 0.64, side:  2.2, fwd: -1.8, h: 2.8, sc: 1.34 },
      { delay: 0.96, side: -1.1, fwd: -3.2, h: 2.5, sc: 1.22 },
      { delay: 1.28, side:  1.6, fwd: -4.4, h: 2.6, sc: 1.26 },
    ],
  };

  function spawnDolphins(forceCount) {
    const S = TW.state, b = S.boat, c = S.cam;
    const camYaw = Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]);
    const dist = qOn('dolphins') ? 19 : (22 + Math.random() * 14);
    // Bơi chéo mượt qua giữa khung dọc 9:19 để thấy rõ đàn 3–5 con nối đuôi nhau nhảy vòng cung
    const sideSign = qOn('dolphins') ? 1 : (Math.random() < 0.5 ? 1 : -1);
    pod.yaw = camYaw + sideSign * 0.92;
    const startShift = -sideSign * 4.4;
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    pod.cx = b.x + Math.sin(camYaw) * dist + rx * startShift;
    pod.cz = b.z + Math.cos(camYaw) * dist + rz * startShift;
    pod.count = forceCount || (3 + Math.floor(Math.random() * 3));
    pod.t = 0; pod.dur = qOn('dolphins') ? 5.6 : 13; pod.active = true;
    pod.prevY.fill(-5);
  }

  function updateDolphins(dt) {
    const S = TW.state;
    const forced = qOn('dolphins');
    if (forced && !pod.active) {
      spawnDolphins(5);
      pod.t = 1.1;
    } else if (!forced && !pod.active && S.storm < 0.35 && S.rain < 0.1) {
      const hr = S.hour || 12;
      const isSunset = hr >= 16.4 && hr <= 19.1;
      const isFairDay = hr >= 7.0 && hr <= 16.4;
      const slot = (S.day || 1) * 4 + (isSunset ? 3 : isFairDay ? 1 : 0);
      if ((isSunset || isFairDay) && pod.rolledSlot !== slot) {
        pod.rolledSlot = slot;
        if (Math.random() < (isSunset ? 0.38 : 0.14)) spawnDolphins();
      }
    }
    if (!pod.active) return;

    pod.t += dt;
    if (pod.t > pod.dur) {
      if (forced) { spawnDolphins(5); pod.t = 0.85; }
      else { pod.active = false; return; }
    }
    const fx = Math.sin(pod.yaw), fz = Math.cos(pod.yaw);
    const rx = fz, rz = -fx;
    const speed = 2.6; // m/s — giữ đàn trong khung dọc 9:19 đủ lâu để ngắm 2–3 nhịp nhảy nối tiếp
    const cycle = 2.6;
    const airFrac = 0.62;

    for (let i = 0; i < MAX_DOLPHINS; i++) {
      if (i >= pod.count) { dolDir[i * 4 + 3] = 0; continue; }
      const o = pod.offs[i];
      const lt = pod.t - o.delay;
      if (lt < 0 || lt > pod.dur - 1.0) { dolDir[i * 4 + 3] = 0; pod.prevY[i] = -5; continue; }
      const travel = lt * speed + o.fwd;
      const wx = pod.cx + fx * travel + rx * o.side;
      const wz = pod.cz + fz * travel + rz * o.side;
      const seaY = TW.env && TW.env.seaHeight ? TW.env.seaHeight(wx, wz) : 0;
      const u = (lt % cycle) / cycle;
      let relY = -1.6, pitch = 0, vis = 0;
      if (u < airFrac) {
        const p = u / airFrac; // 0..1 trong không trung
        relY = -0.35 + o.h * Math.sin(p * Math.PI);
        const dy = (o.h * Math.PI / (cycle * airFrac)) * Math.cos(p * Math.PI);
        pitch = -Math.atan2(dy, speed);
        vis = TW.smoothstep(-0.32, 0.05, relY) * TW.smoothstep(pod.dur - 0.8, pod.dur - 2.0, lt);
      } else {
        relY = -1.6; vis = 0;
      }
      const wy = seaY + relY;
      // Bọt nước tung lên khi cá heo vọt khỏi mặt biển hoặc lao xuống nước
      const py = pod.prevY[i];
      if (py > -4 && ((py < 0 && relY >= 0) || (py >= 0 && relY < 0))) {
        if (TW.fx && TW.fx.emit) {
          TW.fx.emit('splash', wx, seaY + 0.08, wz, { n: 16, up: 2.9, spread: 1.8, size: 1.1 });
          TW.fx.emit('spray', wx, seaY + 0.12, wz, { n: 12, up: 2.1, spread: 1.9, size: 1.0 });
        }
        if (TW.ocean && TW.ocean.addWake) TW.ocean.addWake(wx, wz, 0.85, 1.3);
      }
      pod.prevY[i] = relY;

      dolPos[i * 4] = wx; dolPos[i * 4 + 1] = wy; dolPos[i * 4 + 2] = wz; dolPos[i * 4 + 3] = pitch;
      dolDir[i * 4] = pod.yaw; dolDir[i * 4 + 1] = o.sc; dolDir[i * 4 + 2] = S.time * 10.5 + i * 1.4; dolDir[i * 4 + 3] = vis;
    }
  }

  // =========================================================================
  // Lifecycle hooks (được gọi từ 41-fx.js, không cần sửa main.js)
  // =========================================================================
  function init() {
    gl = TW.gl;
    if (!gl) return;
    tornProg = TW.glx.program(TORN_VS, TORN_FS, 'waterspout');
    tornMesh = buildFunnelMesh();
    dolProg = TW.glx.program(DOL_VS, DOL_FS, 'dolphins');
    dolMesh = buildDolphinMesh();
    ready = true;
  }

  function update(dt) {
    if (!ready || TW.state.phase === 'paused' || !(dt > 0)) return;
    readTornado(dt);
    updateDolphins(dt);
  }

  function draw() {
    if (!ready) return;
    // 1) Đàn cá heo (opaque depth-tested, 1 draw call instanced)
    if (pod.active && dolProg && dolProg.ok && dolMesh) {
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      dolProg.use();
      gl.uniform4fv(dolProg.loc('uDolPos[0]'), dolPos);
      gl.uniform4fv(dolProg.loc('uDolDir[0]'), dolDir);
      dolMesh.draw(pod.count);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
    }
    // 2) Phễu vòi rồng (alpha-blended, 1 draw call)
    if (torn.vis > 0.01 && tornProg && tornProg.ok && tornMesh) {
      const seaY = TW.env && TW.env.seaHeight ? TW.env.seaHeight(torn.x, torn.z) : 0;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      tornProg.use();
      tornProg.set4f('uTorn', torn.x, seaY, torn.z, torn.rScale);
      tornProg.set4f('uTornP', torn.h, 3.8 * torn.rScale, torn.spin, torn.vis);
      tornMesh.draw();
    }
  }

  TW.seaFx = { init, update, draw, spawnDolphins, tornadoState: torn, pod };
})();
