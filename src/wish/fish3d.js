// LÕI (Wish). Màn khoe cá 3D: co giãn tỷ lệ đúng theo chiều dài thật (lengthCm), thân uốn S tự nhiên,
// nắp mang thở nhẹ, vây ngực quạt nhịp đôi, vảy ánh xà cừ và hào quang riêng cho cá hiếm / cá vàng.
(function () {
  'use strict';
  const TW = window.TW;
  const lin = (hex) => { const h = String(hex || '#000').replace('#', ''), n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16) || 0; return [Math.pow((n >> 16 & 255) / 255, 2.2), Math.pow((n >> 8 & 255) / 255, 2.2), Math.pow((n & 255) / 255, 2.2)]; };

  const BEND = `
uniform vec4 uA;   // x: pha bơi, y: biên độ uốn, z: tâm x, w: tỷ lệ đầu (nắp mang)
float bendZ(float x, out float sl, out float tw){
  float tail = smoothstep(0.08, 1.18, x);
  float head = -0.14*(1.0 - smoothstep(0.0, 0.28, x));
  float ph = x*4.85 - uA.x;
  float env = head + tail*tail*1.12;
  sl = uA.y*env*4.85*cos(ph);
  tw = uA.y*tail*1.35*sin(ph - 0.6);
  return uA.y*env*sin(ph);
}
uniform mat3 uR; uniform vec4 uS;
vec4 place(vec3 p, out vec3 P){ p.x -= uA.z; P = uR*p; return vec4(P.xy*uS.xy + uS.zw, -P.z*0.45, 1.0); }`;

  const BVS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 aUV;
out vec4 vUV; out vec3 vN; out vec3 vP;` + BEND + `
void main(){
  vec3 p = aPos, n = aNrm; float sl, tw;
  float bz = bendZ(p.x, sl, tw);
  // Nắp mang khẽ phập phồng nhịp thở khi cá còn tươi sống
  float gill = exp(-pow((aUV.x - uA.w)/0.028, 2.0))*smoothstep(0.22, 0.45, aUV.y)*smoothstep(0.85, 0.62, aUV.y);
  float breath = 0.0085*(0.5 + 0.5*sin(uA.x*0.68))*gill;
  p.z += sign(p.z + 1e-5)*breath;
  float ct = cos(tw), stw = sin(tw);
  vec2 yz = vec2(p.y*ct - p.z*stw, p.y*stw + p.z*ct);
  p.y = yz.x; p.z = yz.y + bz;
  vec2 nyz = vec2(n.y*ct - n.z*stw, n.y*stw + n.z*ct);
  n = normalize(vec3(n.x - sl*nyz.y, nyz.x, nyz.y + sl*n.x));
  vUV = aUV; vN = uR*n; gl_Position = place(p, vP);
}`;

  const BFS = `
in vec4 vUV; in vec3 vN; in vec3 vP; out vec4 o;
uniform vec3 uG[5]; uniform float uGs[5];
uniform vec4 uBody;   // dài/cao, tỷ lệ đầu, cỡ vảy, độ nổi vảy
uniform vec4 uIri;    // độ óng, mũ fresnel, độ ướt, độ nhám
uniform vec3 uIriA, uIriB, uRim;
uniform vec4 uStripe[4]; uniform vec4 uStripeC[4];
uniform vec4 uGill; uniform vec3 uGillC;
uniform vec4 uBars, uBarsR, uBarsC;
uniform vec4 uSpots; uniform vec3 uSpotsC;
uniform vec4 uPatch[2]; uniform vec4 uPatchC[2]; uniform vec2 uPatchP[2];
uniform vec4 uCheek; uniform vec3 uCheekC;
uniform vec4 uEye; uniform vec3 uEyeA, uEyeB;
uniform vec4 uMisc;   // x: thời gian, y: cá vàng, z: độ trong, w: bậc hiếm (0..3)
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + 1.0), f.x), f.y); }
vec3 envc(vec3 r, vec3 L){
  vec3 sky = mix(vec3(0.84, 0.92, 1.0), vec3(0.20, 0.42, 0.76), smoothstep(0.0, 0.9, r.y));
  vec3 sea = mix(vec3(0.16, 0.32, 0.40), vec3(0.03, 0.09, 0.15), smoothstep(0.0, -0.8, r.y));
  return mix(sea, sky, smoothstep(-0.07, 0.07, r.y)) + vec3(1.0, 0.95, 0.84)*pow(max(dot(r, L), 0.0), 52.0)*1.75;
}
void main(){
  float u = vUV.x, v = vUV.y, asp = uBody.x, wild = 1.0 - uMisc.y, rareK = smoothstep(1.5, 2.5, uMisc.w);
  float vm = mix(v, vUV.z, smoothstep(0.5, 0.92, u));
  float tg = 1.0 - mix(v, vUV.z, 0.55);
  float head = smoothstep(uBody.y - 0.03, uBody.y + 0.05, u);
  vec2 sp = vec2(u, (vm - 0.5)/asp*0.86)/uBody.z;
  vec2 ca = fract(sp) - 0.5, cb = fract(sp + 0.5) - 0.5;
  float la = length(ca), lb = length(cb), dn = min(la, lb);
  vec2 cc = la < lb ? ca : cb;
  vec2 sid = la < lb ? floor(sp) : floor(sp + 0.5) + 31.0;
  float r1 = h21(sid), r2 = h21(sid + 9.7);
  float edge = smoothstep(0.18, 0.35, dn);
  float rel = uBody.w*head*smoothstep(0.02, 0.2, vUV.z)*clamp(1.0 - 1.35*fwidth(sp.x), 0.0, 1.0);
  float jit = rel*wild;
  float tgn = tg + ((vn(vec2(u*11.0, vm*5.0)) - 0.5)*0.06 + (r1 - 0.5)*0.05*rel)*wild;
  vec3 alb = uG[0];
  for (int i = 1; i < 5; i++) alb = mix(alb, uG[i], smoothstep(uGs[i-1], uGs[i], tgn));
  float metal = 0.0;
  float wob = (vn(vec2(u*8.0, 3.7)) - 0.5)*0.02*wild + (r2 - 0.5)*0.022*jit;
  for (int i = 0; i < 4; i++) {
    float w = uStripe[i].y*0.5, m = smoothstep(w*mix(1.0, 1.15, wild), w*mix(0.45, 0.25, wild), abs(vm + wob - uStripe[i].x))*uStripe[i].z*smoothstep(0.05, 0.16, u);
    m *= 1.0 - 0.3*r1*jit;
    alb = mix(alb, uStripeC[i].rgb, m); metal += m*uStripe[i].w;
  }
  if (uBars.x > 0.0) {
    float span = uBarsR.y - uBarsR.x, bu = (u - uBarsR.x)/span*uBars.x + uBars.y*(vm - 0.5)*uBars.x*0.6 + uBars.z*sin(vm*17.0 + floor((u - uBarsR.x)/span*uBars.x)*1.7);
    float line = smoothstep(uBarsC.w, uBarsC.w*0.35, abs(fract(bu) - 0.5)*span/uBars.x);
    float mk = smoothstep(uBarsR.x - 0.02, uBarsR.x + 0.03, u)*smoothstep(uBarsR.y + 0.02, uBarsR.y - 0.03, u)*smoothstep(uBarsR.z - 0.03, uBarsR.z + 0.08, vm)*smoothstep(uBarsR.w + 0.03, uBarsR.w - 0.10, vm);
    alb = mix(alb, uBarsC.rgb, line*mk*uBars.w*(0.75 + 0.25*vn(vec2(u*40.0, vm*9.0)))*(1.0 - 0.35*r2*jit));
  }
  if (uSpots.x > 0.0) {
    if (uSpots.w >= 0.0) {
      float fu = (u - 0.28)/0.6*uSpots.x, cx = (fract(fu) - 0.5)*0.6/uSpots.x;
      float d = length(vec2(cx, (vm - uSpots.w)/asp));
      alb = mix(alb, uSpotsC, smoothstep(uSpots.y, uSpots.y*0.45, d)*step(0.0, fu)*step(fu, uSpots.x)*uSpots.z);
    } else {
      vec2 g = vec2(u, vm/asp)/(uSpots.y*2.6), id = floor(g);
      float tw = h21(id), on = step(0.70, tw);
      float d = length(fract(g) - 0.5), pulse = 0.55 + 0.45*sin(uMisc.x*2.6 + tw*40.0);
      float m = smoothstep(0.35, 0.07, d)*on*uSpots.z*pulse*smoothstep(0.22, 0.34, u)*smoothstep(0.98, 0.8, u);
      alb = mix(alb, uSpotsC, m); metal += m;
    }
  }
  for (int i = 0; i < 2; i++) {
    if (uPatchP[i].y <= 0.0) continue;
    vec2 q = (vec2(u, vm) - uPatch[i].xy)/uPatch[i].zw;
    float d = length(q) + (vn(vec2(u*13.0, vm*7.0) + float(i)*7.3) - 0.5)*0.55, sf = uPatchP[i].x;
    alb = mix(alb, uPatchC[i].rgb, (1.0 - smoothstep(1.0 - sf, 1.0 + sf*0.4, d))*uPatchP[i].y);
  }
  if (uCheek.z > 0.0) { float m = 1.0 - smoothstep(0.5, 1.0, length((vec2(u, v) - uCheek.xy)/uCheek.zw)); alb = mix(alb, uCheekC, m*0.82); metal += m; }
  if (uGill.w > 0.0) alb = mix(alb, uGillC, smoothstep(uGill.z, uGill.z*0.55, length(vec2(u - uGill.x, (v - uGill.y)/asp)))*uGill.w);
  alb *= 1.0 + wild*((vn(vec2(u*24.0, vm*11.0)) - 0.5)*0.22 + (r1 - 0.5)*0.25*rel);
  alb *= 1.0 - 0.28*wild*step(0.86, h21(floor(vec2(u, vm/asp)*190.0)))*smoothstep(0.55, 0.8, vm);
  alb *= 1.0 - 0.22*wild*head*smoothstep(0.008, 0.002, abs(vm - 0.585 + 0.05*smoothstep(0.2, 0.6, u)))*(0.55 + 0.45*step(0.4, fract(sp.x)));

  float dark = edge*smoothstep(0.1, -0.2, cc.x), crescent = edge*smoothstep(-0.05, 0.25, cc.x);
  alb *= (1.0 - rel*0.72*dark)*(1.0 + rel*0.34*cc.x);
  alb = mix(alb, uRim, crescent*rel*mix(0.45, 0.34, wild));
  float gl = uBody.y - 0.07*(v - 0.5)*(v - 0.5)*4.0;
  alb *= 1.0 - 0.36*smoothstep(0.014, 0.0, abs(u - gl))*smoothstep(0.15, 0.3, v)*smoothstep(0.92, 0.75, v);
  alb *= 1.0 + 0.20*smoothstep(0.03, 0.0, gl - u)*step(u, gl);
  alb *= 1.0 - 0.55*smoothstep(0.006, 0.0, abs(v - 0.44 - u*0.35))*step(u, 0.07);
  float pg = gl - 0.085;
  alb *= 1.0 - 0.16*wild*smoothstep(0.01, 0.0, abs(u - pg))*smoothstep(0.2, 0.34, v)*smoothstep(0.7, 0.56, v);

  vec3 N0 = normalize(vN);
  vec3 N = normalize(N0 + vec3(cc.x, cc.y, 0.0)*rel*1.45*edge + vec3(r1 - 0.5, r2 - 0.5, 0.0)*0.52*jit);
  vec3 L = normalize(vec3(-0.32, 0.82, 0.54)), V = vec3(0.0, 0.0, 1.0), Hh = normalize(L + V);
  float ndl = dot(N, L), dif = max(ndl*0.62 + 0.38, 0.0); dif *= dif;
  float ndh = max(dot(N, Hh), 0.0), ndv = max(N.z, 0.0), fr = pow(1.0 - ndv, uIri.y);
  vec3 amb = mix(vec3(0.16, 0.22, 0.32), vec3(0.48, 0.56, 0.65), N.y*0.5 + 0.5);
  vec3 c = alb*(amb + dif*vec3(1.14, 1.08, 0.98));
  float lum = dot(alb, vec3(0.3, 0.6, 0.1));
  metal = clamp(metal + smoothstep(0.28, 0.84, lum)*0.58, 0.0, 1.0)*uIri.x;
  vec3 Rv = reflect(-V, N);
  float sky = smoothstep(-0.35, 0.9, Rv.y);
  c += metal*alb*mix(0.02, 1.0, sky*sky)*(1.0 - 0.55*wild);
  c = mix(c, alb*(0.36 + envc(Rv, L)*1.55), metal*0.44*wild);
  vec3 iri = mix(uIriA, uIriB, 0.5 + 0.5*sin(u*8.5 + vm*6.2 + ndv*5.5 + uMisc.x*1.1));
  c += iri*uIri.x*(fr*0.56 + pow(ndh, 7.0)*0.36)*(0.35 + 0.65*head);
  vec3 hue = mix(uIriA, uIriB, 0.5 + 0.5*sin(6.283*(r1 + ndv*1.5 + u*0.85)));
  c += hue*uIri.x*(jit + 0.35*uMisc.y)*(pow(ndh, 18.0)*1.35 + pow(max(dot(N, normalize(vec3(0.5, 0.28, 0.82))), 0.0), 24.0)*0.6)*(0.35 + 0.65*lum + 0.45*r2);
  float sh = mix(250.0, 26.0, uIri.w);
  c += (pow(ndh, sh)*1.65 + pow(ndh, 14.0)*0.18)*uIri.z*(1.0 + 0.75*crescent*rel);
  float F = 0.04 + 0.96*pow(1.0 - max(N0.z, 0.0), 3.8);
  c += envc(reflect(-V, normalize(mix(N0, N, 0.35))), L)*F*uIri.z*0.36*wild;
  // Ánh viền riêng cho cá hiếm (xanh ngọc lam ngân hà) & cá vàng (vàng kim 24K ấm rực)
  c += vec3(0.45, 0.62, 1.0)*rareK*(1.0 - uMisc.y)*pow(1.0 - ndv, 2.6)*0.55;
  c += vec3(1.0, 0.82, 0.36)*uMisc.y*pow(1.0 - ndv, 2.3)*0.68;
  c += alb*vec3(0.75, 0.95, 1.0)*uMisc.z*wild*(0.25 + 0.9*pow(1.0 - ndv, 1.5));
  c += alb*uMisc.y*0.24;

  float de = length(vec2(u - uEye.x, (v - uEye.y)/asp))/uEye.z;
  if (de < 1.12) {
    vec3 e = mix(uEyeA, uEyeB, smoothstep(0.5, 1.0, de))*(0.58 + 0.62*dif);
    e = mix(e, vec3(0.004), smoothstep(0.56, 0.48, de));
    e *= 1.0 - 0.75*smoothstep(0.9, 1.05, de);
    vec2 hp = vec2(u - uEye.x, (v - uEye.y)/asp)/uEye.z - vec2(-0.26, 0.3);
    e += vec3(1.7)*smoothstep(0.2, 0.1, length(hp))*uEye.w + vec3(0.55)*smoothstep(0.1, 0.03, length(hp + vec2(-0.5, 0.52)));
    c = mix(c, e, smoothstep(1.12, 1.0, de));
  }
  c = c/(1.0 + 0.22*max(c.r, max(c.g, c.b)));
  o = vec4(pow(max(c, 0.0), vec3(1.0/2.2)), 1.0);
}`;

  const FVS = `
