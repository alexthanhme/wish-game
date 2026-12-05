  // ============================================================================
  // TIDEWRIGHT — 20-sky.js
  // The storm sky: a heavy, domain-warped cloud deck on a perspective plane with
  // a low ragged scud layer racing beneath it (parallax), a torn gap around the
  // moon with silver linings, sheet lightning inside the deck, slanted rain
  // veils under the cloud base, sea-level haze at the horizon, and a clean
  // peach -> pale-blue dawn with a few lit cloud bars.
  // Provides the <sky> GLSL chunk:  vec3 twSky(vec3 dir)  /  vec3 twSkyReflect(vec3 dir)
  // Both converge EXACTLY to twFogColor(dir) at dir.y <= 0.
  // Cloud drift is integrated on the CPU (so its speed can follow the storm) and
  // handed to every program that includes <sky> through `uniform vec4 uSkyDrift`
  // (TW.sky.drift; a program that never sets it simply gets a still sky).
  // OWNER: agent SKY-OCEAN.
  // ============================================================================
  (function () {
    'use strict';
    const TW = window.TW;

    TW.glsl.sky = `
#include <fog>
#include <noise>
// ---- <sky> ------------------------------------------------------------------
uniform vec4 uHeartA;     // the Heartlight ignition (never set: stays 0): x, z of the lamp, R = radius of the front (m, 0 = none), hush
uniform vec4 uHeartB;     // flash on the cloud underside, flash on the sea, glitter-path ramp, brightness of the rim of the front
uniform vec4 uSkyDrift;   // xy = drift of the high deck, zw = drift of the low scud (noise-uv units)
uniform vec4 uRainbow;    // x = intensity 0..1, y = center azimuth (rad), z = center elevation (rad), w = angular radius (rad)
// Cloud-plane coordinates: perspective toward the horizon (|p| ~ 8 there), lower deck in a gale.
vec2 twSkyUV(vec3 d){ return d.xz/(max(d.y, 0.0) + 0.115)*mix(1.12, 0.86, uStorm); }
// density threshold of the deck: a gale closes the sky, a calm opens it; noon & clear nights open wider
float twSkyThr(){ return mix(0.565, 0.365, uStorm) - 0.075*smoothstep(0.62, 0.84, uStorm) + 0.045*uDawn + 0.045*uNoon + 0.09*(1.0 - uDawn)*(1.0 - smoothstep(0.36, 0.65, uStorm)) - 0.06*uFogMood; }
// haze toward the horizon: general fog + coastal mist when uFogMood > 0
float twSkyHorizon(float y){
  float nightClear = (1.0 - uDawn)*(1.0 - smoothstep(0.20, 0.55, max(uStorm, uFogMood)));
  float e = max(mix(19.0, 11.0, uStorm) - 3.0*uRain + 6.0*uDawn + 14.0*nightClear - 9.5*uFogMood, 2.2);
  float base = max(pow(1.0 - y, e), 0.94*exp(-y*mix(36.0 + 18.0*nightClear, 14.0, max(uStorm, uFogMood))));
  return clamp(base + uFogMood*0.52*exp(-y*4.5), 0.0, 1.0);
}
// clear sky behind the deck: starry indigo night -> peach/gold/rose dawn -> azure midday -> crimson-violet sunset
vec3 twSkyBack(float y, float md, float sd, float D){
  vec3 night = mix(vec3(0.014, 0.026, 0.062), vec3(0.002, 0.005, 0.022), smoothstep(0.0, 0.34, y));
  night += uMoonColor.rgb*(0.015*pow(md, 7.0) + 0.075*pow(md, 34.0) + 0.22*pow(md, 175.0));
  vec3 dawnHor = mix(vec3(0.62, 0.25, 0.34), vec3(1.04, 0.48, 0.14), pow(sd, 1.35));
  vec3 dawnMid = mix(vec3(0.42, 0.20, 0.38), vec3(0.95, 0.44, 0.26), sd*sd);
  vec3 duskHor = mix(vec3(0.28, 0.13, 0.26), vec3(0.94, 0.25, 0.08), pow(sd, 1.5));
  vec3 goldHor = mix(dawnHor, duskHor, uSunset);
  vec3 goldZen = mix(vec3(0.075, 0.210, 0.440), vec3(0.048, 0.095, 0.250), uSunset);
  vec3 dawnSky = mix(goldHor, mix(dawnMid, goldZen, smoothstep(0.14, 0.58, y)), pow(smoothstep(0.0, 0.56, y), 0.78));
  dawnSky = mix(dawnSky, mix(goldHor, goldZen, pow(smoothstep(0.0, 0.55, y), 0.80)), uSunset);
  vec3 noonSky = mix(vec3(0.36, 0.58, 0.72), vec3(0.042, 0.215, 0.520), pow(smoothstep(0.0, 0.68, y), 0.75));
  vec3 day = mix(dawnSky, noonSky, uNoon);
  day += uSunColor.rgb*(0.036*pow(sd, 4.5) + 0.145*pow(sd, 48.0));
  return mix(night, day, D);
}
// radiance of the cloud itself. dens = density here, densL = density a step toward the light, tex = detail noise
vec3 twSkyCloud(vec3 d, float md, float sd, float D, float dens, float densL, float tex){
  float lit = exp(-densL*3.0);
  float belly = 1.0 - 0.65*dens;
  vec3 dayAmb = mix(mix(vec3(0.24, 0.14, 0.19), vec3(0.22, 0.11, 0.14), uSunset), vec3(0.42, 0.47, 0.54)*mix(1.0, 0.38, uStorm), uNoon);
  vec3 amb = mix(vec3(0.030, 0.034, 0.054)*mix(1.35, 0.66, uStorm), dayAmb, D);
  vec3 c = amb*belly;
  float lining = mix(0.30, 1.20, smoothstep(0.36, 0.66, tex));
  c += uMoonColor.rgb*(lit*(mix(0.12, 0.065, uStorm) + 0.22*pow(md, 3.0) + 0.62*pow(md, 18.0)*lining)*(1.15 - 1.0*dens));
  c += uMoonColor.rgb*(0.20*pow(md, 40.0)*(1.0 - dens)*(1.0 - dens)*lining);
  c += uSunColor.rgb*(mix(lit, 1.0, 0.30)*(0.045 + 0.065*sd*sd + 0.24*pow(sd, 11.0))*(1.14 - 0.60*dens));
  vec3 Lf = normalize(uLightningPos.xyz - uCamPos.xyz);
  float fd = max(dot(d, Lf), 0.0);
  c += vec3(0.55, 0.68, 1.0)*(uFlash*(0.050 + 0.32*pow(fd, 3.0) + 1.9*pow(fd, 20.0))*(0.06 + 2.3*smoothstep(0.36, 0.72, tex))*(1.2 - 0.9*dens));
  return c;
}
vec3 twSkyStars(vec3 d){
  vec2 g1 = d.xz/(1.0 + d.y)*56.0; vec2 id1 = floor(g1); vec2 h1 = twHash22(id1);
  vec2 f1 = fract(g1) - 0.5 - (h1 - 0.5)*0.72;
  float twk = 0.68 + 0.32*sin(uTime*(1.9 + 2.6*h1.y) + h1.x*31.0);
  float s1 = smoothstep(0.155, 0.0, length(f1))*step(0.885, twHash(id1 + 7.31))*(0.70 + 1.35*h1.x*h1.x)*twk;
  vec3 s1c = mix(vec3(0.76, 0.88, 1.0), vec3(1.0, 0.90, 0.72), h1.y);
  vec2 g2 = d.xz/(1.0 + d.y)*124.0 + 13.7; vec2 id2 = floor(g2); vec2 h2 = twHash22(id2);
  vec2 f2 = fract(g2) - 0.5 - (h2 - 0.5)*0.7;
  float s2 = smoothstep(0.135, 0.0, length(f2))*step(0.910, twHash(id2 + 3.19))*0.75;
  // Dải ngân hà vắt chéo khung trời đêm dọc (d.y = 0.04..0.32), có lõi sáng, khe bụi tối và cụm sao li ti
  float mwp = dot(d, normalize(vec3(0.55, 0.80, -0.15)));
  float mwa = atan(d.x, d.z);
  vec4 mn = twTexNoise(vec2(mwa*2.2 + 0.3, mwp*4.5 + 0.5));
  vec4 mn2 = twTexNoise(vec2(mwa*6.5 - 0.7, mwp*11.0));
  float mwBand = exp(-pow((mwp + (mn.r - 0.5)*0.075)/0.115, 2.0))*smoothstep(0.02, 0.11, d.y);
  float mwRift = 1.0 - 0.62*exp(-pow((mwp - (mn.g - 0.5)*0.045)/0.026, 2.0))*(0.55 + 0.45*mn2.r);
  float mwDust = smoothstep(0.18, 0.78, mn.r*0.60 + mn2.g*0.40);
  vec3 mwCol = mix(vec3(0.20, 0.42, 0.92), vec3(0.76, 0.54, 1.00), mn.b)*mwBand*mwRift*(0.16 + 0.36*mwDust);
  mwCol += vec3(0.92, 0.96, 1.0)*mwBand*mwRift*smoothstep(0.62, 0.92, mn2.b)*0.42;
  // Sao băng hiếm: vụt chéo nhẹ trên nền trời cao mỗi ~11 giây
  vec3 meteor = vec3(0.0);
  float tM = uTime + 8.5, cyc = floor(tM/11.0), ph = fract(tM/11.0);
  if (ph < 0.095) {
    float p = ph/0.095;
    vec2 hm = twHash22(vec2(cyc*1.37, cyc*4.19));
    vec2 p0 = vec2(-0.18 + hm.x*0.26, 0.24 + hm.y*0.10);
    vec2 vel = normalize(vec2(0.82 + 0.2*hm.y, -0.45 - 0.18*hm.x))*0.28;
    vec2 head = p0 + vel*p;
    vec2 cur = vec2(d.x/max(d.z, 0.25), d.y) - head;
    float along = dot(cur, -normalize(vel)), perp = abs(dot(cur, vec2(-normalize(vel).y, normalize(vel).x)));
    float streak = smoothstep(0.0040, 0.0, perp)*smoothstep(0.0, 0.007, along)*exp(-along*16.0)*step(0.0, d.z);
    float env = sin(p*3.14159);
    meteor = vec3(0.92, 0.97, 1.0)*(streak*env*3.2);
  }
  return (s1c*s1 + vec3(0.80, 0.90, 1.0)*s2)*smoothstep(0.015, 0.09, d.y) + mwCol + meteor;
}
// Phổ 6 màu cầu vồng quang học mượt
vec3 twRainbowSpec(float t){
  vec3 c = clamp(1.5 - abs(vec3(t*6.0 - 4.8, t*6.0 - 3.0, t*6.0 - 1.2)), 0.0, 1.0);
  c.r = max(c.r, clamp(1.0 - abs(t*6.0 - 0.25), 0.0, 1.0)*0.55);
  return c*c;
}

// Full-quality sky radiance for a unit view direction (10 noise fetches).
vec3 twSky(vec3 dir, float zone){
  vec3 d = normalize(dir);
  vec3 fogc = twFogColor(d);
  float y = clamp(d.y, 0.0, 1.0);
  float mdr = dot(d, uMoonDir.xyz), sdr = dot(d, uSunDir.xyz);
  float md = max(mdr, 0.0), sd = max(sdr, 0.0);
  float D = smoothstep(0.05, 0.9, uDawn);
  float St = uStorm;
  vec2 p = twSkyUV(d);
  vec2 wv = uSkyDrift.xy, ws = uSkyDrift.zw;

  // --- the high deck: heavy, turbulent, domain-warped
  vec4 w0 = twTexNoise(p*0.019 + wv*0.4 + vec2(0.31, 0.77));
  vec2 pc = p + (w0.rg - 0.5)*mix(3.0, 4.8, St);
  float base = twTexNoise(pc*0.050 + wv).r;
  vec4 det = twTexNoise(pc*0.163 + wv*1.8 + vec2(0.5, 0.1));
  float fine = twTexNoise(pc*0.59 + wv*3.3).g;
  vec2 lxz = normalize(mix(uMoonDir.xz, uSunDir.xz, D) + vec2(1e-4));
  float baseL = twTexNoise((pc + lxz*1.1)*0.050 + wv).r;
  float thr = twSkyThr();
  // the torn gap around the moon: erode the density so the hole has ragged, noisy edges
  int hbi = int(uMisc.x) - 1;
  vec4 HB = uBeacons[max(hbi, 0)]; float hlit = hbi >= 0 ? clamp(HB.w, 0.0, 1.0) : 0.0;
  float hnear = hbi >= 0 ? 1.0 - smoothstep(260.0, 750.0, length(HB.xz - uCamPos.xz)) : 0.0;      // the gale sits heaviest over the Heartlight
  float gale = smoothstep(0.70, 0.86, St);
  float hgale = hnear*smoothstep(0.55, 0.80, St)*(1.0 - smoothstep(0.10, 0.45, uDawn));        // over the Heartlight the deck stays shut until the lamp opens it
  float gapK = (1.0 - 0.5*D)*(1.0 - 0.94*hgale);
  float gap = pow(smoothstep(mix(0.895, 0.925, gale), 0.998, md + (w0.b - 0.45)*0.09 + (det.g - 0.5)*0.11), 1.7)*gapK;
  // The Heartlight breaks the gale as an EVENT: from the moment the lamp catches a circular front races out through the
  // deck from the point above it (radius uHeartA.z, the same front that sweeps the sea). Inside it the deck is gone;
  // AT it the cloud is piled into a ragged rim, lit warm gold from the lamp side; outside it the storm stands untouched,
  // its underside warmed by the lamp. Before ignition there is no clearing at all.
  float hR = uHeartA.z, hush = uHeartA.w, hon = step(1.0, hR);
  vec2 hQ = d.xz/max(d.y, 0.03)*340.0 - (uHeartA.xy - uCamPos.xz);              // metres along the deck from the point above the lamp
  float hrd = length(hQ);
  // Near the Heartlight the deck is looked at from right underneath, where the sky's own (perspective) noise is stretched
  // smooth; so there it gets three more octaves laid out in metres on the deck plane (billows ~300 m, ~90 m, wisps ~25 m),
  // and a fourth tap a step toward the lamp that says which faces of the billows are turned to it.
  float wl = hnear*smoothstep(0.07, 0.30, d.y);
  vec4 n1 = vec4(0.5), n2 = vec4(0.5), n3 = vec4(0.5); float n2L = 0.5;
  if (hnear > 0.001){
    n1 = mix(n1, twTexNoise(hQ*(1.0/2600.0) + wv*0.6), wl);
    n2 = mix(n2, twTexNoise(hQ*(1.0/760.0) + wv*1.7 + vec2(0.37, 0.11)), wl);
    n3 = mix(n3, twTexNoise(hQ*(1.0/230.0) + wv*4.0 + vec2(0.71, 0.53)), wl);
    n2L = mix(0.5, twTexNoise((hQ - hQ*(85.0/max(hrd, 1.0)))*(1.0/760.0) + wv*1.7 + vec2(0.37, 0.11)).r, wl);
  }
  float hbil = (n2.r - 0.5)*0.30 + (n3.g - 0.5)*0.16 + (n1.g - 0.5)*0.16;       // the churning ceiling
  float hfc = clamp(0.5 + (n2.r - n2L)*7.5 + (n3.g - 0.5)*0.9, 0.0, 1.0);       // billow faces turned to the lamp
  // the front: its radius wanders by a fifth along its length, and it does not CUT the cloud, it erodes it over a wide
  // band: thin cloud opens first (holes ahead of the front), thick cloud lasts (veils and islands trailing into the hole)
  float hrn = hrd*(1.0 + (n1.r - 0.5)*0.95 + (w0.b - 0.45)*0.30 + (det.g - 0.5)*0.26 + (fine - 0.5)*0.14) + (n2.r - 0.5)*150.0 + (n3.g - 0.5)*60.0;
  float hclear = hon*(1.0 - smoothstep(hR*0.55 - 20.0, hR*1.12 + 20.0, hrn));
  float hex = smoothstep(0.04, 0.50, hclear);                                   // how open this cloud stands to the lamp
  float hfl = uHeartB.x*exp(-hrd*hrd/(270.0*270.0));                            // T0: a pool of gold in the cloud right above the lamp, like a ceiling above a fire
  float hglow = hlit*exp(-hrd/330.0);                                           // the lamp lights the cloud above it
  float hi = det.r*0.30 + fine*0.10 - gap*0.27 - hclear*0.72 - 0.40*D*smoothstep(0.955, 0.998, sd) + hbil + (0.20*hnear*gale + 0.16*hush)*(1.0 - hclear);
  float hsoft = 0.16*wl*hon;                                 // the torn edge thins out through veils
  float dens = smoothstep(thr - 0.03, thr + 0.17 + hsoft, base*0.60 + hi);
  float densL = smoothstep(thr - 0.03, thr + 0.17 + hsoft, baseL*0.60 + hi);
  float aDeck = smoothstep(0.0, 0.60, dens);                 // a wide, soft edge: no hard rim round the gaps

  // --- low scud: a nearer plane of ragged rags racing downwind under the deck (the parallax sells the gale)
  vec2 qs = d.xz/(y + 0.20)*0.60;
  vec4 s0 = twTexNoise(qs*0.105 + ws + (w0.gb - 0.5)*0.22);
  float s1 = twTexNoise(qs*0.36 + ws*2.2 + vec2(0.7, 0.2)).g;
  float sthr = mix(0.700, 0.545, St) + 0.10*D;
  float sn = s0.r*0.62 + s1*0.38 - gap*0.16 - hclear*0.50 + hbil*0.5;
  float scud = smoothstep(sthr, sthr + 0.15, sn);
  float scudL = smoothstep(sthr - 0.07, sthr + 0.06, sn)*(1.0 - scud);     // the thin torn rim

  // --- what is behind everything: stars only show through true holes, never through thin cloud
  float Dc = max(D, hclear*smoothstep(0.03, 0.45, uDawn)*0.60);
  vec3 back = twSkyBack(y, md, sd, Dc);
  float hole = (1.0 - aDeck*0.82)*(1.0 - smoothstep(0.0, 0.32, scud + scudL));
  back += twSkyStars(d)*(uStarVis*(1.0 - Dc)*hole*mix(1.15, 0.28, St)*(1.0 - hush));
  // the moon: a limb-darkened disc with faint maria, a soft edge and a three-stop silver corona
  vec3 mU = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonDir.xyz)); vec3 mV = cross(uMoonDir.xyz, mU);
  vec2 mp = vec2(dot(d, mU), dot(d, mV))/0.048; float mr = length(mp); float mfront = step(0.0, mdr)*step(-0.02, uMoonDir.y);
  float mdisc = smoothstep(1.0, 0.92, mr)*mfront;
  float limb = mix(0.74, 1.0, sqrt(max(1.0 - mr*mr, 0.0)));
  float maria = 1.0 - 0.30*smoothstep(0.36, 0.66, twNoise(mp*1.7 + 4.3)*0.6 + twNoise(mp*3.9 + 9.1)*0.4);
  float mg = max(uMoonColor.g, 1e-3), mo = max(mr - 1.0, 0.0);
  back += uMoonColor.rgb*vec3(1.12, 1.02, 0.88)*(min(2.4, 1.25/mg)*mdisc*limb*maria*(1.0 - 0.88*smoothstep(0.15, 0.45, uDawn)));
  back += uMoonColor.rgb*((0.24*exp(-mo*3.0) + 0.14*exp(-mo*0.85) + 0.07*exp(-mo*0.26))*(1.0 - mdisc)*mfront*(1.0 - 0.85*smoothstep(0.15, 0.45, uDawn)));
  // the sun: clear glowing solar disc + warm golden/sunset corona
  float sr = sqrt(max(2.0*(1.0 - sdr), 0.0))/0.033, so = max(sr - 1.0, 0.0), sK = length(uSunColor.rgb)*0.14*step(-0.03, uSunDir.y);
  float sdisc = 1.0 - smoothstep(.84, 1.06, sr);
  vec3 sCore = mix(vec3(1.0, 0.86, 0.62), vec3(1.0, 0.56, 0.26), uSunset);
  vec3 sGlow = mix(vec3(1.0, 0.72, 0.42), vec3(1.0, 0.38, 0.14), uSunset);
  back += sCore*(sK*sdisc*mix(6.5, 16.5, sqrt(max(1.0 - sr*sr, 0.0))));
  back += sGlow*(sK*(2.8*exp(-so*2.3) + 1.2*exp(-so*0.75) + 0.48*exp(-so*0.22))*(1.0 - .45*sdisc));

  vec3 cl = twSkyCloud(d, md, sd, D, dens, densL, det.g);
  // a heavy ceiling has form: paler underbellies, darker folds (small range, but present)
  cl *= mix(1.0, 0.58 + 0.90*smoothstep(0.30, 0.72, n2.r*0.6 + n3.g*0.4), wl*(1.0 - 0.7*D));
  vec3 hcol = uBeaconCol[max(hbi, 0)].rgb*hglow;
  // the lamp's light on the cloud is SHADED by the billows: faces turned to it glow, the rest stays storm
  cl += mix(hcol, vec3(dot(hcol, vec3(0.333))), 0.12)*(0.11*(0.16 + 1.25*hfc*hfc)*(1.0 - 0.5*dens));
  cl += vec3(1.0, 0.60, 0.24)*(hfl*0.66*(0.14 + 1.30*hfc*hfc)*(1.0 - 0.45*dens));
  // the torn edge of the retreating storm: cloud that the front has opened to the lamp is lit cream-gold on the faces
  // turned to it, orange in the turn, and falls to deep storm blue-grey within a front-width; brightest where it is
  // thick. Later the gold cools to moonlit silver, and to rose as the dawn comes.
  float hsil = smoothstep(650.0, 1700.0, hR);
  vec3 hrc = mix(vec3(1.0, 0.48, 0.18)*0.50, vec3(1.0, 0.89, 0.66), hfc*hex);
  hrc = mix(mix(hrc, vec3(0.62, 0.72, 0.90)*(0.45*dot(hrc, vec3(0.333))), hsil), vec3(1.0, 0.60, 0.55)*dot(hrc, vec3(0.333)), D);
  cl += hrc*(hon*hex*uHeartB.w*0.85*(0.07 + 0.93*hfc*hfc)*(0.30 + 0.70*dens));
  cl *= 1.0 - 0.42*hush;                                                             // the breath before: darker, flatter
  vec3 col = mix(back, cl, aDeck);
  col += vec3(1.0, 0.70, 0.40)*(sK*(1.2*exp(-so*2.4) + 0.55*exp(-so*0.75) + 0.22*exp(-so*0.22))*aDeck);   // the sun's glare comes through thin cloud too

  // scud: dark bellies against whatever is behind, a bright torn rim where the moon (or the low sun) is behind it
  vec3 sc = mix(vec3(0.020, 0.023, 0.036)*mix(1.25, 0.70, St), vec3(0.200, 0.140, 0.150), D)*(1.0 - 0.35*s1)*(1.0 - 0.40*hush);
  sc += uMoonColor.rgb*(0.018 + 0.20*pow(md, 4.0)) + uSunColor.rgb*(0.030 + 0.10*pow(sd, 4.0));
  vec3 Lf = normalize(uLightningPos.xyz - uCamPos.xyz);
  sc += vec3(0.55, 0.68, 1.0)*(uFlash*(0.03 + 0.5*pow(max(dot(d, Lf), 0.0), 6.0)));
  vec3 rim = uMoonColor.rgb*(0.03 + 0.55*pow(md, 10.0)*(0.4 + 1.2*s1)) + uSunColor.rgb*(0.06 + 0.45*pow(sd, 8.0));
  sc += hcol*0.12 + vec3(1.0, 0.60, 0.24)*(hfl*0.20);
  col = mix(col, sc, smoothstep(0.0, 0.7, scud)*0.94);
  col += rim*(scudL*0.26*(0.35 + 1.3*s0.g));

  // --- dawn: a few thin cloud bars low toward the sun, gold along their edges, violet in their shadow + gentle sunbeams
  vec2 az = d.xz/max(length(d.xz), 1e-3);
  vec2 sh = normalize(uSunDir.xz + vec2(1e-4)); float saz = dot(az, sh);
  vec4 cb = twTexNoise(vec2((az.x*sh.y - az.y*sh.x)*0.55 + wv.x*0.3, y*5.5 + 0.17));
  float bars = smoothstep(0.455, 0.60, cb.r*0.7 + cb.g*0.3)*D*smoothstep(0.035, 0.09, y)*smoothstep(0.40, 0.16, y)*smoothstep(-0.2, 0.75, saz);
  bars *= 1.0 - smoothstep(0.975, 0.998, sd);                  // nothing hangs across the sun's face
  col = mix(col, vec3(0.28, 0.14, 0.28) + uSunColor.rgb*0.014, bars*0.74);
  col += uSunColor.rgb*(bars*(1.0 - bars)*4.0*0.21*(0.35 + 0.65*max(saz, 0.0)*max(saz, 0.0)));
  // Tia nắng bình minh tỏa nhẹ trên chân trời (không raymarch, 0 texture fetch thêm)
  float dawnBeamK = D*(1.0 - uNoon)*(1.0 - uSunset)*(1.0 - St*0.7)*smoothstep(0.55, 0.96, sd);
  if (dawnBeamK > 0.004) {
    vec2 sunOff = vec2(az.x*sh.y - az.y*sh.x, y - max(uSunDir.y, 0.02));
    float rayAng = atan(sunOff.y, sunOff.x);
    float rays = pow(0.5 + 0.5*sin(rayAng*11.0 + uTime*0.06)*sin(rayAng*7.0 - 0.8), 2.2);
    col += vec3(1.0, 0.66, 0.34)*(rays*dawnBeamK*0.18*smoothstep(0.01, 0.14, y)*smoothstep(0.42, 0.08, y));
  }

  // --- rain: veils hanging from the cloud base toward the horizon, leaning downwind; visible both day and night
  vec4 rn = twTexNoise(az*0.80 + vec2(0.5, 0.8660254)*(y*mix(0.35, 0.80, St)) + ws*0.10);
  float veil = smoothstep(0.42, 0.72, rn.r*0.75 + rn.g*0.25)*smoothstep(mix(0.22, 0.32, St), 0.03, y)*uRain*(1.0 - 0.30*uNoon);
  // broad curtains, mostly a shade darker than what hangs behind them, a few catching a little haze-light
  vec3 veilc = col*mix(0.58, 0.80, smoothstep(0.40, 0.70, rn.b)) + fogc*0.10;
  col = mix(col, veilc, veil*0.62);

  // --- cầu vồng chân trời: vòm quang phổ đặt chếch phía trước lọt trọn khung dọc 9:19
  if (uRainbow.x > 0.004) {
    vec3 rc = vec3(sin(uRainbow.y)*cos(uRainbow.z), sin(uRainbow.z), cos(uRainbow.y)*cos(uRainbow.z));
    float ang = acos(clamp(dot(d, rc), -1.0, 1.0));
    float r0 = uRainbow.w, bw = 0.036;
    float t1 = (ang - (r0 - bw*0.5))/bw;
    float m1 = smoothstep(0.0, 0.16, t1)*(1.0 - smoothstep(0.84, 1.0, t1));
    float t2 = 1.0 - (ang - (r0 + 0.056 - bw*0.65))/(bw*1.25);
    float m2 = smoothstep(0.0, 0.22, t2)*(1.0 - smoothstep(0.78, 1.0, t2))*0.32;
    float mask = smoothstep(0.005, 0.055, y)*(1.0 - 0.42*scud)*uRainbow.x;
    vec3 rb = twRainbowSpec(clamp(t1, 0.0, 1.0))*m1 + twRainbowSpec(clamp(t2, 0.0, 1.0))*m2;
    col += rb*(mask*(0.58 + 0.40*D));
  }

  if(zone < .5){
    float clearDay = smoothstep(.12,.56,uDawn)*(1.-smoothstep(.30,.92,St))*(1.-smoothstep(.58,.97,uSunset));
    float luminance=dot(col,vec3(.2126,.7152,.0722));
    vec3 exposed=col/(1.+2.4*luminance);
    vec3 air=mix(vec3(.21,.31,.37),vec3(.029,.115,.24),smoothstep(.0,.32,y));
    vec3 cloud=mix(air,vec3(.31,.38,.44),clamp(aDeck*.81+scud*.44,0.,.87));
    vec3 lit=cloud*.82+exposed*.15+vec3(.32,.19,.075)*exp(-so*1.12)*.48;
    lit+=vec3(3.8,2.85,1.62)*(exp(-sr*sr*6.)+.47*exp(-sr*sr*1.65)+.08*exp(-sr*sr*.18))*(1.-aDeck*.63)*sK/(.08+sK);
    col=mix(col,lit,clearDay);
    fogc=mix(fogc,vec3(.23,.34,.40),clearDay*.92);
  }
  return mix(col, fogc, twSkyHorizon(y));
}

// Cheaper, softer sky for water reflections (2 fetches): fewer octaves, no scud / stars / discs / veils.
// Shared horizon colour for the sky and the far water in the abyss.
vec3 twAbyssAir(vec3 c){
  float l = dot(c, vec3(0.21,0.72,0.07));
  return (l/(1.0+2.5*l))*vec3(0.29,0.26,0.32)*mix(0.9,0.68,uDawn);
}
// Low fog bank of the abyss: the sky's first degrees and the far water share it, so the horizon melts.
vec3 twAbyssBank(vec3 fogc){
  float l = dot(fogc, vec3(0.3, 0.5, 0.2));
  return mix(vec3(0.050, 0.046, 0.078) + uMoonColor.rgb*0.035, vec3(0.30, 0.27, 0.34)*(0.35 + l), smoothstep(0.1, 0.6, uDawn));
}
vec3 twSkyReflect(vec3 dir){
  vec3 d = normalize(dir);
  vec3 fogc = twFogColor(d);
  float y = clamp(d.y, 0.0, 1.0);
  float md = max(dot(d, uMoonDir.xyz), 0.0), sd = max(dot(d, uSunDir.xyz), 0.0);
  float D = smoothstep(0.05, 0.9, uDawn);
  vec2 p = twSkyUV(d);
  vec2 wv = uSkyDrift.xy;
  vec4 w0 = twTexNoise(p*0.019 + wv*0.4 + vec2(0.31, 0.77));
  vec2 pc = p + (w0.rg - 0.5)*3.4;
  float base = twTexNoise(pc*0.050 + wv).r;
  // Deliberately soft: a rough sea mirrors the sky's broad values, never a readable picture of the cloud edges or of
  // the torn gap round the moon (that showed up as pale hard-edged sheets on the water). The moon itself arrives as glints.
  float gap = smoothstep(0.78, 1.0, md)*(1.0 - 0.5*D);
  float dens = smoothstep(twSkyThr() - 0.20, twSkyThr() + 0.36, base*0.60 + 0.20 - gap*0.22);
  float mds = min(md, 0.94), sds = min(sd, 0.92);          // the discs' tight halos are left to the water's own glints
  vec3 back = twSkyBack(y, mds, sds, D);
  vec3 cl = twSkyCloud(d, mds, sds, D, dens, dens*0.75, 0.5);
  vec3 col = mix(back, cl, smoothstep(0.0, 0.9, dens));
  return mix(col, fogc, twSkyHorizon(y));
}
`;

    let prog = null;
    const drift = new Float32Array(4);
    const rainbowU = new Float32Array([0, 0.05, -0.04, 0.23]);
    const rbState = { on: false, t: 0, dur: 50, az: 0.05, rolledDay: -1, prevRain: 0, rainCd: 0 };
    const qRainbow = () => TW.q && TW.q.has('rainbow') && TW.q.get('rainbow') !== '0';
    function camAz() {
      const c = TW.state && TW.state.cam;
      return c ? Math.atan2(c.target[0] - c.pos[0], c.target[2] - c.pos[2]) : 0;
    }
    function triggerRainbow(dur) {
      rbState.on = true; rbState.t = 0; rbState.dur = dur || (42 + Math.random() * 18);
      rbState.az = camAz() + 0.05;
    }
    TW.sky = {
      drift,   // xy = high deck, zw = low scud; set as `uSkyDrift` by every program that includes <sky>
      rainbow: rbState,
      triggerRainbow,
      init() {
        prog = TW.glx.program(TW.glsl.fsvs, `
#include <sky>
uniform float uSeaZone;
in vec2 vUV; out vec4 o;
void main(){
  vec4 p = uInvViewProj*vec4(vUV*2.0 - 1.0, 1.0, 1.0);
  vec3 d = normalize(p.xyz/p.w - uCamPos.xyz);
  vec3 c = twSky(d, uSeaZone);
  vec3 fogc = twFogColor(d);
  vec2 az = normalize(d.xz + vec2(1e-5));
  float ang = atan(d.z, d.x);
  float nightK = 1.0 - smoothstep(0.10, 0.55, uDawn);
  float murk = max(uStorm, uFogMood);
  float fl = dot(fogc, vec3(0.3, 0.5, 0.2));
  vec2 sunAz = normalize(uSunDir.xz + vec2(1e-4)), moonAz = normalize(uMoonDir.xz + vec2(1e-4));
  if (uSeaZone < 0.5) {
    // VỊNH: ba lớp đảo đá vôi chìm trong sương, lớp xa nhạt dần vào màu trời; đêm có vài đốm đèn chài dưới chân đảo
    if (d.y < 0.15) {
      float vis = (1.0 - 0.80*smoothstep(0.25, 0.85, murk))*(1.0 - 0.45*uRain);
      float side = 0.5 + 0.5*dot(az, mix(moonAz, sunAz, smoothstep(0.05, 0.5, uDawn)));
      vec3 glowC = mix(uMoonColor.rgb*0.10, uSunColor.rgb*0.020, smoothstep(0.05, 0.5, uDawn));
      for (int k = 0; k < 3; k++) {
        float fk = float(k);
        float f = k == 0 ? 7.3 : (k == 1 ? 4.4 : 2.7);
        float H = k == 0 ? 0.034 : (k == 1 ? 0.056 : 0.088);
        float seed = 3.1 + fk*17.7;
        float n = twNoise(az*f + seed);
        float hump = pow(smoothstep(0.47 + 0.035*fk, 0.72 + 0.03*fk, n), 0.50);
        float sub = twNoise(az*f*3.3 + seed*1.7), tiny = twNoise(az*f*10.0 + seed*0.6);
        float tower = smoothstep(0.50, 0.63, twNoise(az*f*4.6 + seed*2.1));      // vách đá vôi dựng đứng, đỉnh tròn
        float h = H*hump*(0.26 + 0.40*sub + 0.46*tower*(0.55 + 0.45*tiny))*(0.94 + 0.12*tiny) - 0.0035*(1.0 - hump);
        float m = smoothstep(h + 0.0012, h - 0.0012, d.y)*step(0.004, h)*vis;
        float air = k == 0 ? 0.70 : (k == 1 ? 0.45 : 0.16);                // how much of the far air sits in front of this layer
        vec3 rock = fogc*mix(mix(vec3(0.050, 0.100, 0.125), vec3(0.085, 0.150, 0.105), side), vec3(0.30, 0.36, 0.46), nightK);
        float streak = twNoise(vec2(ang*70.0 + fk*9.0, d.y*120.0));
        rock *= 0.90 + 0.20*streak*(1.0 - air);
        rock += glowC*(side*side*smoothstep(h - 0.022, h, d.y)*(1.0 - air*0.6));       // light catching the crowns
        vec3 lay = mix(rock, fogc, air);
        lay = mix(lay, fogc, (0.86 - 0.14*fk)*exp(-max(d.y, 0.0)/(0.008 + 0.003*fk)));  // sương là là mặt nước che chân đảo
        float face=.35+.65*smoothstep(.25,.78,sub*.6+streak*.4);
        vec3 cliff=mix(vec3(.044,.092,.127),vec3(.145,.225,.25),face)*(1.-.12*fk);
        vec3 mist=vec3(.31,.405,.46);
        cliff=mix(cliff,mist,air+.14*(1.-air)*exp(-max(d.y,0.)*150.));
        lay=mix(lay,cliff,(1.-nightK)*vis);
        c = mix(c, lay, m);
        if (k > 0 && nightK > 0.01) {
          float cells = k == 1 ? 96.0 : 61.0;
          float u = ang*(cells/6.2831853) + fk*0.37, id = floor(u);
          float on = step(0.80, twHash(vec2(id, 4.0 + fk)))*step(0.012, h);
          vec2 q = vec2((fract(u) - 0.5)*(6.2831853/cells), d.y - 0.0045 - 0.003*twHash(vec2(id, 9.0)));
          float tw = 0.75 + 0.25*sin(uTime*(1.3 + 2.0*twHash(vec2(id, 2.0))) + id);
          c += vec3(1.0, 0.60, 0.22)*(on*vis*nightK*tw*(0.9*exp(-dot(q, q)*900000.0) + 0.10*exp(-dot(q, q)*60000.0)));
        }
      }
      // HẢI ĐĂNG xa (~700 m): mỏm đá + tháp thon, chìm trong sương như lớp đảo giữa; vạch đỏ và kính chỉ còn gợi ý
      vec2 lv = uBeacons[0].xz - uCamPos.xz; float ld = length(lv); vec2 lu = lv/ld;
      float lx = (az.x*lu.y - az.y*lu.x)/max(dot(az, lu), 0.2);       // độ lệch ngang (rad) so với trục tháp
      if (dot(az, lu) > 0.9 && abs(lx) < 30.0/ld) {
        float Y = (d.y*ld + uCamPos.y)/1.3, X = abs(lx)*ld/1.3;        // toạ độ mét trên mặt phẳng tháp (v2: cả cụm cao gấp 1.3)
        float rockW = mix(15.0, 3.6, smoothstep(-3.0, 7.2, Y)) + 1.6*(twNoise(vec2(Y*0.35, sign(lx)*3.0)) - 0.5);
        float rock = step(X, rockW)*step(Y, 7.2 + 0.9*twNoise(vec2(lx*ld*0.3, 1.0)));
        float tw = mix(2.6, 1.7, clamp((Y - 6.5)/17.5, 0.0, 1.0));
        float tower = step(X, tw)*step(6.5, Y)*step(Y, 24.0);
        float gal = step(X, 2.25)*step(24.0, Y)*step(Y, 24.4);
        float lan = step(X, 1.25)*step(24.4, Y)*step(Y, 26.6);
        float cap = step(X, 1.45*(1.0 - smoothstep(26.6, 28.3, Y)) + 0.12)*step(26.6, Y)*step(Y, 28.4);
        float sil = max(max(rock, tower), max(max(gal, lan), cap))*vis;
        float band = step(14.0, Y)*step(Y, 17.0)*tower;
        float lit = 0.5 + 0.5*dot(vec2(lu.y, -lu.x)*sign(lx), mix(moonAz, sunAz, smoothstep(0.05, 0.5, uDawn)));
        // thân tròn: một bên đón nắng, một bên khuất (không phẳng như giấy cắt)
        float cx = clamp(lx*ld/1.3/max(tw, 0.5), -1.0, 1.0), sunSide = sign(dot(vec2(lu.y, -lu.x), mix(moonAz, sunAz, smoothstep(0.05, 0.5, uDawn))) + 1e-4);
        float roundL = 0.42 + 0.58*clamp(0.5 + 0.5*(cx*sunSide*0.9 + sqrt(max(1.0 - cx*cx, 0.0))*0.45), 0.0, 1.0);
        vec3 body = mix(vec3(0.66, 0.63, 0.57), vec3(0.72, 0.24, 0.15), band)*roundL;
        vec3 stone = mix(vec3(0.16, 0.17, 0.16), vec3(0.25, 0.23, 0.19), lit);
        vec3 glass = vec3(0.30, 0.38, 0.40);
        vec3 tc = rock > 0.5 && tower < 0.5 ? stone : (lan > 0.5 ? glass : (cap > 0.5 || gal > 0.5 ? vec3(0.12, 0.13, 0.13) : body));
        tc *= mix(vec3(1.0), uSunColor.rgb*0.20 + vec3(0.25), 0.25);
        // đêm: bóng tháp tối, mờ trên nền trời (đậm hơn sương một chút để còn đọc được dáng)
        vec3 nightTc = fogc*mix(vec3(0.30, 0.36, 0.46), vec3(0.20, 0.21, 0.25), max(tower, max(lan, max(cap, gal))));
        tc = mix(tc, nightTc, nightK);
        vec3 lay = mix(tc, fogc, mix(0.58 + 0.15*murk, 0.34 + 0.25*murk, nightK));   // cùng lớp không khí với dãy đảo giữa
        lay = mix(lay, fogc, 0.80*exp(-max(d.y, 0.0)/0.010));         // sương là là che chân mỏm đá
        // ngày (v2): tháp cùng màu sương xanh nhạt như dãy đảo phía sau, chỉ sáng hơn chút ở mặt đón nắng; vạch son rất nhạt; không phát sáng
        float shade = clamp(0.5 + 0.5*(cx*sunSide*0.9 + sqrt(max(1.0 - cx*cx, 0.0))*0.45), 0.0, 1.0);
        vec3 dayT = mix(vec3(0.012, 0.035, 0.055), vec3(0.17, 0.235, 0.255), shade*shade);
        dayT = mix(dayT, dayT*vec3(1.6, 0.80, 0.70), 0.55*band);
        dayT = lan > 0.5 ? vec3(0.07, 0.10, 0.12) : (cap > 0.5 || gal > 0.5 ? vec3(0.06, 0.085, 0.10) : dayT);
        vec3 dayR = mix(vec3(0.030, 0.066, 0.092), vec3(0.085, 0.135, 0.155), lit);
        vec3 dayC = mix(rock > 0.5 && tower < 0.5 && lan < 0.5 && cap < 0.5 && gal < 0.5 ? dayR : dayT, vec3(0.31, 0.405, 0.46), 0.45 + 0.14*exp(-max(d.y, 0.0)*150.0));
        lay = mix(lay, dayC, 1.0 - nightK);
        c = mix(c, lay, sil);
      }
    }
  } else if (uSeaZone < 1.5) {
    // KHƠI XA: chân trời trống, xa xa những tháp mây vũ tích dựng đứng; đêm chớp lặng trong lòng mây; một con tàu hàng tí hon
    float open = 1.0 - smoothstep(0.30, 0.62, murk);
    if (d.y < 0.34 && open > 0.01) {
      float n = twNoise(az*2.3 + 5.7 + uSkyDrift.x*0.04);
      float mass = smoothstep(0.40, 0.72, n);
      float b1 = twNoise(vec2(ang*9.0, d.y*26.0) + 1.3 + uSkyDrift.x*0.1), b2 = twNoise(vec2(ang*24.0, d.y*70.0) + 7.9), b3 = twNoise(vec2(ang*61.0, d.y*170.0));
      float top = mass*(0.075 + 0.20*twNoise(az*5.1 + 9.2));
      float dn = top - d.y + (b1 - 0.5)*0.070*mass + (b2 - 0.5)*0.030 + (b3 - 0.5)*0.011;
      float m = smoothstep(0.0, 0.014, dn)*step(0.01, top)*open;
      float dL = twNoise(vec2(ang*9.0, d.y*26.0) + 1.3 + uSkyDrift.x*0.1 + vec2(0.0, 0.5));
      float lightSide = 0.5 + 0.5*dot(az, mix(moonAz, sunAz, smoothstep(0.05, 0.5, uDawn)));
      float lit = clamp(0.35 + 1.6*(b1 - dL) + 0.5*(b2 - 0.5) + 0.55*smoothstep(0.0, top + 0.01, d.y), 0.0, 1.0);
      vec3 shade = fogc*vec3(0.56, 0.63, 0.76);
      vec3 bright = mix(fogc, vec3(fl), 0.35)*1.22 + uSunColor.rgb*(0.030 + 0.045*lightSide)*smoothstep(0.05, 0.5, uDawn) + uMoonColor.rgb*(0.09*lightSide*nightK);
      vec3 cu = mix(shade, bright, lit);
      float cell = floor(ang*1.6 + 0.5), slot = floor(uTime*4.0);
      float zap = step(0.972, twHash(vec2(cell*3.1 + 1.0, slot))) + 0.5*step(0.972, twHash(vec2(cell*3.1 + 1.0, slot - 1.0)));
      cu += vec3(0.52, 0.62, 1.0)*(zap*nightK*0.20*(0.35 + 1.3*b1)*exp(-pow((ang*1.6 - cell)*2.4, 2.0)));
      cu = mix(cu, fogc, 0.90*exp(-max(d.y, 0.0)/0.022));
      c = mix(c, cu, m*0.94);
    }
    // con tàu: thân, cabin, cột; đêm có đèn cột trắng và đèn mạn đỏ
    float sx = (mod(ang - 0.9 - uTime*0.0005 + 3.14159265, 6.2831853) - 3.14159265), sy = d.y - 0.0018;
    if (abs(sx) < 0.03 && sy < 0.02) {
      float hull = step(abs(sx), 0.0125 - max(-sy, 0.0)*0.8)*step(-0.0015, sy)*step(sy, 0.0018);
      float cabin = step(abs(sx + 0.0082), 0.0026)*step(0.0018, sy)*step(sy, 0.0056);
      float boxes = step(abs(sx - 0.0020), 0.0062)*step(0.0018, sy)*step(sy, 0.0032);
      float mast = step(abs(sx + 0.0082), 0.00035)*step(0.0056, sy)*step(sy, 0.0082);
      float ship = max(max(hull, cabin), max(boxes, mast))*(1.0 - 0.9*smoothstep(0.2, 0.7, murk));
      c = mix(c, fogc*vec3(0.40, 0.44, 0.52), ship*0.78);
      vec2 l1 = vec2(sx + 0.0082, sy - 0.0086), l2 = vec2(sx - 0.0105, sy - 0.0024);
      c += (vec3(1.0, 0.93, 0.78)*exp(-dot(l1, l1)*2500000.0) + vec3(1.0, 0.22, 0.12)*0.7*exp(-dot(l2, l2)*3000000.0))*(nightK*(1.0 - murk));
    }
  } else {
    // VỰC SÂU: trời lặng, tối tím; sao và dải ngân hà rực hơn mọi nơi; sương thấp trôi là là mặt nước
    c = twAbyssAir(c);
    float clearK = (1.0 - smoothstep(0.25, 0.7, murk));
    c += twSkyStars(d)*(uStarVis*nightK*clearK*vec3(0.62, 0.70, 1.0)*0.85);
    vec4 fb = twTexNoise(vec2(ang*1.9 + uTime*0.004, d.y*7.0 + uTime*0.002));
    float bank = exp(-max(d.y, 0.0)/(0.030 + 0.050*fb.r))*mix(0.70, 0.45 + 0.55*fb.g, smoothstep(0.0, 0.03, d.y));
    c = mix(c, twAbyssBank(fogc), bank*0.80);
  }
  // HẢI ĐĂNG: chùm sáng quét trong sương, đốm đèn + loé khi chùm quét qua, nhịp sáng ở chân trời (cả ba vùng; ngày tắt)
  c += twLhBeam(uCamPos.xyz, d, 1e5) + twLhGlow(uCamPos.xyz, d, 1e5) + twLhPulse(uCamPos.xyz, d);
  // static dither: keeps the dark gradients from banding on 8-bit fallback targets
  c *= 1.0 + (twHash(gl_FragCoord.xy*0.731) - 0.5)*0.035;
  o = vec4(max(c, vec3(0.0)), 1.0);
}`, 'sky');
      },
      update(dt) {
        // the deck drifts downwind; the scud beneath it races. Both speed up with the gale and ease as the storm breaks.
        const S = TW.state;
        if (S.phase === 'paused' || !(dt > 0)) return;
        const st = TW.saturate(S.storm), sp = (0.0030 + 0.0085 * st) * dt, ss = (0.010 + 0.034 * st) * dt;
        drift[0] += 0.5 * sp; drift[1] += 0.8660254 * sp;
        drift[2] += 0.5 * ss; drift[3] += 0.8660254 * ss;
        for (let i = 0; i < 4; i++) if (drift[i] > 50) drift[i] -= 50;      // 50 is a whole number of tiles for every layer's multiplier
        // Cầu vồng tự nhiên: 18% mỗi ngày đẹp (ban ngày) hoặc ngay sau khi mưa tạnh, tồn tại 40–60s; ?rainbow ép hiện luôn
        if (qRainbow()) {
          rainbowU[0] = 1.0; rainbowU[1] = camAz() + 0.04; rainbowU[2] = -0.04; rainbowU[3] = 0.23;
          rbState.on = true;
        } else {
          const isDay = S.dawn > 0.35;
          const day = S.day || 1;
          if (rbState.rainCd > 0) rbState.rainCd -= dt;
          if (!rbState.on && isDay) {
            if (rbState.prevRain > 0.35 && S.rain < 0.14 && rbState.rainCd <= 0) {
              rbState.rainCd = 180;
              if (Math.random() < 0.55) triggerRainbow();
            } else if (rbState.rolledDay !== day && S.storm < 0.25 && S.rain < 0.05) {
              rbState.rolledDay = day;
              if (Math.random() < 0.18) triggerRainbow();
            }
          }
          rbState.prevRain = S.rain;
          if (rbState.on) {
            rbState.t += dt;
            const fade = TW.smoothstep(0, 4.0, rbState.t) * (1 - TW.smoothstep(rbState.dur - 5.5, rbState.dur, rbState.t));
            rainbowU[0] = fade * TW.smoothstep(0.15, 0.55, S.dawn);
            rainbowU[1] = rbState.az; rainbowU[2] = -0.04; rainbowU[3] = 0.23;
            if (rbState.t >= rbState.dur) { rbState.on = false; rainbowU[0] = 0; }
          } else {
            rainbowU[0] = 0;
          }
        }
      },
      draw() {
        if (!prog || !prog.ok) return;
        const gl = TW.gl;
        gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
        prog.use();
        prog.set1f("uSeaZone", TW.stages.current());
        gl.uniform4fv(prog.loc('uSkyDrift'), drift);
        gl.uniform4fv(prog.loc('uRainbow'), rainbowU);
        TW.glx.drawFS();
        gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
      },
    };
  })();

