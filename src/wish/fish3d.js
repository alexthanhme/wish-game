// LÕI (Wish). Màn khoe cá 3D: co giãn tỷ lệ đúng theo chiều dài thật (lengthCm), thân uốn S tự nhiên,
// dáng điêu khắc riêng cho 8 loài mới (cá nóc phồng tròn, cá đuối cánh rộng, cá cờ mũi kiếm, cá ngựa, cá bướm,
// mực ống, bạch tuộc 8 xúc tu, cá đèn lồng phát sáng) và 4 kiểu đột biến (bạch tạng, khổng lồ, ánh kim, dạ quang).
(function () {
  'use strict';
  const TW = window.TW;
  const lin = (hex) => { const h = String(hex || '#000').replace('#', ''), n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16) || 0; return [Math.pow((n >> 16 & 255) / 255, 2.2), Math.pow((n >> 8 & 255) / 255, 2.2), Math.pow((n & 255) / 255, 2.2)]; };

  const FORM_ID = {
    normal: 0, puffer: 1, ray: 2, sailfish: 3, seahorse: 4, butterfly: 5, squid: 6, octopus: 7, angler: 8,
    crab: 9, eel: 10, grouper: 11, scad: 12, swordfish: 13, sunfish: 14, anchovy: 15, mackerel: 16,
    kingfish: 17, cobia: 18, mullet: 19, pomfret: 20, goatfish: 21, snapper: 22, goldfish: 23, leviathan: 24
  };
  const MUT_ID = { albino: 1, giant: 2, iridescent: 3, rainbow: 3, glow: 4 };
  const MUT_LABEL = {
    albino:     ['✦ Bạch tạng ánh ngọc · x3 xu', '✦ Pearl Albino · 3×'],
    giant:      ['✦ Khổng lồ · x3 xu',           '✦ Giant · 3×'],
    iridescent: ['✦ Ánh kim bảy màu · x3 xu',    '✦ Iridescent · 3×'],
    glow:       ['✦ Dạ quang · x3 xu',           '✦ Bioluminescent · 3×'],
  };

  const BEND = `
uniform vec4 uA;      // x: pha bơi, y: biên độ uốn, z: tâm x, w: tỷ lệ đầu (nắp mang)
uniform vec4 uForm;   // x: formId (0..12), y: inflate (0..1 cho cá nóc), z: mutantId (0..4), w: time
float bendZ(float x, out float sl, out float tw){
  float fid = uForm.x;
  if (abs(fid - 4.0) < 0.5) { sl = 0.0; tw = 0.0; return 0.015*sin(x*3.0 - uA.x*0.7); }
  if (abs(fid - 2.0) < 0.5) { sl = 0.0; tw = 0.0; return 0.03*smoothstep(0.7, 1.5, x)*sin(x*5.0 - uA.x); }
  if (abs(fid - 9.0) < 0.5) { sl = 0.0; tw = 0.0; return 0.0; }
  if (abs(fid - 10.0) < 0.5) {
    float env = smoothstep(0.05, 0.30, x);
    float ph = x*6.0 - uA.x*1.12;
    sl = uA.y*1.45*env*6.0*cos(ph);
    tw = uA.y*0.55*env*sin(ph - 0.5);
    return uA.y*1.45*env*sin(ph);
  }
  float tail = smoothstep(0.08, 1.18, x);
  float head = -0.14*(1.0 - smoothstep(0.0, 0.28, x));
  float ph = x*4.85 - uA.x;
  float env = head + tail*tail*1.12;
  float dampK = abs(fid - 1.0) < 0.5 ? (1.0 - 0.55*uForm.y) : abs(fid - 14.0) < 0.5 ? 0.32 : 1.0;
  sl = uA.y*dampK*env*4.85*cos(ph);
  tw = uA.y*dampK*tail*1.35*sin(ph - 0.6);
  return uA.y*dampK*env*sin(ph);
}
uniform mat3 uR; uniform vec4 uS;
vec4 place(vec3 p, out vec3 P){ p.x -= uA.z; P = uR*p; return vec4(P.xy*uS.xy + uS.zw, -P.z*0.45, 1.0); }`;

  const BVS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec4 aUV;
out vec4 vUV; out vec3 vN; out vec3 vP;` + BEND + `
void main(){
  vec3 p = aPos, n = aNrm; float sl, tw;
  float fid = uForm.x;
  // Cá nóc phồng tròn căng như quả bóng khi khoe cá
  if (abs(fid - 1.0) < 0.5 && uForm.y > 0.001) {
    // v6: phồng đều như quả bóng (giữ dáng elip tròn), cuống đuôi không phồng
    float belly = 1.0 - smoothstep(0.66, 0.90, p.x);
    float puff = 1.0 + 0.30*uForm.y*belly;
    p.y *= puff; p.z *= puff;
    p.y -= 0.015*uForm.y*belly;
  }
  // Cá đuối: đôi cánh dẹt lượn sóng mềm hai bên
  if (abs(fid - 2.0) < 0.5) {
    float w = abs(p.z);
    p.y += sin(p.x*5.2 - uA.x*1.15)*w*0.28;
  }
  // Mực ống & bạch tuộc: xúc tu uốn lượn mềm mại
  if (fid > 5.5 && fid < 7.5) {
    float cut = fid < 6.5 ? 0.72 : 0.42;
    float arm = smoothstep(cut, cut + 0.35, p.x);
    if (arm > 0.001) {
      float ph = p.x*6.5 - uA.x*1.25 + aUV.w*6.283;
      p.y += sin(ph)*0.055*arm*arm;
      p.z += cos(ph*0.85 + 1.1)*0.048*arm*arm;
    }
  }
  // Cua biển: càng và chân khẽ cử động nhẹ, mai giữ vững
  if (abs(fid - 9.0) < 0.5 && aUV.w > 0.1) {
    float ph = uA.x*0.85 + aUV.w*6.283;
    p.y += sin(ph)*0.011*smoothstep(0.1, 0.25, aUV.w);
  }
  float bz = bendZ(p.x, sl, tw);
  // Nắp mang khẽ phập phồng nhịp thở (chỉ loài cá mang thường)
  if ((fid < 5.5 && abs(fid - 4.0) > 0.5) || (fid > 10.5 && abs(fid - 14.0) > 0.5)) {
    float gill = exp(-pow((aUV.x - uA.w)/0.028, 2.0))*smoothstep(0.22, 0.45, aUV.y)*smoothstep(0.85, 0.62, aUV.y);
    float breath = 0.0085*(0.5 + 0.5*sin(uA.x*0.68))*gill;
    p.z += sign(p.z + 1e-5)*breath;
  }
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
uniform vec4 uForm;   // x: formId, y: inflate, z: mutantId (0..4), w: time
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
  float fid = uForm.x, mut = uForm.z;
  float vm = mix(v, vUV.z, smoothstep(0.5, 0.92, u));
  float tg = 1.0 - mix(v, vUV.z, 0.55);
  float head = smoothstep(uBody.y - 0.03, uBody.y + 0.05, u);
  // Vảy cá xếp so le 2 lớp lợp ngói, nhỏ dần về đuôi & mép lưng/bụng (không kẻ ô lưới)
  float tailShrink = 1.0 + 0.95*smoothstep(0.35, 0.98, u) + 0.30*pow(abs(vm - 0.52)*2.0, 2.0);
  vec2 sp = vec2((u + 0.42*u*u)/uBody.z, ((vm - 0.5)/asp*0.88)*tailShrink/uBody.z);
  sp.y += 0.14*sin(4.5*u + vm*1.8);
  vec2 gA = fract(sp) - 0.5, idA = floor(sp);
  vec2 gB = fract(sp + 0.5) - 0.5, idB = floor(sp + 0.5) + 137.0;
  float dA = length(vec2((gA.x + 0.12)*1.12, gA.y*1.28));
  float dB = length(vec2((gB.x + 0.12)*1.12, gB.y*1.28));
  float useA = step(dA, dB);
  vec2 cc = mix(gB, gA, useA), sid = mix(idB, idA, useA);
  float dS = mix(dB, dA, useA);
  float r1 = h21(sid), r2 = h21(sid + 9.7);
  float edge = smoothstep(0.55, 0.45, dS)*smoothstep(0.28, 0.46, dS);
  float dome = smoothstep(0.54, 0.10, dS);
  float rel = uBody.w*head*smoothstep(0.02, 0.18, vUV.z)*smoothstep(0.995, 0.85, u)*clamp(1.0 - 1.25*fwidth(sp.x), 0.0, 1.0);
  if (abs(fid - 2.0) < 0.5 || abs(fid - 6.0) < 0.5 || abs(fid - 9.0) < 0.5 || abs(fid - 10.0) < 0.5 || abs(fid - 14.0) < 0.5) rel = 0.0;
  rel *= smoothstep(0.08, 0.38, vm);
  float jit = rel*wild;
  float tgn = tg + ((vn(vec2(u*11.0, vm*5.0)) - 0.5)*0.06 + (r1 - 0.5)*0.05*rel)*wild;
  vec3 alb = uG[0];
  for (int i = 1; i < 5; i++) alb = mix(alb, uG[i], smoothstep(uGs[i-1], uGs[i], tgn));
  float metal = 0.0;
  float wob = (vn(vec2(u*8.0, 3.7)) - 0.5)*0.02*wild + (r2 - 0.5)*0.022*jit;
  for (int i = 0; i < 4; i++) {
    float wave = uStripeC[i].w;
    float bending = wave*(.66*sin(u*7.0 + float(i)*.76) + .34*sin(u*19.0 - float(i)*.41));
    float w = uStripe[i].y*0.5, m = smoothstep(w*mix(1.0, 1.15, wild), w*mix(0.45, 0.25, wild), abs(vm + wob + bending - uStripe[i].x))*uStripe[i].z*smoothstep(0.05, 0.16, u);
    if (wave > 0.0) m *= smoothstep(.17,.32,u)*smoothstep(.97,.75,u);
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
    } else if (uSpots.w < -1.5) {
      // Chấm tròn phủ khắp thân & đầu không nhấp nháy (cá mú, sắc tố mực ống)
      vec2 g = vec2(u, vm/asp)/(uSpots.y*2.45);
      vec2 id = floor(g), f = fract(g);
      vec2 j = 0.5 + (vec2(h21(id), h21(id + 17.3)) - 0.5)*0.52;
      float tw = h21(id + 5.1);
      float rad = mix(0.20, 0.34, h21(id + 23.7));
      float d = length(f - j);
      float mask = smoothstep(0.03, 0.09, u)*smoothstep(0.99, 0.90, u)*smoothstep(0.08, 0.24, vm);
      if (abs(fid - 6.0) < 0.5) mask *= (0.35 + 0.65*smoothstep(0.25, 0.72, vm))*step(u, 0.88);
      float m = smoothstep(rad, rad*0.45, d)*step(0.28, tw)*uSpots.z*mask;
      alb = mix(alb, uSpotsC, m);
    } else {
      vec2 g = (fid > 1.5 && fid < 2.5) ? vec2(u, vUV.w*1.65)/(uSpots.y*2.8) : vec2(u, vm/asp)/(uSpots.y*2.6);
      vec2 id = floor(g);
      float tw = h21(id), on = step(0.68, tw);
      float d = length(fract(g) - 0.5), pulse = 0.65 + 0.35*sin(uMisc.x*2.6 + tw*40.0);
      float m = smoothstep(0.36, 0.08, d)*on*uSpots.z*pulse*smoothstep(0.14, 0.28, u)*smoothstep(0.98, 0.80, u);
      alb = mix(alb, uSpotsC, m); metal += m;
    }
  }
  for (int i = 0; i < 2; i++) {
    if (uPatchP[i].y <= 0.0) continue;
    vec2 q = (vec2(u, vm) - uPatch[i].xy)/uPatch[i].zw;
    float d = length(q) + (vn(vec2(u*13.0, vm*7.0) + float(i)*7.3) - 0.5)*0.40, sf = uPatchP[i].x;
    alb = mix(alb, uPatchC[i].rgb, (1.0 - smoothstep(1.0 - sf, 1.0 + sf*0.4, d))*uPatchP[i].y);
  }
  if (uCheek.z > 0.0) { float m = 1.0 - smoothstep(0.5, 1.0, length((vec2(u, v) - uCheek.xy)/uCheek.zw)); alb = mix(alb, uCheekC, m*0.82); metal += m; }
  if (uGill.w > 0.0) alb = mix(alb, uGillC, smoothstep(uGill.z, uGill.z*0.55, length(vec2(u - uGill.x, (v - uGill.y)/asp)))*uGill.w);
  alb *= 1.0 + wild*((vn(vec2(u*24.0, vm*11.0)) - 0.5)*0.22 + (r1 - 0.5)*0.25*rel);
  alb *= 1.0 - 0.28*wild*step(0.86, h21(floor(vec2(u, vm/asp)*190.0)))*smoothstep(0.55, 0.8, vm);
  if (fid < 5.5 || (fid > 10.5 && abs(fid - 14.0) > 0.5)) {
    alb *= 1.0 - 0.22*wild*head*smoothstep(0.008, 0.002, abs(vm - 0.585 + 0.05*smoothstep(0.2, 0.6, u)))*(0.55 + 0.45*step(0.4, fract(sp.x)));
  }
  // Cá bớp (18): khe miệng rộng ở mõm tù + rãnh nắp mang cong
  if (abs(fid - 18.0) < 0.5) {
    float mouth = smoothstep(0.016, 0.004, abs(vm - 0.44 + 0.25*u))*smoothstep(0.075, 0.045, u);
    float opc = abs(u - 0.175 + 0.05*pow(abs(vm - 0.5)*2.0, 2.0));
    float gillC = smoothstep(0.010, 0.002, opc)*smoothstep(0.14, 0.30, vm)*smoothstep(0.86, 0.70, vm);
    alb *= 1.0 - 0.62*mouth - 0.38*gillC;
    alb *= 1.0 + 0.10*smoothstep(0.03, 0.0, opc - 0.012)*step(u, 0.175)*smoothstep(0.30, 0.6, vm);
  }
  // Cá mặt trăng (14): da sần loang tự nhiên kiểu Mola mola
  if (abs(fid - 14.0) < 0.5) {
    float mot = vn(vec2(u*14.0, vm*12.0));
    float peb = vn(vec2(u*62.0, vm*56.0));
    alb *= 0.86 + 0.24*mot + (peb - 0.5)*0.10;
  }
  // Cá nục (12): hàng vảy cứng (scute) xếp hình chữ V dọc đường bên phần đuôi
  if (abs(fid - 12.0) < 0.5) {
    float scZone = smoothstep(0.55, 0.63, u)*smoothstep(0.99, 0.94, u);
    float scBand = smoothstep(0.075, 0.015, abs(vm - 0.50));
    float chev = fract(u*36.0 - abs(vm - 0.50)*18.0);
    float ridge = smoothstep(0.18, 0.48, chev)*smoothstep(0.84, 0.54, chev);
    float groove = smoothstep(0.18, 0.02, chev);
    alb = mix(alb, vec3(0.92, 0.89, 0.72), scZone*scBand*ridge*0.56);
    alb *= 1.0 - scZone*scBand*groove*0.44;
    metal += scZone*scBand*ridge*0.65;
  }
  if (abs(fid - 2.0) < .5) {
    float width = sin(3.14159*clamp(u,0.,1.));
    vec2 pos = vec2(u*8.9, cos(vUV.w*6.283)*width*5.0);
    pos.x += .5*mod(floor(pos.y),2.0);
    float dots = 1.0 - smoothstep(.11,.23,length(fract(pos) - .5));
    alb = mix(alb, vec3(.115,.251,.270), dots*.63*smoothstep(.02,.32,vm));
  }
  // Cua biển (9): màu mai & càng xanh rêu nâu sần tự nhiên, ngấn khớp đốt rõ, không bóng như gốm
  if (abs(fid - 9.0) < 0.5) {
    float mot = vn(vec2(u*16.0, vUV.z*12.0));
    float grit = vn(vec2(u*54.0, vUV.z*46.0))*0.6 + vn(vec2(u*115.0, vUV.z*98.0))*0.4;
    if (vUV.w > 0.12) {
      float topK = smoothstep(-0.35, 0.45, normalize(vN).y);
      alb = mix(uG[3]*0.82, mix(uG[0], uG[1], 0.55), topK);
      // Ngấn khớp đốt chân & càng
      float joint = smoothstep(0.90, 0.99, sin(u*24.0 + vUV.w*4.0));
      alb *= 1.0 - 0.42*joint;
      if (vUV.w < 0.40) {
        alb = mix(alb, vec3(0.46, 0.21, 0.07), smoothstep(0.52, 0.94, u)*0.68);
        alb = mix(alb, vec3(0.76, 0.62, 0.40), smoothstep(0.86, 1.0, u)*0.45);
      } else if (vUV.w > 0.75) {
        alb = mix(alb, vec3(0.42, 0.44, 0.22), smoothstep(0.50, 0.92, u)*0.55);
      }
    } else {
      // Rãnh chữ H & viền gờ mai cua bùn
      float hg = exp(-pow((u - 0.52)/0.04, 2.0))*smoothstep(0.75, 0.45, abs(vUV.z - 0.5)*2.0);
      float gran = smoothstep(0.62, 0.86, grit);
      alb *= (1.0 - 0.30*hg) * (0.90 + 0.20*gran);
    }
    alb *= 0.82 + 0.28*mot + (grit - 0.5)*0.14;
  }

  if (abs(fid - 4.0) < .5 && u > .38) {
    float rib = (1.0 - smoothstep(.02,.25,abs(fract(u*22.0 + vm*.17) - .4)));
    alb *= .83 + .37*rib;
  }
  if (abs(fid - 7.0) < .5 && u > .51) {
    float row = step(.52, vm);
    vec2 q = vec2(fract((u - .51)*13.0 + row*.5) - .5, (vm - mix(.39,.64,row))*3.1);
    float d = length(q), ring = (1.0 - smoothstep(.29,.38,d))*smoothstep(.12,.22,d);
    alb *= 1.0 - .45*(1.0 - smoothstep(.12,.22,d));
    alb = mix(alb, uG[3]*1.40, ring*.87*(1.0 - smoothstep(.89,1.,u)));
  }
  if (abs(fid - 8.0) < .5) {
    alb *= .83 + .25*vn(vec2(u*32.,vm*48.));
  }
  float dark = edge*smoothstep(-0.08, 0.30, cc.x);
  float crescent = smoothstep(0.47, 0.32, dS)*smoothstep(-0.18, 0.26, cc.x);
  alb *= (1.0 - rel*0.58*dark)*(1.0 + rel*0.24*dome);
  alb = mix(alb, mix(alb*1.35, uRim, 0.55), crescent*rel*mix(0.38, 0.28, wild));
  if ((fid < 5.5 && abs(fid - 4.0) > 0.5) || fid > 10.5) {
    if (abs(fid - 14.0) < 0.5) {
      // Cá mặt trăng: miệng nhỏ tròn chu ra trước + lỗ mang nhỏ tròn
      alb *= 1.0 - 0.62*smoothstep(0.014, 0.0, length(vec2(u - 0.022, (v - 0.48)*0.65)));
    } else {
      float gl = uBody.y - 0.07*(v - 0.5)*(v - 0.5)*4.0;
      alb *= 1.0 - 0.36*smoothstep(0.014, 0.0, abs(u - gl))*smoothstep(0.15, 0.3, v)*smoothstep(0.92, 0.75, v);
      alb *= 1.0 + 0.20*smoothstep(0.03, 0.0, gl - u)*step(u, gl);
      if (abs(fid - 11.0) < 0.5) {
        // Cá mú: miệng rộng xiên xuống tới dưới mắt + rãnh hàm dưới nhô
        alb *= 1.0 - 0.68*smoothstep(0.011, 0.0, abs(v - (0.47 - u*0.82)))*step(u, 0.165);
        alb *= 1.0 - 0.28*smoothstep(0.012, 0.0, abs(v - (0.37 - u*0.45)))*step(u, 0.11);
      } else if (abs(fid - 15.0) < 0.5) {
        // Cá cơm: miệng dưới xẻ dài quá mắt đặc trưng họ cá cơm
        alb *= 1.0 - 0.62*smoothstep(0.009, 0.0, abs(v - (0.38 - u*0.20)))*step(0.02, u)*step(u, 0.165);
      } else if (abs(fid - 17.0) < 0.5 || abs(fid - 24.0) < 0.5) {
        // Cá thu & Hắc Ngư: miệng săn mồi dài sắc
        alb *= 1.0 - 0.64*smoothstep(0.009, 0.0, abs(v - (0.45 - u*0.24)))*step(u, 0.145);
      } else {
        alb *= 1.0 - 0.55*smoothstep(0.006, 0.0, abs(v - 0.44 - u*0.35))*step(u, 0.07);
      }
      float pg = gl - 0.085;
      alb *= 1.0 - 0.16*wild*smoothstep(0.01, 0.0, abs(u - pg))*smoothstep(0.2, 0.34, v)*smoothstep(0.7, 0.56, v);
    }
  }
  if (abs(fid - 10.0) < 0.5) {
    // Lươn biển: đường miệng dài gọn & khe mang nhỏ
    alb *= 1.0 - 0.62*smoothstep(0.010, 0.0, abs(v - (0.46 - u*0.35)))*step(u, 0.085);
    alb *= 1.0 - 0.42*smoothstep(0.010, 0.0, abs(u - 0.155))*smoothstep(0.28, 0.44, v)*smoothstep(0.68, 0.54, v);
  }
  // Đột biến 1: Bạch tạng ánh ngọc trai (albino) — thân trắng ngà ngọc trai thuần khiết
  if (mut > 0.5 && mut < 1.5) {
    float l0 = dot(alb, vec3(0.3, 0.59, 0.11));
    alb = mix(vec3(0.72, 0.70, 0.76), vec3(0.98, 0.95, 0.99), smoothstep(0.05, 0.85, l0));
  }
  // Đột biến 4: Dạ quang (glow) — nền chàm sâu để làm nổi bật gân phát sáng lân tinh
  if (mut > 3.5) {
    alb = mix(alb*0.32, vec3(0.03, 0.09, 0.22), 0.58);
  }

  vec3 N0 = normalize(vN);
  vec3 crabBump = abs(fid - 9.0) < 0.5
    ? vec3(vn(vec2(u*70.0, vUV.z*60.0)) - 0.5, vn(vec2(u*70.0 + 9.1, vUV.z*60.0 + 4.3)) - 0.5, 0.0)*0.21
    : abs(fid - 14.0) < 0.5
    ? vec3(vn(vec2(u*64.0, vm*54.0)) - 0.5, vn(vec2(u*64.0 + 7.1, vm*54.0 + 3.3)) - 0.5, 0.0)*0.26
    : vec3(0.0);
  float scaleDetail = 1.0 - smoothstep(.016, .085, fwidth(u) + fwidth(vm));
  vec3 N = normalize(N0 + crabBump + vec3(cc.x, cc.y, 0.0)*rel*0.95*dome*scaleDetail + vec3(r1 - 0.5, r2 - 0.5, 0.0)*0.32*jit);
  vec3 L = normalize(vec3(-0.32, 0.82, 0.54)), V = vec3(0.0, 0.0, 1.0), Hh = normalize(L + V);
  float ndl = dot(N, L), dif = max(ndl*0.64 + 0.36, 0.0); dif *= dif;
  float ndh = max(dot(N, Hh), 0.0), ndv = max(N.z, 0.0), fr = pow(1.0 - ndv, uIri.y);
  // Giữ độ bão hòa màu thật của từng loài: lưng đậm giàu sắc tố, bụng bạc sáng gọn
  if (mut < 0.5) {
    float luma = dot(alb, vec3(0.299, 0.587, 0.114));
    alb = mix(vec3(luma), alb, mix(1.18, 1.28, wild));
    float dorsalRich = smoothstep(0.58, 0.94, vm);
    alb *= mix(1.0, 0.80, dorsalRich*0.55*wild); // lưng đậm hơn nhưng giữ sắc riêng của loài, không phủ xám xanh
    float bellySilv = (1.0 - smoothstep(0.06, 0.34, vm))*wild;
    alb = mix(alb, mix(alb*0.62 + vec3(0.30, 0.31, 0.32)*(0.4 + 0.6*luma), vec3(0.80, 0.82, 0.83), 0.30), bellySilv*0.42);
  }
  vec3 amb = mix(vec3(0.14, 0.22, 0.32), vec3(0.44, 0.52, 0.60), N.y*0.5 + 0.5);
  vec3 c = alb*(amb + dif*vec3(1.16, 1.10, 1.00));
  float lum = dot(alb, vec3(0.3, 0.6, 0.1));
  metal = clamp(metal + smoothstep(0.34, 0.88, lum)*0.42, 0.0, 1.0)*uIri.x;
  vec3 Rv = reflect(-V, N);
  float sky = smoothstep(-0.35, 0.9, Rv.y);
  c += metal*alb*mix(0.02, 0.82, sky*sky)*(1.0 - 0.58*wild);
  c = mix(c, alb*(0.46 + envc(Rv, L)*1.18), metal*0.24*wild*smoothstep(0.10, 0.45, lum));
  vec3 iri = mix(uIriA, uIriB, 0.5 + 0.5*sin(u*5.2 + vm*3.5 + ndv*6.4));
  c += iri*uIri.x*(fr*0.44 + pow(ndh, 8.0)*0.28)*(0.35 + 0.65*head);
  vec3 hue = mix(uIriA, uIriB, 0.5 + 0.5*sin(6.283*(r1 + ndv*1.5 + u*0.85)));
  c += hue*uIri.x*(jit + 0.35*uMisc.y)*(pow(ndh, 20.0)*1.15 + pow(max(dot(N, normalize(vec3(0.5, 0.28, 0.82))), 0.0), 26.0)*0.48)*(0.35 + 0.65*lum + 0.45*r2);
  float sh = mix(175.0, 32.0, uIri.w);
  float flank = smoothstep(-0.22, 0.45, Rv.y)*(1.0 - smoothstep(0.62, 0.98, Rv.y));
  c += mix(alb*0.26 + vec3(0.05, 0.10, 0.12), iri*0.22, 0.32)*flank*metal*(0.40 + 0.60*ndv);
  c += (pow(ndh, sh)*1.55 + pow(ndh, 16.0)*0.16)*uIri.z*(1.0 + 0.65*crescent*rel);
  float F = 0.04 + 0.96*pow(1.0 - max(N0.z, 0.0), 3.6);
  c += envc(reflect(-V, normalize(mix(N0, N, 0.35))), L)*F*uIri.z*0.17*wild;
  // Viền sáng tách thân cá sắc nét khỏi nền biển sâu
  float rimSep = pow(1.0 - ndv, 2.45);
  vec3 rimKey = mix(vec3(0.32, 0.72, 0.86), vec3(0.92, 0.94, 0.88), smoothstep(-0.15, 0.75, N.y));
  c += mix(rimKey, uRim + vec3(0.18), 0.30)*rimSep*(0.36 + 0.34*smoothstep(-0.3, 0.8, N.y));
  // Ánh viền riêng cho cá hiếm & cá vàng
  c += vec3(0.45, 0.62, 1.0)*rareK*(1.0 - uMisc.y)*pow(1.0 - ndv, 2.6)*0.55;
  c += vec3(1.0, 0.82, 0.36)*uMisc.y*pow(1.0 - ndv, 2.3)*0.68;
  c += alb*vec3(0.75, 0.95, 1.0)*uMisc.z*wild*(0.25 + 0.9*pow(1.0 - ndv, 1.5));
  c += alb*uMisc.y*0.24;

  // Ánh sáng tự phát cho cá đèn lồng (đốm xanh lân tinh dọc thân + phản chiếu từ đèn trước trán)
  if (abs(fid - 8.0) < 0.5) {
    float lampGlow = exp(-pow(u*3.2, 2.0))*(0.55 + 0.45*sin(uMisc.x*3.4));
    c += vec3(0.10, 0.92, 1.0)*lampGlow*0.72;
    c += vec3(0.08, 0.88, 1.0)*pow(1.0 - ndv, 2.5)*0.45;
  }

  // ---- 4 KIỂU ĐỘT BIẾN TRÊN THÂN CÁ (dùng shader sẵn có) ----
  if (mut > 0.5 && mut < 1.5) {
    // 1. Bạch tạng ánh ngọc trai: lớp xà cừ hồng-lam dịu óng ánh
    vec3 pearl = mix(vec3(1.0, 0.82, 0.94), vec3(0.74, 0.96, 1.0), 0.5 + 0.5*sin(u*6.0 + ndv*5.0 + uMisc.x));
    c += pearl*(pow(1.0 - ndv, 2.0)*0.78 + pow(ndh, 16.0)*0.55);
  } else if (mut > 1.5 && mut < 2.5) {
    // 2. Khổng lồ: ánh đồng-vàng quyền uy dọc sống lưng & viền
    c *= vec3(1.06, 1.02, 0.94);
    c += vec3(1.0, 0.72, 0.24)*pow(1.0 - ndv, 2.2)*0.72;
  } else if (mut > 2.5 && mut < 3.5) {
    // 3. Ánh kim bảy màu: cầu vồng kim loại đa sắc chạy theo góc nhìn & vảy
    vec3 pr = 0.5 + 0.5*cos(6.283*(u*1.75 + vm*1.05 + ndv*2.1 - uMisc.x*0.42 + vec3(0.0, 0.33, 0.67)));
    c = mix(c, c*0.65 + pr*1.05, 0.48 + 0.35*pow(1.0 - ndv, 1.6));
    c += pr*(pow(ndh, 12.0)*0.85 + pow(1.0 - ndv, 2.4)*0.85);
  } else if (mut > 3.5) {
    // 4. Dạ quang: mạch gân & viền vảy phát sáng xanh ngọc-lục neon rực trong đêm
    float pulse = 0.75 + 0.25*sin(uMisc.x*3.2 + u*8.0);
    float veins = smoothstep(0.54, 0.86, vn(vec2(u*18.0, vm*9.0 + uMisc.x*0.25)));
    vec3 neon = mix(vec3(0.04, 0.95, 1.0), vec3(0.28, 1.0, 0.62), 0.5 + 0.5*sin(u*9.0 + vm*6.0));
    c += neon*(pow(1.0 - ndv, 1.75)*1.25 + (veins*0.72 + crescent*0.95)*pulse);
  }

  if(rel > 0.0 && mut < 0.5){
    // Ánh xà cừ tinh tế bám trên từng vòm vảy, không làm xám đục thân cá
    float arc = crescent*(0.65 + 0.35*r1);
    vec3 pearl = mix(uIriA, uIriB, 0.5 + 0.5*sin(5.0*u + 7.5*vm + 3.0*ndv));
    c += pearl*arc*rel*(0.24 + 0.56*ndv)*scaleDetail*0.52;
  }
  float eyeVScale = abs(fid - 2.0) < 0.5 ? 2.1 : abs(fid - 4.0) < 0.5 ? 0.28 : abs(fid - 10.0) < 0.5 ? 0.14 : (1.0/asp);
  vec2 ep = vec2(u - uEye.x, (v - uEye.y)*eyeVScale)/max(uEye.z, 0.0001);
  float de = (abs(fid - 6.0) < 0.5 || abs(fid - 9.0) < 0.5) ? 9.0 : length(ep);
  if (de < 1.14) {
    vec3 eA = (mut > 0.5 && mut < 1.5) ? vec3(0.95, 0.34, 0.48) : (mut > 3.5 ? vec3(0.18, 1.0, 0.92) : uEyeA);
    vec3 eB = (mut > 0.5 && mut < 1.5) ? vec3(0.68, 0.14, 0.28) : uEyeB;
    float irisAng = atan(ep.y, ep.x);
    float fibers = 0.86 + 0.14*sin(irisAng*22.0 + de*9.0);
    // Mống mắt có vân tia, đồng tử đen sâu, giác mạc kính cong bắt sáng sắc
    vec3 e = mix(eA, eB, smoothstep(0.46, 0.96, de))*fibers*(0.62 + 0.65*dif);
    e = mix(e, vec3(0.003, 0.005, 0.009), smoothstep(0.54, 0.44, de));
    e += mix(eA, vec3(0.55, 0.85, 0.95), 0.35)*0.26*exp(-pow((de - 0.68)/0.16, 2.0))*smoothstep(-0.3, 0.6, -ep.y);
    e *= 1.0 - 0.78*smoothstep(0.88, 1.04, de);
    float cornea = pow(clamp(de, 0.0, 1.0), 3.0)*0.34;
    float cobE = abs(fid - 18.0) < 0.5 ? 1.0 : 0.0;
    e += mix(vec3(0.55, 0.80, 0.92), eA*0.55, cobE)*cornea*(1.0 - 0.5*cobE);
    vec2 hp = ep - vec2(-0.28, 0.30);
    float specMain = 1.0 - smoothstep(0.08, 0.22, length(hp));
    float specSharp = 1.0 - smoothstep(0.02, 0.09, length(hp - vec2(-0.04, 0.04)));
    float specBounce = 1.0 - smoothstep(0.03, 0.11, length(ep - vec2(0.28, -0.30)));
    e += vec3(1.0, 0.98, 0.94)*(specMain*mix(1.1, 0.30, cobE) + specSharp*2.2)*(0.45 + 0.55*uEye.w) + vec3(0.52, 0.78, 0.92)*specBounce*0.65*(1.0 - 0.8*cobE);
    c = mix(c, e, smoothstep(1.14, 0.98 - 0.08*cobE, de));
  }
  if (abs(fid - 18.0) < 0.5 && de < 1.6) {
    // Mí mắt mềm: vành da hơi sẫm ôm quanh mắt thay cho viền cứng
    c *= 1.0 - 0.30*exp(-pow((de - 1.16)/0.14, 2.0)) + 0.06*exp(-pow((de - 1.42)/0.12, 2.0));
  }
  // The deep-sea models with fine scales use a subdued rim on the skin.
  c *= mix(1.0,.63,float(uBody.z < .014)*wild*rimSep*(1.0 - step(.5,mut)));
  c = c/(1.0 + 0.26*max(c.r, max(c.g, c.b)));
  o = vec4(pow(max(c, 0.0), vec3(1.0/2.2)), 1.0);
}`;

  const FVS = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNs; layout(location=2) in vec3 aF;
uniform vec4 uFw;   // biên độ phất: đuôi, vây lưng/hậu môn, vây ngực, thời gian
out vec3 vF; out vec3 vP; out vec3 vN;` + BEND + `
void main(){
  vec3 p = aPos; float sl, tw;
  float fid = uForm.x;
  // Gai cá nóc bật phồng theo thân bóng
  if (fid > 0.5 && fid < 1.5 && aF.z > 5.5 && uForm.y > 0.001) {
    // v6: phồng đều như quả bóng (giữ dáng elip tròn), cuống đuôi không phồng
    float belly = 1.0 - smoothstep(0.66, 0.90, p.x);
    float puff = 1.0 + 0.30*uForm.y*belly;
    p.y *= puff; p.z *= puff;
    p.y -= 0.015*uForm.y*belly;
  }
  // Bóng đèn của cá đèn lồng nhấp nhô nhẹ theo nhịp câu mồi
  if (abs(fid - 8.0) < 0.5 && aF.z > 4.5 && aF.z < 5.5) {
    float sw = smoothstep(0.16, -0.25, p.x);
    p.y += sin(uFw.w*1.4)*0.028*sw;
    p.z += cos(uFw.w*1.1)*0.024*sw;
  }
  float bz = bendZ(p.x, sl, tw);
  float ct = cos(tw), stw = sin(tw);
  vec2 yz = vec2(p.y*ct - p.z*stw, p.y*stw + p.z*ct);
  p.y = yz.x; p.z = yz.y + bz;
  float sg = sign(aPos.z + 0.0001*step(aF.z, 2.5));
  float amp = aF.z < 1.5 ? uFw.x : aF.z < 2.5 ? uFw.y : aF.z < 3.5 ? uFw.z : 0.0;
  float ph = aF.x*5.2 + aF.y*3.6 - uFw.w;
  if (aF.z > 2.5 && aF.z < 3.5) {
    float scull = sin(uFw.w*0.85 + sg*0.9 + aF.x*2.2);
    p.z += amp*1.45*aF.y*(0.35 + 0.65*aF.y)*scull*sg;
    p.y += amp*0.55*aF.y*cos(uFw.w*0.85 + sg*0.9);
  } else if (aF.z < 3.5) {
    p.z += amp*aF.y*aF.y*sin(ph)*sg;
  }
  vN = uR*normalize(vec3(-sl - amp*aF.y*5.0*cos(ph)*sg, amp*aF.y*3.0*cos(ph)*sg, 1.0));
  if (aF.z > 4.5) {
    vec3 n = aNs;
    vec2 nyz = vec2(n.y*ct - n.z*stw, n.y*stw + n.z*ct);
    vN = uR*normalize(vec3(n.x - sl*nyz.y, nyz.x, nyz.y + sl*n.x) + 1e-5);
  }
  vF = aF; gl_Position = place(p, vP);
}`;

  const FFS = `
in vec3 vF; in vec3 vP; in vec3 vN; out vec4 o;
uniform vec3 uFb, uFt, uFr, uFray, uFp, uSpDorsal, uSpLat, uSpBelly; uniform vec4 uFo; uniform float uSoftFin;
uniform vec4 uForm;   // x: formId, y: inflate, z: mutantId, w: time
void main(){
  float s = vF.x, t = vF.y, wild = 1.0 - uFo.w, mut = uForm.z;
  if (vF.z >= 7.5) {
    vec3 N = normalize(cross(dFdx(vP), dFdy(vP)));
    N *= N.z < 0.0 ? -1.0 : 1.0;
    float light = .48 + .52*max(dot(N, normalize(vec3(-.35,.78,.68))), 0.0);
    float shine = pow(max(dot(N, normalize(vec3(-.30,.36,.90))), 0.0), 22.0);
    if (vF.z > 18.5) {
      vec3 jaw = mix(vec3(.057,.067,.095), vec3(.19,.22,.29), light);
      o = vec4(jaw + vec3(.08,.12,.17)*shine, 1.0);
    } else if (vF.z > 17.5) {
      float rim = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.8);
      float a = .045 + rim*.45 + shine*.19;
      o = vec4(mix(vec3(.24,.54,.49),vec3(.83,1.,.93),max(rim*.68,shine))*a,a);
    } else if (vF.z > 16.5) {
      float glow = .22 + .41*light;
      o = vec4(vec3(.075,.78,.21)*glow + vec3(.24,.34,.10)*shine,1.0);
    } else if (vF.z < 8.5) {
      o = vec4(vec3(.27,.77,.29)*light + shine*.28, 1.0);
    } else if (vF.z < 9.5) {
      o = vec4(vec3(.87,.76,.59)*light, 1.0);
    } else if (vF.z < 10.5) {
      o = vec4(.037,.027,.039,1.0);
    } else if (vF.z < 11.5) {
      float rim = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.8);
      float a = .09 + rim*.57 + shine*.27;
      o = vec4(mix(vec3(.22,.54,.49),vec3(.80,.99,.93),shine)*a,a);
    } else if (vF.z < 12.5) {
      o = vec4(mix(uSpLat, uFray, .25)*(.66 + light*.34),1.0);
    } else if (vF.z < 13.5) {
      o = vec4(vec3(.43,.38,.40)*light + shine*.12,1.0);
    } else if (vF.z < 14.5) {
      float a = .93 - .30*smoothstep(.5,1.,t);
      o = vec4(mix(vec3(.51,.095,.19),vec3(1.,.48,.45),t*.8 + shine*.12)*a,a);
    } else if (vF.z > 15.5) {
      o = vec4(mix(vec3(.15,.12,.14),vec3(.39,.29,.30), light*.83),1.0);
    } else {
      vec3 lining = mix(vec3(.19,.095,.125),vec3(.038,.026,.040),smoothstep(.04,.65,t));
      o = vec4(lining*(.64 + .36*light),1.0);
    }
    return;
  }
  // Loại 5: bóng đèn phát sáng lân tinh của cá đèn lồng
  if (vF.z > 4.5 && vF.z < 5.5) {
    float pulse = 0.80 + 0.25*sin(uForm.w*4.2);
    vec3 lc = mix(vec3(0.08, 0.90, 1.0), vec3(0.75, 1.0, 1.0), t)*pulse*1.85;
    o = vec4(pow(min(lc, vec3(1.6)), vec3(1.0/2.2)), 0.98);
    return;
  }
  // Loại 7: mắt 3D bóng ướt (mực ống mắt to, cua biển mắt có cuống)
  if (vF.z > 6.5) {
    vec3 N = normalize(cross(dFdx(vP), dFdy(vP))); N *= N.z < 0.0 ? -1.0 : 1.0;
    vec3 L = normalize(vec3(-0.32, 0.82, 0.54)), Hh = normalize(L + vec3(0.0, 0.0, 1.0));
    float ndv = max(N.z, 0.0);
    vec3 iris = (mut > 0.5 && mut < 1.5) ? vec3(0.95, 0.28, 0.45) : (mut > 3.5 ? vec3(0.14, 0.98, 0.95) : (abs(uForm.x - 6.0) < 0.5 ? vec3(0.55, 0.86, 0.96) : vec3(0.24, 0.28, 0.18)));
    vec3 c = mix(iris, vec3(0.012, 0.015, 0.02), smoothstep(0.32, 0.66, ndv));
    c *= 0.68 + 0.58*max(dot(N, L), 0.0);
    float sp = pow(max(dot(N, Hh), 0.0), 36.0)*2.4 + pow(1.0 - ndv, 2.6)*0.48;
    c += vec3(1.0)*sp;
    o = vec4(pow(max(c, 0.0), vec3(1.0/2.2)), 1.0);
    return;
  }
  // Loại 6: bộ phận cứng đặc (gai cá nóc, mũi kiếm cá cờ, răng cá đèn lồng, cần câu đèn, cuống mắt)
  if (vF.z > 5.5) {
    vec3 N = normalize(vN); N *= N.z < 0.0 ? -1.0 : 1.0;
    vec3 L = normalize(vec3(-0.32, 0.82, 0.54));
    float dif = max(dot(N, L)*0.6 + 0.4, 0.0);
    vec3 c = mix(uFb, uFray, t)*(0.35 + 0.85*dif);
    if (abs(uForm.x - 1.0) < 0.5) {
      // v6: gai cá nóc cùng màu da ở chân, nhạt dần lên ngọn ngà, có khối sáng tối thật
      vec3 skin = mix(uSpBelly, mix(uSpLat, uSpDorsal, smoothstep(0.62, 1.0, vF.x)), smoothstep(0.18, 0.62, vF.x));
      vec3 alb = mix(skin, mix(skin, uFray, 0.62), smoothstep(0.30, 1.0, t));
      float ndl = max(dot(N, L), 0.0);
      vec3 Hh = normalize(L + vec3(0.0, 0.0, 1.0));
      c = alb*(0.36 + 0.80*ndl) + vec3(1.0, 0.97, 0.88)*pow(max(dot(N, Hh), 0.0), 28.0)*0.22*smoothstep(0.2, 0.8, t);
      c *= 0.78 + 0.22*smoothstep(0.0, 0.4, t);
    }
    if (mut > 0.5 && mut < 1.5) c = mix(c, vec3(0.95, 0.92, 0.98), 0.72);
    if (mut > 2.5 && mut < 3.5) c += (0.5 + 0.5*cos(6.283*(t*1.5 - uForm.w*0.4 + vec3(0.0,0.33,0.67))))*0.45;
    if (mut > 3.5) c = mix(c*0.4, vec3(0.12, 0.96, 1.0), 0.45 + 0.35*t);
    o = vec4(pow(max(c, 0.0), vec3(1.0/2.2)), 1.0);
    return;
  }
  float rayed = step(vF.z, 3.5);
  float cob = abs(uForm.x - 18.0) < 0.5 ? 1.0 : 0.0;
  if (abs(uForm.x - 6.0) < .5) rayed *= .04;
  if (abs(uForm.x - 10.0) < .5 || abs(uForm.x - 14.0) < .5) rayed *= .28;
  // Ăn màu hài hòa theo loài: gốc vây nối mượt với sắc tố thân, ngọn sáng trong nhẹ
  vec3 spTint = mix(uSpDorsal, uSpLat, smoothstep(0.15, 0.85, t));
  vec3 base = vF.z > 2.5 && vF.z < 3.5 ? mix(uFp, uSpLat, 0.22) : mix(uFb, uSpDorsal, 0.32);
  vec3 tipCol = mix(uFt, spTint*1.15, 0.26);
  vec3 c = mix(base, tipCol, smoothstep(0.12, 0.96, t));
  // Tia vây mượt sắc nét, tách nhánh tự nhiên về phía mép vây
  float rc = uFo.z;
  float rib = s*rc + uSoftFin*(.33*sin(s*27.0) + .36*sin(t*2.5 + s*8.0)*t);
  float q = abs(fract(rib) - 0.5), q2 = abs(fract(rib*2.0 + 0.5) - 0.5);
  float rayW = mix(0.16, 0.08, t);
  float soft = 1.0 - smoothstep(0.0, 0.38, q);
  float primary = 1.0 - smoothstep(rayW*0.35, rayW*1.35, q);
  float branch = (1.0 - smoothstep(0.05, 0.22, q2))*smoothstep(0.38, 0.72, t)*0.78;
  float fine = max(primary, branch);
  float ray = mix(soft, fine, wild)*rayed*mix(1.0,.32+.46*sin(rib*.91+.9)*sin(rib*.91+.9),uSoftFin);
  vec3 rayTone = mix(uFray, mix(uSpLat, vec3(0.92, 0.90, 0.84), 0.35), 0.30);
  // v5: tia chỉ là vệt sáng/tối trên màng liền, không thành răng lược
  c = mix(c, rayTone, ray*mix(0.36, 0.16, wild)*(1.0 - 0.25*t)*(1.0 - 0.45*cob));
  // v6 cá bớp: màng nâu sẫm ngả ô-liu, gốc vây đậm hơn, tia mảnh tối
  c = mix(c, mix(uFb*0.62, uFt, smoothstep(0.05, 0.9, t)), cob*0.85);
  c *= 1.0 - cob*0.22*(1.0 - smoothstep(0.0, 0.10, abs(fract(s*rc) - 0.5)))*smoothstep(0.1, 0.5, t);
  c *= 1.0 - 0.10*wild*(1.0 - ray)*smoothstep(0.1, 0.6, t);
  // Chấm tròn trên vây cá mú (11) và đốm sắc tố trên vây mực ống (6)
  if (abs(uForm.x - 11.0) < 0.5 && vF.z < 3.5) {
    vec2 fg = vec2(s*11.0, t*5.0), fi = floor(fg);
    float fd = length(fract(fg) - 0.5);
    float fs = smoothstep(0.32, 0.14, fd)*step(0.35, fract(sin(dot(fi, vec2(12.98, 78.23)))*43758.5));
    c = mix(c, uFb*0.26, fs*0.72);
  }
  if (abs(uForm.x - 6.0) < 0.5 && vF.z < 3.5) {
    vec2 fg = vec2(s*16.0, t*9.0), fi = floor(fg);
    float fd = length(fract(fg) - 0.5);
    float fs = smoothstep(0.28, 0.10, fd)*step(0.45, fract(sin(dot(fi, vec2(19.3, 63.7)))*43758.5));
    c = mix(c, uFr*0.65, fs*0.65*(1.0 - 0.4*t));
  }
  // Mép trong hơn gốc: gốc nối thân đặc mịn (nhất là gốc đuôi), màng ngoài mỏng trong suốt thấy rõ tia
  float rootBlend = smoothstep(0.24, 0.0, t);
  float isTail = step(vF.z, 1.5);
  c = mix(c, mix(uSpDorsal, uSpLat, 0.5), rootBlend*isTail*0.58);
  float memA = mix(max(uFo.x, 0.72), mix(min(uFo.y, 0.28), clamp(uFo.y, 0.50, 0.74), wild), smoothstep(0.06, 0.95, t));
  memA *= 1.0 - 0.52*wild*smoothstep(0.73, 1.0, t); // mép ngoài trong nhẹ
  float a = memA*mix(0.92, 0.94, wild) + ray*mix(0.14, 0.10, wild);
  a = mix(a, max(a, 0.96), rootBlend*(0.65 + 0.35*isTail));
  float rim = smoothstep(0.86, 0.98, t);
  c = mix(c, mix(uFr, tipCol*1.25, 0.35), rim*mix(mix(0.75, 0.58, wild),0.17,uSoftFin));
  c *= 0.88 + mix(0.32, 0.10, wild)*ray + uFo.w*0.22;
  // Đột biến trên vây
  if (mut > 0.5 && mut < 1.5) c = mix(vec3(0.86, 0.88, 0.96), vec3(1.0, 0.90, 0.98), t);
  else if (mut > 1.5 && mut < 2.5) c += vec3(0.45, 0.30, 0.08)*rim;
  else if (mut > 2.5 && mut < 3.5) c = mix(c, 0.5 + 0.5*cos(6.283*(s*1.5 + t*1.1 - uForm.w*0.45 + vec3(0.0,0.33,0.67))), 0.62);
  else if (mut > 3.5) { c = mix(c*0.35, vec3(0.08, 0.96, 1.0), 0.45 + 0.55*max(rim, t*0.7)); a = max(a, 0.55); }
  vec3 N = normalize(vN); N *= N.z < 0.0 ? -1.0 : 1.0;
  vec3 surface = cross(dFdx(vP), dFdy(vP));
  vec3 bendN = normalize(surface * (surface.z < 0.0 ? -1.0 : 1.0) + vec3(0., 0., 1e-7));
  N = normalize(mix(N, bendN, wild*rayed*.65));
  vec3 L = normalize(vec3(-0.32, 0.82, 0.54)), Hh = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = (pow(max(dot(N, Hh), 0.0), 42.0)*0.88 + pow(1.0 - N.z, 2.2)*0.24);
  c *= mix(1.0, 0.84 + 0.30*max(dot(N, L), 0.0), wild);
  // Xuyên sáng nhẹ qua màng vây mỏng giữa các tia
  float backlit = (1.0 - ray)*smoothstep(0.18, 0.92, t);
  c += (tipCol*0.55 + vec3(0.06, 0.14, 0.18)*(1.0 - cob))*wild*backlit*0.42*(1.0 - 0.6*cob);
  c += wild*(0.02 + rayTone*0.10)*ray*(0.45 + 0.55*t);
  float scallop = 1.0 - 0.006*smoothstep(0.0, 0.5, q)*wild*rayed;
  a = clamp(a, 0.0, 1.0)*(1.0 - smoothstep(scallop - 0.035, scallop, t)*wild*rayed);
  a *= 1.0 - cob*0.55*smoothstep(0.45, 1.0, t);
  spec *= 1.0 - 0.65*cob;
  o = vec4(pow(max(c, 0.0), vec3(1.0/2.2))*a + vec3(0.90, 0.96, 1.0)*spec*(0.18 + 0.55*a), min(1.0, a + spec*0.32));
}`;

  const BGFS = `
in vec2 vUV; out vec4 o;
uniform vec4 uB; uniform vec3 uC0, uC1;   // x: độ hiện, y: thời gian, z: bậc hiếm (0..3), w: tỷ lệ khung
uniform float uSizeK; uniform float uMut;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
void main(){
  vec2 q = (vUV - vec2(0.5, 0.58))*vec2(uB.w, 1.0)*2.0;
  float r = length(q), an = atan(q.y, q.x);
  float rare = smoothstep(1.5, 2.2, uB.z), gold = smoothstep(2.5, 3.0, uB.z);
  float auraR = mix(0.55, 1.15, uSizeK);
  float g = exp(-(r*r) / (auraR*auraR*1.6));
  float rays = 0.5 + 0.5*sin(an*(gold > 0.5 ? 12.0 : 8.0) + uB.y*0.26 + sin(an*4.0 - uB.y*0.18)*1.5);
  rays *= smoothstep(1.6, 0.12, r)*smoothstep(0.04, 0.35, r);
  vec2 cp = vUV*vec2(uB.w, 1.0)*6.5;
  float caus = sin(cp.x*2.1 + uB.y*0.9 + sin(cp.y*2.4 - uB.y*0.7))*sin(cp.y*2.3 - uB.y*0.8 + sin(cp.x*1.9 + uB.y*0.6));
  caus = pow(max(caus, 0.0), 3.0)*smoothstep(0.25, 0.95, vUV.y)*0.08;
  float beamCoord=vUV.x*uB.w+(1.-vUV.y)*.31;
  float beams=pow(.5+.5*cos(beamCoord*37.+.48*sin(beamCoord*18.+uB.y*.09)),5.);
  vec3 backlight=vec3(.032,.083,.094)*g*g+vec3(.055,.087,.11)*beams*vUV.y*vUV.y;
  vec3 c = backlight + mix(uC0, uC1, g) + uC1*rays*(0.06 + 0.09*rare + 0.12*gold) + uC1*caus;
  if (rare > 0.01 || uMut > 0.5) {
    float isAbyss = step(4.5, uMut) - step(5.5, uMut);
    float ring = exp(-pow((r - auraR*0.78)/(0.18 + 0.08*gold + 0.06*isAbyss), 2.0))*(0.20 + 0.16*gold + 0.26*isAbyss);
    vec3 hCol = mix(vec3(0.45, 0.62, 1.0), vec3(1.0, 0.80, 0.30), gold);
    if (uMut > 0.5 && uMut < 1.5) hCol = vec3(0.95, 0.86, 1.0);
    else if (uMut > 1.5 && uMut < 2.5) hCol = vec3(1.0, 0.72, 0.25);
    else if (uMut > 2.5 && uMut < 3.5) hCol = 0.5 + 0.5*cos(6.283*(an*0.32 - uB.y*0.15 + vec3(0.0,0.33,0.67)));
    else if (uMut > 3.5 && uMut < 4.5) hCol = vec3(0.10, 0.98, 0.95);
    else if (uMut > 5.5) {
      float rim = abs(r/auraR - 0.78);
      float shaft = dot(q, vec2(0.88, -0.47));
      float glint = 0.5 + 0.5*cos(an*2.0 - uB.y*0.65);
      hCol = mix(vec3(0.13,0.82,0.72), vec3(0.82,0.98,1.0), glint);
      ring += (1.0-smoothstep(0.005,0.035,rim))*(0.12+0.48*glint);
      c += hCol*exp(-abs(shaft+0.16)*9.0)*(0.14+0.12*cos(shaft*78.0))*g;
    } else if (isAbyss > 0.5) {
      // Hào quang tối riêng cho Hắc Ngư: lõi đen sâu + vòng xoáy lửa than và ngọc bích
      float sw = 0.5 + 0.5*sin(an*3.0 - uB.y*1.4 + r*5.0);
      hCol = mix(vec3(1.0, 0.38, 0.08), vec3(0.0, 0.92, 0.68), sw);
      c *= mix(0.32, 0.72, smoothstep(0.0, 0.9, r));
    }
    c += hCol*ring*(0.8 + 0.2*sin(uB.y*2.2));
  }
  for (int ly = 0; ly < 2; ly++) {
    float sc = ly == 0 ? 26.0 : 42.0;
    vec2 bp = vec2(vUV.x*uB.w, vUV.y - uB.y*(0.035 + 0.02*float(ly)))*sc;
    vec2 cell = floor(bp); float tw = h21(cell + float(ly)*19.3);
    if (tw > (rare > 0.5 || uMut > 0.5 ? 0.84 : 0.90)) {
      vec2 ctr = 0.5 + (vec2(h21(cell + 3.1), h21(cell + 7.7)) - 0.5)*0.55;
      float d = length(fract(bp) - ctr);
      float radius=mix(.08,.21,h21(cell+31.));
      float bub = (1.-smoothstep(radius*(ly==0?.12:.55),radius,d))*(0.45 + 0.55*smoothstep(0.06, 0.14, d));
      vec3 bCol = uMut > 5.5 ? vec3(0.74, 0.98, 1.0) : uMut > 4.5 ? mix(vec3(1.0, 0.45, 0.12), vec3(0.05, 0.95, 0.72), step(0.5, fract(tw*7.3))) : uMut > 3.5 ? vec3(0.25, 1.0, 0.95) : gold > 0.5 ? vec3(1.0, 0.88, 0.48) : rare > 0.5 ? vec3(0.72, 0.86, 1.0) : vec3(0.75, 0.92, 0.98);
      c += bCol*bub*(0.22 + 0.44*max(rare, step(0.5, uMut)))*(0.5 + 0.5*sin(uB.y*3.1 + tw*45.0))*smoothstep(1.5, 0.2, r);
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

  // ------------------------------------------------------------ dựng lưới thủ tục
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

  // Loft một ống 3D dọc theo đường xương sống pts = [{x,y,z,ry,rz,u}] vào mảng body
  function addBodyTube(pts, nA, phaseTag, pos, nrm, uv, idx) {
    const base = pos.length / 3, n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[i], p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n - 1, i + 1)];
      let tx = p1.x - p0.x, ty = p1.y - p0.y, tz = p1.z - p0.z;
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      // Khung trực chuẩn ổn định (ưu tiên z ngang cho thân đối xứng)
      let bx = 0, by = 0, bz = 1;
      let ux = by * tz - bz * ty, uy = bz * tx - bx * tz, uz = bx * ty - by * tx;
      let ul = Math.hypot(ux, uy, uz);
      if (ul < 0.05) { bx = 0; by = 1; bz = 0; ux = by * tz - bz * ty; uy = bz * tx - bx * tz; uz = bx * ty - by * tx; ul = Math.hypot(ux, uy, uz) || 1; }
      ux /= ul; uy /= ul; uz /= ul;
      bx = ty * uz - tz * uy; by = tz * ux - tx * uz; bz = tx * uy - ty * ux;
      for (let j = 0; j <= nA; j++) {
        const a = (j / nA) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
        const rx = p.ry * s, rz = p.rz * c;
        pos.push(p.x + ux * rx + bx * rz, p.y + uy * rx + by * rz, p.z + uz * rx + bz * rz);
        const nx = ux * s + bx * c, ny = uy * s + by * c, nz = uz * s + bz * c, nl = Math.hypot(nx, ny, nz) || 1;
        nrm.push(nx / nl, ny / nl, nz / nl);
        uv.push(p.u, 0.5 + 0.48 * s, 0.5 + 0.5 * s, phaseTag);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < nA; j++) {
      const a = base + i * (nA + 1) + j, b = a + nA + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  // Thêm hình nón nhỏ hoặc quả cầu vào lưới fins (dùng cho gai cá nóc, răng, mũi kiếm, bóng đèn cá đèn lồng)
  // v6: bộ phận cứng đặc (gai, răng, mũi kiếm, mắt cuống) nằm trong lưới riêng có pháp tuyến thật, vẽ có ghi độ sâu
  function addFinCone(cx, cy, cz, dx, dy, dz, rad, len, kind, S, sv) {
    const o = S.p.length / 3, dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl; dy /= dl; dz /= dl;
    let ax = Math.abs(dy) < 0.9 ? 0 : 1, ay = Math.abs(dy) < 0.9 ? 1 : 0, az = 0;
    let ux = ay * dz - az * dy, uy = az * dx - ax * dz, uz = ax * dy - ay * dx;
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
    const NS = 7, ca = len / Math.hypot(len, rad), sa = rad / Math.hypot(len, rad), sx = sv === undefined ? -1 : sv;
    for (let i = 0; i <= NS; i++) {
      const a = (i / NS) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const rx = ux * c + vx * s, ry = uy * c + vy * s, rz = uz * c + vz * s;
      const nx = rx * ca + dx * sa, ny = ry * ca + dy * sa, nz = rz * ca + dz * sa;
      S.p.push(cx + dx * len, cy + dy * len, cz + dz * len); S.n.push(nx, ny, nz); S.f.push(sx < 0 ? i / NS : sx, 1, kind);
      S.p.push(cx + rx * rad, cy + ry * rad, cz + rz * rad); S.n.push(nx, ny, nz); S.f.push(sx < 0 ? i / NS : sx, 0.1, kind);
    }
    for (let i = 0; i < NS; i++) { const a = o + i * 2; S.i.push(a, a + 1, a + 3); }
  }
  // Gai cá nóc: chân loe rộng chìm vào da, thân cong lõm, ngọn nhọn (3 vòng, pháp tuyến theo sườn gai)
  function addThorn(cx, cy, cz, dx, dy, dz, rad, len, kind, S, sv) {
    const o = S.p.length / 3, dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl; dy /= dl; dz /= dl;
    let ax = Math.abs(dy) < 0.9 ? 0 : 1, ay = Math.abs(dy) < 0.9 ? 1 : 0;
    let ux = ay * dz, uy = -ax * dz, uz = ax * dy - ay * dx;
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
    const NS = 7, rings = [[-0.16, 1.0, 0.10], [0.20, 0.46, 0.38], [0.55, 0.20, 0.70], [1.0, 0.0, 1.0]];
    for (let r = 0; r < rings.length; r++) {
      const [h, k, t] = rings[r], pr = rings[Math.max(0, r - 1)], nx2 = rings[Math.min(rings.length - 1, r + 1)];
      const slope = (pr[1] - nx2[1]) * rad / Math.max(1e-4, (nx2[0] - pr[0]) * len);
      const ca = 1 / Math.hypot(1, slope), sa = slope * ca;
      for (let i = 0; i <= NS; i++) {
        const a = (i / NS) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const rx = ux * c + vx * s, ry = uy * c + vy * s, rz = uz * c + vz * s;
        S.p.push(cx + dx * len * h + rx * rad * k, cy + dy * len * h + ry * rad * k, cz + dz * len * h + rz * rad * k);
        S.n.push(rx * ca + dx * sa, ry * ca + dy * sa, rz * ca + dz * sa); S.f.push(sv, t, kind);
      }
    }
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < NS; i++) {
      const a = o + r * (NS + 1) + i, b = a + NS + 1; S.i.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  function addFinSphere(cx, cy, cz, rad, kind, S) {
    const o = S.p.length / 3, R = 8, C = 10;
    for (let i = 0; i <= R; i++) {
      const th = (i / R) * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j <= C; j++) {
        const ph = (j / C) * Math.PI * 2;
        S.p.push(cx + rad * st * Math.cos(ph), cy + rad * ct, cz + rad * st * Math.sin(ph));
        S.n.push(st * Math.cos(ph), ct, st * Math.sin(ph));
        S.f.push(j / C, 0.4 + 0.6 * st, kind);
      }
    }
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
      const a = o + i * (C + 1) + j, b = a + C + 1;
      S.i.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  function build(look) {
    const B = look.body, form = B.form || 'normal', H = 1 / B.aspect, sharp = B.snoutSharpness === undefined ? 0.6 : B.snoutSharpness;
    const top = sampler(B.profileCurve, 1, sharp), bot = sampler(B.profileCurve, 2, sharp), wid = sampler(B.profileCurve, 3, sharp);
    let yT = (x) => Math.max(1e-4, top(x) * H * 0.5), yB = (x) => Math.max(1e-4, bot(x) * H * 0.5), hw = (x) => Math.max(1e-4, wid(x) * H * 0.5 * B.thickness);
    if (form === 'anchovy') {
      const belly = yB;
      yB = (x) => {
        const blend = Math.max(0, 1 - Math.abs(x - .82) / .21) ** 2;
        return belly(x) * (1 - blend) + .25 * blend *
          (belly(x - .065) + 2 * belly(x) + belly(Math.min(1, x + .065)));
      };
    }
    if (form === 'puffer') {
      // v6: thân bóng hơi tròn đều (elip quay) thuôn mượt về cuống đuôi, không còn mặt trên/dưới phẳng
      const rr = (x) => {
        const e = Math.sqrt(Math.max(0, 1 - Math.pow((x - 0.42) / 0.43, 2)));
        const k = Math.min(1, Math.max(0, (x - 0.60) / 0.40));
        const pd = (0.42 - 0.26 * Math.pow(k, 0.7)) * Math.min(1, Math.max(0, (x - 0.50) / 0.12));
        return Math.max(1e-3, Math.pow(Math.pow(e, 2.4) + Math.pow(pd, 2.4), 1 / 2.4));
      };
      yT = (x) => rr(x) * H * 0.5; yB = (x) => rr(x) * H * 0.53; hw = (x) => rr(x) * H * 0.5 * B.thickness;
    }
    const gulperBend = (x) => .108*Math.sin(x*x*4.6)*x*x;
    const pos = [], nrm = [], uv = [], idx = [];
    const fp = [], ff = [], fi = [], S = { p: [], n: [], f: [], i: [] };

    function grid(ns, nt, fn, kind) {
      const o = fp.length / 3;
      for (let i = 0; i <= ns; i++) for (let j = 0; j <= nt; j++) {
        const s = i / ns, t = j / nt, p = fn(s, t);
        if (!look.isGolden && kind <= 3) {
          const camber = Math.sin(Math.PI * (0.11 + .78 * s)) * Math.sin(Math.PI * .86 * t);
          if (kind === 3) {
            p[1] += camber * (form === 'cobia' ? .038 : .020) + camber * (look.fins.softMembrane || 0) * .026;
            p[2] += Math.sign(p[2]) * t * t * camber * .026;
          } else {
            p[2] += camber * (.023 - .035 * s + (look.fins.softMembrane || 0) * (.022 + .027 * s));
          }
        }
        fp.push(p[0], p[1], p[2]); ff.push(s, t, kind);
      }
      for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) { const a = o + i * (nt + 1) + j, b = a + nt + 1; fi.push(a, b, a + 1, a + 1, b, b + 1); }
    }

    function solidGrid(ns, nt, point, kind) {
      const start = S.p.length/3;
      for (let i = 0; i <= ns; i++) for (let j = 0; j <= nt; j++) {
        const s = i/ns, t = j/nt;
        S.p.push(...point(s,t));
        S.n.push(0,0,0); // Detailed surfaces derive normals from position in the fragment shader.
        S.f.push(s,t,kind);
      }
      for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) {
        const a = start + i*(nt + 1) + j, b = a + nt + 1;
        S.i.push(a,b,a + 1,a + 1,b,b + 1);
      }
    }

    const cone = (x, y, z, dx, dy, dz, radius, length, kind) =>
      addFinCone(x, y, z, dx, dy, dz, radius, length, kind, S);
    function oval(x, y, z, rx, ry, rz, kind, rings = 8, slices = 12) {
      grid(rings, slices, (s, t) => {
        const a = s * Math.PI, b = t * Math.PI * 2;
        return [x + rx * Math.sin(a) * Math.cos(b), y + ry * Math.cos(a), z + rz * Math.sin(a) * Math.sin(b)];
      }, kind);
    }
    function tube(points, sides) {
      addBodyTube(points.map(([x, y, z, ry, rz], i) => ({ x, y, z, ry, rz, u: .06 + .16 * i / (points.length - 1) })),
        sides, 0, pos, nrm, uv, idx);
    }

    if (form === 'seahorse') {
      // Cá ngựa đứng cong chữ S + mõm ống + đuôi cuộn xoắn ốc mịn màng
      const ctrl = [
        { x: 0.04, y: 0.34, z: 0, ry: 0.012, rz: 0.012, u: 0.00 },
        { x: 0.16, y: 0.35, z: 0, ry: 0.022, rz: 0.022, u: 0.08 },
        { x: 0.25, y: 0.38, z: 0, ry: 0.068, rz: 0.056, u: 0.16 },
        { x: 0.32, y: 0.42, z: 0, ry: 0.082, rz: 0.064, u: 0.22 },
        { x: 0.37, y: 0.32, z: 0, ry: 0.058, rz: 0.048, u: 0.30 },
        { x: 0.35, y: 0.18, z: 0, ry: 0.105, rz: 0.072, u: 0.42 },
        { x: 0.38, y: 0.04, z: 0, ry: 0.115, rz: 0.076, u: 0.54 },
        { x: 0.44, y: -0.09, z: 0, ry: 0.074, rz: 0.055, u: 0.66 },
        { x: 0.48, y: -0.22, z: 0, ry: 0.044, rz: 0.036, u: 0.76 },
        { x: 0.45, y: -0.34, z: 0, ry: 0.032, rz: 0.028, u: 0.83 },
        { x: 0.35, y: -0.40, z: 0, ry: 0.024, rz: 0.022, u: 0.89 },
        { x: 0.26, y: -0.35, z: 0, ry: 0.018, rz: 0.016, u: 0.94 },
        { x: 0.28, y: -0.26, z: 0, ry: 0.012, rz: 0.011, u: 0.98 },
        { x: 0.34, y: -0.26, z: 0, ry: 0.005, rz: 0.005, u: 1.00 },
      ];
      const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
      const spine = [];
      for (let i = 0; i < ctrl.length - 1; i++) {
        const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
        const steps = i >= 7 ? 4 : 3;
        for (let k = 0; k < steps; k++) {
          const t = k / steps;
          spine.push({
            x: cr(p0.x, p1.x, p2.x, p3.x, t), y: cr(p0.y, p1.y, p2.y, p3.y, t), z: 0,
            ry: Math.max(0.004, cr(p0.ry, p1.ry, p2.ry, p3.ry, t)),
            rz: Math.max(0.004, cr(p0.rz, p1.rz, p2.rz, p3.rz, t)),
            u: p1.u + (p2.u - p1.u) * t,
          });
        }
      }
      spine.push(ctrl[ctrl.length - 1]);
      addBodyTube(spine, 15, 0, pos, nrm, uv, idx);
      // Vây lưng nhỏ xòe sau lưng + vương miện đỉnh đầu
      grid(12, 5, (s, t) => [0.44 + t * 0.13 * Math.sin(s * Math.PI), 0.16 - s * 0.22, 0], 2);
      oval(.328,.502,0,.046,.049,.021,12);
      oval(.365,.478,0,.035,.041,.019,12);
      for (const side of [-1, 1]) {
        oval(.274,.402,side * .049,.028,.028,.028,7,5,8);
      }
      for (const side of [1, -1]) {
        grid(8, 4, (s, t) => [0.34 + t * 0.06, 0.34 + (s - 0.5) * 0.07, side * (0.055 + t * 0.04)], 3);
      }
    } else if (form === 'squid') {
      // Mực ống (Uroteuthis): áo dài thuôn nhọn, vành cổ áo, vây hình thoi ở đuôi áo, đầu riêng mắt 3D to, 8 tay ngắn + 2 xúc tu dài có chùy
      const mantle = [];
      for (let i = 0; i <= 30; i++) {
        const s = i / 30, x = s * 0.66;
        const r = s < 0.06 ? 0.004 + (s / 0.06) * 0.036
          : s < 0.72 ? 0.040 + 0.056 * Math.sin(((s - 0.06) / 0.66) * Math.PI * 0.62)
          : s < 0.94 ? 0.092 + 0.008 * Math.sin(((s - 0.72) / 0.22) * Math.PI)
          : 0.095 + (s - 0.94) * 0.08;
        mantle.push({ x, y: 0, z: 0, ry: r * 0.92, rz: r, u: s * 0.66 });
      }
      addBodyTube(mantle, 22, 0, pos, nrm, uv, idx);
      // Đầu mực lồng trong cổ áo
      const head = [];
      for (let i = 0; i <= 8; i++) {
        const s = i / 8, x = 0.63 + s * 0.13;
        const r = 0.066 + 0.014 * Math.sin(s * Math.PI) - 0.012 * s;
        head.push({ x, y: 0, z: 0, ry: r * 0.92, rz: r * 1.05, u: 0.66 + s * 0.10 });
      }
      addBodyTube(head, 16, 0, pos, nrm, uv, idx);
      // Hai mắt 3D lớn nổi hai bên đầu mực
      for (const side of [1, -1]) {
        addFinSphere(0.695, 0.015, side * 0.069, 0.037, 7, S);
      }
      // 8 tay ngắn + 2 xúc tu dài có chùy dẹt ở đầu mút
      for (let k = 0; k < 10; k++) {
        const ang = (k / 10) * Math.PI * 2 + 0.18, isTent = k === 2 || k === 7;
        const len = isTent ? 0.54 : (0.28 + 0.05 * Math.sin(k * 1.7));
        const r0 = isTent ? 0.013 : 0.018;
        const pts = [];
        for (let i = 0; i <= 14; i++) {
          const s = i / 14;
          const spread = 0.044 + (isTent ? 0.055 * Math.sin(s * 2.4) + 0.03 * s : 0.062 * Math.sin(s * 1.9));
          const club = isTent && s > 0.74 ? Math.sin(((s - 0.74) / 0.26) * Math.PI) : 0;
          const rad = Math.max(0.0025, r0 * (1 - 0.84 * s)) + club * 0.015;
          pts.push({
            x: 0.74 + s * len, y: Math.sin(ang) * spread, z: Math.cos(ang) * spread,
            ry: rad * (1 + club * 0.55), rz: rad * (1 - club * 0.25), u: 0.76 + s * 0.24
          });
        }
        addBodyTube(pts, 8, k / 10, pos, nrm, uv, idx);
      }
      // Hai vây hình thoi (rhomboid) mở ngang ở nửa đuôi áo mực
      for (const side of [1, -1]) {
        grid(16, 6, (s, t) => {
          const x = 0.01 + s * 0.39;
          const d = s < 0.50 ? s / 0.50 : (1 - s) / 0.50;
          const w = Math.pow(Math.max(0, d), 0.85) * 0.21 * t;
          const baseZ = 0.024 + 0.062 * Math.sin(s * Math.PI * 0.65);
          return [x, 0.042 * t, side * (baseZ + w)];
        }, 2);
      }
    } else if (form === 'crab') {
      // Cua biển (Scylla serrata): mai rộng có răng cưa hai bên, mắt có cuống, 2 càng to lệch nhau, 3 cặp chân bò + 1 cặp chân bơi dẹt
      const cX = .477, rX = .205, rZ = .447;
      const NR = 14, NA = 56;
      const baseC = pos.length / 3;
      for (let i = 0; i <= NR; i++) {
        const ring = i / NR, th = ring * Math.PI; // 0 = đỉnh mai, 0.5 = vành mai, 1 = tâm bụng
        const radK = Math.sin(th), ySign = Math.cos(th);
        for (let j = 0; j <= NA; j++) {
          const a = (j / NA) * Math.PI * 2; // 0 = trước mặt (x giảm), PI = sau lưng
          const ca = Math.cos(a), sa = Math.sin(a), absA = Math.abs(Math.atan2(sa, ca));
          // Dáng mai lục giác bầu: rộng phần trước-giữa, thu nhẹ phía sau
          const shape = 1.0 - 0.18 * Math.max(0, -ca) + 0.10 * sa * sa;
          // 9 răng cưa anterolateral mỗi bên (góc 22°..95°) + 4 răng trán giữa hai mắt
          let tooth = 0;
          if (absA > 0.38 && absA < 1.65) {
            const tp = (absA - 0.38) / (1.65 - 0.38) * 9.0;
            tooth = Math.pow(Math.max(0, Math.sin(tp * Math.PI)), 1.5) * 0.095;
          } else if (absA < 0.28) {
            const fp4 = (absA / 0.28) * 2.0;
            tooth = Math.pow(Math.max(0, Math.cos(fp4 * Math.PI)), 2.0) * 0.045;
          }
          const rimK = Math.pow(radK, 2.2);
          const rx = rX * (shape + tooth * rimK) * radK;
          const rz = rZ * (shape + tooth * rimK) * radK;
          const px = cX - ca * rx, pz = sa * rz;
          const hDom = ySign >= 0 ? 0.105 * Math.pow(ySign, 0.68) : -0.072 * Math.pow(-ySign, 0.72);
          pos.push(px, hDom, pz);
          const nx = -ca * radK / rX, ny = ySign / (ySign >= 0 ? 0.105 : 0.072), nz = sa * radK / rZ;
          const nl = Math.hypot(nx, ny, nz) || 1;
          nrm.push(nx / nl, ny / nl, nz / nl);
          uv.push(0.5 - ca * 0.45 * radK, 0.5 + 0.46 * ySign, 0.5 + 0.48 * sa * radK, 0.0);
        }
      }
      for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
        const a = baseC + i * (NA + 1) + j, b = a + NA + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
      // Hai mắt có cuống ở mép trước mai
      for (const side of [1, -1]) {
        tube([[.260,.029,side * .095,.013,.011],[.237,.050,side * .108,.011,.010],[.215,.079,side * .122,.009,.009]], 7);
        addFinSphere(.214,.080,side * .123,.023,7,S);
      }
      // Hai càng to lệch nhau: bên +1 là càng kẹp (crusher) to khỏe, bên -1 là càng cắt (cutter) thon hơn
      for (const side of [1, -1]) {
        const sc = side > 0 ? 1.10 : 0.86;
        const arm = [
          { x: 0.34, y: -0.025, z: side * 0.24, ry: 0.032 * sc, rz: 0.034 * sc, u: 0.20 },
          { x: 0.26, y: -0.020, z: side * 0.38, ry: 0.036 * sc, rz: 0.038 * sc, u: 0.34 },
          { x: 0.16, y: -0.010, z: side * 0.40, ry: 0.042 * sc, rz: 0.043 * sc, u: 0.46 },
          { x: 0.08, y: 0.002,  z: side * 0.35, ry: .084 * sc, rz: .082 * sc, u: 0.62 },
          { x: -0.02, y: -0.005, z: side * 0.26, ry: .067 * sc, rz: .065 * sc, u: 0.74 },
          { x: -0.10, y: -0.034 * sc, z: side * 0.19, ry: 0.027 * sc, rz: 0.024 * sc, u: 0.88 },
          { x: -0.17, y: -0.018 * sc, z: side * 0.09, ry: 0.007 * sc, rz: 0.007 * sc, u: 1.00 }
        ];
        addBodyTube(arm, 14, 0.25, pos, nrm, uv, idx);
        // Ngón động trên (dactylus) uốn cong tạo khe kẹp rõ từ cả góc nhìn trên xuống
        const thumb = [
          { x: 0.01, y: 0.041 * sc, z: side * 0.26, ry: 0.033 * sc, rz: 0.030 * sc, u: 0.72 },
          { x: -0.07, y: 0.061 * sc, z: side * 0.15, ry: 0.023 * sc, rz: 0.021 * sc, u: 0.86 },
          { x: -0.16, y: 0.014 * sc, z: side * 0.08, ry: 0.006 * sc, rz: 0.006 * sc, u: 1.00 }
        ];
        addBodyTube(thumb, 10, 0.25, pos, nrm, uv, idx);
      }
      // 3 cặp chân bò có đốt
      for (const side of [1, -1]) {
        for (let k = 0; k < 3; k++) {
          const x0 = 0.42 + k * 0.095, sweep = (k - 0.6) * 0.075;
          const leg = [
            { x: x0, y: -0.030, z: side * 0.28, ry: 0.022, rz: 0.020, u: 0.22 },
            { x: x0 + sweep * 0.5, y: -0.008, z: side * 0.46, ry: 0.019, rz: 0.017, u: 0.52 },
            { x: x0 + sweep * 1.15, y: -0.042, z: side * 0.58, ry: 0.014, rz: 0.013, u: 0.78 },
            { x: x0 + sweep * 1.55, y: -0.072, z: side * 0.64, ry: 0.004, rz: 0.004, u: 1.00 }
          ];
          const knee = leg[1];
          const before = { x: (leg[0].x + knee.x) * .5, y: -.013, z: side * .426, ry: .014, rz: .014, u: .46 };
          const after = { x: (leg[2].x + knee.x) * .5, y: -.017, z: side * .493, ry: .016, rz: .014, u: .58 };
          leg.splice(1, 1, before, knee, after);
          addBodyTube(leg, 8, 0.50 + k * 0.10, pos, nrm, uv, idx);
        }
        // Cặp chân cuối: chân bơi dẹt (paddle swimming legs)
        const pad = [
          { x: .57, y: -.029, z: side * .25, ry: .023, rz: .021, u: .25 },
          { x: .66, y: -.022, z: side * .31, ry: .019, rz: .021, u: .42 },
          { x: .77, y: -.016, z: side * .37, ry: .014, rz: .032, u: .58 },
          { x: .83, y: -.012, z: side * .43, ry: .009, rz: .052, u: .75 },
          { x: .89, y: -.008, z: side * .46, ry: .008, rz: .051, u: .88 },
          { x: .93, y: -.009, z: side * .47, ry: .006, rz: .030, u: .96 },
          { x: .95, y: -.010, z: side * .47, ry: .003, rz: .005, u: 1 }
        ];
        addBodyTube(pad, 10, 0.85, pos, nrm, uv, idx);
      }
    } else if (form === 'eel') {
      // Lươn biển (Conger): thân rất dài hình trụ uốn lượn, đầu nhọn, vây lưng & hậu môn chạy liền tới đuôi, không vây bụng
      const NS = 52;
      const spine = [];
      for (let i = 0; i <= NS; i++) {
        const s = i / NS, x = s * 1.36;
        const y = 0.088 * Math.sin(s * Math.PI * 2.2) * Math.pow(s, 0.72);
        const z = 0.042 * Math.sin(s * Math.PI * 1.8) * s;
        const rBase = s < 0.06 ? 0.006 + 0.044 * Math.pow(s / 0.06, 0.68)
          : s < 0.42 ? 0.050 + 0.012 * Math.sin(((s - 0.06) / 0.36) * Math.PI)
          : 0.054 * Math.pow(Math.max(0, (1 - s) / 0.58), 0.72);
        const ry = Math.max(0.006, rBase);
        const rz = Math.max(0.003, rBase * (s < 0.50 ? 0.92 : 0.92 - 0.46 * ((s - 0.50) / 0.50)));
        spine.push({ x, y, z, ry, rz, u: s });
      }
      addBodyTube(spine, 18, 0, pos, nrm, uv, idx);
      const spAt = (s) => {
        const f = Math.max(0, Math.min(1, s)) * NS, i0 = Math.min(NS - 1, Math.floor(f)), k = f - i0;
        const a = spine[i0], b = spine[i0 + 1];
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, ry: a.ry + (b.ry - a.ry) * k, rz: a.rz + (b.rz - a.rz) * k };
      };
      // Vây lưng liên tục từ sau vây ngực tới tận chóp đuôi
      grid(44, 5, (s, t) => {
        const u = 0.14 + s * 0.86, p = spAt(u);
        const h = 0.043 * Math.min(1, s / 0.08 + 0.15) * (.69 + .25 * Math.sin(s * 8.3 + .42) + .12 * Math.sin(s * 20.0)) * t;
        return [p.x + h * 0.30 * (1 - s), p.y + p.ry * 0.85 + h * Math.sqrt(1 - s), p.z];
      }, 2);
      // Vây hậu môn liên tục từ giữa thân tới tận chóp đuôi, nối liền vây đuôi bo tròn
      grid(34, 5, (s, t) => {
        const u = 0.34 + s * 0.66, p = spAt(u);
        const h = 0.036 * Math.min(1, s / 0.10 + 0.15) * (0.55 + 0.45 * (1 - s * 0.40)) * t;
        return [p.x + h * 0.30 * (1 - s), p.y - p.ry * 0.85 - h * Math.sqrt(1 - s), p.z];
      }, 2);
      // Both membranes taper into the skin at the same point.
      // Đôi vây ngực nhỏ bo tròn sau khe mang (không có vây bụng)
      const pPec = spAt(0.13);
      for (const side of [1, -1]) {
        grid(8, 5, (s, t) => {
          const an = -0.65 + s * 1.1, r = 0.075 * Math.sin(s * Math.PI * 0.85 + 0.25) * t;
          return [pPec.x + Math.cos(an) * r, pPec.y - 0.015 + Math.sin(an) * r * 0.75, pPec.z + side * (pPec.rz * 0.9 + 0.025 * r)];
        }, 3);
      }
    } else if (form === 'octopus') {
      // Bạch tuộc: đầu tròn phồng + 8 xúc tu dày uốn cong xòe rộng
      const headPts = [];
      for (let i = 0; i <= 26; i++) {
        const s = i / 26, x = s * 0.46;
        const dome = Math.pow(Math.sin(Math.pow(s, 0.72) * Math.PI), 0.58);
        const r = i === 0 ? 0.008 : Math.max(0.012, 0.215 * dome + 0.075 * Math.pow(s, 1.8));
        headPts.push({ x, y: 0.08 * Math.sin(s * Math.PI), z: 0, ry: r, rz: r * 0.96, u: s * 0.48 });
      }
      addBodyTube(headPts, 22, 0, pos, nrm, uv, idx);
      // 8 xúc tu uốn cong nghệ thuật xòe ra hai bên & phía sau
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + 0.38;
        const pts = [];
        for (let i = 0; i <= 16; i++) {
          const s = i / 16;
          const flare = 0.09 + 0.24 * Math.sin(s * 2.55) + 0.08 * s;
          const curlY = Math.sin(ang) * flare + 0.06 * Math.sin(s * 5.2 + k);
          const curlZ = Math.cos(ang) * flare * 0.85;
          const rad = Math.max(0.008, 0.046 * Math.pow(1 - s, 0.78));
          pts.push({ x: 0.42 + s * 0.68 - 0.07 * Math.sin(s * Math.PI), y: curlY, z: curlZ, ry: rad, rz: rad, u: 0.48 + s * 0.52 });
        }
        addBodyTube(pts, 9, k / 8, pos, nrm, uv, idx);
      }
    } else {
      // Thân lưới tiêu chuẩn (tất cả loài cá + puffer, ray, sailfish, butterfly, angler, grouper, scad)
      const newProfile = !(form in FORM_ID);
      const NR = form === "dragonfish" ? 42 : newProfile ? 48 : 72;
      const NA = form === "dragonfish" ? 16 : newProfile ? 24 : 28;
      const fangWidth = (x, a) => {
        const y = Math.sin(a), cheek = Math.abs(Math.cos(a));
        const bump = (cx, cy, sx, sy) => Math.exp(-(((x - cx)/sx)**2 + ((y - cy)/sy)**2));
        const brow = .037*bump(.143,.75,.076,.22);
        const socket = .048*bump(.128,.43,.059,.21);
        const gillCover = .063*bump(.295,.07,.081,.69)*Math.max(0, 1 - x/.54);
        return Math.max(.0001, hw(x) + cheek*(brow - socket + gillCover));
      };
      for (let i = 0; i <= NR; i++) {
        const x = Math.pow(i / NR, 1.3), e = 0.004, x0 = Math.max(0, x - e), x1 = Math.min(1, x + e);
        for (let j = 0; j <= NA; j++) {
          const a = (j / NA) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), up = s >= 0;
          let A = up ? yT(x) : yB(x), W = hw(x), px = x;
          let bend = 0, sideBend = 0;
          if (form === 'ray') {
            const edge = Math.abs(c);
            A *= 1 - .55*edge*edge;
            bend = .046 * edge**3 * Math.sin(6.4*x - .75) * Math.sin(Math.PI*x);
          } else if (form === 'gulper') {
            bend = gulperBend(x);
            sideBend = .080*Math.sin(x*x*5.4)*x*x;
          }
          // Cá mú: hàm dưới nhô rõ ra trước & miệng rộng dày
          if (form === 'grouper' && x < 0.16) {
            const k = Math.pow(1 - x / 0.16, 1.35);
            if (!up) { px -= 0.038 * (-s) * k; W *= 1 + 0.16 * (-s) * k; }
            else { px += 0.012 * s * k; }
          }
          // Cá nục: gờ vảy cứng (scute) nổi nhẹ dọc đường bên phần đuôi
          if (form === 'scad' && x > 0.56 && Math.abs(s) < 0.18) {
            const sk = Math.min(1, (x - 0.56) / 0.14) * Math.min(1, (1 - x) / 0.04);
            W += 0.011 * Math.cos((s / 0.18) * Math.PI * 0.5) * sk;
          }
          // Cá kiếm ánh kim, Cá thu & Hắc Ngư: gờ ngang khỏe ở cuống đuôi (caudal keel)
          if ((form === 'swordfish' || form === 'kingfish' || form === 'leviathan') && x > 0.80 && Math.abs(s) < 0.22) {
            const kk = Math.sin(Math.min(1, (x - 0.80) / 0.18) * Math.PI);
            W += (form === 'swordfish' ? 0.024 : 0.017) * Math.cos((s / 0.22) * Math.PI * 0.5) * kk;
          }
          // Cá mặt trăng: miệng nhỏ tròn hơi chu ra trước
          if (form === 'sunfish' && x < 0.075 && Math.abs(s) < 0.45) {
            const mk = Math.pow(1 - x / 0.075, 1.4) * Math.cos((s / 0.45) * Math.PI * 0.5);
            px -= 0.026 * mk;
          }
          // Cá cơm: mõm trên tròn nhô ra trước hàm dưới xẻ sâu
          if (form === 'anchovy' && x < 0.14) {
            const k = Math.pow(1 - x / 0.14, 1.25);
            if (up) px -= 0.024 * s * k;
            else px += 0.026 * (-s) * k;
          }
          // Cá bớp & Cá đối: đầu dẹt bè rộng phía trên
          if ((form === 'cobia' || form === 'mullet') && x < 0.26) {
            const k = Math.pow(1 - x / 0.26, 1.2);
            W *= 1 + (form === 'cobia' ? 0.28 : 0.14) * k;
            if (up) A *= 1 - (form === 'cobia' ? 0.16 : 0.10) * k;
          }
          // Hắc Ngư: hàm dưới hơi nhô sắc dữ kiểu quái ngư biển sâu
          if (form === 'leviathan' && x < 0.15) {
            const k = Math.pow(1 - x / 0.15, 1.3);
            if (!up) { px -= 0.032 * (-s) * k; W *= 1 + 0.12 * (-s) * k; }
          }
          const dA = ((up ? yT(x1) : yB(x1)) - (up ? yT(x0) : yB(x0))) / (x1 - x0), dW = (hw(x1) - hw(x0)) / (x1 - x0);
          let nx = -(dA * s * s + dW * c * c), ny = W * s, nz = A * c; const rl = Math.hypot(ny, nz) || 1; ny /= rl; nz /= rl;
          if (form === 'fangtooth' && x < .54) {
            const da = .008;
            W = fangWidth(x, a);
            const dzda = (fangWidth(x,a + da)*Math.cos(a + da) - fangWidth(x,a - da)*Math.cos(a - da))/(2*da);
            const dzdx = (fangWidth(x1,a) - fangWidth(x0,a))*c/(x1 - x0);
            nz = A*c;
            ny = -dzda;
            nx = -dA*s*ny - dzdx*nz;
          }
          nx = Math.max(-3, Math.min(3, nx)); const l = Math.hypot(nx, ny, nz) || 1;
          pos.push(px, A * s + bend, W * c + sideBend); nrm.push(nx / l, ny / l, nz / l); uv.push(x, 0.5 + (A * s) / H, 0.5 + 0.5 * s, j / NA);
        }
      }
      for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }

      // Chi tiết điêu khắc riêng cho từng loài đặc biệt
      if (form === 'ray') {
        // Đuôi roi dài mảnh của cá đuối + gai đuôi
        const whip = [];
        for (let i = 0; i <= 18; i++) {
          const s = i / 18, r = Math.max(0.004, 0.032 * Math.pow(1 - s, 1.15));
          whip.push({ x: 0.86 + s * 0.82, y: 0.015 * Math.sin(s * 4.5), z: 0.03 * Math.sin(s * 3.8), ry: r, rz: r, u: 0.88 + s * 0.12 });
        }
        addBodyTube(whip, 8, 0, pos, nrm, uv, idx);
        addFinCone(1.10, 0.025, 0, 1.0, 0.35, 0, 0.012, 0.11, 6, S);
      } else if (form === 'sailfish') {
        // Mũi kiếm dài nhọn vút phía trước
        const bill = [];
        for (let i = 0; i <= 10; i++) {
          const s = i / 10, r = 0.003 + 0.022 * Math.pow(s, 1.15);
          bill.push({ x: -0.36 + s * 0.42, y: 0.015 * (1 - s), z: 0, ry: r * 0.85, rz: r, u: s * 0.12 });
        }
        addBodyTube(bill, 10, 0, pos, nrm, uv, idx);
      } else if (form === 'swordfish') {
        // Cá Kiếm Ánh Kim (Xiphias gladius): thanh kiếm dẹt rất dài (~1/3 tổng chiều dài)
        const sword = [];
        for (let i = 0; i <= 14; i++) {
          const s = i / 14;
          const rz = 0.004 + 0.030 * Math.pow(s, 0.92);
          const ry = 0.002 + 0.012 * Math.pow(s, 1.10);
          sword.push({ x: -0.46 + s * 0.52, y: 0.012 * (1 - s * 0.4), z: 0, ry, rz, u: s * 0.10 });
        }
        addBodyTube(sword, 12, 0, pos, nrm, uv, idx);
      } else if (form === 'puffer') {
        // v6: ~60 gai nón thật rải đều theo lưới xoắn Fibonacci, chân gai loe chìm vào da, hướng theo pháp tuyến
        const NSP = 64;
        for (let k = 0; k < NSP; k++) {
          const x = 0.10 + 0.66 * (k + 0.5) / NSP, ang = k * 2.399963 + 0.3;
          const sy = Math.sin(ang), cz = Math.cos(ang);
          if (x < 0.27 && sy > -0.05 && Math.abs(cz) > 0.35) continue; // chừa vùng mắt
          const A = sy >= 0 ? yT(x) : yB(x), W = hw(x), e = 0.01;
          const dR = ((sy >= 0 ? yT(x + e) : yB(x + e)) - (sy >= 0 ? yT(x - e) : yB(x - e))) / (2 * e);
          let nx = -dR * Math.abs(sy) - (hw(x + e) - hw(x - e)) / (2 * e) * cz * cz, ny = sy / A, nz = cz / W;
          const nl = Math.hypot(ny, nz) || 1; ny /= nl; nz /= nl;
          const hsh = Math.abs(Math.sin(k * 12.9898) * 43758.5) % 1;
          const len = 0.050 * (0.80 + 0.40 * hsh) * Math.min(1, 0.55 + 1.4 * Math.min(x - 0.08, 0.78 - x) / 0.3);
          addThorn(x, A * sy * 0.995, W * cz * 0.995, nx * 0.9 + 0.32, ny, nz, 0.017, len, 6, S, 0.5 + 0.5 * sy);
        }
      } else if (form === 'angler') {
        // Cần câu phát sáng (illicium) cong từ trán ra trước + bóng đèn lân tinh (esca) + răng nhọn
        const rod = [];
        for (let i = 0; i <= 12; i++) {
          const s = i / 12;
          const x = 0.18 - s * 0.42, y = yT(0.18) * 0.85 + Math.sin(s * Math.PI) * 0.18 - s * 0.04;
          const r = 0.009 * (1 - 0.35 * s);
          rod.push({ x, y, z: 0, ry: r, rz: r, u: 0.1 });
        }
        // Dựng cần bằng fin cones nối tiếp (loại 6) + bóng đèn phát sáng (loại 5) ở đầu cần
        for (let i = 0; i < rod.length - 1; i++) {
          const a = rod[i], b = rod[i + 1];
          addFinCone(a.x, a.y, 0, b.x - a.x, b.y - a.y, 0, 0.010, Math.hypot(b.x - a.x, b.y - a.y) * 1.15, 6, S);
        }
        const tip = rod[rod.length - 1];
        addFinSphere(tip.x, tip.y - 0.01, 0, 0.044, 5, S);
      } else if (form === 'goatfish') {
        // Cá phèn: đôi râu cằm 3D dò cát đặc trưng họ cá phèn (Mullidae)
        for (const side of [1, -1]) {
          const barb = [];
          for (let i = 0; i <= 10; i++) {
            const s = i / 10, rad = Math.max(0.0022, 0.0095 * (1 - 0.78 * s));
            barb.push({
              x: 0.075 + s * 0.125 + Math.sin(s * Math.PI) * 0.015,
              y: -yB(0.09) * 0.78 - s * 0.135,
              z: side * (0.014 + s * 0.028),
              ry: rad, rz: rad, u: 0.10 + s * 0.12
            });
          }
          addBodyTube(barb, 7, 0, pos, nrm, uv, idx);
        }
      } else if (form === 'cobia') {
        // Cá bớp: hàng 7 gai lưng ngắn tách rời đặc trưng phía trước vây lưng mềm
        for (let k = 0; k < 7; k++) {
          const x = 0.25 + k * 0.032;
          addFinCone(x, yT(x) * 0.92, 0, 0.85, 0.55, 0, 0.005, 0.032 + 0.006 * Math.sin(k * 0.7), 6, S);
        }
      } else if (form === 'leviathan') {
        // Hắc Ngư: hàng răng nanh sắc nhỏ ở hàm trước
        for (let k = -2; k <= 2; k++) {
          const z = k * 0.016, x = 0.025 + Math.abs(k) * 0.014;
          addFinCone(x, -0.026, z, -0.25, 1.0, -z * 0.6, 0.005, 0.028 - Math.abs(k) * 0.003, 6, S);
        }
      }

      const F = look.fins, T = look.tail, ls = F.lengthScale || 1, veil = T.shape === 'veil-triple';
      const hb = yT(1) * 1.05, nd = T.notchDepth, sp = T.spread * (T.shape === 'lunate' ? 1.5 : veil ? 1.05 : 1.25);
      const lobe = (q) => {
        const a = Math.abs(q);
        if (T.shape === 'rounded') return Math.pow(Math.max(0.18, Math.cos(a * 1.15)), 0.45);
        if (T.shape === 'lunate') return 1 - nd * 1.05 + nd * 1.05 * Math.pow(a, 2.8);
        if (T.shape === 'emarginate') return (1 - nd * 0.4 * (1 - q * q)) * (1 + 0.1 * q);
        if (veil) return 0.6 + 0.4 * Math.pow(Math.abs(Math.cos(1.5 * Math.PI * q)), 0.65);
        return 1 - nd + nd * Math.pow(a, 1.7);
      };
      const ribbonTail = form === 'grenadier' || form === 'oarfish' || form === 'gulper';
      if (form === 'sunfish') {
        // Cá mặt trăng (Mola mola): mép sau gợn sóng (clavus) không có đuôi thật
        grid(36, 6, (s, t) => {
          const q = s * 2 - 1;
          const ySpan = yT(0.96) * 1.02;
          const y = q * ySpan;
          const arch = Math.sqrt(Math.max(0.05, 1 - q * q * 0.72));
          const wave = 0.024 * Math.sin(s * Math.PI * 7.0) * Math.sin(s * Math.PI);
          const xBase = 0.93 + 0.06 * arch;
          const r = (0.085 * arch + wave) * t;
          return [xBase + r, y * (1 + 0.04 * t), 0];
        }, 1);
      } else if (form !== 'ray' && !ribbonTail) {
        grid(newProfile ? 26 : 36, newProfile ? 7 : 10, (s, t) => {
          const q = s * 2 - 1, an = q * sp;
          const asym = form === 'flying-fish' ? (q < 0 ? 1.42 : 0.74) : form === 'pomfret' ? (q < 0 ? 1.18 : 0.96) : form === 'cobia' ? (q > 0 ? 1.15 : 0.94) : 1.0;
          const r = T.lengthRatio * lobe(q) * asym * t;
          return [0.947 + .028*t+Math.cos(an)*r, q*hb*(.64+.36*t)+Math.sin(an)*r, .035*hb*(1.-q*q)*(1-t)];
        }, 1);
      }
      const fin = (x0, x1, h, rake, dir, pow, kind) => grid(18, 6, (s, t) => {
        const x = x0 + (x1 - x0) * s, y = (dir > 0 ? yT(x) : -yB(x)) * 0.93;
        const len = h * Math.pow(1 - s, pow) * Math.min(1, s / 0.1 + 0.25) * t;
        const sway = form === 'leviathan' ? Math.sin(Math.PI*s)*len*t*.28 : 0;
        return [x + rake * len + (veil ? 0.25 * len * t : 0), y + dir * len, sway];
      }, kind);
      const ribbon = (x0, height, direction, kind = 2) => grid(26, 5, (s, t) => {
        const x = x0 + (1 - x0) * s, a = direction > 0 ? yT(x) : yB(x);
        const reach = height * Math.min(1, s * 14) * Math.pow(1 - s, .67) * t;
        const bend = form === 'gulper' ? gulperBend(x) : 0;
        const sideBend = form === 'gulper' ? .080*Math.sin(x*x*5.4)*x*x : 0;
        return [x + reach * .28, direction * (a * .91 + reach) + bend, reach * Math.sin(s * 10) * .08 + sideBend];
      }, kind);
      if (form === 'tuna' || form === 'wahoo') {
        fin(.28, form === 'tuna' ? .48 : .57, H * (form === 'tuna' ? .45 : .26), .68, 1, 1.22, 2);
        fin(.57,.72,H * .37 * ls,.92,1,1.60,2);
        fin(.61,.73,H * .38 * ls,1,-1,1.60,2);
        fin(.31,.42,H * .17,.83,-1,.90,2);
      } else if (form === 'mahi') {
        grid(28, 6, (s, t) => {
          const x = .10 + .85 * s, h = H * (.52 * Math.pow(1 - s, 2) + .16) * Math.min(1, s * 15 + .2) * (1 - s**7) * t;
          return [x + .27 * h, yT(x) * .92 + h, .007 * Math.sin(s * 12) * t];
        }, 2);
        fin(.40,.89,H * .40,.31,-1,.49,2);
      } else if (form === 'flying-fish') {
        fin(.58,.78,H * .29,.91,1,.91,2);
        fin(.58,.79,H * .27,.96,-1,.98,2);
      } else if (form === 'amberjack' || form === 'trevally') {
        fin(.26,.48,H * .25,.68,1,.78,2);
        fin(.49,.89,H * (form === 'trevally' ? .49 : .34),.72,1,1.18,2);
        fin(.52,.88,H * .29,.86,-1,1.05,2);
      } else if (form === 'remora') {
        fin(.54,.87,H * .30,.55,1,.88,2);
        fin(.55,.88,H * .29,.55,-1,.88,2);
      } else if (form === 'hatchetfish') {
        fin(.41,.62,H * .25,.48,1,.77,2);
        fin(.62,.78,H * .12,.45,-1,.84,2);
      } else if (form === 'fanfin') {
        for (const dir of [1, -1]) {
          grid(18, 6, (s, t) => {
            const x = .50 + .38 * s, a = dir > 0 ? yT(x) : yB(x);
            const sweep = Math.sin(s * Math.PI) ** .67, length = H * .77 * sweep * t;
            return [x + .47 * length, dir * (a * .87 + length), .023 * sweep * t * Math.sin(s * 9)];
          }, 2);
        }
      } else if (ribbonTail) {
        ribbon(form === 'oarfish' ? .07 : form === 'grenadier' ? .35 : .31, form === 'oarfish' ? .062 : .035, 1, form === 'oarfish' ? 14 : 2);
        if (form !== 'oarfish') ribbon(.43,.036,-1);
        if (form === 'grenadier') fin(.23,.38,.104,.70,1,.88,2);
      } else if (form === 'dragonfish') {
        for (const dir of [1, -1]) fin(.78,.94,.048,.71,dir,1.12,2);
      } else if (form === 'roughy') {
        for (let i = 0; i < 5; i++) {
          const x = .25 + i * .045;
          fin(x,x + .065,H * (.30 - .022 * i),.52,1,1.1,2);
        }
        fin(.48,.69,H * .31,.63,1,.91,2);
        fin(.59,.73,H * .27,.71,-1,.89,2);
      } else if (form === 'barreleye' || form === 'fangtooth' || form === 'lanternfish') {
        const x = form === 'barreleye' ? .64 : form === 'fangtooth' ? .48 : .36;
        fin(x,x + .19,H * .28,.63,1,.83,2);
        fin(.66,.83,H * .18,.72,-1,.96,2);
      } else if (form === 'sardine' || form === 'herring') {
        const x = form === 'sardine' ? .36 : .44;
        fin(x,x + .15,H * .32,.75,1,.95,2);
        fin(.66,.87,H * .15,.52,-1,.88,2);
        fin(.43,.50,H * .12,.7,-1,.90,2);
      } else if (form === 'sailfish') {
        // Vây lưng cánh buồm khổng lồ đặc trưng cá cờ!
        grid(28, 8, (s, t) => {
          const x = 0.16 + s * 0.68, y = yT(x) * 0.90;
          const sail = Math.sin(Math.pow(s, 0.72) * Math.PI) * (0.95 + 0.25 * Math.sin(s * 6.0));
          const len = H * 1.25 * sail * t;
          return [x + 0.18 * len, y + len, 0];
        }, 2);
        fin(0.64, 0.86, 0.22 * H * ls, 0.85, -1, 1.2, 2);
        fin(0.32, 0.42, 0.42 * H * ls, 1.15, -1, 0.5, 2);
      } else if (form === 'butterfly') {
        // Vây lưng & vây hậu môn tròn xòe nối liền dáng cánh bướm
        fin(0.24, 0.86, 0.36 * H * ls, 0.45, 1, 0.45, 2);
        fin(0.38, 0.86, 0.34 * H * ls, 0.45, -1, 0.45, 2);
      } else if (form === 'ray') {
        // Vây bụng nhỏ phía sau đôi cánh cá đuối
        for (const side of [1, -1]) {
          grid(8, 4, (s, t) => [0.76 + s * 0.18, -0.02, side * (0.04 + Math.sin(s * Math.PI) * 0.12 * t)], 2);
        }
      } else if (form === 'swordfish') {
        // Cá Kiếm Ánh Kim: vây lưng 1 cao cứng hình lưỡi liềm, vây lưng 2 nhỏ, vây hậu môn lưỡi liềm, KHÔNG vây bụng
        grid(20, 7, (s, t) => {
          const x = 0.22 + s * 0.22, y = yT(x) * 0.92;
          const falcate = Math.pow(1 - s, 1.65) * Math.min(1, s / 0.12 + 0.22);
          const len = H * 0.96 * falcate * t;
          return [x + 0.62 * len * (0.4 + 0.6 * t), y + len, 0];
        }, 2);
        fin(0.84, 0.90, 0.15 * H * ls, 0.85, 1, 1.2, 2);
        fin(0.60, 0.74, 0.46 * H * ls, 0.82, -1, 1.45, 2);
        fin(0.85, 0.90, 0.13 * H * ls, 0.85, -1, 1.2, 2);
      } else if (form === 'grouper') {
        // Cá mú: vây lưng liên tục gai trước + thùy mềm tròn sau, vây hậu môn & vây bụng bo tròn
        grid(28, 6, (s, t) => {
          const x = 0.27 + s * 0.61, y = yT(x) * 0.92;
          const spiny = s < 0.52 ? 0.25 + 0.04 * Math.sin(s * 34.0) : 0.24 + 0.13 * Math.sin(((s - 0.52) / 0.48) * Math.PI);
          const len = H * spiny * Math.min(1, s / 0.07 + 0.22) * t;
          return [x + 0.42 * len, y + len, 0];
        }, 2);
        grid(16, 6, (s, t) => {
          const x = 0.60 + s * 0.27, y = -yB(x) * 0.92;
          const len = H * 0.30 * Math.sin(Math.pow(s, 0.72) * Math.PI) * t;
          return [x + 0.36 * len, y - len, 0];
        }, 2);
        fin(0.32, 0.45, 0.25 * H * ls, 0.75, -1, 0.55, 2);
      } else if (form === 'scad') {
        // Cá nục: vây lưng 1 tam giác gọn + vây lưng 2 & hậu môn dài thấp + 1 vây phụ sát đuôi
        fin(0.30, 0.45, 0.36 * H * ls, 0.88, 1, 1.15, 2);
        fin(0.49, 0.84, 0.22 * H * ls, 0.68, 1, 1.35, 2);
        fin(0.52, 0.84, 0.21 * H * ls, 0.68, -1, 1.35, 2);
        fin(0.32, 0.40, 0.21 * H * ls, 0.95, -1, 0.65, 2);
      } else if (form === 'sunfish') {
        // Cá mặt trăng (Mola mola): vây lưng & vây hậu môn cực cao đối xứng như mái chèo, không vây bụng
        grid(16, 7, (s, t) => {
          const x = 0.60 + s * 0.25, y = yT(x) * 0.88;
          const blade = Math.sin(Math.pow(s, 0.62) * Math.PI);
          const len = H * 0.84 * blade * t;
          return [x + 0.22 * len * (0.3 + 0.7 * t), y + len, 0];
        }, 2);
        grid(16, 7, (s, t) => {
          const x = 0.62 + s * 0.24, y = -yB(x) * 0.88;
          const blade = Math.sin(Math.pow(s, 0.62) * Math.PI);
          const len = H * 0.82 * blade * t;
          return [x + 0.22 * len * (0.3 + 0.7 * t), y - len, 0];
        }, 2);
      } else if (form === 'anchovy') {
        // Cá cơm: chỉ 1 vây lưng đơn ở giữa lưng, vây hậu môn dài phía sau
        fin(0.42, 0.56, 0.36 * H * ls, 0.72, 1, 1.1, 2);
        fin(0.62, 0.88, 0.24 * H * ls, 0.55, -1, 1.25, 2);
        fin(0.35, 0.41, 0.20 * H * ls, 0.9, -1, 0.6, 2);
      } else if (form === 'mackerel') {
        // Cá bạc má: 2 vây lưng tách rõ (vây 1 tam giác cao sắc, vây 2 lưỡi liềm nhỏ) + 5 vây phụ
        fin(0.28, 0.45, 0.44 * H * ls, 0.75, 1, 1.25, 2);
        fin(0.58, 0.72, 0.24 * H * ls, 0.82, 1, 1.3, 2);
        fin(0.60, 0.73, 0.23 * H * ls, 0.82, -1, 1.3, 2);
        fin(0.32, 0.40, 0.22 * H * ls, 0.95, -1, 0.65, 2);
      } else if (form === 'kingfish') {
        // Cá thu vạch: vây lưng 1 dài thấp + vây lưng 2 & hậu môn lưỡi liềm cao đối xứng + 8 vây phụ
        fin(0.25, 0.52, 0.24 * H * ls, 0.55, 1, 0.85, 2);
        fin(0.56, 0.69, 0.44 * H * ls, 0.88, 1, 1.55, 2);
        fin(0.58, 0.71, 0.42 * H * ls, 0.88, -1, 1.55, 2);
        fin(0.31, 0.38, 0.18 * H * ls, 1.0, -1, 0.7, 2);
      } else if (form === 'cobia') {
        // Cá bớp: hàng gai lưng rời ở trên + vây lưng mềm & vây hậu môn dài, thùy trước nâng cao
        // v6: viền vây cong mềm (thùy trước nhô cao rồi thoải dần, đuôi vây bo tròn), mép trước cong lõm
        const soft = (x0, x1, h, rake, dir, lobeS, lobeK) => grid(22, 7, (s, t) => {
          const x = x0 + (x1 - x0) * s, y = (dir > 0 ? yT(x) : -yB(x)) * 0.90;
          const rise = Math.pow(Math.sin(Math.min(1, s / lobeS) * Math.PI * 0.5), 0.75);
          const body = lobeK * Math.exp(-Math.pow((s - lobeS) / (lobeS * 1.25 + 0.05), 2)) + (1 - lobeK) * Math.pow(1 - s, 0.85);
          const tail = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, s - 0.84) / 0.16, 2)));
          const len = h * rise * body * (0.25 + 0.75 * tail) * Math.max(0.04, Math.min(1, (1 - s) * 30)) * t;
          return [x + rake * len * (0.35 + 0.65 * t * t), y + dir * len, 0];
        }, 2);
        soft(0.47, 0.86, 0.40 * H * ls, 0.85, 1, 0.16, 0.62);
        soft(0.55, 0.86, 0.33 * H * ls, 0.85, -1, 0.16, 0.58);
        soft(0.31, 0.39, 0.20 * H * ls, 1.05, -1, 0.40, 0.70);
      } else if (form === 'mullet') {
        // Cá đối: 2 vây lưng ngắn tách xa nhau (1 ở giữa lưng, 2 lùi xa gần đuôi đối diện vây hậu môn)
        fin(0.44, 0.53, 0.34 * H * ls, 0.70, 1, 1.1, 2);
        fin(0.70, 0.82, 0.29 * H * ls, 0.78, 1, 1.25, 2);
        fin(0.69, 0.82, 0.28 * H * ls, 0.78, -1, 1.25, 2);
        fin(0.34, 0.42, 0.24 * H * ls, 0.9, -1, 0.6, 2);
      } else if (form === 'pomfret') {
        // Cá chim trắng: không vây bụng, vây lưng & vây hậu môn lưỡi liềm cao vuốt dài đối xứng
        grid(24, 7, (s, t) => {
          const x = 0.36 + s * 0.52, y = yT(x) * 0.92;
          const falc = (0.06 + 0.52 * Math.pow(1 - s, 1.8)) * Math.sin(Math.PI * Math.pow(s, .62));
          const len = H * falc * ls * t;
          return [x + (.33 + .34 * t) * len, y + len, .028 * Math.sin(s * Math.PI) * t];
        }, 2);
        grid(24, 7, (s, t) => {
          const x = 0.38 + s * 0.50, y = -yB(x) * 0.92;
          const falc = (0.06 + 0.54 * Math.pow(1 - s, 1.8)) * Math.sin(Math.PI * Math.pow(s, .62));
          const len = H * falc * ls * t;
          return [x + (.33 + .34 * t) * len, y - len, -.028 * Math.sin(s * Math.PI) * t];
        }, 2);
      } else if (form === 'goatfish') {
        // Cá phèn: 2 vây lưng tách rời cao thanh mảnh + vây bụng dài dưới ngực
        fin(0.29, 0.44, 0.46 * H * ls, 0.72, 1, 1.3, 2);
        fin(0.56, 0.71, 0.34 * H * ls, 0.75, 1, 1.2, 2);
        fin(0.59, 0.73, 0.28 * H * ls, 0.78, -1, 1.2, 2);
        fin(0.28, 0.38, 0.32 * H * ls, 0.88, -1, 0.65, 2);
      } else if (form === 'snapper') {
        // Cá hồng: vây lưng liên tục gai nhọn trước + thùy mềm góc cạnh cao phía sau, vây hậu môn nhọn góc
        grid(28, 6, (s, t) => {
          const x = 0.26 + s * 0.58, y = yT(x) * 0.92;
          const prof = s < 0.56 ? (0.32 - 0.06 * s + 0.04 * Math.sin(s * 36.0)) : (0.28 + 0.18 * Math.pow(Math.sin(((s - 0.56) / 0.44) * Math.PI), 0.7));
          const len = H * prof * Math.min(1, s / 0.08 + 0.24) * t;
          return [x + 0.44 * len, y + len, 0];
        }, 2);
        fin(0.60, 0.83, 0.34 * H * ls, 0.72, -1, 0.9, 2);
        fin(0.30, 0.42, 0.30 * H * ls, 0.82, -1, 0.6, 2);
      } else if (form === 'goldfish' || veil) {
        // Cá vàng vương giả: vây lưng lụa dựng cao mềm mại + vây bụng & hậu môn thướt tha
        grid(24, 7, (s, t) => {
          const x = 0.27 + s * 0.52, y = yT(x) * 0.93;
          const banner = Math.sin(Math.pow(s, 0.68) * Math.PI) * 0.62;
          const len = H * banner * ls * t;
          return [x + 0.46 * len * (0.4 + 0.6 * t), y + len, 0];
        }, 2);
        fin(0.58, 0.84, 0.38 * H * ls, 0.88, -1, 0.58, 2);
        fin(0.34, 0.47, 0.42 * H * ls, 0.86, -1, 0.48, 2);
      } else if (form === 'leviathan') {
        // Hắc Ngư: mào vây lưng gai rồng sắc nhọn vút cao + vây lưng 2 & hậu môn lưỡi hái + 6 vây phụ
        grid(24, 7, (s, t) => {
          const x = 0.22 + s * 0.36, y = yT(x) * 0.92;
          const spikes = 0.64 * Math.pow(1 - s, 0.95) * (0.82 + 0.22 * Math.abs(Math.sin(s * 22.0)));
          const len = H * spikes * Math.min(1, s / 0.10 + 0.25) * t;
          return [x + 0.68 * len, y + len, 0];
        }, 2);
        fin(0.62, 0.76, 0.44 * H * ls, 0.95, 1, 1.35, 2);
        fin(0.62, 0.77, 0.42 * H * ls, 0.95, -1, 1.35, 2);
        fin(0.30, 0.40, 0.34 * H * ls, 1.05, -1, 0.7, 2);
      } else {
        fin(0.34, 0.58, 0.32 * H * ls, 0.8, 1, 1.0, 2);
        fin(0.62, 0.86, 0.18 * H * ls, 0.9, 1, 1.4, 2);
        fin(0.64, 0.86, 0.19 * H * ls, 0.9, -1, 1.3, 2);
        fin(0.40, 0.47, 0.22 * H * ls, 1.0, -1, 0.6, 2);
      }
      for (let k = 0; k < (F.finlets || 0); k++) for (const dir of [1, -1]) {
        const x = 0.955 - 0.13 * (k + 0.5) / F.finlets * Math.min(1, F.finlets / 4 + 0.3), w = 0.016, h = 0.085 * H;
        if (F.softMembrane) {
          const height = h * (.72 + .24 * Math.sin(k * 1.04 + .51));
          grid(5, 3, (s, t) => [
            x + 1.20 * w * s + t * (.007 + w * .34 * (1 - s)),
            (dir > 0 ? yT(x) : -yB(x)) * .95 + dir * height * t * Math.sin(Math.PI * s) ** .7,
            .012 * dir * t * (1 - s)
          ], 4);
        } else {
          grid(1, 1, (s, t) => [x + w * s + t * (0.012 - w * s * 0.6), (dir > 0 ? yT(x) : -yB(x)) * 0.95 + dir * h * t, 0], 4);
        }
      }
      if (form === 'flying-fish') {
        for (const side of [1, -1]) {
          grid(16, 8, (s, t) => {
            const root = .207 + .16 * s;
            const x = root + t * (.62 - .30 * s ** 1.65);
            const span = (.12 + .57 * Math.sin(Math.PI * (.035 + .91 * s)) ** .78) * t;
            return [x, -.020 + span * (.20 + .28 * Math.sin(s * Math.PI)), side * (hw(root) * .69 + span)];
          }, 3);
        }
      } else if (form !== 'ray' && form !== 'gulper' && form !== 'dragonfish' && form !== 'oarfish') {
        for (const side of [1, -1]) {
          const bx = form === 'sunfish' ? 0.34 : B.headRatio + 0.035;
          const by = form === 'mullet' ? 0.02 * H : form === 'sunfish' ? 0.04 * H : -0.12 * H;
          const bz = hw(bx) * (form === 'cobia' ? 0.70 : 0.86) * side;
          const len = form === 'sunfish' ? 0.14
            : form === 'amberjack' || form === 'trevally' ? .27 * ls
            : form === 'remora' ? .14
            : form === 'pomfret' ? 0.32 * ls
            : form === 'cobia' ? 0.165 * ls
            : form === 'leviathan' ? 0.28 * ls
            : form === 'snapper' ? 0.26 * ls
            : form === 'scad' ? 0.24 * ls
            : form === 'grouper' ? 0.21 * ls
            : 0.25 * ls * (veil ? 0.9 : 0.64) * Math.min(1, H * 3.2 + 0.25);
          grid(10, 6, (s, t) => {
            const an = form === 'sunfish' ? (-0.45 + 1.45 * s) : form === 'grouper' ? (-0.95 + 1.35 * s) : form === 'cobia' ? (-0.55 + 0.75 * s) : (-0.75 + 1.0 * s);
            const prof = (form === 'grouper' || form === 'sunfish') ? Math.sin(s * Math.PI * 0.85 + 0.2) : form === 'cobia' ? Math.pow(Math.sin(0.10 + s * 2.9), 0.55) * (1 - 0.25 * s) : (1 - 0.55 * Math.abs(s - 0.35));
            const r = len * prof * (0.06 + 0.94 * t);
            const ex = Math.cos(an), ey = Math.sin(an);
            return [bx + ex * r * 0.9, by + ey * r, bz + side * ((form === 'cobia' ? 0.30 : 0.38) * r * ex + (form === 'cobia' ? 0.004 + 0.02 * t : 0.01))];
          }, 3);
        }
      }
    }

    TW.catchSpeciesDetails(look.id, { grid, solidGrid, cone, tube, oval, yT, yB, hw });
    const body = TW.glx.mesh({
      attribs: [{ loc: 0, size: 3, data: new Float32Array(pos) }, { loc: 1, size: 3, data: new Float32Array(nrm) }, { loc: 2, size: 4, data: new Float32Array(uv) }],
      indices: new Uint16Array(idx),
    });
    const fins = fp.length
      ? TW.glx.mesh({ attribs: [{ loc: 0, size: 3, data: new Float32Array(fp) }, { loc: 2, size: 3, data: new Float32Array(ff) }], indices: new Uint16Array(fi) })
      : null;
    const solid = S.p.length
      ? TW.glx.mesh({ attribs: [{ loc: 0, size: 3, data: new Float32Array(S.p) }, { loc: 1, size: 3, data: new Float32Array(S.n) }, { loc: 2, size: 3, data: new Float32Array(S.f) }], indices: new Uint16Array(S.i) })
      : null;
    for (let i = 0; i < S.p.length; i += 3) fp.push(S.p[i], S.p[i + 1], S.p[i + 2]);

    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    const hull = [];
    for (let i = 0; i < pos.length; i += 3) {
      hull.push(pos[i], pos[i + 1]);
      if (pos[i] < minX) minX = pos[i]; if (pos[i] > maxX) maxX = pos[i];
      if (pos[i + 1] < minY) minY = pos[i + 1]; if (pos[i + 1] > maxY) maxY = pos[i + 1];
    }
    for (let i = 0; i < fp.length; i += 3) {
      hull.push(fp[i], fp[i + 1]);
      if (fp[i] < minX) minX = fp[i]; if (fp[i] > maxX) maxX = fp[i];
      if (fp[i + 1] < minY) minY = fp[i + 1]; if (fp[i + 1] > maxY) maxY = fp[i + 1];
    }
    const len = Math.max(0.4, maxX - minX), tall = Math.max(0.25, maxY - minY), midX = (minX + maxX) * 0.5;
    return { body, fins, solid, len, tall, midX, form, formId: FORM_ID[form] || 0, look, hull, fit: null, fitKey: '' };
  }

  function fitFor(m, ar, portrait, bw, bh, sizeFrac) {
    const key = (portrait ? 'p' : 'l') + ar.toFixed(3) + bw.toFixed(3) + bh.toFixed(2);
    if (m.fitKey === key) return m.fit;
    const P = m.hull, c0 = m.midX;
    const isUpright = m.form === 'seahorse';
    const thMin = isUpright ? 0.0 : (portrait ? 0.10 : 0.08);
    const thMax = isUpright ? 0.05 : (portrait ? (sizeFrac > 0.52 ? 0.14 + 0.42 * Math.min(1, (sizeFrac - 0.52) / 0.36) : 0.18) : 0.15);
    let best = null;
    for (let th = thMin; th <= thMax + 0.001; th += 0.03) {
      const c = Math.cos(th), s = Math.sin(th); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < P.length; i += 2) {
        const x = P[i] - c0, y = P[i + 1], X = x * c + y * s, Y = y * c - x * s;
        if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
      }
      const S = Math.min(bw / Math.max(0.1, x1 - x0), bh / Math.max(0.1, (y1 - y0) * ar));
      if (!best || S > best.S * 1.005) best = { th, S, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
    }
    m.fitKey = key; return (m.fit = best);
  }

  const RLVL = { common: 0, uncommon: 1, rare: 2, golden: 3 };
  function setLook(p, fp, look, rLvl) {
    const g = look.gradient, I = look.iridescence, sc = look.scales, mk = look.markings || {}, E = look.eye, B = look.body, F = look.fins, gold = look.isGolden ? 1 : 0;
    const cols = [g.dorsal, g.upperFlank, g.lateral, g.lowerFlank, g.belly];
    cols.forEach((h, i) => { p.set3fv('uG[' + i + ']', lin(h)); p.set1f('uGs[' + i + ']', g.stops[i]); });
    const fineScales = B.form === 'barreleye' || B.form === 'fangtooth';
    const ssz = fineScales ? .012 : gold ? sc.size : Math.max(0.021, Math.min(sc.size * 1.25, 0.045));
    const srl = fineScales ? .15 : gold ? sc.relief : Math.min(1, 0.44 + sc.relief * 0.9);
    p.set4f('uBody', B.aspect, B.headRatio, ssz, srl);
    p.set4f('uIri', I.strength, I.fresnelPower, I.wetness, I.roughness);
    p.set3fv('uIriA', lin(I.tintPrimary)); p.set3fv('uIriB', lin(I.tintSecondary)); p.set3fv('uRim', lin(sc.rimTint));
    const stripes = (mk.stripes || []).slice(0, 4);
    if (mk.lateralStripe && !mk.stripes) {
      if (Array.isArray(mk.lateralStripe)) stripes.push(...mk.lateralStripe.slice(0, 4));
      else stripes.push(mk.lateralStripe);
    }
    for (let i = 0; i < 4; i++) {
      const s = stripes[i];
      p.set4f('uStripe[' + i + ']', s ? s.y : 0, s ? s.width : 0.01, s ? s.alpha : 0, s && s.metallic ? s.metallic : 0);
      const c = s ? lin(s.color) : [0, 0, 0]; p.set4f('uStripeC[' + i + ']', c[0], c[1], c[2], s?.wave ?? 0);
    }
    const gs = mk.gillSpot; p.set4f('uGill', gs ? gs.x : 0, gs ? gs.y : 0, gs ? gs.radius : 0.01, gs ? gs.alpha : 0); p.set3fv('uGillC', lin(gs ? gs.color : '#000'));
    const b = mk.bars;
    p.set4f('uBars', b ? b.count : 0, b ? b.tilt : 0, b ? (b.wave || (b.type === 'wavy-dorsal' ? 0.3 : 0)) : 0, b ? b.alpha : 0);
    p.set4f('uBarsR', b ? b.xMin : 0, b ? b.xMax : 1, b ? b.yMin : 0, b ? b.yMax : 1);
    const bc = lin(b ? b.color : '#000'); p.set4f('uBarsC', bc[0], bc[1], bc[2], b ? b.width : 0.01);
    const s = mk.spots, row = !s ? 0 : s.zone === 'all-over' ? -2 : s.zone === 'flank-sparkle' ? -1 : s.zone === 'dorsal-base' ? 0.9 : s.zone === 'lateral-row' ? 0.60 : 0.8;
    p.set4f('uSpots', s ? s.count : 0, s ? s.size : 0.01, s ? s.alpha : 0, row); p.set3fv('uSpotsC', lin(s ? s.color : '#000'));
    for (let i = 0; i < 2; i++) {
      const pt = (mk.patches || [])[i], c = lin(pt ? pt.color : '#000');
      p.set4f('uPatch[' + i + ']', pt ? pt.x : 0, pt ? pt.y : 0, pt ? pt.rx : 1, pt ? pt.ry : 1); p.set4f('uPatchC[' + i + ']', c[0], c[1], c[2], 0);
      p.set2f('uPatchP[' + i + ']', pt ? pt.softness : 0.3, pt ? pt.alpha : 0);
    }
    const ck = mk.cheekGlow; p.set4f('uCheek', ck ? ck.x : 0, ck ? ck.y : 0, ck ? ck.rx : 0, ck ? ck.ry : 1); p.set3fv('uCheekC', lin(ck ? ck.color : '#000'));
    p.set4f('uEye', E.sizeRatio ? E.pos[0] : -1, E.pos[1], E.sizeRatio * 0.62, E.gloss); p.set3fv('uEyeA', lin(E.irisInner)); p.set3fv('uEyeB', lin(E.irisOuter));
    p.set4f('uMisc', st.t, gold, B.translucency || 0, rLvl);
    fp.use();
    fp.set3fv('uFb', lin(F.baseColor)); fp.set3fv('uFt', lin(F.tipColor)); fp.set3fv('uFr', lin(F.rimColor)); fp.set3fv('uFray', lin(F.rayColor)); fp.set3fv('uFp', lin(F.pectoralColor || F.baseColor));
    fp.set3fv('uSpDorsal', lin(g.dorsal)); fp.set3fv('uSpLat', lin(g.lateral)); fp.set3fv('uSpBelly', lin(g.lowerFlank));
    fp.set1f('uSoftFin', F.softMembrane || 0);
    fp.set4f('uFo', F.opacityBase, F.opacityTip, B.form === 'eel' ? 16 : look.tail.shape === 'veil-triple' ? 26 : 15, gold);
  }

  let gl, bodyProg, finProg, bgProg, blitProg, fb = null, zoomBtn = null, mutBadge = null;
  const cache = Object.create(null);
  const st = { on: false, t: 0, k: 0, id: null, rarity: 'common', mutant: null, mutId: 0, lenCm: 30, sizeFrac: 0.36, yaw: 0, spin: 0, zoom: 3, targetZoom: 3, cur: null };
  const BG = {
    common: ['#04121c', '#1c5a70'], uncommon: ['#04140f', '#1f6e58'], rare: ['#090f25', '#354e76'], golden: ['#120802', '#a86e16'],
    albino: ['#141022', '#7e6ea8'], giant: ['#180b04', '#8f5212'], iridescent: ['#0d0824', '#4e3da8'], glow: ['#020816', '#0a6478'],
  };
  const ICON_ZOUT = '<svg class="k-i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M8.5 11h5"/></svg>';
  const ICON_ZIN  = '<svg class="k-i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M8.5 11h5M11 8.5v5"/></svg>';

  const isEn = () => !!(window.CV && CV.i18n && CV.i18n.lang() === 'en');

  function syncZoomBtn() {
    if (!zoomBtn) return;
    zoomBtn.hidden = !st.on;
    const zoomed = st.targetZoom > 1.6, en = isEn();
    // 05/12: nút tròn kính mờ, chỉ có biểu tượng; chữ nằm ở aria-label và title.
    const html = zoomed ? ICON_ZOUT : ICON_ZIN;
    if (zoomBtn._last !== html) { zoomBtn._last = html; zoomBtn.innerHTML = html; }
    zoomBtn.title = zoomed ? (en ? 'Full body · 1×' : 'Toàn thân · 1×') : (en ? 'Zoom 3× · Scales' : 'Phóng 3× · Soi vảy');
    zoomBtn.setAttribute('aria-label', zoomed ? (en ? 'Zoom out to view full fish' : 'Thu nhỏ ngắm toàn thân cá') : (en ? 'Zoom in 3× to inspect scales' : 'Phóng to 3 lần soi vảy cá'));
    zoomBtn.setAttribute('aria-pressed', String(!zoomed));
    if (mutBadge) mutBadge.hidden = true;
  }

  function mountZoomControl() {
    if (typeof document === 'undefined' || zoomBtn) return;
    const ui = document.getElementById('tw-ui');
    if (!ui) return;
    if (!document.getElementById('tw-show-css')) {
      const css = document.createElement('style');
      css.id = 'tw-show-css';
      css.textContent =
        '#tw-show-mut{position:absolute;top:calc(14px + env(safe-area-inset-top,0px));left:calc(var(--hud-edge,14px) + env(safe-area-inset-left,0px));z-index:8;pointer-events:none;padding:7px 12px;border-radius:18px;border:1px solid rgba(255,224,140,.7);background:rgba(10,18,32,.78);color:#ffe9a8;font:700 12.5px/1.1 "Be Vietnam Pro",system-ui,sans-serif;letter-spacing:.03em;text-shadow:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}' +
        '#tw-show-mut[data-mut="albino"]{border-color:#f0d8ff;color:#f8eeff}' +
        '#tw-show-mut[data-mut="iridescent"]{border-color:#98e8ff;color:#e6fbff}' +
        '#tw-show-mut[data-mut="glow"]{border-color:#34f8ff;color:#74ffff;box-shadow:0 0 14px rgba(40,248,255,.45)}';
      document.head.appendChild(css);
    }
    const b = zoomBtn = document.createElement('button');
    b.id = 'tw-show-zoom';
    b.className = 'k-rnd';
    b.type = 'button';
    b.hidden = true;
    const stop = (ev) => { ev.stopPropagation(); };
    b.addEventListener('pointerdown', stop);
    b.addEventListener('pointerup', stop);
    b.addEventListener('click', (ev) => { ev.stopPropagation(); toggleZoom(); });
    (ui.querySelector('.w-ccorner') || ui).appendChild(b);

    mutBadge = document.createElement('div');
    mutBadge.id = 'tw-show-mut';
    mutBadge.hidden = true;
    ui.appendChild(mutBadge);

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
    const f = (CV.data.fish && CV.data.fish.find((x) => x.id === id)) || (CV.data.previewFish && CV.data.previewFish.find((x) => x.id === id));
    return f && f.lengthCm ? (f.lengthCm[0] + f.lengthCm[1]) * 0.5 : 30;
  }

  function fracFromCm(cm, isGolden) {
    const L = Math.max(7, cm || 30);
    const base = 0.26 + 0.58 * Math.pow(Math.min(L, 132) / 122, 0.72);
    return Math.min(0.86, base + (isGolden ? 0.04 : 0));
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
    setTimeout(() => { if (gl && !ready && (!TW.game || TW.game.state.state === 'sail')) TW.safe('show.warm', ensureReady); }, 1100);
  }

  function resolveMutant(argMut) {
    const raw = argMut
      || (TW.game && TW.game.state && TW.game.state.show && TW.game.state.show.mutant)
      || (TW.game && TW.game.state && TW.game.state.cast && TW.game.state.cast.mutant)
      || (TW.q && TW.q.get('mutant'))
      || null;
    if (!raw) return null;
    const s = String(raw).toLowerCase();
    if (s === 'rainbow') return 'iridescent';
    return MUT_ID[s] ? s : null;
  }

  function open(id, rarity, lengthCm, mutant) {
    ensureReady();
    mountZoomControl();
    const look = CV.data.fishLookFor(id);
    st.cur = cache[id] || (cache[id] = build(look));
    st.mutant = resolveMutant(mutant);
    st.mutId = st.mutant ? (MUT_ID[st.mutant] || 0) : 0;
    st.lenCm = lengthCm > 0 ? lengthCm : defaultCmFor(id);
    let frac = fracFromCm(st.lenCm, !!look.isGolden);
    // Dáng lạ (cá nóc, cá ngựa, cá bướm, mực, bạch tuộc, cá đèn lồng, cua, lươn, cá mặt trăng...) khung vừa mắt nhìn trọn hình dáng độc đáo
    if (st.cur.formId > 0 && st.cur.formId < 11) frac = Math.max(frac, 0.72);
    if (st.cur.form === 'dragonfish') frac = Math.max(frac, .775);
    if (st.cur.form === 'sunfish') frac = Math.max(frac, 0.78);
    if (st.cur.form === 'anchovy') frac = Math.max(frac, 0.60);
    if (st.cur.form === 'scad' || st.cur.form === 'mackerel' || st.cur.form === 'goatfish' || st.cur.form === 'mullet') frac = Math.max(frac, 0.56);
    if (st.mutant === 'giant') frac = Math.min(0.92, Math.max(frac * 1.24, 0.84));
    if (!(st.cur.form in FORM_ID)) frac = Math.max(frac, .68);
    // màn dọc: cá to hơn để chiếm phần lớn màn hình
    if (TW.canvas && TW.canvas.clientWidth < TW.canvas.clientHeight * 0.82) frac = Math.min(0.92, Math.max(frac * 1.15, 0.6));
    st.sizeFrac = frac;
    const qz = TW.q && TW.q.has('zoom') ? TW.qf('zoom', 0) : 0;
    const defZ = qz > 0 ? TW.clamp(qz, 1, 3) : 1;
    st.zoom = defZ; st.targetZoom = defZ;
    st.on = true; st.t = 0; st.id = id; st.rarity = rarity || 'common'; st.yaw = 0; st.spin = 0;
    const corner = typeof document !== 'undefined' && document.querySelector('.w-ccorner');
    if (zoomBtn && corner && zoomBtn.parentNode !== corner) corner.appendChild(zoomBtn);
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
    // 05/12: thẻ cá gọn ở đáy (~196px kể cả lề) nên cá được chiếm khoảng 2/3 màn hình; hàng nút tròn ở góc trên.
    const cssH = TW.canvas.clientHeight || ch, top = Math.max(0.06, 64 / cssH), bot = 1 - Math.min(0.50, (portrait ? 204 : 196) / cssH) - 0.01;
    const bw = 2.0 * st.sizeFrac * (m.form === 'crab' ? .73 : 1);
    const bh = Math.max(0.24, 2 * (bot - top) * 0.86);
    const fit = fitFor(m, ar, portrait, bw, bh, st.sizeFrac);
    const zBlend = TW.saturate((st.zoom - 1) / 2);
    // Cua biển ở 3× lùi khung phóng về ~1.95× và dịch nhẹ về phía trước để thấy cả mai sần lẫn đôi càng
    const effZoom = m.form === 'crab' ? (1 + (st.zoom - 1) * 0.48) : st.zoom;
    const th = fit.th * (1 - 0.58 * zBlend), cz = Math.cos(th), sz = Math.sin(th), S = fit.S * effZoom;
    const ent = 1 - Math.pow(1 - Math.min(1, st.t / 0.85), 3), pop = st.k * (0.70 + 0.30 * ent);
    // Cá đuối & cua biển xoay nghiêng roll lớn để lộ rõ cánh/mai & càng; mực nghiêng vừa lộ vây thoi; cá ngựa đứng thẳng
    const baseRoll = m.form === 'remora' ? .60 : m.form === 'flying-fish' ? .91 : m.form === 'barreleye' ? .35 : m.form === 'ray' ? 0.92 : m.form === 'crab' ? 1.12 : m.form === 'squid' ? 0.66 : m.form === 'eel' ? 0.24 : (m.form === 'sunfish' || m.form === 'pomfret') ? 0.10 : m.form === 'seahorse' ? 0.06 : 0.18;
    // 05/12: thay dòng chữ hướng dẫn bằng một lần giãy nhẹ khi cá vừa hiện (gợi ý kéo ngang để xoay)
    const wig = st.t > 1.0 && st.t < 2.2 ? Math.sin(Math.PI * (st.t - 1.0) / 1.2) : 0;
    const yaw = st.yaw + (m.form === 'crab' ? 1.25 : 0) + 0.30 * Math.sin(st.t * 0.68) + (1 - ent) * 1.35 + 0.42 * wig * Math.sin((st.t - 1.0) * 10.5);
    const roll = baseRoll + 0.07 * Math.sin(st.t * 0.95);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(roll), sx = Math.sin(roll);
    const a00 = cy, a01 = 0, a02 = sy, a10 = sx * sy, a11 = cx, a12 = -sx * cy, a20 = -cx * sy, a21 = sx, a22 = cx * cy;
    R[0] = cz * a00 + sz * a10; R[3] = cz * a01 + sz * a11; R[6] = cz * a02 + sz * a12;
    R[1] = -sz * a00 + cz * a10; R[4] = -sz * a01 + cz * a11; R[7] = -sz * a02 + cz * a12;
    R[2] = a20; R[5] = a21; R[8] = a22;
    const swimRate = golden ? 2.35 : st.sizeFrac < 0.25 ? 4.8 : 3.5;
    const swim = st.t * swimRate, amp = (golden ? 0.056 : 0.042) * (0.75 + 0.25 * Math.sin(st.t * 0.6));
    const oy = 1 - (top + bot) - (1 - ent) * 0.42 + 0.014 * Math.sin(st.t * 1.35) + 0.06 * zBlend;
    const headBias = m.form === 'crab' ? 0.16 * zBlend : (m.formId > 0 && m.formId < 11) ? 0 : m.len * 0.11 * TW.smoothstep(1.65, 2.55, bw * effZoom) * Math.cos(st.yaw);
    const fcx = fit.cx - headBias;
    // Cá nóc phồng căng nảy nhẹ trong 0.7s đầu khi khoe cá
    const inflate = m.form === 'puffer'
      ? TW.smoothstep(0.05, 0.72, st.t) * (1.0 + 0.08 * Math.sin(st.t * 4.5))
      : 0;

    gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms); gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const common = (p) => {
      p.use();
      gl.uniformMatrix3fv(p.loc('uR'), false, R);
      p.set4f('uS', S * pop, S * pop * ar, -fcx * S * pop, oy - fit.cy * S * pop * ar);
      p.set4f('uA', swim, amp, m.midX, look.body.headRatio);
      p.set4f('uForm', m.formId, inflate, st.mutId, st.t);
    };
    common(bodyProg); setLook(bodyProg, finProg, look, rLvl); bodyProg.use(); m.body.draw();
    if (m.fins || m.solid) {
      common(finProg);
      const fw = look.tail.flowWave || 0.3;
      finProg.set4f('uFw', 0.036 + 0.095 * fw, 0.016 + 0.055 * fw, 0.028 + 0.038 * fw, st.t * (golden ? 2.6 : 4.5));
      if (m.solid) m.solid.draw();
      if (m.fins) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        m.fins.draw();
        gl.depthMask(true);
      }
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.rs);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch);
    gl.disable(gl.DEPTH_TEST);
    const isAbyss = st.id === 'hac-ngu', isSword = st.id === 'ca-kiem-anh-kim';
    const bg = isSword ? ['#031921', '#116861'] : (st.mutant && BG[st.mutant]) || (isAbyss ? ['#030408', '#1c0c10'] : null) || BG[st.rarity] || BG.common;
    const c0 = lin(bg[0]).map((v) => Math.pow(v, 1 / 2.2)), c1 = lin(bg[1]).map((v) => Math.pow(v, 1 / 2.2));
    bgProg.use().set4f('uB', st.k, st.t, rLvl, ar);
    bgProg.set1f('uSizeK', Math.min(1, st.sizeFrac * (0.65 + 0.35 * st.zoom)));
    bgProg.set1f('uMut', isSword ? 6.0 : st.mutId > 0 ? st.mutId : (isAbyss ? 5.0 : 0.0));
    bgProg.set3fv('uC0', c0); bgProg.set3fv('uC1', c1);
    TW.glx.drawFS();
    const cardDim = TW.smoothstep(1.25, 2.6, st.zoom) * TW.smoothstep(0.42, 0.82, st.sizeFrac);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    blitProg.use().setTex('uT', 0, T.tex); blitProg.set2f('uK', Math.min(1, st.k * 1.2), cardDim);
    TW.glx.drawFS();
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
  }

  TW.show = { init, open, close, drag, draw, setZoom, toggleZoom, state: st };
})();