layout(location=0) in vec3 aPos; layout(location=2) in vec3 aF;
uniform vec4 uFw;   // biên độ phất: đuôi, vây lưng/hậu môn, vây ngực, thời gian
out vec3 vF; out vec3 vP; out vec3 vN;` + BEND + `
void main(){
  vec3 p = aPos; float sl, tw;
  float bz = bendZ(p.x, sl, tw);
  float ct = cos(tw), stw = sin(tw);
  vec2 yz = vec2(p.y*ct - p.z*stw, p.y*stw + p.z*ct);
  p.y = yz.x; p.z = yz.y + bz;
  float sg = sign(aPos.z + 0.0001*step(aF.z, 2.5));
  float amp = aF.z < 1.5 ? uFw.x : aF.z < 2.5 ? uFw.y : aF.z < 3.5 ? uFw.z : 0.0;
  float ph = aF.x*5.2 + aF.y*3.6 - uFw.w;
  if (aF.z > 2.5 && aF.z < 3.5) {
    // Vây ngực hai bên quạt nhịp sinh học lệch pha nhau để giữ thăng bằng trong nước
    float scull = sin(uFw.w*0.85 + sg*0.9 + aF.x*2.2);
    p.z += amp*1.45*aF.y*(0.35 + 0.65*aF.y)*scull*sg;
    p.y += amp*0.55*aF.y*cos(uFw.w*0.85 + sg*0.9);
  } else {
    p.z += amp*aF.y*aF.y*sin(ph)*sg;
  }
  vN = uR*normalize(vec3(-sl - amp*aF.y*5.0*cos(ph)*sg, amp*aF.y*3.0*cos(ph)*sg, 1.0));
  vF = aF; gl_Position = place(p, vP);
}`;

  const FFS = `
