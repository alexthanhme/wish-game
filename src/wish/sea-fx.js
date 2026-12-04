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
  float ang = aUV.x * 6.2831853;
  float r = funnelR(h) * (1.0 + 0.12*sin(ang*2.0 + h*24.0 - uTime*6.2)*smoothstep(0.04, 0.25, h));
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
  // Hai lớp nhiễu cuộn xoắn ốc + dải vòng xoắn helical tương phản cao để thấy rõ xoáy khi nhìn gần
  vec2 uv1 = vec2(vUV.x*3.0 + h*5.5 - uTime*1.35, h*2.8 - uTime*0.65);
  vec2 uv2 = vec2(vUV.x*6.0 + h*9.5 - uTime*2.15, h*5.2 - uTime*1.05);
  vec4 n1 = twTexNoise(uv1);
  vec4 n2 = twTexNoise(uv2);
  float wisps = n1.r*0.55 + n2.g*0.45;
  float coil1 = 0.5 + 0.5*sin((vUV.x*18.8496 + h*36.0 - uTime*6.8) + (n1.r - 0.5)*2.4);
  float coil2 = 0.5 + 0.5*sin((vUV.x*31.4159 + h*56.0 - uTime*9.8) + (n2.g - 0.5)*2.0);
  float helix = smoothstep(0.18, 0.85, coil1*0.72 + coil2*0.28);
  float band = smoothstep(0.12, 0.88, wisps*0.45 + helix*0.68 + 0.10*(1.0 - h));
  // Chân cột bụi nước trắng mờ ở sát mặt biển, thân phễu xám chì bão có rãnh xoắn đậm-nhạt rõ nét
  float sprayBase = exp(-h*10.5);
  float topFade = 1.0 - smoothstep(0.72, 1.0, h);
  float botFade = smoothstep(0.0, 0.03, h);
  float edge = pow(clamp(ndv, 0.0, 1.0), 0.65);
  float a = edge*topFade*botFade*(0.58 + 0.42*band)*uTornP.w;
  a = clamp(a + sprayBase*edge*0.48*uTornP.w, 0.0, 0.96);
  vec3 stormCol = mix(vec3(0.025, 0.042, 0.068), vec3(0.46, 0.56, 0.66), smoothstep(0.14, 0.88, helix*0.76 + wisps*0.24));
  vec3 sprayCol = vec3(0.66, 0.75, 0.82);
  vec3 baseCol = mix(stormCol, sprayCol, sprayBase*0.84);
  vec3 lit = baseCol*(twIrradiance(vW, N)*0.68 + vec3(0.10, 0.13, 0.18));
  lit += vec3(0.50, 0.65, 1.0)*(uFlash*(0.40 + 0.75*n2.r));
  // Viền sáng bạc mờ ở mép ngoài + nhấn gờ vòng xoắn
  lit += (uAmbient.rgb*0.65 + uSunColor.rgb*0.18 + uMoonColor.rgb*0.30)*(pow(1.0 - ndv, 2.0)*0.32 + pow(helix, 2.5)*0.32);
  // Giữ tương phản rãnh xoắn rõ nét xuyên qua sương bão (không bị sương rửa phẳng)
  vec3 col = mix(lit, twFog(lit, vW), 0.45);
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
    const family=TW.game?.prog()?.family;
    if(family && !S.night){
      family.dolphinsUntil=family.day*24+family.hour+2; // 04/12 anh Thanh: 2 giờ câu Cá Kiếm
      TW.game.persist();
    }
  }

  function updateDolphins(dt) {
    const S = TW.state;
    const forced = qOn('dolphins');
    if(TW.awaitStart || TW.game?.prog()?.family?.atHome){
      pod.active=false;
      return;
    }
    if (forced && !pod.active) {
      spawnDolphins(5);
      pod.t = 1.1;
    } else if (!forced && !pod.active && S.storm < 0.35 && S.rain < 0.1) {
      const hr = S.hour ?? 12;
      const isSunset = hr >= 16.4 && hr <= 19.1;
      const isFairDay = hr >= 7.0 && hr <= 16.4;
      const slot = (S.day || 1) * 4 + (isSunset ? 3 : isFairDay ? 1 : 0);
      if ((isSunset || isFairDay) && pod.rolledSlot !== slot) {
        pod.rolledSlot = slot;
        if (Math.random() < (isSunset ? 0.19 : 0.07) /* 04/12: cá heo giảm 1/2 */) spawnDolphins();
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
  // 3. VÂY CÁ MẬP 3D (đọc TW.seaEvent khi type === 'shark', thử ?event=shark)
  // =========================================================================
  let sharkProg = null, sharkMesh = null;
  const SHARK_VS = `
#include <env>
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
uniform vec4 uShark;   // x, y, z world pos, w = yaw (rad)
uniform vec2 uSharkP;  // x = scale, y = tail sway phase
out vec3 vW; out vec3 vN;
void main(){
  vec3 p = aPos * uSharkP.x, n = aNrm;
  // Đuôi cá mập phía sau (aPos.z < -0.5) quẫy nhẹ sang hai bên
  float tailK = smoothstep(-0.35, -1.65, aPos.z);
  p.x += sin(uSharkP.y)*0.16*tailK*uSharkP.x;
  float cy = cos(uShark.w), sy = sin(uShark.w);
  vec3 pw = vec3(p.x*cy + p.z*sy, p.y, -p.x*sy + p.z*cy) + uShark.xyz;
  vec3 nw = normalize(vec3(n.x*cy + n.z*sy, n.y, -n.x*sy + n.z*cy));
  vW = pw; vN = nw;
  gl_Position = uViewProj*vec4(pw, 1.0);
}`;
  const SHARK_FS = `
#include <light>
#include <fog>
in vec3 vW; in vec3 vN; out vec4 o;
void main(){
  vec3 N = normalize(vN), V = normalize(uCamPos.xyz - vW);
  vec3 alb = vec3(0.055, 0.078, 0.102);
  vec3 lit = twLight(vW, N, V, alb, 0.16, 1.4);
  float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  lit += (uAmbient.rgb*0.7 + uSunColor.rgb*0.25 + uMoonColor.rgb*0.4)*fr*0.45;
  o = vec4(twFog(lit, vW), 1.0);
}`;

  function buildSharkMesh() {
    const pos = [], nrm = [], idx = [];
    function ribbonFin(levels, thick) {
      // Dựng vây theo từng tầng ngang [y, zFront, zBack, tK] — không bao giờ bị hở lỗ tam giác lõm
      const o = pos.length / 3, m = levels.length;
      for (const s of [1, -1]) {
        for (let i = 0; i < m; i++) {
          const [y, zF, zB, tK] = levels[i];
          pos.push(s * thick * tK, y, zF);
          nrm.push(s * 0.92, 0.25, 0.28);
          pos.push(s * thick * tK * 0.75, y, zB);
          nrm.push(s * 0.92, 0.20, -0.28);
        }
      }
      const stride = m * 2;
      for (let i = 0; i < m - 1; i++) {
        const a = o + i * 2, b = a + 1, c = a + 2, d = a + 3;
        idx.push(a, c, b, b, c, d);
        const a2 = a + stride, b2 = b + stride, c2 = c + stride, d2 = d + stride;
        idx.push(a2, b2, c2, b2, d2, c2);
        // Sống trước và sống sau
        idx.push(a, a2, c, c, a2, c2);
        idx.push(b, d, b2, d, d2, b2);
      }
    }
    // Vây lưng cá mập cắm sâu xuống nước (y từ -0.60 đến +0.86) để không bao giờ bị hở đáy khi sóng hạ
    ribbonFin([
      [-0.60,  0.66, -0.56, 1.00],
      [-0.12,  0.54, -0.44, 0.86],
      [ 0.22,  0.28, -0.30, 0.62],
      [ 0.54,  0.02, -0.22, 0.34],
      [ 0.86, -0.24, -0.28, 0.05],
    ], 0.070);
    // Đỉnh vây đuôi cá mập nhô lên phía sau cách ~1.6m
    ribbonFin([
      [-0.60, -1.28, -1.70, 0.85],
      [-0.12, -1.36, -1.64, 0.68],
      [ 0.22, -1.56, -1.72, 0.36],
      [ 0.54, -1.80, -1.84, 0.04],
    ], 0.042);
    return TW.glx.mesh({
      attribs: [{ loc: 0, size: 3, data: new Float32Array(pos) }, { loc: 1, size: 3, data: new Float32Array(nrm) }],
      indices: new Uint16Array(idx),
    });
  }

  const shark = { vis: 0, x: 0, z: 0, yOff: -1, yaw: 0, ang: 0.2, rad: 5.2, wakeAcc: 0, sprayAcc: 0 };
  function updateShark(dt) {
    const S = TW.state, b = S.boat, c = S.cam;
    const ev = TW.seaEvent && TW.seaEvent.type === 'shark' && TW.seaEvent.phase !== 'off' ? TW.seaEvent : null;
    const forced = !ev && qVal('event') === 'shark';
    const src = ev || (forced ? { type: 'shark', phase: 'active', t: S.time } : null);
    if (!src) { shark.vis = TW.damp(shark.vis, 0, 2.6, dt); if (shark.vis < 0.01) shark.rad = 5.2; return; }
    const ph = src.phase || 'active';
    const targetVis = ph === 'leave' ? Math.max(0, 1 - (src.t || 0) / 2.2) : 1.0;
    shark.vis = TW.damp(shark.vis, targetVis, 4.5, dt);
    const ring = ev && ev.type === 'shark';
    const targetY = ph === 'warn' ? (ring ? 0.06 : -0.18) : ph === 'active' ? 0.04 : -1.05;
    shark.yOff = TW.damp(shark.yOff, targetY, 3.0, dt);

    const camYaw = Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]);
    if (ev && Number.isFinite(ev.x) && Number.isFinite(ev.z)) {
      // TW.seaEvent.x,z là tâm vòng lượn; vây cá mập lượn quanh tâm ở cả warn/active/leave
      // Cá mập vòng quanh chính thuyền: ~7 m, một vòng trọn trong 6 giây cảnh báo rồi áp sát lúc hiện bảng.
      const targetRad = ph === 'warn' ? 7.0 : ph === 'active' ? 5.6 : 6.6 + (src.t || 0) * 1.4;
      shark.rad = TW.damp(shark.rad, targetRad, 2.2, dt);
      shark.ang += dt * (ph === 'active' ? 0.7 : ph === 'warn' ? 1.05 : 0.45);
      const nx = ev.x + Math.sin(shark.ang) * shark.rad;
      const nz = ev.z + Math.cos(shark.ang) * shark.rad;
      const dx = nx - shark.x, dz = nz - shark.z;
      if (Math.hypot(dx, dz) > 0.005) shark.yaw = Math.atan2(dx, dz);
      shark.x = nx; shark.z = nz;
    } else {
      // Lượn vòng tròn quanh thuyền (warn: xa 18m; active: sát 8.5m, luôn đi qua trước mũi thuyền)
      const rad = ph === 'warn' ? 18.0 : 8.5;
      shark.ang += dt * (ph === 'active' ? 0.58 : 0.34);
      const a = forced ? (camYaw - 0.55 + Math.sin(S.time * 0.45) * 0.85) : shark.ang;
      const nx = b.x + Math.sin(a) * rad, nz = b.z + Math.cos(a) * rad;
      const dx = nx - shark.x, dz = nz - shark.z;
      if (Math.hypot(dx, dz) > 0.005) shark.yaw = Math.atan2(dx, dz);
      shark.x = nx; shark.z = nz;
    }
    if (shark.vis > 0.15 && shark.yOff > -0.5) {
      shark.wakeAcc += dt;
      if (shark.wakeAcc > 0.07 && TW.ocean && TW.ocean.addWake) {
        shark.wakeAcc = 0;
        TW.ocean.addWake(shark.x, shark.z, 0.92 * shark.vis, 0.95);
      }
      shark.sprayAcc += dt;
      if (shark.sprayAcc > 0.22 && TW.fx && TW.fx.emit) {
        shark.sprayAcc = 0;
        const seaY = TW.env && TW.env.seaHeight ? TW.env.seaHeight(shark.x, shark.z) : 0;
        TW.fx.emit('spray', shark.x, seaY + 0.12, shark.z, { n: 4, spread: 0.9, up: 1.4, size: 0.85, life: 0.6 });
      }
    }
  }

  // =========================================================================
  // 4. SIREN: MỎM ĐÁ TRONG SƯƠNG + BÓNG DÁNG PHÁT SÁNG + VÒNG SÓNG LÂN TINH
  //    (đọc TW.seaEvent khi type === 'siren', thử ?event=siren)
  // =========================================================================
  let rockProg = null, rockMesh = null, sirenProg = null, sirenMesh = null, ringProg = null, ringMesh = null;
  const ROCK_VS = `
#include <env>
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
uniform vec4 uRock;   // x, y, z world pos, w = vis
out vec3 vW; out vec3 vN; out float vH;
void main(){
  vec3 P = aPos + uRock.xyz;
  vW = P; vN = aNrm; vH = aPos.y;
  gl_Position = uViewProj*vec4(P, 1.0);
}`;
  const ROCK_FS = `
#include <light>
#include <fog>
uniform vec4 uRock;
in vec3 vW; in vec3 vN; in float vH; out vec4 o;
void main(){
  vec3 N = normalize(vN), V = normalize(uCamPos.xyz - vW);
  vec3 alb = mix(vec3(0.035, 0.052, 0.068), vec3(0.09, 0.12, 0.15), smoothstep(0.0, 2.8, vH));
  vec3 lit = twLight(vW, N, V, alb, 0.72, 0.25);
  // Phản chiếu ánh sáng lân tinh xanh ngọc từ bóng Siren ngồi phía trên mỏm đá
  lit += vec3(0.10, 0.85, 0.95)*smoothstep(1.2, 3.2, vH)*(0.18 + 0.10*sin(uTime*2.4));
  // Lớp sương mù mờ ôm chân mỏm đá
  float mist = (1.0 - smoothstep(-0.2, 2.2, vH))*0.55;
  vec3 col = mix(twFog(lit, vW), twFogColor(normalize(vW - uCamPos.xyz)) + vec3(0.06, 0.16, 0.22), mist);
  o = vec4(col*uRock.w, uRock.w);
}`;
  const SIREN_VS = `
#include <env>
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
uniform vec4 uSiren;  // x, y, z world pos, w = yaw
uniform float uVis;
out vec3 vW; out vec3 vN; out float vH;
void main(){
  vec3 p = aPos;
  // Nhịp đung đưa nhẹ theo tiếng hát & tà tóc phất trong gió biển
  p.x += sin(uTime*1.9 + aPos.y*2.4)*0.06*smoothstep(0.3, 1.8, aPos.y);
  p.z += cos(uTime*1.4 + aPos.y*1.8)*0.04*smoothstep(0.5, 1.8, aPos.y);
  float cy = cos(uSiren.w), sy = sin(uSiren.w);
  vec3 pw = vec3(p.x*cy + p.z*sy, p.y, -p.x*sy + p.z*cy) + uSiren.xyz;
  vec3 nw = normalize(vec3(aNrm.x*cy + aNrm.z*sy, aNrm.y, -aNrm.x*sy + aNrm.z*cy));
  vW = pw; vN = nw; vH = aPos.y;
  gl_Position = uViewProj*vec4(pw, 1.0);
}`;
  const SIREN_FS = `
#include <fog>
uniform float uVis;
in vec3 vW; in vec3 vN; in float vH; out vec4 o;
void main(){
  vec3 N = normalize(vN), V = normalize(uCamPos.xyz - vW);
  float ndv = abs(dot(N, V));
  float rim = pow(1.0 - ndv, 1.75);
  float pulse = 0.82 + 0.18*sin(uTime*2.6 + vH*1.5);
  // Bóng dáng phát sáng huyền ảo (silhouette, không vẽ mặt cận)
  vec3 core = vec3(0.08, 0.28, 0.42);
  vec3 aura = mix(vec3(0.24, 0.96, 1.0), vec3(0.76, 0.62, 1.0), smoothstep(0.2, 2.0, vH));
  vec3 col = mix(core, aura, clamp(0.32 + rim*1.15, 0.0, 1.0))*pulse*1.45;
  float a = clamp((0.55 + rim*0.45)*uVis, 0.0, 0.96);
  col = twFog(col, vW);
  o = vec4(col*a, a);
}`;
  const RING_VS = `
#include <waves>
layout(location=0) in vec2 aXZ;   // -1..1
uniform vec4 uRing;   // x, z world center, y = radius (m), w = vis
out vec2 vLocal; out vec3 vW;
void main(){
  vec2 xz = uRing.xz + aXZ*uRing.y;
  vec3 n; float cr;
  vec3 d = twWave(xz, n, cr);
  vec3 P = vec3(xz.x + d.x, d.y + 0.18, xz.y + d.z);
  vLocal = aXZ; vW = P;
  gl_Position = uViewProj*vec4(P, 1.0);
}`;
  const RING_FS = `
#include <fog>
uniform vec4 uRing;
in vec2 vLocal; in vec3 vW; out vec4 o;
void main(){
  float r = length(vLocal);
  if (r > 1.0 || r < 0.08) discard;
  float wave = 0.0;
  for (int i = 0; i < 3; i++) {
    float p = fract(uTime*0.28 + float(i)*0.333);
    float rad = 0.12 + p*0.86;
    float w = exp(-pow((r - rad)/0.042, 2.0))*(1.0 - p)*smoothstep(0.0, 0.12, p);
    wave += w;
  }
  float glow = exp(-r*r*5.5)*0.42;
  vec3 col = mix(vec3(0.14, 0.92, 1.0), vec3(0.72, 0.56, 1.0), r)*(wave*1.35 + glow);
  float a = clamp((wave*0.82 + glow*0.45)*uRing.w*(1.0 - smoothstep(0.82, 1.0, r)), 0.0, 0.92);
  col = twFog(col, vW);
  o = vec4(col*a, a);
}`;

  function buildRockMesh() {
    const pos = [], nrm = [], idx = [];
    const rings = [[-1.0, 4.4, 3.8], [0.0, 3.6, 3.2], [1.1, 2.7, 2.3], [2.1, 1.85, 1.55], [2.95, 1.05, 0.92], [3.25, 0.15, 0.12]];
    const NA = 12;
    for (let i = 0; i < rings.length; i++) {
      const [y, rx, rz] = rings[i];
      for (let j = 0; j <= NA; j++) {
        const a = (j / NA) * Math.PI * 2;
        const jag = 1 + 0.18 * Math.sin(a * 3 + i * 1.7) + 0.10 * Math.cos(a * 5 - i);
        const x = Math.cos(a) * rx * jag, z = Math.sin(a) * rz * jag;
        pos.push(x, y, z);
        const l = Math.hypot(x, y + 1.2, z) || 1;
        nrm.push(x / l, 0.45, z / l);
      }
    }
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j, b = a + NA + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    return TW.glx.mesh({
      attribs: [{ loc: 0, size: 3, data: new Float32Array(pos) }, { loc: 1, size: 3, data: new Float32Array(nrm) }],
      indices: new Uint16Array(idx),
    });
  }

  function buildSirenMesh() {
    // Dáng silhouette tiên cá uyển chuyển ngồi trên mỏm đá (thân + đuôi rủ xuống đá + mái tóc bay)
    const pos = [], nrm = [], idx = [];
    function loft(pts, nA) {
      const base = pos.length / 3;
      for (let i = 0; i < pts.length; i++) {
        const [x, y, z, rx, rz] = pts[i];
        for (let j = 0; j <= nA; j++) {
          const a = (j / nA) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          pos.push(x + c * rx, y, z + s * rz);
          nrm.push(c, 0.25, s);
        }
      }
      for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < nA; j++) {
        const a = base + i * (nA + 1) + j, b = a + nA + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    // Thân trên + đầu mảnh thanh tú ngồi nghiêng trên đỉnh đá
    loft([
      [0.00, 0.00,  0.00, 0.28, 0.24],
      [0.04, 0.45,  0.04, 0.22, 0.18],
      [0.08, 0.88,  0.08, 0.26, 0.19],
      [0.05, 1.28,  0.06, 0.14, 0.12],
      [0.02, 1.56,  0.04, 0.20, 0.20], // đầu silhouette
      [0.00, 1.82,  0.02, 0.04, 0.04],
    ], 12);
    // Đuôi cá uốn rủ xuống sườn đá + vây đuôi xòe
    loft([
      [ 0.00,  0.05,  0.00, 0.27, 0.23],
      [-0.35, -0.35,  0.18, 0.21, 0.18],
      [-0.78, -0.82,  0.34, 0.14, 0.12],
      [-1.12, -1.25,  0.42, 0.07, 0.06],
      [-1.48, -1.55,  0.52, 0.34, 0.08], // vây đuôi xòe
    ], 10);
    // Mái tóc dài bay theo gió biển
    loft([
      [0.02, 1.62,  0.02, 0.22, 0.20],
      [0.24, 1.30, -0.14, 0.26, 0.14],
      [0.48, 0.85, -0.26, 0.30, 0.10],
      [0.68, 0.35, -0.34, 0.16, 0.05],
    ], 8);
    return TW.glx.mesh({
      attribs: [{ loc: 0, size: 3, data: new Float32Array(pos) }, { loc: 1, size: 3, data: new Float32Array(nrm) }],
      indices: new Uint16Array(idx),
    });
  }

  function buildRingMesh() {
    const N = 14, pos = [], idx = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) pos.push((i / N) * 2 - 1, (j / N) * 2 - 1);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + N + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    return TW.glx.mesh({ attribs: [{ loc: 0, size: 2, data: new Float32Array(pos) }], indices: new Uint16Array(idx) });
  }

  const siren = { vis: 0, x: 0, z: 0, yaw: 0, sparkAcc: 0 };
  function updateSiren(dt) {
    const S = TW.state, b = S.boat, c = S.cam;
    const ev = TW.seaEvent && TW.seaEvent.type === 'siren' && TW.seaEvent.phase !== 'off' ? TW.seaEvent : null;
    const forced = !ev && qVal('event') === 'siren';
    const src = ev || (forced ? { type: 'siren', phase: 'active', t: S.time } : null);
    if (!src) { siren.vis = TW.damp(siren.vis, 0, 2.2, dt); return; }
    const ph = src.phase || 'active';
    const targetVis = ph === 'warn' ? 0.55 : ph === 'active' ? 1.0 : Math.max(0, 1 - (src.t || 0) / 2.4);
    siren.vis = TW.damp(siren.vis, targetVis, 3.0, dt);
    const camYaw = Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]);
    if (ev && Number.isFinite(ev.x) && Number.isFinite(ev.z)) {
      siren.x = ev.x; siren.z = ev.z;
    } else {
      const dist = ph === 'warn' ? 34 : 21;
      siren.x = b.x + Math.sin(camYaw + 0.06) * dist;
      siren.z = b.z + Math.cos(camYaw + 0.06) * dist;
    }
    siren.yaw = Math.atan2(b.x - siren.x, b.z - siren.z);
    if (siren.vis > 0.25 && TW.fx && TW.fx.emit) {
      siren.sparkAcc += dt * 7 * siren.vis;
      while (siren.sparkAcc >= 1) {
        siren.sparkAcc -= 1;
        const seaY = TW.env && TW.env.seaHeight ? TW.env.seaHeight(siren.x, siren.z) : 0;
        TW.fx.emit('sparkle', siren.x + (Math.random() - 0.5) * 3.5, seaY + 2.8 + Math.random() * 2.2, siren.z + (Math.random() - 0.5) * 3.5, { n: 1, spread: 0.9, up: 1.1, size: 1.0, life: 1.4 });
      }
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
    sharkProg = TW.glx.program(SHARK_VS, SHARK_FS, 'shark-fin');
    sharkMesh = buildSharkMesh();
    rockProg = TW.glx.program(ROCK_VS, ROCK_FS, 'siren-rock');
    rockMesh = buildRockMesh();
    sirenProg = TW.glx.program(SIREN_VS, SIREN_FS, 'siren-sil');
    sirenMesh = buildSirenMesh();
    ringProg = TW.glx.program(RING_VS, RING_FS, 'siren-ring');
    ringMesh = buildRingMesh();
    ready = true;
  }

  function update(dt) {
    if (!ready || TW.state.phase === 'paused' || !(dt > 0)) return;
    readTornado(dt);
    updateDolphins(dt);
    updateShark(dt);
    updateSiren(dt);
  }

  function draw() {
    if (!ready) return;
    // 1) Đàn cá heo (opaque depth-tested, 1 draw call instanced)
    if (pod.active && dolProg && dolProg.ok && dolMesh) {
      gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      dolProg.use();
      gl.uniform4fv(dolProg.loc('uDolPos[0]'), dolPos);
      gl.uniform4fv(dolProg.loc('uDolDir[0]'), dolDir);
      dolMesh.draw(pod.count);
    }
    // 2) Vây cá mập 3D (opaque depth-tested, 1 draw call)
    if (shark.vis > 0.02 && sharkProg && sharkProg.ok && sharkMesh) {
      const seaY = TW.env && TW.env.seaHeight ? TW.env.seaHeight(shark.x, shark.z) : 0;
      gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      sharkProg.use();
      sharkProg.set4f('uShark', shark.x, seaY + shark.yOff, shark.z, shark.yaw);
      sharkProg.set2f('uSharkP', 1.15, TW.state.time * 6.5);
      sharkMesh.draw();
    }
    // 3) Siren: mỏm đá trong sương + bóng dáng phát sáng + vòng sóng lân tinh trên nước
    if (siren.vis > 0.02 && rockProg && rockProg.ok) {
      const seaY = TW.env && TW.env.seaHeight ? TW.env.seaHeight(siren.x, siren.z) : 0;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      rockProg.use();
      rockProg.set4f('uRock', siren.x, seaY - 0.15, siren.z, siren.vis);
      rockMesh.draw();
      if (sirenProg && sirenProg.ok && sirenMesh) {
        gl.depthMask(false);
        sirenProg.use();
        sirenProg.set4f('uSiren', siren.x, seaY + 2.85, siren.z, siren.yaw);
        sirenProg.set1f('uVis', siren.vis);
        sirenMesh.draw();
      }
      if (ringProg && ringProg.ok && ringMesh) {
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
        ringProg.use();
        ringProg.set4f('uRing', siren.x, 18.0, siren.z, siren.vis);
        ringMesh.draw();
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
    }
    // 4) Phễu vòi rồng (alpha-blended, 1 draw call)
    if (torn.vis > 0.01 && tornProg && tornProg.ok && tornMesh) {
      const seaY = TW.env && TW.env.seaHeight ? TW.env.seaHeight(torn.x, torn.z) : 0;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      tornProg.use();
      tornProg.set4f('uTorn', torn.x, seaY, torn.z, torn.rScale);
      tornProg.set4f('uTornP', torn.h, 3.8 * torn.rScale, torn.spin, torn.vis);
      tornMesh.draw();
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  }

  TW.seaFx = { init, update, draw, spawnDolphins, tornadoState: torn, pod, shark, siren };
})();
