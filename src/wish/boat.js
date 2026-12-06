// LÕI (Wish). Thuyền thúng tre, ông lão cầm cần hai tay 45°, cọc đèn cạp sau, nước tràn lòng thúng, phao & cá quẫy.
(function () {
  'use strict';
  const TW = window.TW, S = TW.state, M = TW.M, env = TW.env;
  const PAL = CV.data.palette, SHP = CV.data.shapes;

  const SC = 2.3, YS = 1.22, LIFT = 0.11;
  const R = 0.5 * SC;
  const FLOOR = -0.14 * SC * YS + LIFT, RIM = 0.105 * SC * YS + LIFT;
  const SEAT = RIM - .010, MZ = -.155, LEAN = .17;
  const HATZ = LEAN * .67 + .045;
  const FOOTBOARD = FLOOR + .365, REST_SLAT = MZ + .285;
  // The seated angler's left is +X. The eye sits 12 cm forward of his hip.
  const PAD_AZIMUTH = Math.asin((MZ + .12) / (R + .044));
  const radialX = Math.cos(PAD_AZIMUTH), radialZ = Math.sin(PAD_AZIMUTH);
  const PAD_PIVOT = [(R + .044) * radialX, RIM + .085, (R + .044) * radialZ];
  const PAD_INBOARD = 1.28, PAD_OUTBOARD = 2.37, PAD_TIP = PAD_INBOARD + PAD_OUTBOARD;
  const PAD_UPPER_GRIP = .075, PAD_LOWER_GRIP = .26, PAD_BLADE = .42;
  const ROW_RATE = 1.27, ROW_PULL_START = .10, ROW_PULL_END = .48;
  const ROD_SLEEVE = [-.76, FLOOR + .20, .35];
  // A released blade trails down and aft, with the handle ahead of the eye.
  const PAD_REST_YAW = -1.27;
  const PAD_PICKUP_GRIP = .80;
  const ACC = 3.75, DRAG = 1.12, WINDK = 0.016; // chèo nhanh đúng 1,5 lần bản cũ (2.5 -> 3.75 m/s², giữ DRAG)

  const lin = (hex) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
  const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const mix3 = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];

  // Bán kính lòng thúng theo độ cao cục bộ y (để mặt nước tràn vào khớp khít thành thúng).
  function innerRadiusAt(y) {
    const prof = SHP['thuyen-thung'].profile;
    const qy = (y - LIFT) / (SC * YS);
    for (let i = 0; i < prof.length - 1; i++) {
      if (qy <= prof[i + 1][1]) {
        const t = TW.saturate((qy - prof[i][1]) / (prof[i + 1][1] - prof[i][1] || 1e-4));
        return (prof[i][0] + (prof[i + 1][0] - prof[i][0]) * t) * SC - 0.022;
      }
    }
    return R - 0.03;
  }

  // ---------------------------------------------------------------- dựng khối tĩnh & động
  function builder() {
    const p = [], n = [], c = [], idx = [];
    return {
      p, n, c, idx,
      clear() { p.length = 0; n.length = 0; c.length = 0; idx.length = 0; },
      v(x, y, z, nx, ny, nz, col, kind) { p.push(x, y, z); n.push(nx, ny, nz); c.push(col[0], col[1], col[2], kind || 0); return p.length / 3 - 1; },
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

  function lathe(b, prof, cx, cy, cz, col, seg, kind) {
    const rows = [];
    for (let i = 0; i < prof.length; i++) {
      const a = prof[Math.max(0, i - 1)], d = prof[Math.min(prof.length - 1, i + 1)];
      let tr = d[0] - a[0], ty = d[1] - a[1]; const tl = Math.hypot(tr, ty) || 1; tr /= tl; ty /= tl;
      const row = [];
      for (let s = 0; s <= seg; s++) {
        const an = (s / seg) * Math.PI * 2, ca = Math.cos(an), sa = Math.sin(an);
        row.push(b.v(cx + prof[i][0] * ca, cy + prof[i][1], cz + prof[i][0] * sa, ty * ca, -tr, ty * sa, typeof col === 'function' ? col(i, s) : col, kind));
      }
      rows.push(row);
    }
    for (let i = 0; i < rows.length - 1; i++) for (let s = 0; s < seg; s++) {
      const a = rows[i][s], c = rows[i][s + 1], d = rows[i + 1][s], e = rows[i + 1][s + 1];
      b.idx.push(a, d, c, c, d, e);
    }
  }

  function tube(b, p0, p1, r0, r1, col, seg, kind) {
    seg = seg || 6;
    let ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2]; const al = Math.hypot(ax, ay, az) || 1e-4; ax /= al; ay /= al; az /= al;
    const ux = Math.abs(ay) > 0.9 ? 1 : 0, uy = Math.abs(ay) > 0.9 ? 0 : 1, uz = 0;
    let sx = ay * uz - az * uy, sy = az * ux - ax * uz, sz = ax * uy - ay * ux; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
    const tx = ay * sz - az * sy, ty = az * sx - ax * sz, tz = ax * sy - ay * sx;
    const r0w = [], r1w = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), nx = sx * ca + tx * sa, ny = sy * ca + ty * sa, nz = sz * ca + tz * sa;
      r0w.push(b.v(p0[0] + nx * r0, p0[1] + ny * r0, p0[2] + nz * r0, nx, ny, nz, col, kind));
      r1w.push(b.v(p1[0] + nx * r1, p1[1] + ny * r1, p1[2] + nz * r1, nx, ny, nz, col, kind));
    }
    for (let i = 0; i < seg; i++) b.idx.push(r0w[i], r1w[i], r0w[i + 1], r0w[i + 1], r1w[i], r1w[i + 1]);
  }

  function squash(b, i0, cx, cy, cz, sx, sz, lean) {
    for (let i = i0; i < b.p.length / 3; i++) {
      const x = b.p[i * 3], y = b.p[i * 3 + 1], z = b.p[i * 3 + 2];
      b.p[i * 3] = cx + (x - cx) * sx; b.p[i * 3 + 2] = cz + (z - cz) * sz + lean * (y - cy);
      const nx = b.n[i * 3] / sx, nz = b.n[i * 3 + 2] / sz, ny = b.n[i * 3 + 1] - lean * nz, l = Math.hypot(nx, ny, nz) || 1;
      b.n[i * 3] = nx / l; b.n[i * 3 + 1] = ny / l; b.n[i * 3 + 2] = nz / l;
    }
  }
  const ball = (r, n) => { const o = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI; o.push([Math.max(0.0005, r * Math.cos(a)), r * Math.sin(a)]); } return o; };

  function triangulate(pts) {
    const n = pts.length; let area = 0;
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const V = []; for (let i = 0; i < n; i++) V.push(area > 0 ? i : n - 1 - i);
    const out = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    let guard = 0;
    while (V.length > 3 && guard++ < 2000) {
      let cut = false;
      for (let i = 0; i < V.length; i++) {
        const ia = V[(i + V.length - 1) % V.length], ib = V[i], ic = V[(i + 1) % V.length];
        const a = pts[ia], b = pts[ib], c = pts[ic];
        if (cr(a, b, c) <= 1e-9) continue;
        let clear = true;
        for (let j = 0; j < V.length && clear; j++) {
          const k = V[j]; if (k === ia || k === ib || k === ic) continue;
          const q = pts[k];
          if (cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0) clear = false;
        }
        if (!clear) continue;
        out.push(ia, ib, ic); V.splice(i, 1); cut = true; break;
      }
      if (!cut) break;
    }
    if (V.length === 3) out.push(V[0], V[1], V[2]);
    return out;
  }

  // ---------------------------------------------------------------- shader
  const VS = `
#include <env>
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=3) in vec4 aCol;
uniform mat4 uModel;
out vec3 vP; out vec3 vN; out vec4 vC; out vec3 vL;
void main(){ vec4 w = uModel*vec4(aPos, 1.0); vP = w.xyz; vN = mat3(uModel)*aNrm; vC = aCol; vL = aPos; gl_Position = uViewProj*w; }`;

  // Kênh alpha của màu đỉnh: 0 lì · 0,2 vải thô · 0,3 da · 0,4 cạp tre buộc lạt · 0,5 nan tre đan
  // · 0,6 nón lá · 0,7 gỗ/cần trúc · 0,85 cá 3D tươi bóng · 1 đèn tự sáng.
  const FS = `
#include <light>
#include <fog>
in vec3 vP; in vec3 vN; in vec4 vC; in vec3 vL; out vec4 o;
uniform vec3 uInner;
uniform sampler2D uSticker;
uniform float uHasSticker;
uniform float uBilge;
uniform float uPaddleWaterline;
const float R = ${R.toFixed(4)}, FLOOR = ${FLOOR.toFixed(4)}, RIM = ${RIM.toFixed(4)};
float K(float a){ return step(abs(vC.a - a), 0.04); }
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float wv(vec2 p){
  vec2 c = floor(p), f = fract(p); float par = mod(c.x + c.y, 2.0);
  float strip = mix(f.y, f.x, par), along = mix(f.x, f.y, par);
  return smoothstep(0.0, 0.16, strip)*smoothstep(1.0, 0.84, strip)*(0.6 + 0.4*sin(along*3.1416));
}
void main(){
  if (uPaddleWaterline > 0.0 && -vL.y > uPaddleWaterline) discard;
  vec3 V = normalize(uCamPos.xyz - vP), N = normalize(vN);
  float inside = 0.0; if (dot(N, V) < 0.0) { N = -N; inside = 1.0; }
  float dark = 1.0 - smoothstep(.05, .62, uDawn);
  float skin = K(.3), shaft = K(.65), blade = step(.54, vC.a)*(1.0 - step(.56, vC.a));
  vec3 alb = vC.rgb; float rough = 0.93, spec = 0.012, emis = step(0.92, vC.a);
  float an = atan(vL.z, vL.x), rr = length(vL.xz);
  if (K(0.5) > 0.5) {
    float F = 112.0/(6.28318*R), wall = smoothstep(0.6, 0.88, rr/R);
    vec2 pw = vec2(an*R, vL.y*1.25)*F, pf = vL.xz*F;
    float aa = clamp(1.0 - 1.6*max(fwidth(pf.x), fwidth(pf.y)), 0.0, 1.0);
    float w = mix(0.75, mix(wv(pf), wv(pw), wall), aa);
    float tone = mix(1.0, 0.78 + 0.44*hh(floor(mix(pf, pw, step(0.5, wall)))), aa);
    alb = mix(alb, uInner, inside);
    alb *= mix(mix(0.62, 0.22, inside), 1.0, w)*mix(1.0, tone, 0.5 + 0.5*inside);
    alb *= mix(1.0, mix(0.48, 1.0, smoothstep(FLOOR, RIM, vL.y)), inside);
    // vệt ướt sẫm quanh mớn nước ngoài + vệt nước đọng trong lòng thúng khi sóng tràn
    float wetOut = (1.0 - inside)*smoothstep(0.15, -0.02, vL.y);
    float wetIn = inside*step(0.003, uBilge)*(1.0 - smoothstep(FLOOR + uBilge - 0.01, FLOOR + uBilge + 0.05, vL.y));
    alb *= 1.0 - 0.44*wetOut - 0.42*wetIn;
    float wet = max(wetIn, wetOut*.85);
    rough = mix(0.9, 0.34, wet); spec = mix(0.008, 0.075, wet);
  } else if (K(0.4) > 0.5) {
    float lash = smoothstep(0.955, 0.985, abs(sin(an*8.0)));
    alb *= 0.88 + 0.24*hh(floor(vec2(an*26.0, 2.0)));
    alb = mix(alb, alb*0.3, lash); rough = 0.86;
    // v6: đêm thì cạp tre trầm theo sáng trời, chỉ đoạn gần đèn bão còn giữ sắc ấm
    vec3 toLanA = uLantern.xyz - vP;
    float nearLan = exp(-dot(toLanA, toLanA)/0.28)*step(0.02, uLantern.w);
    float nightR = (1.0 - smoothstep(0.15, 0.65, uDawn))*(1.0 - nearLan);
    alb = mix(alb, vec3(dot(alb, vec3(0.3, 0.55, 0.15)))*vec3(1.0, 0.93, 0.84), 0.45*nightR)*(1.0 - 0.50*nightR);
  } else if (K(0.2) > 0.5) {
    vec2 q = vec2(vL.x + vL.z*0.6, vL.y)*300.0;
    vec2 footprint = fwidth(q);
    float weave = sin(q.x)*sin(q.y)*(1.0 - smoothstep(1.0, 3.14, max(footprint.x, footprint.y)));
    alb *= 0.93 + 0.07*weave;
    // Chuyển sắc vải tự nhiên: vai đón nắng nhẹ hơn, eo & nách tối sâu tạo khối
    float upper = smoothstep(0.06, 0.48, vL.y);
    float hatAO = 1.0 - 0.28*smoothstep(0.40, 0.56, vL.y)*smoothstep(0.26, 0.04, abs(vL.x));
    alb *= mix(0.60, 1.16, upper)*hatAO*(0.76 + 0.24*smoothstep(-0.5, 0.75, N.y));
    rough = 0.94; spec = 0.010;
  } else if (K(0.3) > 0.5) {
    rough = 0.72; spec = 0.042; alb *= 0.84 + 0.16*smoothstep(-0.4, 0.65, N.y);
  } else if (K(0.6) > 0.5) {
    float ring = 0.5 + 0.5*sin(vL.y*300.0), streak = hh(vec2(floor(atan(vL.z - (${HATZ.toFixed(4)}), vL.x)*14.0), 3.0));
    alb *= (0.8 + 0.2*ring)*(0.78 + 0.34*streak)*mix(1.0, 0.4, inside); rough = 0.92;
  } else if (shaft > .5) {
    float grain = vL.x*118.0 + vL.z*66.0 + sin(vL.y*9.0)*.38;
    float detail = 1.0 - smoothstep(.22, 2.4, fwidth(grain));
    float daylightGrain = .80 + .34*hh(floor(vec2(vL.y*70.0 + vL.x*9.0, vL.z*70.0)));
    alb *= mix(daylightGrain, .80 + (.085*sin(grain) + .038*sin(grain*2.13 + vL.y*15.0))*detail, dark);
    rough = mix(.68, .87, dark); spec = mix(.045, .012, dark);
  } else if (max(K(0.7), K(0.77)) > 0.5) {
    alb *= 0.80 + 0.34*hh(floor(vec2(vL.y*70.0 + vL.x*9.0, vL.z*70.0))); rough = 0.68; spec = 0.045;
  } else if (K(0.85) > 0.5) {
    rough = 0.16; spec = 0.28;
  }
  if (uHasSticker > .5 && K(.5) > .5 && rr > .85 && inside < .5) {
    vec2 uv=vec2((fract((an+1.27)*.477465+.5)-.5)*2.5+.5,(RIM-.045-vL.y)/.32);
    if(all(greaterThanEqual(uv,vec2(0))) && all(lessThanEqual(uv,vec2(1)))) {
      vec4 paint=texture(uSticker,uv);
      alb=mix(alb,pow(paint.rgb,vec3(2.2))*.9,paint.a);
    }
  }
  vec3 c = twLight(vP, N, V, alb, rough, spec);
  if(K(.4)>.5){
    // cạp: đèn lồng chỉ ấm đoạn gần đèn, phần còn lại theo trời
    vec3 toLanR = uLantern.xyz - vP;
    c -= alb*twLanternAt(vP)*twWrap(dot(N, normalize(toLanR)), 0.45)*(1.0 - exp(-dot(toLanR, toLanR)/0.06));
  }
  if(K(.5)>.5 && inside>.5){
    // v5: lòng thúng không tự phát sáng nữa. Đèn lồng chỉ ấm một góc quanh đèn, phần còn lại lấy sáng trời;
    // người + nón che sáng trời xuống đáy (bóng mềm), sát chân vách tối hơn để vành có độ dày.
    vec3 toLan = uLantern.xyz - vP; float dl2 = dot(toLan, toLan);
    vec3 lan = alb*twLanternAt(vP)*twWrap(dot(N, normalize(toLan)), 0.45);
    c -= lan*(1.0 - 0.85*exp(-dl2/0.05));
    float floorK = 1.0 - smoothstep(FLOOR + 0.02, FLOOR + 0.16, vL.y);
    vec2 man = vL.xz - vec2(0.0, ${(MZ + 0.12).toFixed(3)}), hat = vL.xz - vec2(0.0, ${(MZ + HATZ + 0.13).toFixed(3)});
    float occ = max(0.55*exp(-dot(man, man)/0.030), 0.50*exp(-dot(hat*vec2(1.0,1.4), hat*vec2(1.0,1.4))/0.090))*floorK;
    float foot = smoothstep(0.80, 0.98, rr/R)*floorK;
    c *= (1.0 - occ)*(1.0 - 0.35*foot);
    float braid=.5+.5*sin(vL.y*119.+sin(an*70.)*.7);
    c += uInner*(0.012 + 0.010*braid)*(1.0 - occ);
  }
  if(K(.2)>.5){
    // Nếp áo mềm dọc lưng, nếp chéo từ bả vai và nếp tụ nhẹ ở eo
    float torsoMask = smoothstep(.02, .14, vL.y)*smoothstep(.54, .44, vL.y);
    float backMask = 1.0 - smoothstep(-.06, .08, vL.z);
    float drape = sin(vL.y*22.0 - abs(vL.x)*19.0 + 0.6*sin(vL.x*14.0));
    float waistFold = sin(vL.x*26.0 + vL.y*12.0)*smoothstep(.26, .04, vL.y);
    float spineShadow = exp(-abs(vL.x)*15.0)*smoothstep(.10, .38, vL.y);
    c *= 1.0 + torsoMask*backMask*(0.13*drape + 0.08*waistFold - 0.18*spineShadow);
  }
  vec3 lampDelta = uLantern.xyz - vP;
  float localWarm = exp(-dot(lampDelta, lampDelta)/.24);
  if (K(.7) > .5 || K(.55) > .5 || shaft > .5) {
    float luma = dot(c, vec3(.27,.57,.16));
    c = mix(c, luma*vec3(.56,.64,.75), dark*(1.0 - .83*localWarm)*.81);
  }
  if (K(.77) > .5) {
    c = mix(c, dot(c, vec3(.27,.57,.16))*vec3(.31,.42,.51), dark*.89);
  }
  if (skin > .5 && dark > .001) {
    vec3 lampDir = normalize(lampDelta);
    float contour = .36 + .64 * twWrap(dot(N, uMoonDir.xyz), .39);
    vec3 moonSkin = vec3(.131,.089,.080)*contour;
    float litEdge = localWarm*max(0., dot(N, lampDir))*uLantern.w;
    vec3 lampSkin = vec3(.16,.079,.039)*litEdge;
    c = mix(c, moonSkin + lampSkin + alb*vec3(.44,.57,.68)*uFlash, dark);
  }
  float moonContour = .44 + .56*twWrap(dot(N, uMoonDir.xyz), .36);
  float lampEdge = localWarm*max(0., dot(N, normalize(lampDelta)))*uLantern.w;
  if (blade > .5) {
    float grain = vL.x*118.0 + vL.z*66.0 + sin(vL.y*9.0)*.38;
    float detail = 1.0 - smoothstep(.22, 2.4, fwidth(grain));
    vec3 wood = vec3(.087,.070,.055)*moonContour*(1.0 + .12*sin(grain)*detail);
    c = mix(c, wood + vec3(.135,.065,.027)*lampEdge, dark);
  }
  if (K(.35) > .5) {
    float hairLight = .43 + .57*twWrap(dot(N, normalize(vec3(-.32,.82,-.41))), .29);
    float strands = sin(vL.x*195.0 + vL.y*44.0 + 2.0*sin(vL.x*32.0));
    float hairAA = 1.0 - smoothstep(.15,2.6,fwidth(vL.x*195.0 + vL.y*44.0));
    vec3 silver = vec3(.090,.119,.147)*hairLight*(1.0 + .085*strands*hairAA);
    c = mix(c, silver + vec3(.10,.058,.023)*lampEdge + alb*vec3(.42,.57,.70)*uFlash, dark);
  }
  float cloth = max(K(.2), K(.3)*(1.0 - dark));
  float fres = pow(1.0 - max(0.0, dot(N, V)), 2.5);
  vec3 rimTint = mix(vec3(.12, .20, .24), vec3(.42, .38, .28), smoothstep(-.1, .7, N.y));
  c += cloth*(alb*.32 + rimTint*.28)*fres;
  vec3 lamp = normalize(uLantern.xyz-vP);
  c += cloth*alb*(.08 + vec3(1.0,.46,.16)*uLantern.w*max(0.,dot(N,lamp))*.60*mix(localWarm,1.0,1.0-dark));
  c = c/(1.0 + 1.05*max(c.r, max(c.g, c.b)));
  c = mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15)))*vec3(1.04, 0.98, 0.90), 0.18 + 0.42*inside*K(.5))*mix(1.0, 0.72, inside*K(.5));
  c += vC.rgb*emis*(2.2 + mix(2.2, 9.0, 1.0-dark)*uLantern.w);
  o = vec4(twFog(c, vP), 1.0);
}`;

  // Mặt nước đọng và sóng sánh trong lòng thúng khi sóng lớn tràn qua mép.
  const BVS = `
#include <env>
layout(location=0) in vec2 aDisk;
uniform mat4 uModel;
uniform vec4 uBilgeP; // x = yLocal, y = radius, z = sloshX, w = sloshZ
out vec3 vP; out vec2 vD; out float vR;
void main(){
  float r = length(aDisk);
  float rip = 0.008*sin(r*26.0 - uTime*6.5)*smoothstep(1.0, 0.15, r) + 0.005*sin(aDisk.x*14.0 + uTime*4.2);
  vec3 lp = vec3(aDisk.x*uBilgeP.y, uBilgeP.x + (aDisk.x*uBilgeP.z + aDisk.y*uBilgeP.w)*uBilgeP.y + rip, aDisk.y*uBilgeP.y);
  vec4 w = uModel*vec4(lp, 1.0);
  vP = w.xyz; vD = aDisk; vR = r;
  gl_Position = uViewProj*w;
}`;
  const BFS = `
#include <light>
#include <fog>
#include <sky>
in vec3 vP; in vec2 vD; in float vR; out vec4 o;
uniform float uBilgeA;
void main(){
  vec3 V = normalize(uCamPos.xyz - vP);
  float rip = cos(vR*26.0 - uTime*6.5)*0.12;
  vec3 N = normalize(vec3(-vD.x*rip, 1.0, -vD.y*rip));
  vec3 refl = twSkyReflect(reflect(-V, N));
  vec3 body = vec3(0.010, 0.026, 0.030)*twIrradiance(vP, vec3(0.0, 1.0, 0.0));
  float foam = smoothstep(0.80, 0.98, vR)*(0.25 + 0.25*sin(atan(vD.y, vD.x)*9.0 + uTime*2.5))
             + 0.18*smoothstep(0.14, 0.03, abs(fract(vR*4.5 - uTime*0.8) - 0.5))*smoothstep(0.9, 0.2, vR);
  float fres = 0.05 + 0.38*pow(1.0 - max(dot(N, V), 0.0), 4.0);
  vec3 c = mix(body, refl*0.28, fres) + twSpecular(vP, N, V, 0.16)*0.12;
  c = mix(c, twIrradiance(vP, vec3(0.0, 1.0, 0.0))*vec3(0.32, 0.35, 0.36), clamp(foam, 0.0, 0.45));
  float a = clamp(uBilgeA*(0.52 + 0.22*fres + 0.18*foam)*smoothstep(1.02, 0.88, vR), 0.0, 0.72);
  o = vec4(twFog(c, vP), a);
}`;

  // Dải mảnh cho dây câu và vòng gợn mặt nước.
  const RVS = `
#include <env>
layout(location=0) in vec3 aPos; layout(location=3) in vec4 aCol;
out vec3 vP; out vec4 vC;
void main(){ vP = aPos; vC = aCol; gl_Position = uViewProj*vec4(aPos, 1.0); }`;
  const RFS = `
#include <light>
#include <fog>
in vec3 vP; in vec4 vC; out vec4 o;
uniform float uGlow;
void main(){
  vec3 c = vC.rgb*(twIrradiance(vP, vec3(0.0, 1.0, 0.0))*0.55 + uGlow);
  o = vec4(twFog(c, vP), vC.a);
}`;

  let gl, prog, bprog, rprog, hullMesh, gheMesh, poseB, poseMesh, poseIdxBuf, bilgeMesh, capMesh, bobMesh, fishTris, fishPts;
  const model = M.create(), invModel = M.create(), bobModel = M.create(), gheModel = M.create(), tmpM = M.create();
  const MAXV = 1400;
  function batch() {
    const pos = new Float32Array(MAXV * 3), col = new Float32Array(MAXV * 4);
    const mesh = TW.glx.mesh({ attribs: [{ loc: 0, size: 3, data: pos, usage: TW.gl.DYNAMIC_DRAW }, { loc: 3, size: 4, data: col, usage: TW.gl.DYNAMIC_DRAW }] });
    const B = {
      n: 0,
      v(x, y, z, c, a) { if (B.n >= MAXV) return; const i = B.n++; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; col[i * 4] = c[0]; col[i * 4 + 1] = c[1]; col[i * 4 + 2] = c[2]; col[i * 4 + 3] = a; },
      flush(glow) {
        if (!B.n) return;
        mesh.update(0, pos.subarray(0, B.n * 3)); mesh.update(1, col.subarray(0, B.n * 4)); mesh.setCount(B.n);
        rprog.use().set1f('uGlow', glow); mesh.draw(); B.n = 0;
      },
    };
    return B;
  }
  let glowB, decal;
  function ribbon(B, pts, w0, w1, c, a) {
    const cam = S.cam.pos, fn = typeof c === 'function'; let px = 0, py = 0, pz = 0, have = false, qx = 0, qy = 0, qz = 0, pc = c;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a0 = pts[Math.max(0, i - 1)], a1 = pts[Math.min(pts.length - 1, i + 1)];
      const tx = a1[0] - a0[0], ty = a1[1] - a0[1], tz = a1[2] - a0[2];
      const vx = cam[0] - p[0], vy = cam[1] - p[1], vz = cam[2] - p[2];
      let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx;
      const l = Math.hypot(sx, sy, sz) || 1, w = 0.5 * (w0 + (w1 - w0) * (i / (pts.length - 1)));
      sx *= w / l; sy *= w / l; sz *= w / l;
      const ax = p[0] - sx, ay = p[1] - sy, az = p[2] - sz, bx = p[0] + sx, by = p[1] + sy, bz = p[2] + sz;
      const ci = fn ? c(i) : c;
      if (have) { B.v(px, py, pz, pc, a); B.v(qx, qy, qz, pc, a); B.v(ax, ay, az, ci, a); B.v(qx, qy, qz, pc, a); B.v(bx, by, bz, ci, a); B.v(ax, ay, az, ci, a); }
      pc = ci; px = ax; py = ay; pz = az; qx = bx; qy = by; qz = bz; have = true;
    }
  }

  const C = {}, outlines = Object.create(null);
  function outlineOf(id) {
    if (outlines[id]) return outlines[id];
    const sh = SHP[id] && SHP[id].outline;
    return (outlines[id] = sh && sh.length > 3 ? { pts: sh, tris: triangulate(sh) } : outlines['ca-nuc']);
  }

  // Giải khớp khuỷu tay 2 đoạn để hai bàn tay luôn nắm khít thân cần câu 3D.
  // One indexed mesh per pose/material. Each frame only moves the joint spheres
  // and tube endpoints; topology, ring samples and material buffers stay fixed.
  function articulatedMesh() {
    let layout = builder(), mesh, positions, normals, part = 0;
    const pieces = [];
    function sphere(center, radius, color, sides, material) {
      let piece = pieces[part++];
      if (!mesh) {
        const start = layout.p.length;
        lathe(layout, ball(radius, 4), 0, 0, 0, color, sides, material);
        piece = {start, offsets: layout.p.slice(start)};
        pieces.push(piece);
      }
      const out = mesh ? positions : layout.p;
      for (let i = 0; i < piece.offsets.length; i += 3) {
        for (let k = 0; k < 3; k++) out[piece.start+i+k] = center[k] + piece.offsets[i+k];
      }
    }
    function segment(a, b, r0, r1, color, sides, material, flipped = false) {
      let piece = pieces[part++];
      if (!mesh) {
        const start = layout.p.length;
        tube(layout, a, b, r0, r1, color, sides, material);
        const circle = [];
        for (let i = 0; i <= sides; i++) {
          const angle = i / sides * 2 * Math.PI;
          circle.push(Math.cos(angle), Math.sin(angle) * (flipped ? -1 : 1));
        }
        piece = {start, circle};
        pieces.push(piece);
      }
      const pos = mesh ? positions : layout.p, nrm = mesh ? normals : layout.n;
      const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], len=Math.hypot(dx,dy,dz)||1;
      const x=dx/len, y=dy/len, z=dz/len, vertical=Math.abs(y)>.9;
      let sx=vertical?0:-z, sy=vertical?z:0, sz=vertical?-y:x;
      const scale=Math.hypot(sx,sy,sz)||1;
      sx/=scale; sy/=scale; sz/=scale;
      const tx=y*sz-z*sy, ty=z*sx-x*sz, tz=x*sy-y*sx;
      for (let i=0, j=piece.start; i<piece.circle.length; i+=2, j+=6) {
        const cos=piece.circle[i], sin=piece.circle[i+1];
        const nx=sx*cos+tx*sin, ny=sy*cos+ty*sin, nz=sz*cos+tz*sin;
        pos[j]=a[0]+nx*r0; pos[j+1]=a[1]+ny*r0; pos[j+2]=a[2]+nz*r0;
        pos[j+3]=b[0]+nx*r1; pos[j+4]=b[1]+ny*r1; pos[j+5]=b[2]+nz*r1;
        nrm[j]=nrm[j+3]=nx; nrm[j+1]=nrm[j+4]=ny; nrm[j+2]=nrm[j+5]=nz;
      }
    }
    return {sphere, segment,
      finish() {
        if (!mesh) {
          positions = new Float32Array(layout.p);
          normals = new Float32Array(layout.n);
          mesh = layout.mesh(gl.DYNAMIC_DRAW);
          layout = null;
        } else {
          mesh.update(0,positions);
          mesh.update(1,normals);
        }
        part = 0;
      },
      draw() { if (mesh) mesh.draw(); },
      dispose() { if (mesh) mesh.dispose(); }
    };
  }
  let angler, torsoMesh, paddleMesh;
  const torso = M.create(), paddle = M.create(), partModel = M.create();
  const rodFrame = {points: []};
  let paddleWaterline = 0;
  function addArm(b, sh, hd, side) {
    const L1 = 0.31, L2 = 0.29;
    let dx = hd[0] - sh[0], dy = hd[1] - sh[1], dz = hd[2] - sh[2];
    let d = Math.hypot(dx, dy, dz) || 1e-4;
    const maxD = (L1 + L2) * 0.985;
    if (d > maxD) { const s = maxD / d; dx *= s; dy *= s; dz *= s; d = maxD; }
    const ux = dx / d, uy = dy / d, uz = dz / d;
    const cosA = TW.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    // Hướng khuỷu tay tự nhiên: mở rộng sang hai bên và hơi lùi để tách rõ khỏi thân áo
    let px = side * 1.40, py = -0.80, pz = -0.30;
    const dot = px * ux + py * uy + pz * uz;
    px -= ux * dot; py -= uy * dot; pz -= uz * dot;
    const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl;
    const el = [sh[0] + (ux * cosA + px * sinA) * L1, sh[1] + (uy * cosA + py * sinA) * L1, sh[2] + (uz * cosA + pz * sinA) * L1];
    const cuff = mix3(sh, el, 0.58), cuffEnd = mix3(sh, el, 0.67);
    const sleeveDark = mul(C.shirt, 0.84), cuffCol = mul(C.shirt, 0.72);
    const sleeveHead = mix3(sh, el, .22);
    b.segment(sh, sleeveHead, .055, .071, C.shirt, 12, .2);
    b.segment(sleeveHead, cuff, .071, .062, sleeveDark, 12, .2);
    b.segment(cuff, cuffEnd, 0.066, 0.064, cuffCol, 12, 0.2);
    b.segment(cuffEnd, el, 0.050, 0.045, C.skin, 8, 0.3);
    b.sphere(el, 0.047, C.skin, 8, 0.3);
    b.segment(el, hd, 0.045, 0.030, C.skin, 8, 0.3);
    b.sphere(hd, 0.042, C.skin, 8, 0.3);
  }

  let stickerTexture, stickerId;
  function setSticker(id) {
    const art = CV.data.boatStickers.paint(id);
    stickerId = art ? id : null;
    if (!stickerTexture) return;
    gl.bindTexture(gl.TEXTURE_2D, stickerTexture);
    if (art) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art);
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  }
  function init() {
    gl = TW.gl;
    stickerTexture = gl.createTexture();
    setSticker(TW.q.get('sticker') || stickerId);
    TW.sharkScene?.init(builder, lathe, tube);
    TW.lighthouse?.init(builder, lathe, tube);
    const ALB = TW.qf('alb', 0.4), MT = PAL.materials, col = (hex, k) => mul(lin(hex), ALB * (k || 1));
    C.boat = col(MT.hullOuter.color, 1.72); C.inner = col('#9a7a58', 1.05); C.rim = col(MT.hullRim.accent, 0.48); C.bench = col(MT.bench.color);
    C.shirt = col('#63412e', 1.26); C.pants = col('#313e56', 1.05); C.skin = col('#c6885c', 1.32);
    C.distantShirt = col('#3f7276', 1.26);
    C.hat = col(MT.hat.color, 0.5); C.beard = col('#d5d0be', 1.4);
    C.rod = col(MT.rod.color, 0.92); C.rodNode = col(MT.rod.shade, 0.72); C.wrap = col(PAL.rodWrap || '#261c15', 0.8); C.pole = col(MT.lanternPole.color);
    C.bobber = lin(PAL.bobber); C.shadow = lin(PAL.fishShadow); C.gold = lin(PAL.gold); C.foam = lin(PAL.foam);
    C.tension = PAL.tension.map(lin);
    prog = TW.glx.program(VS, FS, 'wish-boat');
    bprog = TW.glx.program(BVS, BFS, 'wish-bilge');
    rprog = TW.glx.program(RVS, RFS, 'wish-rig');

    const b = builder();
    const prof = SHP['thuyen-thung'].profile.map((q) => [Math.max(0.001, q[0] * SC), q[1] * SC * YS + LIFT]);
    lathe(b, prof, 0, 0, 0, C.boat, 48, 0.5); // thân thúng tre đan quét dầu rái (không còn vành phao xanh dưới đáy)

    // Đai tre chữ thập gia cố dưới đáy và vỉ nan lót sàn lòng thúng
    for (let k = 0; k < 2; k++) {
      const ca = k ? 0 : 1, sa = k ? 1 : 0;
      for (let i = 0; i < prof.length - 2; i++) {
        const r0 = prof[i][0], y0 = prof[i][1] - 0.012, r1 = prof[i + 1][0], y1 = prof[i + 1][1] - 0.012;
        tube(b, [ca * r0, y0, sa * r0], [ca * r1, y1, sa * r1], 0.018, 0.018, C.rim, 5, 0.4);
        tube(b, [-ca * r0, y0, -sa * r0], [-ca * r1, y1, -sa * r1], 0.018, 0.018, C.rim, 5, 0.4);
      }
    }
    for (let s = -2; s <= 2; s++) {
      const zf = s * 0.16, hw = Math.sqrt(Math.max(0.02, 0.44 * 0.44 - zf * zf));
      tube(b, [-hw, FLOOR + 0.022, zf + 0.18], [hw, FLOOR + 0.022, zf + 0.18], 0.014, 0.014, C.bench, 5, 0.7);
    }

    const rim = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI * 2; rim.push([R + 0.045 * Math.cos(a), RIM + 0.04 * Math.sin(a)]); }
    const binding = col('#469f94', 1.5), cane = col('#d4a16b', .82);
    lathe(b, rim, 0, 0, 0, (_, s) => s % 12 < 3 ? binding : cane, 72, 0.4); // cạp tre buộc lạt mây

    // Ghế ván ngang + giỏ tre đựng cá bên sườn trái
    const sy = SEAT;
    // A narrow bench and two slats attached across the tapered hull.
    for (const offset of [-.139, -.051, .037]) {
      const z = MZ + offset, y = sy - .090;
      const width = Math.sqrt(innerRadiusAt(y) ** 2 - z ** 2);
      tube(b, [-width, y, z], [width, y, z], .054, .054, C.bench, 7, .77);
    }
    for (const z of [REST_SLAT, MZ + .390, MZ + .495]) {
      const y = FOOTBOARD - .053;
      const width = Math.sqrt(innerRadiusAt(y) ** 2 - (z + .04) ** 2);
      tube(b, [-width, y, z], [width, y, z], .055, .055, C.bench, 8, .77);
    }
    lathe(b, [[0.001, 0], [0.15, 0.01], [0.18, 0.12], [0.14, 0.24], [0.16, 0.27]], -0.58, FLOOR + 0.04, 0.18, C.bench, 12, 0.5);

    // Thân ông lão, chân trần, đầu, râu bạc, nón lá (hai tay dựng động theo cần câu ở poseMesh)
    // A short coil of spare line in the basket, readable against the dark hull.
    for(let ring=0;ring<3;ring++){
      const r=.105+.018*ring;
      for(let i=0;i<16;i++){
        const t=i*Math.PI/8, next=t+Math.PI/8;
        tube(b,[-.58+r*Math.cos(t),FLOOR+.317,.18+r*Math.sin(t)],
          [-.58+r*Math.cos(next),FLOOR+.317,.18+r*Math.sin(next)],.009,.009,C.hat,4,.7);
      }
    }
    const upper = builder();
    const shirtDeep = mul(C.shirt, 0.72), shirtMid = C.shirt, shirtTop = mul(C.shirt, 1.14);
    const torsoProf = [
      [.166,-.045],[.184,-.020],[.173,.030],[.162,.075],[.136,.165],[.144,.255],
      [.174,.345],[.208,.410],[.212,.448],[.188,.480],[.135,.506],[.078,.524]
    ];
    lathe(upper, torsoProf, 0, 0, 0, (i, s) => {
      const t = i / (torsoProf.length - 1);
      const ang = (s / 28) * Math.PI * 2;
      const backShade = 0.90 + 0.10 * Math.sin(ang);
      const base = t < 0.45 ? mix3(shirtDeep, shirtMid, t / 0.45) : mix3(shirtMid, shirtTop, (t - 0.45) / 0.55);
      return mul(base, backShade);
    }, 28, .2);
    // Tạo dáng vai tròn dốc, eo gọn và lưng hơi còng tự nhiên của ngư phủ
    for (let i = 0; i < upper.p.length / 3; i++) {
      let x = upper.p[i * 3], y = upper.p[i * 3 + 1], z = upper.p[i * 3 + 2];
      const u = TW.saturate((y + 0.045) / 0.57);
      const sx = 1.04 + 0.24 * Math.sin(u * Math.PI * 0.92);
      const sz = 0.84 + 0.14 * Math.sin(u * Math.PI);
      // Lưng cong còng nhẹ về phía trước ở phần vai trên, rãnh sống lưng nhẹ phía sau
      const hunch = (LEAN + 0.04) * y + 0.048 * Math.sin(u * Math.PI) * u;
      const slopeDrop = -0.028 * TW.smoothstep(0.55, 0.96, u) * TW.smoothstep(0.06, 0.24, Math.abs(x));
      const spineRecess = z < 0 ? 0.016 * Math.exp(-x * x * 95) * Math.sin(u * Math.PI) : 0;
      upper.p[i * 3] = x * sx;
      upper.p[i * 3 + 1] = y + slopeDrop;
      upper.p[i * 3 + 2] = z * sz + hunch + spineRecess;
      const nx = upper.n[i * 3] / sx, nz = upper.n[i * 3 + 2] / sz;
      const ny = upper.n[i * 3 + 1] - (LEAN + 0.09 * u) * nz;
      const l = Math.hypot(nx, ny, nz) || 1;
      upper.n[i * 3] = nx / l; upper.n[i * 3 + 1] = ny / l; upper.n[i * 3 + 2] = nz / l;
    }
    // Đai cổ áo & gấu áo tách khối với quần
    const collar = col('#2b555c', 1.1);
    lathe(upper, [[.086,.495],[.094,.512],[.084,.530],[.068,.534]], 0, 0, .105, collar, 20, .2);
    // Keep the seated pelvis beneath the shirt as the waist tilts and turns.
    const pelvis = b.p.length / 3, pelvisZ = MZ + .052;
    lathe(b, ball(.168, 8).map(([r, y]) => [r, y * .365]), 0, sy + .022, pelvisZ, C.pants, 18, .2);
    squash(b, pelvis, 0, sy + .022, pelvisZ, 1, .82, 0);
    for (const side of [-1, 1]) {
      // Both feet brace on the slats. Keep the knees and ankles in boat space.
      const hip = [side * .092, sy + .032, MZ + .057];
      const knee = [side * .211, sy + .017, MZ + .301 - side * .031];
      const ankle = [side * .177, FOOTBOARD + .058, MZ + .347 - side * .033];
      const cuff = mix3(knee, ankle, .54);
      const heel = [ankle[0], FOOTBOARD + .039, ankle[2] - .018];
      const toes = [ankle[0] + side * .013, FOOTBOARD + .029, ankle[2] + .113];
      const cloth = mul(C.pants, side > 0 ? 1.28 : 1.08);
      tube(b, hip, knee, .102, .081, cloth, 12, .22);
      lathe(b, ball(.082, 6), ...knee, cloth, 12, .22);
      tube(b, knee, cuff, .078, .056, cloth, 12, .22);
      lathe(b, ball(.053, 5), ...cuff, cloth, 10, .22);
      tube(b, cuff, ankle, .048, .036, C.skin, 10, .32);
      lathe(b, ball(.038, 5), ...ankle, C.skin, 10, .32);
      tube(b, heel, toes, .040, .029, C.skin, 10, .32);
      lathe(b, ball(.029, 5), ...toes, C.skin, 10, .32);
    }
    // Upper body pivots at the hips; head and neck follow the same shoulder turn.
    const hz = HATZ;
    tube(upper,[.014,.49,.15],[.014,.365,.205],.010,.010,collar,8,.2);
    for (const y of [.455,.405]) lathe(upper,ball(.010,4),.014,y,.17+(.455-y)*.43,C.hat,8);
    // Cổ ngắn, to, thuôn vào vai (05/12, anh Thanh: cổ đang dài): chân cổ chìm trong cổ áo, đỉnh cổ vừa chạm hàm
    tube(upper, [0,.47,.085], [0,.585,hz-.012], .088,.060, C.skin, 10,.3);
    const headStart = upper.p.length;
    lathe(upper, [[.057,-.12],[.105,-.068],[.119,.017],[.109,.09],[.05,.12]],0,.737,hz,C.skin,18,.3);
    lathe(upper, [[.011,-.079],[.060,-.068],[.089,-.048],[.104,-.021],[.110,.008],[.106,.036],[.088,.061],[.054,.078],[.005,.085]],0,.753,hz-.034,C.beard,16,.35);
    lathe(upper, [[.006,-.107],[.047,-.069],[.071,.008],[.042,.038]],0,.685,hz+.08,C.beard,8,.35);
    lathe(upper, [[.022,-.023],[.032,-.006],[.014,.034]],0,.738,hz+.111,C.skin,7,.3);
    for (const side of [-1,1]) {
      lathe(upper,ball(.010,5),side*.053,.753,hz+.102,C.pants,8,0);
      lathe(upper,ball(.029,3),side*.11,.729,hz+.012,C.skin,6,.3);
      tube(upper,[side*.025,.76,hz+.106],[side*.073,.757,hz+.087],.005,.004,C.pants,5,0);
      tube(upper,[side*.025,.776,hz+.111],[side*.076,.78,hz+.083],.012,.007,C.beard,5,.35);
      tube(upper,[side*.052,.635,hz+.05],[side*.175,.772,hz-.01],.009,.009,C.pants,5,0);
    }
    const brimScale = 1.10;
    lathe(upper, [[.315*brimScale,0],[.305*brimScale,.012],[.16*brimScale,.10],[.001,.185]],
      0,.772,hz-.01,C.hat,32,.6);   // nón đội sụp tới ngang trán: vành che gáy
    // Seat the head naturally above the collar. Keep the broad leaf hat silhouette.
    // Hạ cả đầu + nón xuống sát vai rồi cúi đầu nhẹ về trước (khớp lưng còng); vành nón che gần hết gáy
    const HEAD_DROP = .078, NOD = .20, py = .60, pz = hz, cN = Math.cos(NOD), sN = Math.sin(NOD);
    for (let i = headStart; i < upper.p.length; i += 3) {
      const dy = upper.p[i + 1] + .009 - HEAD_DROP - py, dz = upper.p[i + 2] - pz;
      upper.p[i + 1] = py + dy * cN - dz * sN; upper.p[i + 2] = pz + dz * cN + dy * sN + .012;
      const ny = upper.n[i + 1], nz = upper.n[i + 2];
      upper.n[i + 1] = ny * cN - nz * sN; upper.n[i + 2] = nz * cN + ny * sN;
    }
    torsoMesh = upper.mesh();
    // A long enough shaft for a two-handed stroke outside the rim.
    const wood = builder(), bladeWood = col('#ba9466'), shaftWood = col('#a27e55');
    const bladeRoot = PAD_TIP - PAD_BLADE;
    tube(wood, [0, 0, 0], [0, -bladeRoot - .04, 0], .026, .026, shaftWood, 10, .65);
    lathe(wood, ball(.026, 4), 0, 0, 0, shaftWood, 10, .65);
    const bladeStart = wood.p.length / 3;
    lathe(wood,[[.022,-PAD_TIP],[.092,-PAD_TIP+.03],[.112,-PAD_TIP+.17],[.069,-bladeRoot-.06],[.026,-bladeRoot]],0,0,0,
      (i,s) => mul(bladeWood, .88 + .18 * Math.abs(Math.sin(s * .79)) + .035 * i), 10,.55);
    squash(wood,bladeStart,0,0,0,1,.34,0);
    paddleMesh = wood.mesh();

    // The hemp loop and both lashings are part of the hull mesh.
    const [ox, oy, oz] = PAD_PIVOT, oak = col('#4a3020'), rope = col('#e0b881');
    const tangentX = -radialZ, tangentZ = radialX;
    const loop = b.p.length / 3, loopSides = 20, ropeSides = 7;
    // Set the eye diagonally between the parked and working shaft angles.
    const loopX = Math.cos(.76), loopZ = Math.sin(.76);
    for (let i = 0; i < loopSides; i++) {
      const angle = i * 2 * Math.PI / loopSides, c = Math.cos(angle), s = Math.sin(angle);
      for (let j = 0; j < ropeSides; j++) {
        const twist = j * 2 * Math.PI / ropeSides, outer = Math.cos(twist), axial = Math.sin(twist);
        const radial = .52 * c * outer + .854 * axial;
        const nx = loopX * radial - loopZ * s * outer;
        const ny = .854 * c * outer - .52 * axial;
        const nz = loopZ * radial + loopX * s * outer;
        const across = .076 * c * .52, along = .076 * s;
        b.v(ox + loopX * across - loopZ * along + .013 * nx, oy + .076 * c * .854 + .013 * ny,
          oz + loopZ * across + loopX * along + .013 * nz, nx, ny, nz, rope, .72);
        const a = loop + i * ropeSides + j, c0 = loop + i * ropeSides + (j + 1) % ropeSides;
        const d = loop + ((i + 1) % loopSides) * ropeSides + j;
        const e = loop + ((i + 1) % loopSides) * ropeSides + (j + 1) % ropeSides;
        b.idx.push(a, d, c0, c0, d, e);
      }
    }
    for (const side of [-1, 1]) {
      const offset = side * .045;
      const x = radialX * R + tangentX * offset, z = radialZ * R + tangentZ * offset;
      const eye = [ox - .027 * loopX - loopZ * offset, oy - .053, oz - .027 * loopZ + loopX * offset];
      const inside = [x - .048 * radialX, RIM - .026, z - .048 * radialZ];
      const outside = [x + .049 * radialX, RIM - .036, z + .049 * radialZ];
      tube(b, inside, eye, .012, .012, rope, 7, .68);
      tube(b, eye, outside, .012, .012, rope, 7, .68);
    }
    const [rx0, ry0, rz0] = ROD_SLEEVE;
    lathe(b, [[.041,-.12],[.038,-.11],[.035,.085],[.044,.091],[.044,.105],
      [.028,.105],[.028,.065]],rx0,ry0,rz0,oak,10,.65);

    // Cọc tre uốn thấp buộc sát cạp sau mạn trái + đèn bão treo gọn (tuyệt đối không che tầm mắt người câu/phao)
    const L = env.lanternLocal, iron = mul(C.pole, 0.42);
    const rLen = Math.hypot(L[0], L[2]) || 1, rx = (L[0] / rLen) * (R - 0.01), rz = (L[2] / rLen) * (R - 0.01);
    const pA = [rx, RIM - 0.08, rz], pB = [rx * 0.99, RIM + 0.22, rz * 0.99], pC = [L[0] * 1.01, L[1] + 0.22, L[2] * 1.01], pD = [L[0], L[1] + 0.15, L[2]];
    tube(b, pA, pB, 0.026, 0.022, C.pole, 6, 0.7);
    tube(b, pB, pC, 0.022, 0.018, C.pole, 6, 0.7);
    tube(b, pC, pD, 0.016, 0.012, iron, 6, 0);
    lathe(b, [[0.001, -0.08], [0.052, -0.07], [0.066, 0], [0.052, 0.07], [0.001, 0.08]], L[0], L[1], L[2], C.gold, 8, 1);
    lathe(b, [[0.058, 0.065], [0.046, 0.095], [0.018, 0.125], [0.001, 0.15]], L[0], L[1], L[2], iron, 8, 0);
    lathe(b, [[0.001, -0.11], [0.046, -0.10], [0.054, -0.07]], L[0], L[1], L[2], iron, 8, 0);
    hullMesh = b.mesh();

    // Lưới động cho hai tay ông lão + cần câu trúc 3D + cá 3D quẫy lúc nhấc khỏi mặt nước
    angler = articulatedMesh();
    poseB = builder();
    const maxPV = 900, maxPI = 3600;
    poseMesh = TW.glx.mesh({
      attribs: [
        { loc: 0, size: 3, data: new Float32Array(maxPV * 3), usage: gl.DYNAMIC_DRAW },
        { loc: 1, size: 3, data: new Float32Array(maxPV * 3), usage: gl.DYNAMIC_DRAW },
        { loc: 3, size: 4, data: new Float32Array(maxPV * 4), usage: gl.DYNAMIC_DRAW },
      ],
      indices: new Uint16Array(maxPI),
    });
    gl.bindVertexArray(poseMesh.vao);
    poseIdxBuf = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
    gl.bindVertexArray(null);

    // Mặt nước sóng sánh trong lòng thúng (lưới tròn đồng tâm 4 vòng × 32 cạnh)
    const bd = [], bi = [], rings = 4, segs = 32;
    bd.push(0, 0);
    for (let r = 1; r <= rings; r++) {
      const rr = r / rings;
      for (let s = 0; s <= segs; s++) { const a = (s / segs) * Math.PI * 2; bd.push(Math.cos(a) * rr, Math.sin(a) * rr); }
    }
    for (let s = 0; s < segs; s++) bi.push(0, 1 + s, 1 + s + 1);
    for (let r = 1; r < rings; r++) {
      const o0 = 1 + (r - 1) * (segs + 1), o1 = 1 + r * (segs + 1);
      for (let s = 0; s < segs; s++) bi.push(o0 + s, o1 + s, o0 + s + 1, o0 + s + 1, o1 + s, o1 + s + 1);
    }
    bilgeMesh = TW.glx.mesh({ attribs: [{ loc: 0, size: 2, data: new Float32Array(bd) }], indices: new Uint16Array(bi) });

    const cb = builder(), cy = RIM - 0.032, cr = R - 0.02, ctr = cb.v(0, cy, 0, 0, 1, 0, [0, 0, 0]);
    for (let s = 0; s <= 40; s++) { const a = (s / 40) * Math.PI * 2; cb.v(cr * Math.cos(a), cy, cr * Math.sin(a), 0, 1, 0, [0, 0, 0]); if (s) cb.idx.push(ctr, s, s + 1); }
    capMesh = cb.mesh();

    const bb = builder();
    lathe(bb, [[0.001, -0.22], [0.010, -0.20], [0.010, -0.05], [0.052, -0.01], [0.072, 0.04]], 0, 0, 0, C.foam, 10);
    lathe(bb, [[0.072, 0.04], [0.064, 0.10], [0.026, 0.15], [0.010, 0.16], [0.010, 0.27], [0.001, 0.28]], 0, 0, 0, C.bobber, 10);
    bobMesh = bb.mesh();

    // Ghe đánh cá nhỏ miền Trung (dài ~15m, mui tre, buồm nâu cánh dơi & đèn mũi) lướt ngang chân trời xa
    gheMesh = buildHorizonGhe();

    fishPts = SHP['ca-nuc'].outline; fishTris = triangulate(fishPts); outlines['ca-nuc'] = { pts: fishPts, tris: fishTris };
    glowB = batch(); decal = batch();
    reset(0, 0, 0);
  }

  function buildHorizonGhe() {
    const gb = builder();
    const hullC = mul(C.boat, 0.72), trimC = mul(C.rim, 1.35), cabC = mul(C.hat, 1.15);
    const sailC = [C.boat[0] * 1.18 + 0.02, C.boat[1] * 0.78 + 0.01, C.boat[2] * 0.52];
    // Mặt cắt dọc thân ghe từ lái (-7.2) tới mũi vút cao (+7.8): [z, rộng mạn, cao mạn, đáy sống thuyền]
    const stn = [
      [-7.2, 0.12, 1.55, 0.35],
      [-5.6, 1.05, 1.18, -0.45],
      [-2.8, 1.52, 0.98, -0.62],
      [0.4,  1.62, 0.96, -0.65],
      [3.6,  1.28, 1.08, -0.52],
      [6.2,  0.54, 1.38, -0.15],
      [7.8,  0.05, 1.88, 0.65],
    ];
    const qQuad = (a, b, c, d, nx, ny, nz, col, kind) => {
      const i0 = gb.v(a[0], a[1], a[2], nx, ny, nz, col, kind);
      const i1 = gb.v(b[0], b[1], b[2], nx, ny, nz, col, kind);
      const i2 = gb.v(c[0], c[1], c[2], nx, ny, nz, col, kind);
      const i3 = gb.v(d[0], d[1], d[2], nx, ny, nz, col, kind);
      gb.idx.push(i0, i1, i2, i0, i2, i3);
    };
    for (let i = 0; i < stn.length - 1; i++) {
      const s0 = stn[i], s1 = stn[i + 1];
      for (const sgn of [-1, 1]) {
        const k0 = [0, s0[3], s0[0]], k1 = [0, s1[3], s1[0]];
        const m0 = [sgn * s0[1] * 0.82, (s0[2] + s0[3]) * 0.36, s0[0]], m1 = [sgn * s1[1] * 0.82, (s1[2] + s1[3]) * 0.36, s1[0]];
        const g0 = [sgn * s0[1], s0[2], s0[0]], g1 = [sgn * s1[1], s1[2], s1[0]];
        qQuad(k0, k1, m1, m0, sgn * 0.75, -0.65, 0, hullC, 0.7);
        qQuad(m0, m1, g1, g0, sgn * 0.94, 0.25, 0, i >= 4 ? trimC : hullC, 0.7);
      }
      // Sàn boong khép kín thân ghe
      qQuad([-s0[1], s0[2] - 0.08, s0[0]], [s0[1], s0[2] - 0.08, s0[0]], [s1[1], s1[2] - 0.08, s1[0]], [-s1[1], s1[2] - 0.08, s1[0]], 0, 1, 0, trimC, 0.7);
      tube(gb, [-s0[1], s0[2], s0[0]], [-s1[1], s1[2], s1[0]], 0.07, 0.07, trimC, 5, 0.4);
      tube(gb, [s0[1], s0[2], s0[0]], [s1[1], s1[2], s1[0]], 0.07, 0.07, trimC, 5, 0.4);
    }
    // Mui ghe vòm tre đan giữa thân sau (-3.4 .. -0.3)
    const cz0 = -3.4, cz1 = -0.3, cw = 1.12, cy0 = 0.94, ch = 1.25;
    for (let s = 0; s < 8; s++) {
      const a0 = (s / 8) * Math.PI, a1 = ((s + 1) / 8) * Math.PI;
      const x0 = Math.cos(a0) * cw, y0 = cy0 + Math.sin(a0) * ch;
      const x1 = Math.cos(a1) * cw, y1 = cy0 + Math.sin(a1) * ch;
      qQuad([x0, y0, cz0], [x0, y0, cz1], [x1, y1, cz1], [x1, y1, cz0], Math.cos((a0 + a1) * 0.5), Math.sin((a0 + a1) * 0.5), 0, cabC, 0.5);
    }
    // Cột buồm tre + cánh buồm nâu căng gió nhẹ + bóng người chèo lái & đèn bão treo mũi mui
    tube(gb, [0, 0.85, 1.35], [0, 7.65, 1.15], 0.09, 0.055, C.pole, 6, 0.7);
    tube(gb, [0, 6.95, -1.55], [0, 7.45, 3.35], 0.055, 0.045, C.pole, 5, 0.7);
    tube(gb, [0, 2.05, -1.85], [0, 2.35, 3.05], 0.055, 0.045, C.pole, 5, 0.7);
    const sPts = [
      [[-0.05, 2.08, -1.75], [0.22, 2.22, 0.65], [0.05, 2.34, 2.95]],
      [[-0.08, 4.55, -1.68], [0.46, 4.78, 0.82], [0.08, 4.92, 3.18]],
      [[-0.04, 6.92, -1.48], [0.20, 7.22, 0.92], [0.04, 7.42, 3.28]],
    ];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
      qQuad(sPts[r][c], sPts[r][c + 1], sPts[r + 1][c + 1], sPts[r + 1][c], 1, 0.08, 0, sailC, 0.2);
    }
    // Bóng ngư phủ đội nón đứng lái phía sau mui & đèn dầu ấm trước mui ghe
    lathe(gb, [[0.24, 0], [0.21, 0.95], [0.01, 1.15]], 0, 0.92, -4.35, C.distantShirt, 8, 0.2);
    lathe(gb, [[0.38, 0], [0.18, 0.14], [0.01, 0.25]], 0, 2.05, -4.35, cabC, 10, 0.6);
    lathe(gb, ball(0.20, 5), 0, 2.35, 0.15, C.gold, 8, 1);
    return gb.mesh();
  }

  // Ghe nhỏ thỉnh thoảng chạy ngang chân trời (cách 255–315 m để nằm sát đường chân trời biển-trời)
  const ghe = {
    on: false, x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0,
    speed: 5.2, dir: 1, s: 0, span: 175, dist: 280, ox: 0, oz: 0, yaw0: 0, edgeK: 0,
    first: true, next: TW.q.has('ghe') ? 0.4 : 14 + Math.random() * 14,
  };
  function updateHorizonGhe(dt) {
    if (!ghe.on) {
      ghe.next -= dt;
      if (ghe.next > 0) return;
      if (S.storm > 0.86 && !TW.q.has('ghe')) { ghe.next = 14; return; }
      const c = S.cam;
      ghe.yaw0 = Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]);
      ghe.dir = Math.random() < 0.5 ? 1 : -1;
      ghe.dist = TW.q.has('ghe') && ghe.first ? 255 : 260 + Math.random() * 55;
      const ar = Math.max(0.46, TW.env.sceneW / Math.max(1, TW.env.sceneH));
      const halfVis = ghe.dist * Math.tan(((c.fov || 60) * Math.PI) / 360) * ar;
      ghe.span = halfVis + 28;
      ghe.speed = 3.4 + Math.random() * 1.1;
      ghe.s = TW.q.has('ghe') && ghe.first ? -ghe.dir * (halfVis * 0.35) : -ghe.dir * ghe.span;
      ghe.ox = S.boat.x; ghe.oz = S.boat.z;
      ghe.on = true; ghe.first = false;
    }
    ghe.s += ghe.dir * ghe.speed * dt;
    // Bám nhẹ theo độ trôi của người chơi để ghe luôn giữ khoảng chân trời tự nhiên
    ghe.ox += (S.boat.x - ghe.ox) * Math.min(1, dt * 0.35);
    ghe.oz += (S.boat.z - ghe.oz) * Math.min(1, dt * 0.35);
    if (Math.abs(ghe.s) > ghe.span) {
      ghe.on = false;
      ghe.next = TW.q.has('ghe') ? 6 : 52 + Math.random() * 46;
      return;
    }
    const fx = Math.sin(ghe.yaw0), fz = Math.cos(ghe.yaw0), rx = fz, rz = -fx;
    ghe.x = ghe.ox + fx * ghe.dist + rx * ghe.s;
    ghe.z = ghe.oz + fz * ghe.dist + rz * ghe.s;
    ghe.heading = Math.atan2(rx * ghe.dir, rz * ghe.dir);
    ghe.edgeK = TW.smoothstep(0, 24, ghe.span - Math.abs(ghe.s));
    const h0 = env.seaHeight(ghe.x, ghe.z, w1);
    const h1 = env.seaHeight(ghe.x + Math.sin(ghe.heading) * 5.5, ghe.z + Math.cos(ghe.heading) * 5.5, w0);
    ghe.y = h0 - (1 - ghe.edgeK) * 1.4;
    ghe.pitch = -Math.atan2(h1 - h0, 5.5) * 0.72;
    ghe.roll = Math.sin(S.time * 1.15 + ghe.s * 0.04) * (0.045 + 0.09 * S.storm);
  }

  // ---------------------------------------------------------------- vật lý nổi theo mặt sóng thật & nước tràn lòng thúng
  const st = { px: 0, pz: 0, vx: 0, vz: 0, heading: 0, y: 0, vy: 0, pitch: 0, vp: 0, roll: 0, vr: 0, rowK: 0, release: 0, strokePhase: 0, pad: 0, stampA: 0, bilge: 0, sloshX: 0, sloshZ: 0, vsx: 0, vsz: 0, spillCool: 0 };
  let bladeWet = false, bladeWakeIn = 0, trailingWet = true, trailingWakeIn = 0;
  const w0 = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0 }, w1 = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0 };
  function reset(x, z, heading) {
    st.px = x; st.pz = z; st.vx = st.vz = 0; st.heading = heading; st.vy = st.vp = st.vr = 0; st.pitch = st.roll = 0;
    st.bilge = 0; st.sloshX = st.sloshZ = st.vsx = st.vsz = 0;
    st.rowK = st.release = st.strokePhase = 0;
    bladeWet = false; bladeWakeIn = 0; trailingWet = true; trailingWakeIn = 0;
    env.wave(x, z, w0); st.y = env.seaHeightRaw(x + w0.x, z + w0.z, w1);
  }
  const rigOf = () => (TW.game && TW.game.rig) || null;

  function update(dt) {
    if (S.phase === 'paused') return;
    const inp = (TW.game && TW.game.input) || { mx: 0, mz: 0, anchored: false };
    const rg = rigOf(), b = S.boat, wspd = S.wind.speed * (1 + S.wind.gust);
    const pm = TW.q.get('rowdemo') === '1' ? 1 : Math.min(1, Math.hypot(inp.mx, inp.mz));   // rowdemo=1 chỉ để chụp ảnh kiểm tra
    st.pad = TW.damp(st.pad, pm, 5.5, dt);

    env.wave(st.px, st.pz, w0);
    const hold = inp.anchored ? 0.42 : 1;
    const acc = ACC * (TW.game && TW.game.prog && TW.game.prog() && TW.game.prog().boat === 'thuyen-go' ? 1.35 : 1);
    const ax = inp.mx * acc + S.wind.dirX * wspd * WINDK * hold + w0.nx * 9.8 * 0.055;
    const az = inp.mz * acc + S.wind.dirZ * wspd * WINDK * hold + w0.nz * 9.8 * 0.055;
    st.vx += ax * dt; st.vz += az * dt;
    const k = Math.exp(-(inp.anchored ? 2.7 : DRAG) * dt);
    st.vx *= k; st.vz *= k;
    st.px += st.vx * dt; st.pz += st.vz * dt;
    const spd = Math.hypot(st.vx, st.vz);
    const cx = st.px + w0.x, cz = st.pz + w0.z;

    // Khi chèo: thúng xoay theo hướng chèo; khi thả câu: thúng xoay nhẹ hướng mũi về phía phao để ông lão cầm cần thẳng tự nhiên
    if (rg && rg.active) {
      const aim = Math.atan2(rg.rx - cx, rg.rz - cz);
      st.heading += TW.wrapAngle(aim - st.heading) * Math.min(1, dt * 2.4);
    } else if (pm > 0.05 && spd > 0.14) {
      st.heading += TW.wrapAngle(Math.atan2(st.vx, st.vz) - st.heading) * Math.min(1, dt * 2.5);
    }
    st.heading = TW.wrapAngle(st.heading);

    // Đo cao độ mặt biển THẬT (seaHeight đã khử độ trôi ngang Gerstner) tại tâm và 4 điểm vành thúng
    const sh = Math.sin(st.heading), ch = Math.cos(st.heading), d = R * 0.92;
    const hC = env.seaHeightRaw(cx, cz, w1);
    const fx = sh * d, fz = ch * d, rx = ch * d, rz = -sh * d;
    const hF = env.seaHeightRaw(cx + fx, cz + fz, w1), hB = env.seaHeightRaw(cx - fx, cz - fz, w1);
    const hR = env.seaHeightRaw(cx + rx, cz + rz, w1), hL = env.seaHeightRaw(cx - rx, cz - rz, w1);
    const tens = rg && rg.fighting ? rg.tension : 0;

    // Thúng tre nhẹ nổi cao trên đầu sóng; chỉ hơi khẳm xuống khi có nước đọng trong lòng
    const ty = 0.38 * hC + 0.155 * (hF + hB + hR + hL) + 0.015 * st.pad + .012 * Math.sin(S.time * 1.75) - st.bilge * 0.34;
    const strokeAngle = (st.strokePhase - ROW_PULL_START) * 2 * Math.PI;
    const strokeLoad = st.pad * st.rowK;
    const tp = -Math.atan2(hF - hB, 2 * d) * 0.92 + 0.055 * tens + 0.026 * strokeLoad * Math.sin(strokeAngle);
    const tr = Math.atan2(hR - hL, 2 * d) * 0.92 + 0.039 * strokeLoad * Math.sin(strokeAngle + .40);

    // Tích phân chia bước nhỏ với giảm chấn nhạy: thúng nổi bập bềnh theo từng con sóng ngay cả khi biển êm
    const heave0 = st.vy, steps = dt > 0.022 ? 2 : 1, sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      st.vy += ((ty - st.y) * 90 - st.vy * 16.2) * sdt; st.y += st.vy * sdt;
      st.vp += ((tp - st.pitch) * 68 - st.vp * 14.2) * sdt; st.pitch += st.vp * sdt;
      st.vr += ((tr - st.roll) * 68 - st.vr * 14.2) * sdt; st.roll += st.vr * sdt;
    }

    // Chỉ khi biển động mạnh (bão / giông giật / sóng cao vượt hẳn vành cạp nổi cao) nước mới tràn qua mép vào lòng thúng
    const spPitch = Math.sin(st.pitch) * R, spRoll = Math.sin(st.roll) * R;
    const chop = TW.smoothstep(0.58, 0.95, S.storm) * 0.38 * Math.max(0, Math.sin(S.time * 3.7 + cx * 0.35 + cz * 0.27));
    const freeboard = RIM - 0.02;
    const oF = hF + chop - (st.y + freeboard - spPitch), oB = hB + chop - (st.y + freeboard + spPitch);
    const oR = hR + chop - (st.y + freeboard + spRoll),  oL = hL + chop - (st.y + freeboard - spRoll);
    const over = Math.max(0, oF, oB, oR, oL);
    st.spillCool -= dt;
    if (over > 0) {
      // 05/12 anh Thanh: lòng thúng luôn khô, sóng chỉ tung bọt ngoài mạn (không còn nước đọng st.bilge)
      if (over > 0.02 && st.spillCool <= 0 && TW.fx && TW.fx.emit) {
        st.spillCool = 0.30;
        const sx = oF >= oB && oF >= oR && oF >= oL ? fx : oB >= oR && oB >= oL ? -fx : oR >= oL ? rx : -rx;
        const sz = oF >= oB && oF >= oR && oF >= oL ? fz : oB >= oR && oB >= oL ? -fz : oR >= oL ? rz : -rz;
        TW.fx.emit('splash', cx + sx * 0.92, st.y + RIM + 0.04, cz + sz * 0.92, { n: Math.min(26, Math.round(8 + over * 55)), up: 1.4 + over * 2.5, spread: 1.5, vx: st.vx - sx * 1.1, vz: st.vz - sz * 1.1 });
        if (over > 0.08) TW.emit('bigWave', { x: cx + sx, z: cz + sz, strength: TW.saturate(over * 3.5) });
      }
    }
    // Lòng thúng tự rút / được ông lão tát cạn dần
    st.bilge = TW.clamp(st.bilge - (0.016 + 0.014 * (1 - S.storm)) * dt, 0, 0.20);
    // Nước trong lòng thúng sóng sánh theo gia tốc nghiêng của thuyền
    const tSloshX = TW.clamp(-st.roll * 0.45 - st.vr * 0.08, -0.14, 0.14);
    const tSloshZ = TW.clamp(st.pitch * 0.45 + st.vp * 0.08, -0.14, 0.14);
    st.vsx += ((tSloshX - st.sloshX) * 32 - st.vsx * 5.5) * dt; st.sloshX += st.vsx * dt;
    st.vsz += ((tSloshZ - st.sloshZ) * 32 - st.vsz * 5.5) * dt; st.sloshZ += st.vsz * dt;

    st.bilge = 0;
    { // mặt phẳng mớn nước cho shader biển và env.seaHeight
      const bp = env.boatPlane, tpn = Math.tan(TW.clamp(st.pitch, -0.6, 0.6)), trn = Math.tan(TW.clamp(st.roll, -0.6, 0.6));
      bp.on = 1; bp.x = cx; bp.z = cz; bp.y = st.y;
      bp.gx = -tpn * sh + trn * ch; bp.gz = -tpn * ch - trn * sh;
    }
    b.x = cx; b.y = st.y; b.z = cz; b.heading = st.heading; b.pitch = st.pitch; b.roll = st.roll;
    b.vx = st.vx; b.vz = st.vz; b.speed = spd; b.hull = 1; b.sail = 0; b.luff = 0; b.rudder = 0; b.aground = 0;

    if (TW.ocean && TW.ocean.addWake) {
      const churn = TW.saturate(-0.02 + Math.abs(st.vy - heave0) * 8 + Math.abs(st.vr) * 1.2 + spd * 0.24 + st.pad * 0.24);
      for (let i = 0; i < 2; i++) {
        st.stampA += 2.39996;
        TW.ocean.addWake(cx + Math.cos(st.stampA) * (R * 0.84), cz + Math.sin(st.stampA) * (R * 0.84), churn, 0.88);
      }
    }
    updateHorizonGhe(dt);
    updateRig(dt);
  }

  // ---------------------------------------------------------------- cần câu 45° hai tay cầm, uốn cong, dây & cá quẫy 3D
  const bob = { x: 0, y: 0, z: 0, wx: 0, wy: 0, wz: 0, tilt: 0, tiltA: 0, sink: 0, on: false };
  const tip = [0, 0, 0];
  let linePts = [], lineCol = [1, 1, 1], lineW = 0.018, hoist = 0, restK = 1, rodYaw = 0.12, fightSplashT = 0, dripT = 0;
  const hang = { on: false, x: 0, y: 0, z: 0, len: 0.55, golden: false, rarity: 'common', t: 0, id: 'ca-nuc' };

  function tensionColor(t) {
    const T = CV.logic.reel.TUNE;
    if (t > T.SAFE_HI) return (S.time * 6.2) % 1 < 0.5 ? C.tension[2] : C.tension[1];
    if (t > (T.SAFE_LO + T.SAFE_HI) / 2) return C.tension[1];
    return C.tension[0];
  }

  // Dựng cá 3D uốn thân bóng ướt ngay dưới đầu dây khi kéo cá vọt khỏi mặt biển
  function addWorldFish(b, wpos, len, id, rarity, t) {
    const look = CV.data.fishLookFor ? CV.data.fishLookFor(id) : null;
    const H = len / (look ? look.body.aspect : 3.8), W = H * (look ? look.body.thickness : 0.55) * 0.5;
    const dorsal = look ? mul(look.linear.dorsal, 0.85) : C.shadow;
    const lateral = look ? mul(look.linear.lateral, 0.85) : C.foam;
    const belly = look ? mul(look.linear.belly, 0.85) : C.foam;
    const finC = look ? mul(look.linear.finTip, 0.8) : C.foam;
    const lp = M.transformPoint(invModel, wpos);
    if(id==='ca-kiem-anh-kim'){
      const base=[lp[0],lp[1]-.09*len,lp[2]], point=[lp[0],lp[1]+.38*len,lp[2]];
      tube(b,base,point,.037*len,.003*len,lateral,6,1);
    }
    const segs = 9, sides = 8, rows = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const envR = u < 0.35 ? Math.pow(u / 0.35, 0.65) : Math.max(0.14, 1 - Math.pow((u - 0.35) / 0.65, 1.35));
      const wag = Math.sin(t * 17 - u * 5.2) * (0.02 + 0.14 * u * u) * len;
      const cy = lp[1] - u * len * 0.86, cx = lp[0] + wag, cz = lp[2] + wag * 0.35;
      const ry = H * 0.5 * envR, rz = W * envR;
      const row = [];
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const col = ca > 0.25 ? dorsal : ca < -0.25 ? belly : lateral;
        const kind = rarity === 'golden' ? 1 : 0.85;
        row.push(b.v(cx + rz * sa, cy, cz + ry * ca, sa, 0.1, ca, col, kind));
      }
      rows.push(row);
    }
    for (let i = 0; i < segs; i++) for (let s = 0; s < sides; s++) {
      const a = rows[i][s], c = rows[i][s + 1], d = rows[i + 1][s], e = rows[i + 1][s + 1];
      b.idx.push(a, d, c, c, d, e);
    }
    // Vây đuôi chẻ quạt nước
    const ty = lp[1] - len * 0.84, wagT = Math.sin(t * 17 - 5.2) * 0.16 * len, wagTip = Math.sin(t * 17 - 6.3) * 0.25 * len;
    const tBase = b.v(lp[0] + wagT, ty, lp[2] + wagT * 0.35, 1, 0, 0, finC, 0.85);
    const tL = b.v(lp[0] + wagTip, ty - len * 0.22, lp[2] - H * 0.55, 1, 0, 0, finC, 0.85);
    const tM = b.v(lp[0] + wagTip * 0.85, ty - len * 0.12, lp[2], 1, 0, 0, finC, 0.85);
    const tR = b.v(lp[0] + wagTip, ty - len * 0.22, lp[2] + H * 0.55, 1, 0, 0, finC, 0.85);
    b.idx.push(tBase, tL, tM, tBase, tM, tR);
  }

  function waterSlope(pivot, fx, fz, distance, depth, angle, steps) {
    const hullTilt = model[1] * fx + model[9] * fz;
    for (let i = 0; i < steps; i++) {
      const across = distance * Math.cos(angle), drop = distance * Math.sin(angle);
      const sample = M.transformPoint(model,
        [PAD_PIVOT[0] + fx * across, PAD_PIVOT[1] - drop, PAD_PIVOT[2] + fz * across]);
      const down = (pivot[1] - env.seaHeight(sample[0], sample[2]) + depth) / distance;
      angle = Math.asin(TW.clamp(down / Math.hypot(model[5], hullTilt), -.13, .81))
        + Math.atan2(hullTilt, model[5]);
    }
    return Math.tan(angle);
  }

  function updateRig(dt) {
    const rg = rigOf();
    TW.boatMatrix(model);
    M.invert(invModel, model);
    const on = !!(rg && rg.active);
    const tens = on && rg.fighting ? rg.tension : 0;

    let targetYaw = -0.34;
    if (on) {
      env.seaHeight(rg.rx, rg.rz, w1);
      const tx = rg.rx, tz = rg.rz, ty = w1.y;
      targetYaw = TW.clamp(TW.wrapAngle(Math.atan2(tx - S.boat.x, tz - S.boat.z) - S.boat.heading), -0.62, 0.62);
      bob.sink = TW.damp(bob.sink, rg.grace ? 0.44 : rg.fighting ? 0.05 + 0.18 * rg.pull : 0, rg.grace ? 22 : 11, dt);
      bob.tilt = TW.damp(bob.tilt, rg.tell === 'bob' ? 0.88 : rg.fighting ? 0.14 + 0.24 * rg.pull : 0.05, 14, dt);
      bob.tiltA = S.boat.heading + targetYaw + (rg.fighting ? Math.sin(S.time * 3.8) * 0.65 : 0);
      bob.wx = tx; bob.wy = ty - bob.sink; bob.wz = tz;

      // Hiệu ứng cá quẫy đạp tung bọt trắng xóa khi giật mạnh lúc đấu câu
      if (rg.fighting && (rg.pull > 0.68 || rg.tell === 'bob')) {
        fightSplashT -= dt;
        if (fightSplashT <= 0 && TW.fx && TW.fx.emit) {
          fightSplashT = 0.16 + Math.random() * 0.14;
          const sx = rg.shadow ? rg.shadow.rx : tx, sz = rg.shadow ? rg.shadow.rz : tz;
          TW.fx.emit('spray', sx, ty + 0.06, sz, { n: 6, up: 1.5 + rg.pull * 1.8, spread: 1.3 });
          if (rg.pull > 0.82) TW.fx.emit('splash', sx, ty + 0.04, sz, { n: 8, up: 2.2 + rg.pull * 1.6, spread: 1.6 });
          if (TW.ocean && TW.ocean.addWake) TW.ocean.addWake(sx, sz, 0.65 * rg.pull, 1.1);
        }
      }
    }
    rodYaw = TW.damp(rodYaw, targetYaw, 8, dt);

    const ld = on && rg.landed ? rg.landed : null;
    hoist = TW.damp(hoist, ld ? 1 : 0, 6, dt);
    restK = TW.damp(restK, on ? 0 : 1, 6, dt);

    // Góc gốc cần ~45° (0,79 rad), vung cần khi quăng, ghì ngửa nhẹ khi giữ dây, nhấc cao 64° khi kéo được cá
    const castSwing = on && rg.flight < 1 ? Math.sin(rg.flight * Math.PI) * -0.26 : 0;
    const elev = TW.lerp(0.79 + castSwing, 0.74 + 0.03 * Math.sin(S.time * 1.6), restK) * (1 - hoist) + 1.12 * hoist;
    const sy = Math.sin(rodYaw), cy = Math.cos(rodYaw), ce = Math.cos(elev), se = Math.sin(elev);
    const axX = sy * ce, axY = se, axZ = cy * ce;

    // Hai tay nắm cán cần đúng thực tế: đưa chếch ra phía phải-trước để thấy rõ hai cánh tay tách thân và khuỷu gập
    const sy0 = SEAT;
    // v5: tay phải vươn ra nắm cần (khuỷu lộ ngoài thân khi nhìn từ sau), tay trái tì lên đùi
    let butt = [-.34 + sy * .05, sy0 + .15, MZ + .22];
    const hdR = [butt[0] + axX * 0.17, butt[1] + axY * 0.17, butt[2] + axZ * 0.17];
    const hdL = [.20, sy0 + .15, MZ + .248];

    // Độ uốn cong parabol của ngọn cần trúc khi cá kéo (gốc cần cứng, ngọn cong vút hướng xuống mặt nước)
    const pullLoad = on ? (rg.fighting ? 0.22 + 0.72 * tens + 0.24 * rg.pull : rg.grace ? 0.52 : ld ? 0.32 : 0.04) : 0.02;
    const throb = rg && rg.fighting ? Math.sin(S.time * (11 + 8 * rg.pull)) * 0.06 * rg.pull : 0;
    const bend = TW.clamp(pullLoad + throb, 0, 1.18);
    let sideBend = 0;
    if (on && rg.fighting && rg.shadow) {
      const sLoc = M.transformPoint(invModel, [rg.shadow.rx, bob.wy, rg.shadow.rz]);
      sideBend = TW.clamp((sLoc[0] * cy - sLoc[2] * sy) * 0.14 * bend, -0.28, 0.28);
    }
    bob.sideBend = sideBend;
    const rodLen = 2.22;
    let p0 = hdR;
    let p1 = [p0[0] + axX * (rodLen * 0.38), p0[1] + axY * (rodLen * 0.38), p0[2] + axZ * (rodLen * 0.38)];
    let p2 = [p0[0] + axX * (rodLen * 0.74) + cy * sideBend * 0.5, p0[1] + axY * (rodLen * 0.74) - bend * 0.44, p0[2] + axZ * (rodLen * 0.74) - sy * sideBend * 0.5];
    let p3 = [p0[0] + axX * (rodLen * (1 - 0.11 * bend)) + cy * sideBend, p0[1] + axY * (rodLen * (1 - 0.08 * bend)) - bend * 1.12, p0[2] + axZ * (rodLen * (1 - 0.11 * bend)) - sy * sideBend];

    // Dựng lưới động 3D: hai cánh tay + cần trúc tròn có đốt + khoen đầu cần
    poseB.clear();
    const input = TW.game.input;
    const rowing = !on && (TW.q.get('rowdemo') === '1' || Math.hypot(input.mx, input.mz) > .08);
    // Stage the hands before moving the shaft. The same path reverses on release.
    const rowStep = dt / .33;
    const wasRowing = st.rowK === 1;
    st.rowK = TW.saturate(st.rowK + (rowing ? rowStep : -rowStep));
    const rk = st.rowK;
    const padK = TW.smoothstep(.22, 1, rk);
    const reach = TW.smoothstep(.06, .22, rk);
    const rodK = TW.smoothstep(0, .12, rk);
    st.release = TW.damp(st.release, !rowing && rk > 0 ? 1 : 0, 25, dt);
    const reachK = reach * (1 - st.release * (1 - TW.smoothstep(.42, 1, padK)));
    const secondHand = TW.smoothstep(.72, .96, padK);
    // Enter the stroke after the hands settle; hold the current phase on release.
    if (rk === 0) st.strokePhase = 0;
    if (rk === 1 && wasRowing) {
      st.strokePhase = (st.strokePhase + dt * (3.1 + 1.8 * st.pad) * ROW_RATE / (2 * Math.PI)) % 1;
    }
    const phase = st.strokePhase;
    const pull = TW.smoothstep(ROW_PULL_START, ROW_PULL_END, phase);
    const recovery = TW.smoothstep(.56, .98, phase);
    const drive = pull - recovery;
    const power = TW.smoothstep(.015, .095, phase) * (1 - TW.smoothstep(.48, .565, phase));
    const breath = Math.sin(S.time * 1.85), sway = Math.sin(S.time * 1.15);
    const pickUp = reachK * (1 - TW.smoothstep(.08, .74, padK));
    const turn = TW.lerp(TW.lerp(rodYaw * .18 + .13, .17 + .15 * drive, reachK), -.04, pickUp);
    const lean = on && rg.fighting ? -.18 - .18 * tens
      : TW.lerp(TW.lerp(.07 + .034 * breath, TW.lerp(.217, .038, drive), reachK), .56, pickUp);
    M.fromTRS(torso, .15 * pickUp, SEAT, MZ + .14 * pickUp, turn, lean,
      .022 * sway * (1 - reachK) - .52 * pickUp);
    const shL = M.transformPoint(torso, [-.222,.409,.088]);
    const shR = M.transformPoint(torso, [.222,.409,.088]);

    // Both poses share the fixed eye. Align the released blade to the moving water.
    const localForward = st.vx * Math.sin(st.heading) + st.vz * Math.cos(st.heading);
    const restYaw = PAD_REST_YAW - .12 * TW.saturate(localForward / 2.2)
      + (.016 + .045 * S.storm) * Math.sin(S.time * (1.7 + S.storm));
    const restDepth = .095 + (.014 + .026 * S.storm) * Math.sin(S.time * 2.1 + .9);
    const sweep = TW.lerp(restYaw, -.16 - .24 * drive, padK);
    const fx = Math.cos(sweep), fz = Math.sin(sweep);
    const pivot = M.transformPoint(model, PAD_PIVOT);
    const restSlope = padK < 1 ? waterSlope(pivot, Math.cos(restYaw), Math.sin(restYaw),
      PAD_OUTBOARD - PAD_BLADE, restDepth, .43, 3) : 0;
    const slope = padK > 0 ? TW.lerp(restSlope,
      waterSlope(pivot, fx, fz, PAD_OUTBOARD - PAD_BLADE * .5, TW.lerp(-.165, .125, power), .30, 2), padK)
      : restSlope;
    const norm = 1 / Math.hypot(1, slope);
    const ux = fx * norm, uy = -slope * norm, uz = fz * norm;
    const pp = [PAD_PIVOT[0] - ux * PAD_INBOARD, PAD_PIVOT[1] - uy * PAD_INBOARD,
      PAD_PIVOT[2] - uz * PAD_INBOARD];
    // Present the broad face on the pull, then feather the blade on the return.
    const bank = TW.lerp(.38, TW.lerp(.18, 1.34, power), padK);
    const cb = Math.cos(bank), sb = Math.sin(bank);
    const ax = -fz, az = fx, nx = fx * uy, ny = -norm, nz = fz * uy;
    paddle.set([ax*cb+nx*sb, ny*sb, az*cb+nz*sb, 0, -ux,-uy,-uz,0,
      nx*cb-ax*sb, ny*cb, nz*cb-az*sb, 0, ...pp,1]);

    // The fishing rod has a separate inboard socket during a row stroke.
    if (rodK > 0) {
      const [rx, ry, rz] = ROD_SLEEVE;
      butt = mix3(butt, [rx, ry-.10, rz], rodK);
      p0 = mix3(p0, [rx, ry+.065, rz], rodK);
      p1 = mix3(p1, [rx-.04, ry+.88, rz+.10], rodK);
      p2 = mix3(p2, [rx-.09, ry+1.63, rz+.18], rodK);
      p3 = mix3(p3, [rx-.14, ry+2.27, rz+.26], rodK);
    }
    if (padK > .75) {
      const tip = M.transformPoint(model, M.transformPoint(paddle, [0, -PAD_TIP, 0]));
      const heel = M.transformPoint(model, M.transformPoint(paddle, [0, -PAD_TIP + PAD_BLADE, 0]));
      const tipDepth = env.seaHeight(tip[0], tip[2]) - tip[1];
      const heelDepth = env.seaHeight(heel[0], heel[2]) - heel[1];
      const wet = tipDepth > (bladeWet ? -.016 : .016);
      bladeWakeIn -= dt;
      if (wet !== bladeWet || (wet && bladeWakeIn <= 0)) {
        const contact = mix3(tip, heel, TW.saturate(tipDepth / Math.max(.001, tipDepth - heelDepth)));
        const surface = env.seaHeight(contact[0], contact[2]);
        if (TW.ocean) TW.ocean.addWake(contact[0], contact[2], wet ? .92 : .40, .66);
        if (wet !== bladeWet && TW.fx) {
          TW.fx.emit('spray', contact[0], surface + .025, contact[2],
            { n: wet ? 9 : 4, up: wet ? .82 : .36, spread: .54, size: .80, life: .51 });
          TW.fx.emit('splash', contact[0], surface + .025, contact[2],
            { n: wet ? 6 : 3, up: .06, spread: .42, size: .80, life: .67, vx: st.vx * .16, vz: st.vz * .16 });
        }
        bladeWakeIn = .11;
      }
      bladeWet = wet;
    } else {
      bladeWet = false;
      bladeWakeIn = 0;
    }
    paddleWaterline = 0;
    if (padK < 1) {
      const blade = M.transformPoint(model, M.transformPoint(paddle, [0, -PAD_TIP, 0]));
      const wet = blade[1] < env.seaHeight(blade[0], blade[2]);
      trailingWakeIn -= dt;
      if (wet) {
        // Find the surface crossing for the waterline and for the small trailing wake.
        let low = 0, high = 1;
        for (let i = 0; i < 7; i++) {
          const mid = (low + high) * .5;
          const point = mix3(pivot, blade, mid);
          if (point[1] > env.seaHeight(point[0], point[2])) low = mid;
          else high = mid;
        }
        const waterline = PAD_INBOARD + PAD_OUTBOARD * high;
        paddleWaterline = TW.lerp(waterline, PAD_TIP, TW.smoothstep(.56, 1, padK));
        if (padK < .75 && (!trailingWet || trailingWakeIn <= 0)) {
          const [x, , z] = mix3(pivot, blade, high);
          TW.ocean?.addWake(x, z, trailingWet ? .17 + .07 * S.storm : .39, .34);
          if (!trailingWet) TW.fx?.emit('splash', x, env.seaHeight(x, z) + .02, z,
            { n: 4, up: .21, spread: .27, size: .62, life: .52 });
          trailingWakeIn = .17;
        }
      }
      trailingWet = wet;
    } else {
      trailingWet = bladeWet;
    }
    const forwardHand = M.transformPoint(paddle,
      [0, -TW.lerp(PAD_PICKUP_GRIP, PAD_LOWER_GRIP, TW.smoothstep(.42, .93, padK)), 0]);
    const insideHand = M.transformPoint(paddle, [0, -PAD_UPPER_GRIP, 0]);
    addArm(angler, shR, mix3(hdL, forwardHand, reachK), 1);
    addArm(angler, shL, mix3(p0, insideHand, secondHand), -1);

    angler.segment(butt, mix3(butt, p0, 0.55), 0.021, 0.019, C.rodNode, 7, 0.7);
    angler.segment(mix3(butt, p0, 0.55), p0, 0.019, 0.017, C.wrap, 7, 0.4);
    rodFrame.butt = butt; rodFrame.hdL = hdL; rodFrame.points[0] = p0;
    let prev = p0, prevR = 0.0165;
    const NSEG = 14;
    for (let i = 1; i <= NSEG; i++) {
      const t = i / NSEG, u = 1 - t;
      const cur = [
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
        u * u * u * p0[2] + 3 * u * u * t * p1[2] + 3 * u * t * t * p2[2] + t * t * t * p3[2],
      ];
      const r = 0.0165 * Math.pow(1 - t * 0.82, 1.15);
      const isNode = i % 3 === 0 && i < NSEG;
      angler.segment(prev, cur, prevR, r, C.rod, 6, 0.7);
      if (isNode) {
        const nd = mix3(prev, cur, 0.85);
        angler.segment(nd, cur, r * 1.24, r * 1.18, C.rodNode, 6, 0.4);
      }
      rodFrame.points[i] = cur;
      prev = cur; prevR = r;
    }

    angler.finish();
    const wTip = M.transformPoint(model, p3);
    tip[0] = wTip[0]; tip[1] = wTip[1]; tip[2] = wTip[2];

    linePts = []; bob.on = on; hang.on = false;
    if (on) {
      const f = rg.flight;
      if (f < 1) {
        const e = f * f * (3 - 2 * f);
        bob.x = tip[0] + (bob.wx - tip[0]) * e; bob.z = tip[2] + (bob.wz - tip[2]) * e;
        bob.y = tip[1] + (bob.wy - tip[1]) * e + Math.sin(f * Math.PI) * 1.55 - 0.25 * (1 - e);
      } else { bob.x = bob.wx; bob.y = bob.wy; bob.z = bob.wz; }

      if (ld) {
        const e = TW.saturate(ld.t / 0.68), k = e * e * (3 - 2 * e), sw = Math.sin(ld.t * 3.6) * 0.16 * Math.exp(-ld.t * 0.45);
        const hxW = Math.sin(S.boat.heading + rodYaw), hzW = Math.cos(S.boat.heading + rodYaw);
        const gx = tip[0] - hzW * sw, gy = tip[1] - 0.92, gz = tip[2] + hxW * sw;
        bob.x += (gx - bob.x) * k; bob.y += (gy - bob.y) * k + Math.sin(e * Math.PI) * 0.55; bob.z += (gz - bob.z) * k;
        bob.tilt = 0;
        // Cỡ cá treo ngoài đời tỷ lệ hợp lý theo cm thật của loài
        const cmLen = ld.lengthCm || 30;
        hang.len = TW.clamp(0.22 + (cmLen / 110) * 0.88, 0.22, 1.15);
        hang.on = true; hang.x = bob.x; hang.y = bob.y - 0.18; hang.z = bob.z;
        hang.golden = ld.golden; hang.rarity = ld.rarity || 'common'; hang.t = ld.t; hang.id = ld.id;
        addWorldFish(poseB, [hang.x, hang.y, hang.z], hang.len, hang.id, hang.rarity, hang.t);
        // Giọt nước nhỏ rỏ xuống mặt biển từ thân cá đang quẫy trên dây
        dripT -= dt;
        if (dripT <= 0 && ld.t < 1.2 && TW.fx && TW.fx.emit) {
          dripT = 0.07;
          TW.fx.emit('spray', hang.x, hang.y - hang.len * 0.5, hang.z, { n: 2, up: 0.3, spread: 0.45, size: 0.75 });
        }
      }

      // Dây câu nối liền từ đúng đầu ngọn cần (tip) xuống đầu phao (top) và dây thẻo xuống mặt nước
      const top = [bob.x, bob.y + 0.24, bob.z];
      const sag = ld ? 0.01 : (1 - tens) * (f < 1 ? 0.12 : 0.42);
      const shake = rg.tell === 'line' ? Math.sin(S.time * 58) * 0.055 : 0;
      const hxW = Math.sin(S.boat.heading + rodYaw), hzW = Math.cos(S.boat.heading + rodYaw);
      const mx = (tip[0] + top[0]) * 0.5 - hzW * shake, my = (tip[1] + top[1]) * 0.5 - sag + shake * 0.4, mz = (tip[2] + top[2]) * 0.5 + hxW * shake;
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, a = (1 - t) * (1 - t), bq = 2 * t * (1 - t), c = t * t;
        linePts.push([a * tip[0] + bq * mx + c * top[0], a * tip[1] + bq * my + c * top[1], a * tip[2] + bq * mz + c * top[2]]);
      }
      if (ld) linePts.push([hang.x, hang.y + 0.02, hang.z]);
      lineCol = rg.fighting ? tensionColor(tens) : C.foam;
      lineW = 0.016 + 0.016 * tens;
    }

    // Cập nhật bộ đệm GPU cho poseMesh
    const jump=rg?.escape;
    if (jump) {
      jump.t+=dt;
      const u=Math.min(1.4,jump.t/1.05);
      const x=jump.x+1.25*u, z=jump.z;
      env.wave(x,z,wp);
      const height=wp.y+9*u*(1-u);
      const pos=[x,height,z], start=poseB.p.length;
      addWorldFish(poseB,pos,jump.len,jump.id,'golden',jump.t);
      const center=M.transformPoint(invModel,pos), angle=-.6-1.65*u;
      const c=Math.cos(angle), s=Math.sin(angle);
      for(let i=start;i<poseB.p.length;i+=3){
        const dx=poseB.p[i]-center[0], dy=poseB.p[i+1]-center[1];
        poseB.p[i]=center[0]+c*dx-s*dy;
        poseB.p[i+1]=center[1]+s*dx+c*dy;
        const nx=poseB.n[i],ny=poseB.n[i+1];
        poseB.n[i]=c*nx-s*ny;poseB.n[i+1]=s*nx+c*ny;
      }
      if(u>=1 && !jump.splashed){
        jump.splashed=true;
        TW.fx.emit('splash',x,wp.y,z,{n:12,spread:2,up:1.5});
        TW.fx.emit('sparkle',x,wp.y+.12,z,{n:48,spread:4.2,size:1.15,up:2.3,palette:jump.id==='ca-vang'?1:jump.id==='hac-ngu'?2:3});
      }
      if(u>=1.4) rg.escape=null;
    }
    if (poseB.idx.length) {
      poseMesh.update(0, new Float32Array(poseB.p));
      poseMesh.update(1, new Float32Array(poseB.n));
      poseMesh.update(2, new Float32Array(poseB.c));
      gl.bindVertexArray(poseMesh.vao);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, poseIdxBuf);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, new Uint16Array(poseB.idx));
      gl.bindVertexArray(null);
      poseMesh.setCount(poseB.idx.length);
    } else poseMesh.setCount(0);
  }

  // ---------------------------------------------------------------- vẽ
  function draw() {
    TW.lighthouse?.draw();
    TW.boatMatrix(model);
    gl.disable(gl.CULL_FACE);
    prog.use().setMat4('uModel', model);
    prog.set3fv('uInner', C.inner);
    prog.set1f('uBilge', st.bilge);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, stickerTexture);
    prog.set1i('uSticker',0).set1f('uHasSticker',stickerId ? 1 : 0);
    hullMesh.draw();
    prog.set1f('uHasSticker',0);
    prog.setMat4('uModel', M.multiply(partModel, model, torso));
    torsoMesh.draw();
    prog.setMat4('uModel', M.multiply(partModel, model, paddle));
    prog.set1f('uPaddleWaterline', paddleWaterline);
    paddleMesh.draw();
    prog.set1f('uPaddleWaterline', 0);
    prog.setMat4('uModel', model);
    angler.draw();
    if (poseMesh.count > 0) poseMesh.draw();

    // Mặt nước sóng sánh trong lòng thúng (vẽ trước nắp độ sâu capMesh để vẫn nằm gọn trong thúng)
    if (st.bilge > 0.004 && bprog.ok) {
      const yB = FLOOR + 0.024 + st.bilge;
      const rB = innerRadiusAt(yB);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      bprog.use().setMat4('uModel', model);
      bprog.set4f('uBilgeP', yB, rB, st.sloshX, st.sloshZ);
      bprog.set1f('uBilgeA', TW.saturate(st.bilge / 0.045));
      if (TW.sky && TW.sky.drift) gl.uniform4fv(bprog.loc('uSkyDrift'), TW.sky.drift);
      bilgeMesh.draw();
      gl.depthMask(true); gl.disable(gl.BLEND);
    }

    if (bob.on) {
      M.translation(bobModel, bob.x, bob.y, bob.z);
      M.multiply(bobModel, bobModel, M.rotationY(tmpM, bob.tiltA));
      M.multiply(bobModel, bobModel, M.rotationX(tmpM, bob.tilt));
      M.multiply(bobModel, bobModel, M.scaling(tmpM, 1.55, 1.55, 1.55));
      prog.use().setMat4('uModel', bobModel);
      bobMesh.draw();
    }
    if (linePts.length) { ribbon(glowB, linePts, lineW, lineW * 0.85, lineCol, 1); glowB.flush(0.45); }

    // Nắp độ sâu vô hình ở miệng thúng: chặn biển thường không xuyên vào lòng thúng
    gl.colorMask(false, false, false, false);
    prog.use().setMat4('uModel', model);
    capMesh.draw();
    gl.colorMask(true, true, true, true);

    // Ghe đánh cá nhỏ lướt ngang đường chân trời (vẽ trước mặt biển để mớn nước khớp sóng tự nhiên)
    if (ghe.on && gheMesh && ghe.edgeK > 0.02) {
      const sc = 0.55 + 0.45 * ghe.edgeK;
      M.fromTRS(gheModel, ghe.x, ghe.y, ghe.z, ghe.heading, ghe.pitch, ghe.roll);
      if (sc < 0.999) M.multiply(gheModel, gheModel, M.scaling(tmpM, sc, sc, sc));
      prog.use().setMat4('uModel', gheModel);
      prog.set1f('uBilge', 0);
      gheMesh.draw();
    }
    gl.enable(gl.CULL_FACE);
  }

  // Sau khi vẽ biển: quầng sáng Cá Vàng, bóng cá lượn và vòng sóng quanh phao (tối ưu 1 lần lấy mẫu sóng/điểm)
  const wp = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0 };
  function ringAt(rx, rz, rad0, wid, col, alpha0, brk) {
    const N = 24; let ox = 0, oy = 0, oz = 0, ix = 0, iy = 0, iz = 0;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const gk = brk ? Math.max(0, 0.45 + 0.75 * Math.sin(a * 2 + brk) * Math.sin(a * 3 - brk * 1.7)) : 1, alpha = alpha0 * Math.min(1, gk);
      const rad = brk ? rad0 * (1 + 0.09 * Math.sin(a * 3 + brk * 2.3) + 0.05 * Math.sin(a * 5 - brk)) : rad0;
      env.wave(rx + ca * rad, rz + sa * rad, wp);
      const x0 = rx + ca * rad + wp.x, y0 = wp.y + 0.05, z0 = rz + sa * rad + wp.z;
      const x1 = x0 + ca * wid, y1 = y0, z1 = z0 + sa * wid;
      if (i) { decal.v(ix, iy, iz, col, alpha); decal.v(ox, oy, oz, col, alpha); decal.v(x0, y0, z0, col, alpha); decal.v(ox, oy, oz, col, alpha); decal.v(x1, y1, z1, col, alpha); decal.v(x0, y0, z0, col, alpha); }
      ix = x0; iy = y0; iz = z0; ox = x1; oy = y1; oz = z1;
    }
  }

  function drawDecals() {
    if (TW.sharkScene) { TW.sharkScene.draw(); return; }
    const rg = rigOf(), hl = TW.game && TW.game.halo, rigOn = !!(rg && rg.active && rg.flight >= 1);
    const gheWake = ghe.on && ghe.edgeK > 0.05;
    if (!rigOn && !(hl && hl.k > 0.01) && !gheWake) return;
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
    if (gheWake) {
      const sh = Math.sin(ghe.heading), ch = Math.cos(ghe.heading), wkPts = [];
      for (let i = 0; i <= 6; i++) {
        const u = i / 6, back = 5.5 + u * 22.0;
        const wx = ghe.x - sh * back, wz = ghe.z - ch * back;
        env.wave(wx, wz, wp);
        wkPts.push([wx + wp.x, wp.y + 0.10, wz + wp.z]);
      }
      ribbon(decal, wkPts, 1.9, 5.2, C.foam, 0.24 * ghe.edgeK);
      decal.flush(0.08);
    }
    if (hl && hl.k > 0.01) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      const k = hl.k, t = S.time, N = 24, R0 = 2.3, pulse = 0.8 + 0.2 * Math.sin(t * 2.1), hot = [1, 0.86, 0.5];
      const hsh = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
      env.wave(hl.x, hl.z, wp); const cx = hl.x + wp.x, cy = wp.y + 0.06, cz = hl.z + wp.z;
      let dx = hl.x - TW.boat.rest.px, dz = hl.z - TW.boat.rest.pz; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl; const rx = dz, rz = -dx;
      for (let ly = 0; ly < 2; ly++) {
        let ox = 0, oy = 0, oz = 0; const rr = ly ? R0 * 0.55 : R0, al = (ly ? 0.2 : 0.13) * k * pulse;
        for (let i = 0; i <= N; i++) {
          const a = (i / N) * Math.PI * 2, r = rr * (0.8 + 0.2 * Math.sin(a * 3 + t * 0.7 + ly * 2) + 0.1 * Math.sin(a * 5 - t * 1.1));
          const x = hl.x + Math.cos(a) * r, z = hl.z + Math.sin(a) * r;
          env.wave(x, z, wp); const x1 = x + wp.x, y1 = wp.y + 0.06, z1 = z + wp.z;
          if (i) { decal.v(cx, cy, cz, C.gold, al); decal.v(ox, oy, oz, C.gold, 0); decal.v(x1, y1, z1, C.gold, 0); }
          ox = x1; oy = y1; oz = z1;
        }
      }
      for (let i = 0; i < 48; i++) {
        const h1 = hsh(i), h2 = hsh(i + 71.3), h3 = hsh(i + 151.9), life = (t * (0.35 + 0.5 * h3) + h1 * 7) % 1, gen = Math.floor(t * (0.35 + 0.5 * h3) + h1 * 7);
        const a = (h2 + hsh(gen + i * 3.1)) * 6.283, r = R0 * 1.05 * Math.pow(hsh(gen * 1.7 + i), 0.75);
        const px = hl.x + Math.cos(a) * r, pz = hl.z + Math.sin(a) * r, tw = Math.pow(Math.sin(life * Math.PI), 3) * (1 - 0.6 * r / (R0 * 1.05));
        if (tw < 0.03) continue;
        env.wave(px, pz, wp); const x = px + wp.x, y = wp.y + 0.07, z = pz + wp.z, L = (0.1 + 0.2 * h3) * (0.6 + 0.4 * tw), W = 0.035 + 0.03 * h1, col = h3 > 0.6 ? hot : C.gold, al = 0.95 * k * tw;
        decal.v(x - rx * L, y, z - rz * L, col, 0); decal.v(x + dx * W, y, z + dz * W, col, al); decal.v(x - dx * W, y, z - dz * W, col, al);
        decal.v(x + rx * L, y, z + rz * L, col, 0); decal.v(x - dx * W, y, z - dz * W, col, al); decal.v(x + dx * W, y, z + dz * W, col, al);
      }
      for (let i = 0; i < 6; i++) {
        const per = 1.5 + 0.9 * hsh(i + 9.1), u = (t / per + hsh(i + 3.3)) % 1, gen = Math.floor(t / per + hsh(i + 3.3));
        if (u > 0.62) continue;
        const q = u / 0.62, a = hsh(gen * 2.3 + i) * 6.283, r = R0 * 0.7 * hsh(gen * 5.1 + i * 1.3), px = hl.x + Math.cos(a) * r, pz = hl.z + Math.sin(a) * r;
        env.wave(px, pz, wp);
        const hgt = (0.55 + 0.6 * hsh(gen + i * 7.7)) * 4 * q * (1 - q), drift = (hsh(gen * 3.7 + i) - 0.5) * 0.7 * q;
        const x = px + wp.x + rx * drift, y = wp.y + 0.08 + hgt, z = pz + wp.z + rz * drift;
        const flip = Math.abs(Math.cos(q * 9 + i)), sw = 0.03 + 0.085 * flip, sh = 0.11, al = k * (0.35 + 0.65 * flip) * Math.min(1, q * 8) * Math.min(1, (1 - q) * 5);
        decal.v(x, y + sh, z, hot, al); decal.v(x - rx * sw, y, z - rz * sw, hot, al * 0.7); decal.v(x + rx * sw, y, z + rz * sw, hot, al * 0.7);
        decal.v(x, y - sh, z, C.gold, al * 0.5); decal.v(x + rx * sw, y, z + rz * sw, hot, al * 0.7); decal.v(x - rx * sw, y, z - rz * sw, hot, al * 0.7);
      }
      for (let j = 0; j < 2; j++) { const ph = (t * 0.22 + j / 2) % 1; ringAt(hl.x, hl.z, 0.4 + 2.0 * ph, 0.03 + 0.04 * ph, C.gold, 0.22 * k * Math.sin(ph * Math.PI), 1.7 + j * 2.9); }
      decal.flush(2.4);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    // Bóng cá uốn lượn dưới mặt nước theo đúng hình dáng loài
    const sd = rigOn ? rg.shadow : null;
    if (sd && sd.a > 0.01) {
      const ol = outlineOf(rg.fishId || 'ca-nuc');
      const len = sd.len || 0.75, ca = Math.cos(sd.ang), sa = Math.sin(sd.ang), wag = Math.sin(S.time * (9 + 6 * (rg.pull || 0))) * 0.13;
      env.wave(sd.rx, sd.rz, wp);
      const wy = wp.y + 0.03, wx = wp.x, wz = wp.z;
      for (let i = 0; i < ol.tris.length; i++) {
        const q = ol.pts[ol.tris[i]];
        const lx = q[0] * len, lz = (q[1] + wag * (0.5 - q[0]) * (0.5 - q[0])) * len;
        const rx = sd.rx + lx * sa + lz * ca, rz = sd.rz + lx * ca - lz * sa;
        decal.v(rx + wx, wy, rz + wz, C.shadow, sd.a);
      }
      decal.flush(0.0);
    }

    // Vòng gợn sóng quanh phao + vòng bọt trắng loang rộng khi cá vừa phá mặt nước lên không
    if (rigOn && !rg.landed) {
      const t = rg.fighting ? rg.tension : 0, col = rg.fighting ? tensionColor(t) : C.foam;
      const rate = rg.fighting ? 0.65 + 1.0 * t : 0.24, far = rg.fighting ? 1.2 + 1.0 * t : 1.0;
      for (let i = 0; i < 3; i++) {
        const ph = (S.time * rate + i / 3) % 1, fade = Math.sin(ph * Math.PI);
        ringAt(rg.rx, rg.rz, 0.14 + far * ph, 0.022 + 0.05 * ph, col, (rg.fighting ? 0.44 : 0.18) * fade * (1 - ph * 0.45), 1.3 + i * 2.1 + Math.floor(S.time * rate + i / 3) * 1.9);
      }
      decal.flush(rg.fighting ? 0.35 : 0.12);
    } else if (rigOn && rg.landed && rg.landed.t < 1.3) {
      const bt = rg.landed.t / 1.3;
      const bCol = rg.landed.golden ? C.gold : C.foam;
      for (let i = 0; i < 3; i++) {
        const ph = TW.saturate(bt * 1.15 - i * 0.18);
        if (ph <= 0 || ph >= 1) continue;
        ringAt(rg.rx, rg.rz, 0.20 + 2.4 * ph, 0.05 * (1 - ph * 0.5) + 0.02, bCol, 0.65 * (1 - ph) * Math.sin(ph * Math.PI), 1.8 + i * 2.3);
      }
      decal.flush(rg.landed.golden ? 1.4 : 0.35);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE);
  }

  TW.boat = {
    init, update, draw, reset, articulatedMesh, rodFrame, setSticker,
    rest: st, bobber: bob, tip, radius: R, rim: RIM, horizonGhe: ghe,
    bilge() { return st.bilge; },
    moveTo(x, z, heading) { reset(x, z, heading === undefined ? st.heading : heading); },
  };
  TW.rig = { draw: drawDecals };
})();