in vec3 vF; in vec3 vP; in vec3 vN; out vec4 o;
uniform vec3 uFb, uFt, uFr, uFray, uFp; uniform vec4 uFo;
void main(){
  float s = vF.x, t = vF.y, wild = 1.0 - uFo.w, rayed = step(vF.z, 3.5);
  vec3 base = vF.z > 2.5 && vF.z < 3.5 ? uFp : uFb;
  vec3 c = mix(base, uFt, smoothstep(0.15, 1.0, t));
  float q = abs(fract(s*uFo.z) - 0.5), q2 = abs(fract(s*uFo.z*2.0 + 0.5) - 0.5);
  float soft = 1.0 - smoothstep(0.0, 0.42, q);
  float fine = max(1.0 - smoothstep(0.05, 0.2, q), (1.0 - smoothstep(0.08, 0.3, q2))*smoothstep(0.42, 0.7, t)*0.85);
  fine *= 0.72 + 0.28*step(0.22, fract(t*13.0 + s*2.0));
  float ray = mix(soft, fine, wild)*rayed;
  c = mix(c, uFray, ray*mix(0.32, 0.62, wild)*(1.0 - 0.4*t));
  float a = mix(uFo.x, uFo.y, smoothstep(0.0, 1.0, t))*mix(0.86, 0.80, wild) + ray*mix(0.08, 0.34*(1.0 - 0.45*t), wild);
  a = max(a, 0.34*wild); a = mix(a, max(a, 0.9), wild*smoothstep(0.16, 0.0, t));
  float rim = smoothstep(0.9, 0.97, t);
  c = mix(c, uFr, rim*mix(0.78, 0.56, wild)); a += rim*0.22;
  c *= 0.85 + 0.35*smoothstep(-0.3, 0.5, ray) + uFo.w*0.26;
  vec3 N = normalize(vN); N *= N.z < 0.0 ? -1.0 : 1.0;
  vec3 L = normalize(vec3(-0.32, 0.82, 0.54)), Hh = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = (pow(max(dot(N, Hh), 0.0), 38.0)*0.95 + pow(1.0 - N.z, 2.0)*0.26);
  c *= mix(1.0, 0.82 + 0.3*max(dot(N, L), 0.0), wild);
  c += (uFt*0.5 + 0.12)*wild*(1.0 - ray)*t*0.35;
  float lim = 1.0 - 0.028*smoothstep(0.0, 0.5, q2)*wild*rayed;
  a = clamp(a, 0.0, 1.0)*(1.0 - smoothstep(lim - 0.02, lim, t)*wild*rayed);
  o = vec4(pow(c, vec3(1.0/2.2))*a + vec3(0.92, 0.97, 1.0)*spec*(0.22 + 0.65*a), min(1.0, a + spec*0.38));
}`;

  // Nền nước lung linh caustics, bọt khí bay lên và hào quang riêng cho cá hiếm (bậc 2) / cá vàng (bậc 3)
  const BGFS = `
