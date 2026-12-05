// Hải đăng (05/12, anh Thanh): một ngọn đèn trên mỏm đá. Khơi xa thấy cả tháp ở ~230 m; Vịnh chỉ là bóng xa vẽ trong trời;
// Vực sâu chỉ còn ánh đèn. Vị trí, góc quay và bật/tắt theo giờ nằm ở TW.env.lighthouse (10-env.js), chùm sáng ở 10/20/21.
// Một mesh nhẹ (~2.5k đỉnh), không thêm lượt vẽ riêng nào khác; không đụng luật chơi.
(function () {
  'use strict';
  const TW = window.TW;
  const lin = hex => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
  let program = null, mesh = null;

  function hash(a, b) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vnoise(a, b) {
    const ia = Math.floor(a), ib = Math.floor(b), fa = a - ia, fb = b - ib, ua = fa * fa * (3 - 2 * fa), ub = fb * fb * (3 - 2 * fb);
    const h00 = hash(ia, ib), h10 = hash(ia + 1, ib), h01 = hash(ia, ib + 1), h11 = hash(ia + 1, ib + 1);
    return h00 + (h10 - h00) * ua + (h01 - h00) * ub + (h00 - h10 - h01 + h11) * ua * ub;
  }

  function init(builder, lathe) {
    if (TW.q.get('sharkdemo') === '1') return;
    const b = builder();
    // mỏm đá: vành lởm chởm, thoải dần lên chân tháp; pháp tuyến phẳng tính trong shader
    const ROW = 12, SEG = 40, base = b.p.length / 3;
    for (let i = 0; i <= ROW; i++) {
      const t = i / ROW, y = -4 + t * 11.6, r0 = 15.5 * (1 - t) + 3.3 * t;
      for (let s = 0; s <= SEG; s++) {
        const a = (s % SEG) / SEG * Math.PI * 2, j = 1 + 0.34 * (vnoise(Math.cos(a) * 2.2 + 3, Math.sin(a) * 2.2 + t * 2.5) - 0.5) + 0.14 * (vnoise(s * 0.9, i * 1.3) - 0.5);
        const r = r0 * j * (1 - 0.16 * t * t), yy = y + (i > 0 && i < ROW ? 1.4 * (vnoise(s * 0.45, i * 0.8 + 5) - 0.5) : 0);
        b.v(Math.cos(a) * r * 1.25, yy, Math.sin(a) * r * 0.92, Math.cos(a), 0.4, Math.sin(a), lin('#4a4238'), 0);
      }
    }
    for (let i = 0; i < ROW; i++) for (let s = 0; s < SEG; s++) {
      const a = base + i * (SEG + 1) + s, c = a + 1, d = a + SEG + 1, e = d + 1;
      b.idx.push(a, d, c, c, d, e);
    }
    // thân tháp thon: ngà, một vạch son #D9482B
    const ivory = lin('#efe6d2'), red = lin('#d9482b'), iron = lin('#2c3634'), glass = lin('#9fb8b6');
    const prof = [[2.75, 6.2], [2.6, 7.0], [2.36, 10.5], [2.16, 14.0], [2.16, 14.0], [2.02, 17.0], [2.02, 17.0], [1.84, 21.0], [1.74, 23.7], [1.74, 24.0]];
    lathe(b, prof, 0, 0, 0, (i) => (i === 4 || i === 5 ? red : ivory), 28, 1);
    // ban công + lan can, buồng kính, mái vòm, chóp
    lathe(b, [[1.6, 23.95], [2.3, 24.0], [2.3, 24.35], [1.3, 24.4]], 0, 0, 0, iron, 28, 3);
    lathe(b, [[2.22, 24.35], [2.22, 25.2], [2.18, 25.25]], 0, 0, 0, iron, 28, 3);
    lathe(b, [[1.22, 24.4], [1.22, 26.5]], 0, 0, 0, glass, 24, 2);
    lathe(b, [[1.5, 26.5], [1.42, 26.75], [1.1, 27.4], [0.55, 27.9], [0.14, 28.25], [0.03, 28.9], [0.0, 29.0]], 0, 0, 0, iron, 24, 3);
    mesh = b.mesh();

    program = TW.glx.program(`
#include <env>
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=3) in vec4 color;
uniform vec3 uPlace; out vec3 P; out vec3 N; out vec4 C; out vec3 L;
void main(){ L = p; N = n; C = color; P = uPlace + p; gl_Position = uViewProj*vec4(P, 1.0); }`, `
#include <env>
#include <light>
#include <fog>
in vec3 P; in vec3 N; in vec4 C; in vec3 L; out vec4 o;
void main(){
  vec3 toC = uCamPos.xyz - P; float dist = length(toC); vec3 V = toC/dist;
  vec3 n = normalize(N); float kind = C.a;
  vec3 alb = C.rgb; float rough = 0.7, spec = 0.04;
  if (kind < 0.5) {
    n = normalize(cross(dFdx(P), dFdy(P))); if (dot(n, V) < 0.0) n = -n;
    float wet = 1.0 - smoothstep(-0.2, 2.4, L.y + 0.6*sin(L.x*0.7 + uTime*0.9));
    alb *= mix(1.0, 0.45, wet)*(0.85 + 0.3*fract(sin(dot(floor(L.xz*1.3), vec2(12.9, 78.2)))*437.5));
    alb = mix(alb, vec3(0.08, 0.10, 0.06), smoothstep(0.6, 0.9, n.y)*0.5*step(1.5, L.y));
    rough = mix(0.8, 0.25, wet); spec = mix(0.03, 0.10, wet);
  } else if (kind < 1.5) { rough = 0.55; spec = 0.05; }
  else if (kind < 2.5) { rough = 0.08; spec = 0.6; alb *= 0.25; }
  else { rough = 0.4; spec = 0.12; }
  vec3 col = twLight(P, n, V, alb, rough, spec);
  if (kind > 1.5 && kind < 2.5) {
    // buồng kính: đèn ấm sáng theo uLhOn, rực nhất ở mặt kính nằm trên hướng chùm sáng
    vec2 h = normalize(n.xz + vec2(1e-4));
    float lens = pow(max(dot(h, normalize(uBeacons[1].xy + vec2(1e-5))), 0.0), 6.0);
    col += uBeaconCol[0].rgb*(uLhOn*(1.4 + 7.0*lens));
    col += uSunColor.rgb*(uBeaconCol[1].y*(1.0 - uLhOn)*0.9*pow(max(dot(reflect(-V, n), uSunDir.xyz), 0.0), 60.0));
  }
  // bọt trắng quanh chân mỏm đá, vỗ theo nhịp sóng
  if (kind < 0.5) {
    float fy = L.y + 0.4 - 0.35*sin(uTime*1.1 + L.x*0.3);
    float band = smoothstep(-0.6, 0.0, fy)*(1.0 - smoothstep(0.35, 1.4 + 0.5*sin(atan(L.z, L.x)*5.0 + uTime*1.3), fy));
    float froth = 0.55 + 0.45*sin(L.x*2.1 + L.z*1.7 + uTime*1.9)*cos(L.z*2.6 - uTime*1.2);
    col = mix(col, twIrradiance(P, vec3(0.0, 1.0, 0.0))*0.85 + uAmbient.rgb*0.2, clamp(band*froth*1.1, 0.0, 0.9));
  }
  col = twFog(col, P);
  col += twLhBeam(uCamPos.xyz, -V, dist) + twLhGlow(uCamPos.xyz, -V, dist + 4.0);
  o = vec4(col, 1.0);
}`, 'lighthouse');
  }

  // vẽ trước thuyền, chỉ ở Khơi xa
  function draw() {
    const L = TW.env.lighthouse;
    if (!program || !L || L.zone !== 1) return;
    const gl = TW.gl;
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST);
    program.use().set3f('uPlace', L.x, -0.4, L.z);
    mesh.draw();
  }
  TW.lighthouse = { init, draw };
})();