in vec2 vUV; out vec4 o;
uniform vec4 uB; uniform vec3 uC0, uC1;   // x: độ hiện, y: thời gian, z: bậc hiếm (0..3), w: tỷ lệ khung
uniform float uSizeK;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
void main(){
  vec2 q = (vUV - vec2(0.5, 0.58))*vec2(uB.w, 1.0)*2.0;
  float r = length(q), an = atan(q.y, q.x);
  float rare = smoothstep(1.5, 2.2, uB.z), gold = smoothstep(2.5, 3.0, uB.z);
  float auraR = mix(0.55, 1.15, uSizeK);
  float g = exp(- (r*r) / (auraR*auraR*1.6));
  float rays = 0.5 + 0.5*sin(an*(gold > 0.5 ? 12.0 : 8.0) + uB.y*0.26 + sin(an*4.0 - uB.y*0.18)*1.5);
  rays *= smoothstep(1.6, 0.12, r)*smoothstep(0.04, 0.35, r);
  // Vân nắng dưới mặt nước (caustics)
  vec2 cp = vUV*vec2(uB.w, 1.0)*6.5;
  float caus = sin(cp.x*2.1 + uB.y*0.9 + sin(cp.y*2.4 - uB.y*0.7))*sin(cp.y*2.3 - uB.y*0.8 + sin(cp.x*1.9 + uB.y*0.6));
  caus = pow(max(caus, 0.0), 3.0)*smoothstep(0.25, 0.95, vUV.y)*0.08;
  vec3 c = mix(uC0, uC1, g) + uC1*rays*(0.06 + 0.09*rare + 0.12*gold) + uC1*caus;
  // Vòng hào quang riêng cho cá hiếm & cá vàng
  if (rare > 0.01) {
    float ring = exp(-pow((r - auraR*0.78)/(0.18 + 0.08*gold), 2.0))*(0.18 + 0.16*gold);
    vec3 hCol = mix(vec3(0.45, 0.62, 1.0), vec3(1.0, 0.80, 0.30), gold);
    c += hCol*ring*rare*(0.8 + 0.2*sin(uB.y*2.2));
  }
  // Bọt nước nhỏ và đốm sáng lơ lửng bay lên
  for (int ly = 0; ly < 2; ly++) {
    float sc = ly == 0 ? 26.0 : 42.0;
    vec2 bp = vec2(vUV.x*uB.w, vUV.y - uB.y*(0.035 + 0.02*float(ly)))*sc;
    vec2 cell = floor(bp); float tw = h21(cell + float(ly)*19.3);
    if (tw > (rare > 0.5 ? 0.84 : 0.90)) {
      vec2 ctr = 0.5 + (vec2(h21(cell + 3.1), h21(cell + 7.7)) - 0.5)*0.55;
      float d = length(fract(bp) - ctr);
      float bub = smoothstep(0.16, 0.04, d)*(0.45 + 0.55*smoothstep(0.06, 0.14, d));
      vec3 bCol = gold > 0.5 ? vec3(1.0, 0.88, 0.48) : rare > 0.5 ? vec3(0.72, 0.86, 1.0) : vec3(0.75, 0.92, 0.98);
      c += bCol*bub*(0.35 + 0.65*rare)*(0.5 + 0.5*sin(uB.y*3.1 + tw*45.0))*smoothstep(1.5, 0.2, r);
    }
  }
  c *= mix(0.32, 1.0, smoothstep(0.08, 0.50, vUV.y));
  c *= 1.0 - 0.42*smoothstep(0.55, 1.55, r);
  o = vec4(c, 1.0)*smoothstep(0.0, 0.85, uB.x);
}`;

  const BLFS = `
in vec2 vUV; out vec4 o; uniform sampler2D uT; uniform vec2 uK;
void main(){
  vec4 t = texture(uT, vUV);
  float cardFade = mix(1.0, mix(0.36, 1.0, smoothstep(0.08, 0.36, vUV.y)), uK.y);
  o = vec4(t.rgb*cardFade, t.a)*uK.x;
}`;

  // ------------------------------------------------------------ dựng lưới
  function sampler(curve, col, sharp) {
    const xs = curve.map((r) => r[0]), ys = curve.map((r) => r[col]), n = xs.length;
    return (x) => {
      if (x <= xs[1]) return ys[1] * Math.pow(Math.max(0, x) / xs[1], 0.4 + 0.42 * sharp);
      let i = 1; while (i < n - 2 && x > xs[i + 1]) i++;
      const t = Math.min(1, (x - xs[i]) / (xs[i + 1] - xs[i]));
      const p0 = ys[i - 1], p1 = ys[i], p2 = ys[i + 1], p3 = ys[Math.min(n - 1, i + 2)];
      return Math.max(0.02, 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t));
    };
  }
  function build(look) {
    const B = look.body, H = 1 / B.aspect, sharp = B.snoutSharpness === undefined ? 0.6 : B.snoutSharpness;
    const top = sampler(B.profileCurve, 1, sharp), bot = sampler(B.profileCurve, 2, sharp), wid = sampler(B.profileCurve, 3, sharp);
    const yT = (x) => Math.max(1e-4, top(x) * H * 0.5), yB = (x) => Math.max(1e-4, bot(x) * H * 0.5), hw = (x) => Math.max(1e-4, wid(x) * H * 0.5 * B.thickness);
    const NR = 72, NA = 28, pos = [], nrm = [], uv = [], idx = [];
    for (let i = 0; i <= NR; i++) {
      const x = Math.pow(i / NR, 1.3), e = 0.004, x0 = Math.max(0, x - e), x1 = Math.min(1, x + e);
      for (let j = 0; j <= NA; j++) {
        const a = (j / NA) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), up = s >= 0;
        const A = up ? yT(x) : yB(x), W = hw(x), dA = ((up ? yT(x1) : yB(x1)) - (up ? yT(x0) : yB(x0))) / (x1 - x0), dW = (hw(x1) - hw(x0)) / (x1 - x0);
        let nx = -(dA * s * s + dW * c * c), ny = W * s, nz = A * c; const rl = Math.hypot(ny, nz) || 1; ny /= rl; nz /= rl;
        nx = Math.max(-3, Math.min(3, nx)); const l = Math.hypot(nx, ny, nz);
        pos.push(x, A * s, W * c); nrm.push(nx / l, ny / l, nz / l); uv.push(x, 0.5 + (A * s) / H, 0.5 + 0.5 * s, j / NA);
      }
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const body = TW.glx.mesh({ attribs: [{ loc: 0, size: 3, data: new Float32Array(pos) }, { loc: 1, size: 3, data: new Float32Array(nrm) }, { loc: 2, size: 4, data: new Float32Array(uv) }], indices: new Uint16Array(idx) });

    const fp = [], ff = [], fi = [];
    function grid(ns, nt, fn, kind) {
      const o = fp.length / 3;
      for (let i = 0; i <= ns; i++) for (let j = 0; j <= nt; j++) { const s = i / ns, t = j / nt, p = fn(s, t); fp.push(p[0], p[1], p[2]); ff.push(s, t, kind); }
      for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) { const a = o + i * (nt + 1) + j, b = a + nt + 1; fi.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const F = look.fins, T = look.tail, ls = F.lengthScale || 1, veil = T.shape === 'veil-triple';
    const hb = yT(1) * 1.05, nd = T.notchDepth, sp = T.spread * (T.shape === 'lunate' ? 1.5 : veil ? 1.05 : 1.25);
    const lobe = (q) => {
      const a = Math.abs(q);
      if (T.shape === 'lunate') return 1 - nd * 1.05 + nd * 1.05 * Math.pow(a, 2.8);
      if (T.shape === 'emarginate') return (1 - nd * 0.4 * (1 - q * q)) * (1 + 0.1 * q);
      if (veil) return 0.6 + 0.4 * Math.pow(Math.abs(Math.cos(1.5 * Math.PI * q)), 0.65);
      return 1 - nd + nd * Math.pow(a, 1.7);
    };
    grid(36, 10, (s, t) => {
      const q = s * 2 - 1, an = q * sp, r = T.lengthRatio * lobe(q) * t;
      return [0.975 + Math.cos(an) * r, q * hb * (1 - 0.3 * t) + Math.sin(an) * r, 0];
    }, 1);
    const fin = (x0, x1, h, rake, dir, pow, kind) => grid(18, 6, (s, t) => {
      const x = x0 + (x1 - x0) * s, y = (dir > 0 ? yT(x) : -yB(x)) * 0.93;
      const len = h * Math.pow(1 - s, pow) * Math.min(1, s / 0.1 + 0.25) * t;
      return [x + rake * len + (veil ? 0.25 * len * t : 0), y + dir * len, 0];
    }, kind);
    if (veil) { fin(0.26, 0.80, 0.50 * H * ls, 0.75, 1, 0.55, 2); fin(0.60, 0.86, 0.34 * H * ls, 0.9, -1, 0.6, 2); fin(0.36, 0.47, 0.36 * H * ls, 0.9, -1, 0.5, 2); }
    else { fin(0.34, 0.58, 0.32 * H * ls, 0.8, 1, 1.0, 2); fin(0.62, 0.86, 0.18 * H * ls, 0.9, 1, 1.4, 2); fin(0.64, 0.86, 0.19 * H * ls, 0.9, -1, 1.3, 2); fin(0.40, 0.47, 0.22 * H * ls, 1.0, -1, 0.6, 2); }
    for (let k = 0; k < (F.finlets || 0); k++) for (const dir of [1, -1]) {
      const x = 0.955 - 0.13 * (k + 0.5) / F.finlets * Math.min(1, F.finlets / 4 + 0.3), w = 0.016, h = 0.085 * H;
      grid(1, 1, (s, t) => [x + w * s + t * (0.012 - w * s * 0.6), (dir > 0 ? yT(x) : -yB(x)) * 0.95 + dir * h * t, 0], 4);
    }
    for (const side of [1, -1]) {
      const bx = B.headRatio + 0.035, by = -0.12 * H, bz = hw(bx) * 0.86 * side, len = 0.25 * ls * (veil ? 0.9 : 0.64) * Math.min(1, H * 3.2 + 0.25);
      grid(10, 6, (s, t) => {
        const an = -0.75 + 1.0 * s, r = len * (1 - 0.55 * Math.abs(s - 0.35)) * (0.06 + 0.94 * t);
        const ex = Math.cos(an), ey = Math.sin(an);
        return [bx + ex * r * 0.9, by + ey * r, bz + side * (0.38 * r * ex + 0.01)];
      }, 3);
    }
    const fins = TW.glx.mesh({ attribs: [{ loc: 0, size: 3, data: new Float32Array(fp) }, { loc: 2, size: 3, data: new Float32Array(ff) }], indices: new Uint16Array(fi) });
    const len = 1 + T.lengthRatio * 0.92, tall = H * (1 + 0.45 * ls) + (veil ? T.lengthRatio * 0.4 : T.lengthRatio * Math.sin(Math.min(1.4, sp)) * 0.35);
    const hull = [];
    for (let i = 0; i < pos.length; i += 3) hull.push(pos[i], pos[i + 1]);
    for (let i = 0; i < fp.length; i += 3) hull.push(fp[i], fp[i + 1]);
    return { body, fins, len, tall, look, hull, fit: null, fitKey: '' };
  }

  // Đặt góc và tỷ lệ theo kích thước thật (bw là phần bề ngang -1..1 ứng với chiều dài cm của con cá)
  function fitFor(m, ar, portrait, bw, bh, sizeFrac) {
    const key = (portrait ? 'p' : 'l') + ar.toFixed(3) + bw.toFixed(3) + bh.toFixed(2);
    if (m.fitKey === key) return m.fit;
    const P = m.hull, c0 = m.len * 0.5;
    // Cá nhỏ/vừa bơi chếch nhẹ tự nhiên (~8°); cá lớn dài trên màn dọc mới nghiêng thêm (tối đa ~32°) để luôn chừa lề thoáng
    const thMin = portrait ? 0.12 : 0.10;
    const thMax = portrait ? (sizeFrac > 0.52 ? 0.14 + 0.42 * Math.min(1, (sizeFrac - 0.52) / 0.36) : 0.18) : 0.15;
    let best = null;
    for (let th = thMin; th <= thMax + 0.001; th += 0.03) {
      const c = Math.cos(th), s = Math.sin(th); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < P.length; i += 2) {
        const x = P[i] - c0, y = P[i + 1], X = x * c + y * s, Y = y * c - x * s;
        if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
      }
      const S = Math.min(bw / (x1 - x0), bh / ((y1 - y0) * ar));
      if (!best || S > best.S * 1.005) best = { th, S, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
    }
    m.fitKey = key; return (m.fit = best);
  }

  const RLVL = { common: 0, uncommon: 1, rare: 2, golden: 3 };
  function setLook(p, fp, look, rLvl) {
    const g = look.gradient, I = look.iridescence, sc = look.scales, mk = look.markings || {}, E = look.eye, B = look.body, F = look.fins, gold = look.isGolden ? 1 : 0;
    const cols = [g.dorsal, g.upperFlank, g.lateral, g.lowerFlank, g.belly];
    cols.forEach((h, i) => { p.set3fv('uG[' + i + ']', lin(h)); p.set1f('uGs[' + i + ']', g.stops[i]); });
    const ssz = gold ? sc.size : Math.max(0.021, Math.min(sc.size * 1.25, 0.045)), srl = gold ? sc.relief : Math.min(1, 0.44 + sc.relief * 0.9);
    p.set4f('uBody', B.aspect, B.headRatio, ssz, srl);
    p.set4f('uIri', I.strength, I.fresnelPower, I.wetness, I.roughness);
    p.set3fv('uIriA', lin(I.tintPrimary)); p.set3fv('uIriB', lin(I.tintSecondary)); p.set3fv('uRim', lin(sc.rimTint));
    const stripes = (mk.stripes || []).slice(0, 3); if (mk.lateralStripe && !mk.stripes) stripes.push(mk.lateralStripe);
    for (let i = 0; i < 4; i++) {
      const s = stripes[i];
      p.set4f('uStripe[' + i + ']', s ? s.y : 0, s ? s.width : 0.01, s ? s.alpha : 0, s && s.metallic ? s.metallic : 0);
      const c = s ? lin(s.color) : [0, 0, 0]; p.set4f('uStripeC[' + i + ']', c[0], c[1], c[2], 0);
    }
    const gs = mk.gillSpot; p.set4f('uGill', gs ? gs.x : 0, gs ? gs.y : 0, gs ? gs.radius : 0.01, gs ? gs.alpha : 0); p.set3fv('uGillC', lin(gs ? gs.color : '#000'));
    const b = mk.bars;
    p.set4f('uBars', b ? b.count : 0, b ? b.tilt : 0, b ? (b.wave || (b.type === 'wavy-dorsal' ? 0.3 : 0)) : 0, b ? b.alpha : 0);
    p.set4f('uBarsR', b ? b.xMin : 0, b ? b.xMax : 1, b ? b.yMin : 0, b ? b.yMax : 1);
    const bc = lin(b ? b.color : '#000'); p.set4f('uBarsC', bc[0], bc[1], bc[2], b ? b.width : 0.01);
    const s = mk.spots, row = !s ? 0 : s.zone === 'flank-sparkle' ? -1 : s.zone === 'dorsal-base' ? 0.9 : 0.8;
    p.set4f('uSpots', s ? s.count : 0, s ? s.size : 0.01, s ? s.alpha : 0, row); p.set3fv('uSpotsC', lin(s ? s.color : '#000'));
    for (let i = 0; i < 2; i++) {
      const pt = (mk.patches || [])[i], c = lin(pt ? pt.color : '#000');
      p.set4f('uPatch[' + i + ']', pt ? pt.x : 0, pt ? pt.y : 0, pt ? pt.rx : 1, pt ? pt.ry : 1); p.set4f('uPatchC[' + i + ']', c[0], c[1], c[2], 0);
      p.set2f('uPatchP[' + i + ']', pt ? pt.softness : 0.3, pt ? pt.alpha : 0);
    }
    const ck = mk.cheekGlow; p.set4f('uCheek', ck ? ck.x : 0, ck ? ck.y : 0, ck ? ck.rx : 0, ck ? ck.ry : 1); p.set3fv('uCheekC', lin(ck ? ck.color : '#000'));
    p.set4f('uEye', E.pos[0], E.pos[1], E.sizeRatio * 0.62, E.gloss); p.set3fv('uEyeA', lin(E.irisInner)); p.set3fv('uEyeB', lin(E.irisOuter));
    p.set4f('uMisc', st.t, gold, B.translucency || 0, rLvl);
    fp.use();
    fp.set3fv('uFb', lin(F.baseColor)); fp.set3fv('uFt', lin(F.tipColor)); fp.set3fv('uFr', lin(F.rimColor)); fp.set3fv('uFray', lin(F.rayColor)); fp.set3fv('uFp', lin(F.pectoralColor || F.baseColor));
    fp.set4f('uFo', F.opacityBase, F.opacityTip, look.tail.shape === 'veil-triple' ? 26 : 15, gold);
  }

  let gl, bodyProg, finProg, bgProg, blitProg, fb = null, zoomBtn = null;
  const cache = Object.create(null);
  const st = { on: false, t: 0, k: 0, id: null, rarity: 'common', lenCm: 30, sizeFrac: 0.36, yaw: 0, spin: 0, zoom: 3, targetZoom: 3, cur: null };
  const BG = {
    common: ['#04121c', '#1c5a70'], uncommon: ['#04140f', '#1f6e58'], rare: ['#080920', '#3f4eb5'], golden: ['#120802', '#a86e16'],
  };
  const ICON_ZOUT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/><line x1="8" y1="11" x2="14" y2="11"/></svg>';
  const ICON_ZIN  = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>';

  const isEn = () => !!(window.CV && CV.i18n && CV.i18n.lang() === 'en');

  function syncZoomBtn() {
    if (!zoomBtn) return;
    zoomBtn.hidden = !st.on;
    const zoomed = st.targetZoom > 1.6, en = isEn();
    const lbl = zoomed ? (en ? 'Full body · 1×' : 'Toàn thân · 1×') : (en ? 'Zoom 3× · Scales' : 'Phóng 3× · Soi vảy');
    const html = (zoomed ? ICON_ZOUT : ICON_ZIN) + '<span>' + lbl + '</span>';
    if (zoomBtn._last !== html) { zoomBtn._last = html; zoomBtn.innerHTML = html; }
    zoomBtn.setAttribute('aria-label', zoomed ? (en ? 'Zoom out to view full fish' : 'Thu nhỏ ngắm toàn thân cá') : (en ? 'Zoom in 3× to inspect scales' : 'Phóng to 3 lần soi vảy cá'));
    zoomBtn.setAttribute('aria-pressed', String(!zoomed));
  }

  function mountZoomControl() {
    if (typeof document === 'undefined' || zoomBtn) return;
    const ui = document.getElementById('tw-ui');
    if (!ui) return;
    if (!document.getElementById('tw-show-css')) {
      const css = document.createElement('style');
      css.id = 'tw-show-css';
      css.textContent =
        '#tw-show-zoom{position:absolute;top:calc(10px + env(safe-area-inset-top,0px));right:calc(var(--hud-edge,14px) + env(safe-area-inset-right,0px));z-index:8;pointer-events:auto;cursor:pointer;display:inline-flex;align-items:center;gap:7px;box-sizing:border-box;min-height:44px;min-width:44px;padding:0 15px;border-radius:22px;border:1px solid rgba(224,205,168,.52);background:rgba(8,18,28,.68);color:#f0e6d2;font:600 13px/1 "Be Vietnam Pro",system-ui,sans-serif;text-shadow:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);transition:background .18s,transform .12s}' +
        '#tw-show-zoom:active{background:rgba(240,230,210,.24);transform:scale(.96)}' +
        '#tw-show-zoom svg{flex:none}';
      document.head.appendChild(css);
    }
    const b = zoomBtn = document.createElement('button');
    b.id = 'tw-show-zoom';
    b.type = 'button';
    b.hidden = true;
    const stop = (ev) => { ev.stopPropagation(); };
    b.addEventListener('pointerdown', stop);
    b.addEventListener('pointerup', stop);
    b.addEventListener('click', (ev) => { ev.stopPropagation(); toggleZoom(); });
    ui.appendChild(b);

    // Cho phép chụm hai ngón tay hoặc lăn chuột trên màn khoe để phóng/thu mượt giữa 1× và 3×
    const root = document.getElementById('tw-root');
    if (root) {
      const pts = new Map();
      let pinchD0 = 0, pinchZ0 = 3;
      root.addEventListener('pointerdown', (ev) => {
        if (!st.on || ev.target !== TW.canvas) return;
        pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (pts.size === 2) {
          const [a, c] = Array.from(pts.values());
          pinchD0 = Math.hypot(a.x - c.x, a.y - c.y) || 1;
          pinchZ0 = st.targetZoom;
        }
      });
      root.addEventListener('pointermove', (ev) => {
        if (!pts.has(ev.pointerId)) return;
        pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (st.on && pts.size === 2 && pinchD0 > 8) {
          const [a, c] = Array.from(pts.values());
          const d = Math.hypot(a.x - c.x, a.y - c.y);
          setZoom(pinchZ0 * (d / pinchD0));
        }
      });
      const drop = (ev) => { pts.delete(ev.pointerId); if (pts.size < 2) pinchD0 = 0; };
      root.addEventListener('pointerup', drop);
      root.addEventListener('pointercancel', drop);
      root.addEventListener('wheel', (ev) => {
        if (!st.on) return;
        ev.preventDefault();
        setZoom(st.targetZoom * (ev.deltaY < 0 ? 1.16 : 0.86));
      }, { passive: false });
    }
    if (window.CV && CV.i18n && CV.i18n.onChange) CV.i18n.onChange(() => syncZoomBtn());
    syncZoomBtn();
  }

  function setZoom(z) {
    st.targetZoom = TW.clamp(+z || 1, 1, 3);
    syncZoomBtn();
    return st.targetZoom;
  }
  function toggleZoom() {
    return setZoom(st.targetZoom > 1.6 ? 1 : 3);
  }

  function target(w, h) {
    if (fb && fb.w === w && fb.h === h) return fb;
    if (fb) { gl.deleteFramebuffer(fb.ms); gl.deleteFramebuffer(fb.rs); gl.deleteRenderbuffer(fb.c); gl.deleteRenderbuffer(fb.d); gl.deleteTexture(fb.tex); }
    const maxS = TW.isTouch ? 2 : 4;
    const n = Math.min(maxS, gl.getParameter(gl.MAX_SAMPLES) | 0);
    const ms = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const rs = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, rs);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null);
    return (fb = { ms, rs, c, d, tex, w, h });
  }

  function defaultCmFor(id) {
    const f = CV.data.fish && CV.data.fish.find((x) => x.id === id);
    return f && f.lengthCm ? (f.lengthCm[0] + f.lengthCm[1]) * 0.5 : 30;
  }

  // Quy đổi chiều dài thật (cm) sang tỷ lệ bề ngang màn hình:
  // cá cơm (~10-15 cm) ~ 17-20% bề ngang; cá nục/bạc má (~30 cm) ~ 33%; cá vàng (~48 cm) ~ 46%; cá thu/cá bớp lớn (~110-120 cm) ~ 80-84% (vẫn chừa lề thoáng).
  function fracFromCm(cm, isGolden) {
    const L = Math.max(7, cm || 30);
    const base = 0.065 + 0.775 * Math.pow(Math.min(L, 132) / 122, 0.78);
    return Math.min(0.85, base + (isGolden ? 0.04 : 0));
  }

  function fbSize() {
    const cw = TW.canvas.width || 2, ch = TW.canvas.height || 2;
    const maxDim = TW.isTouch ? 1080 : 1360;
    const sc = Math.min(1, maxDim / Math.max(cw, ch));
    return [Math.max(2, Math.round(cw * sc)), Math.max(2, Math.round(ch * sc))];
  }

  let ready = false;
  function ensureReady() {
    if (ready || !gl) return;
    ready = true;
    bodyProg = TW.glx.program(BVS, BFS, 'show-body'); finProg = TW.glx.program(FVS, FFS, 'show-fin');
    bgProg = TW.glx.program(TW.glsl.fsvs, BGFS, 'show-bg'); blitProg = TW.glx.program(TW.glsl.fsvs, BLFS, 'show-blit');
  }

  function init() {
    gl = TW.gl;
    mountZoomControl();
    TW.on('resize', () => { if (fb) { const [w, h] = fbSize(); target(w, h); } });
    // Biên dịch ngầm shader khoe cá sau khi cảnh biển đã mở mượt, tránh dồn việc lúc mới vào trang
    setTimeout(() => { if (gl && !ready && (!TW.game || TW.game.state.state === 'sail')) TW.safe('show.warm', ensureReady); }, 1100);
  }

  function open(id, rarity, lengthCm) {
    ensureReady();
    mountZoomControl();
    const look = CV.data.fishLookFor(id);
    st.cur = cache[id] || (cache[id] = build(look));
    st.lenCm = lengthCm > 0 ? lengthCm : defaultCmFor(id);
    st.sizeFrac = fracFromCm(st.lenCm, !!look.isGolden);
    // Mở màn khoe mặc định phóng 3 lần để thấy rõ từng lớp vảy, mang thở và vây; bấm nút sẽ thu về 1× ngắm trọn thân
    st.zoom = 3; st.targetZoom = 3;
    st.on = true; st.t = 0; st.id = id; st.rarity = rarity || 'common'; st.yaw = 0; st.spin = 0;
    syncZoomBtn();
  }
  function close() { st.on = false; syncZoomBtn(); }
  function drag(dx) { st.spin += dx * 0.012; }

  const R = new Float32Array(9);
  function draw() {
    const dt = TW.state.dt || 0.016;
    if (!zoomBtn && typeof document !== 'undefined') mountZoomControl();
    if (zoomBtn && zoomBtn.hidden === st.on) syncZoomBtn();
    st.k = TW.damp(st.k, st.on ? 1 : 0, st.on ? 5.5 : 9, dt);
    if (st.k < 0.004 || !st.cur) return;
    st.t += dt; st.yaw = TW.damp(st.yaw, st.spin, 6, dt);
    st.zoom = TW.damp(st.zoom, st.targetZoom, 8.5, dt);
    const cw = TW.canvas.width, ch = TW.canvas.height, m = st.cur, look = m.look, golden = look.isGolden ? 1 : 0;
    const rLvl = RLVL[st.rarity] !== undefined ? RLVL[st.rarity] : 0;
    const [w, h] = fbSize();
    const T = target(w, h), ar = cw / ch, portrait = ar < 0.82;
    const cssH = TW.canvas.clientHeight || ch, top = 0.075, bot = 1 - Math.min(0.50, (portrait ? 315 : 295) / cssH) - 0.015;
    const bw = 2.0 * st.sizeFrac;
    const bh = Math.max(0.24, 2 * (bot - top) * 0.86);
    const fit = fitFor(m, ar, portrait, bw, bh, st.sizeFrac);
    const zBlend = TW.saturate((st.zoom - 1) / 2);
    const th = fit.th * (1 - 0.58 * zBlend), cz = Math.cos(th), sz = Math.sin(th), S = fit.S * st.zoom;
    const ent = 1 - Math.pow(1 - Math.min(1, st.t / 0.85), 3), pop = st.k * (0.70 + 0.30 * ent);
    const yaw = st.yaw + 0.32 * Math.sin(st.t * 0.68) + (1 - ent) * 1.35, roll = 0.18 + 0.07 * Math.sin(st.t * 0.95);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(roll), sx = Math.sin(roll);
    const a00 = cy, a01 = 0, a02 = sy, a10 = sx * sy, a11 = cx, a12 = -sx * cy, a20 = -cx * sy, a21 = sx, a22 = cx * cy;
    R[0] = cz * a00 + sz * a10; R[3] = cz * a01 + sz * a11; R[6] = cz * a02 + sz * a12;
    R[1] = -sz * a00 + cz * a10; R[4] = -sz * a01 + cz * a11; R[7] = -sz * a02 + cz * a12;
    R[2] = a20; R[5] = a21; R[8] = a22;
    const swimRate = golden ? 2.35 : st.sizeFrac < 0.25 ? 4.8 : 3.5;
    const swim = st.t * swimRate, amp = (golden ? 0.056 : 0.042) * (0.75 + 0.25 * Math.sin(st.t * 0.6));
    const oy = 1 - (top + bot) - (1 - ent) * 0.42 + 0.014 * Math.sin(st.t * 1.35) + 0.06 * zBlend;
    // Khi cá lớn phóng 3× vượt bề ngang khung, neo nhẹ tâm ngắm về phía đầu-mang-sườn để thấy mắt, mang thở và vảy óng ngay lập tức
    const headBias = m.len * 0.11 * TW.smoothstep(1.65, 2.55, bw * st.zoom) * Math.cos(st.yaw);
    const fcx = fit.cx - headBias;

    gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const common = (p) => { p.use(); gl.uniformMatrix3fv(p.loc('uR'), false, R); p.set4f('uS', S * pop, S * pop * ar, -fcx * S * pop, oy - fit.cy * S * pop * ar); p.set4f('uA', swim, amp, m.len * 0.5, look.body.headRatio); };
    common(bodyProg); setLook(bodyProg, finProg, look, rLvl); bodyProg.use(); m.body.draw();
    common(finProg);
    const fw = look.tail.flowWave || 0.3;
    finProg.set4f('uFw', 0.036 + 0.095 * fw, 0.016 + 0.055 * fw, 0.028 + 0.038 * fw, st.t * (golden ? 2.6 : 4.5));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    m.fins.draw();
    gl.depthMask(true);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.rs);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch);
    gl.disable(gl.DEPTH_TEST);
    const bg = BG[st.rarity] || BG.common, c0 = lin(bg[0]).map((v) => Math.pow(v, 1 / 2.2)), c1 = lin(bg[1]).map((v) => Math.pow(v, 1 / 2.2));
    bgProg.use().set4f('uB', st.k, st.t, rLvl, ar); bgProg.set1f('uSizeK', Math.min(1, st.sizeFrac * (0.65 + 0.35 * st.zoom))); bgProg.set3fv('uC0', c0); bgProg.set3fv('uC1', c1);
    TW.glx.drawFS();
    const cardDim = TW.smoothstep(1.25, 2.6, st.zoom) * TW.smoothstep(0.42, 0.82, st.sizeFrac);
    blitProg.use().setTex('uT', 0, T.tex); blitProg.set2f('uK', Math.min(1, st.k * 1.2), cardDim);
    TW.glx.drawFS();
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
  }

  TW.show = { init, open, close, drag, draw, setZoom, toggleZoom, state: st };
})();
