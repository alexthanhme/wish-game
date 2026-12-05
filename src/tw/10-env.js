  // ============================================================================
  // TIDEWRIGHT — 10-env.js
  // Shared game state (TW.state), the Env uniform block (UBO binding 0), global
  // look-dev (moon / sun / fog / ambient derived from storm + dawn), the wave
  // function (identical on CPU and GPU) and the shared GLSL chunks:
  //   <env> <waves> <light> <fog>
  // OWNER: lead. Other modules must not edit this file.
  // ============================================================================
  (function () {
    'use strict';
    const TW = window.TW, M = TW.M;
    const env = (TW.env = {});

    // ---------------------------------------------------------------------------
    // Shared state. Game logic writes it, everything else reads it.
    // ---------------------------------------------------------------------------
    TW.state = {
      time: 0,          // seconds of simulated time (drives all animation; do not use performance.now for visuals)
      dt: 0,            // seconds since previous frame (clamped)
      frame: 0,
      phase: 'title',   // 'title' | 'sailing' | 'paused' | 'ending' | 'free' (free = sailing on after the ending)
      // Boat. heading h: forward = (sin h, 0, cos h). Local axes: +Z bow, +X starboard(right when looking to bow is -X; see contract), +Y up.
      boat: { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, vx: 0, vz: 0, speed: 0, rudder: 0, sail: 0.7, boom: 0.5, luff: 0, hull: 1, aground: 0 },
      lantern: { oil: 1, intensity: 1, flicker: 1 },
      wind: { dirX: 0.5, dirZ: 0.866, speed: 14, gust: 0 },   // dir = unit vector the wind blows TOWARD
      storm: 0.8,       // 0 calm .. 1 full gale. drives sea height, fog, cloud darkness
      rain: 0.6,        // 0..1
      flash: 0,         // lightning flash brightness, 0..~1.5, decays fast
      lightning: { x: 0, y: 420, z: 900, seed: 1 },            // position of the most recent bolt
      dawn: 0,          // 0 night .. 1 full sunrise (ending)
      tide: 0,          // sea level offset in metres
      vortexStrength: 0,// 0..1 strength of the maelstrom at TW.world.vortex
      litCount: 0,
      cam: { pos: [0, 5.5, -15], target: [0, 1.6, 0], up: [0, 1, 0], fov: 55, near: 0.3, far: 7000 },
    };

    // ---------------------------------------------------------------------------
    // Wave set. Directions are fixed (relative to the prevailing wind) so phases stay continuous.
    // [wavelength m, amplitude m at full storm, steepness Qc, direction offset rad]
    // ---------------------------------------------------------------------------
    env.prevailing = Math.atan2(0.5, 0.866); // angle a: wind blows toward (sin a, cos a)
    env.waveSet = [
      [97.0, 2.20, 0.80, 0.0],
      [61.0, 1.40, 0.82, 0.36],
      [37.0, 0.82, 0.86, -0.44],
      [23.0, 0.46, 0.88, 0.78],
      [14.3, 0.24, 0.90, -0.93],
      [9.1, 0.125, 0.85, 0.22],
      [5.7, 0.064, 0.80, 1.38],
      [3.3, 0.030, 0.70, -1.27],
    ];
    env.seaCalm = 0.38;   // WISH: độ cao sóng khi trời êm đủ rõ nhịp lượn (bản trước 0.24 quá phẳng)
    env.seaScale = 1; // global multiplier on wave amplitude (set from storm each frame)
    const NW = 8;
    const waveA = new Float32Array(NW * 4), waveB = new Float32Array(NW * 4);
    function rebuildWaves(storm01) {
      const st = storm01 === undefined ? 0.5 : storm01;
      const midScale = TW.lerp(0.55, 1.0, st) * (env.fogWaveK || 1);
      for (let i = 0; i < NW; i++) {
        const w = env.waveSet[i], a = env.prevailing + w[3];
        const speed = Math.sqrt((9.81 * w[0]) / (2 * Math.PI));
        const sc = i >= 3 ? midScale : env.seaScale;
        waveA[i * 4] = Math.sin(a); waveA[i * 4 + 1] = Math.cos(a); waveA[i * 4 + 2] = w[2]; waveA[i * 4 + 3] = w[0];
        waveB[i * 4] = speed; waveB[i * 4 + 1] = w[1] * sc; waveB[i * 4 + 2] = i * 1.7; waveB[i * 4 + 3] = 0;
      }
    }
    rebuildWaves(0.04);

    // Shallow-water attenuation: waves shrink over shoals and in the lee of the land.
    env.waveAtten = function (x, z) {
      const h = TW.world && TW.world.heightAt ? TW.world.heightAt(x, z) : -200;
      const t = TW.saturate((-h - 0.5) / 22.0);
      return 0.16 + 0.84 * t * t * (3 - 2 * t);
    };

    // Raw Gerstner displacement of the rest point (x, z). Writes out.x/y/z (offset) and out.nx/ny/nz (unit normal).
    const _o = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0 };
    env.wave = function (x, z, out, t) {
      out = out || _o;
      if (t === undefined) t = TW.state.time;
      const att = env.waveAtten(x, z);
      let dx = 0, dy = 0, dz = 0, nx = 0, ny = 0, nz = 0;
      for (let i = 0; i < NW; i++) {
        const Dx = waveA[i * 4], Dz = waveA[i * 4 + 1], Q = waveA[i * 4 + 2], L = waveA[i * 4 + 3];
        const k = 6.283185307 / L, a = waveB[i * 4 + 1] * att;
        const ph = k * (Dx * x + Dz * z) - waveB[i * 4] * k * t + waveB[i * 4 + 2];
        const s = Math.sin(ph), c = Math.cos(ph), qa = Q * a, wa = k * a;
        dx += Dx * qa * c; dz += Dz * qa * c; dy += a * s;
        nx -= Dx * wa * c; nz -= Dz * wa * c; ny -= Q * wa * s;
      }
      // maelstrom funnel
      const vs = TW.state.vortexStrength, vx = TW.world && TW.world.vortex;
      if (vs > 0.001 && vx) {
        const ox = x - vx.x, oz = z - vx.z, R = vx.r, s2 = R * R * 0.30;
        const f = vs * Math.exp(-(ox * ox + oz * oz) / s2), D = R * 0.16;
        dy -= D * f; nx -= (D * 2 * ox / s2) * f; nz -= (D * 2 * oz / s2) * f;
      }
      out.x = dx; out.y = dy + TW.state.tide; out.z = dz;
      const l = Math.hypot(nx, 1 + ny, nz) || 1;
      out.nx = nx / l; out.ny = (1 + ny) / l; out.nz = nz / l;
      return out;
    };
    // Water surface height (and normal) AT world position (x, z) — inverts the horizontal Gerstner shift (2 iterations).
    env.seaHeightRaw = function (x, z, out, t) {
      out = out || _o;
      env.wave(x, z, out, t);
      let px = x - out.x, pz = z - out.z;
      env.wave(px, pz, out, t);
      px = x - out.x; pz = z - out.z;
      env.wave(px, pz, out, t);
      return out.y;
    };
    // WISH 05/12: quanh thúng, mặt nước ôm theo mặt phẳng mớn nước của thúng (khớp với shader biển),
    // nên sóng không bao giờ trùm qua vành. boatPlane do boat.js cập nhật mỗi khung.
    env.boatPlane = { on: 0, x: 0, y: 0, z: 0, gx: 0, gz: 0, r0: 1.25, r1: 4.6 };
    env.seaHeight = function (x, z, out, t) {
      const y = env.seaHeightRaw(x, z, out, t), bp = env.boatPlane;
      if (!bp.on || t !== undefined) return y;
      const ox = x - bp.x, oz = z - bp.z, d = Math.hypot(ox, oz);
      if (d >= bp.r1) return y;
      const k = TW.saturate((d - bp.r0) / (bp.r1 - bp.r0)), w = (1 - k * k * (3 - 2 * k)) * bp.on;
      return y + (bp.y + bp.gx * ox + bp.gz * oz - y) * w;
    };

    // ---------------------------------------------------------------------------
    // Env uniform block (std140, binding 0). 260 floats.
    // ---------------------------------------------------------------------------
    const O = {
      view: 0, proj: 16, viewProj: 32, invViewProj: 48, camPos: 64, screen: 68, moonDir: 72, moonColor: 76, sunDir: 80, sunColor: 84,
      ambient: 88, weather: 92, wind: 96, fogColor: 100, lantern: 104, lanternColor: 108, lightningPos: 112, boat: 116, boatVel: 120, vortex: 124,
      misc: 128, beacons: 132, beaconCol: 164, waveA: 196, waveB: 228, SIZE: 260
    };
    const buf = new Float32Array(O.SIZE);
    env.data = buf; env.offsets = O;
    let ubo = null;
    env.view = buf.subarray(0, 16); env.proj = buf.subarray(16, 32); env.viewProj = buf.subarray(32, 48); env.invViewProj = buf.subarray(48, 64);
    env.sceneW = 1; env.sceneH = 1; // size of the scene render target; set by TW.post.resize via env.setSceneSize
    env.setSceneSize = function (w, h) { env.sceneW = w; env.sceneH = h; };

    // look-dev outputs (linear HDR radiance), readable by JS modules too
    env.look = { moonDir: [0, 1, 0], moonColor: [0, 0, 0], sunDir: [0, 1, 0], sunColor: [0, 0, 0], ambient: [0, 0, 0], fogColor: [0, 0, 0], fogDensity: 0.001, noon: 0, sunset: 0, starVis: 1, fogMood: 0 };

    env.init = function () {
      const gl = TW.gl;
      ubo = gl.createBuffer();
      gl.bindBuffer(gl.UNIFORM_BUFFER, ubo);
      gl.bufferData(gl.UNIFORM_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
      gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
    };

    const set4 = (o, a, b, c, d) => { buf[o] = a; buf[o + 1] = b; buf[o + 2] = c; buf[o + 3] = d; };
    const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const LANTERN_LOCAL = (env.lanternLocal = [-0.84, 0.68, -0.68]);   // WISH: đèn bão treo trên cọc thấp ở cạp sau bên trái, nâng theo mớn nổi mới của thúng
    const boatMat = M.create();
    // Model matrix of the boat from TW.state.boat: T(x,y,z) * Ry(heading) * Rx(pitch) * Rz(roll)
    TW.boatMatrix = function (out) {
      const b = TW.state.boat;
      return M.fromTRS(out || boatMat, b.x, b.y, b.z, b.heading, b.pitch, b.roll);
    };
    env.lanternWorld = [0, 2, 0];

    // Called once per frame by main BEFORE rendering: derives lighting from state, builds camera matrices, uploads the UBO.
    env.update = function () {
      const S = TW.state, gl = TW.gl, L = env.look, cam = S.cam;
      const storm = TW.saturate(S.storm), dawn = TW.saturate(S.dawn), rain = TW.saturate(S.rain);
      const fogMood = TW.saturate(S.fogMood || 0), cloudDim = TW.saturate(S.cloudDim !== undefined ? S.cloudDim : storm * 0.88);

      // --- sea state ---
      env.fogWaveK = 1 - 0.24 * fogMood;
      // WISH: mỗi vùng biển có cỡ sóng riêng — Vịnh lặng hơn, Khơi xa sóng lừng cao hơn, Vực Sâu dềnh chậm
      const zoneNow = TW.stages && TW.stages.current ? TW.stages.current() : 0;
      const zoneK = zoneNow < 0.5 ? 0.80 : zoneNow < 1.5 ? 1.20 : 0.95;
      env.zoneWaveK = env.zoneWaveK === undefined ? zoneK : env.zoneWaveK + (zoneK - env.zoneWaveK) * 0.02;
      env.seaScale = TW.lerp(env.seaCalm, 1.0, storm) * env.fogWaveK * env.zoneWaveK;
      rebuildWaves(storm);

      // --- camera ---
      const aspect = env.sceneW / Math.max(1, env.sceneH);
      M.lookAt(env.view, cam.pos, cam.target, cam.up);
      M.perspective(env.proj, (cam.fov * Math.PI) / 180, aspect, cam.near, cam.far);
      M.multiply(env.viewProj, env.proj, env.view);
      M.invert(env.invViewProj, env.viewProj);

      // --- look-dev: full 24h cycle (night -> sunrise -> azure midday -> crimson sunset -> starry night) ---
      const qNight = TW.q.has('night') && TW.q.get('night') !== '0';
      const qDawn = TW.q.has('dawn') && TW.q.get('dawn') !== '0';
      let hr = S.hour !== undefined ? S.hour : (CV.logic && CV.logic.clock ? CV.logic.clock.now().hour : 5.5);
      if (TW.q.has('hour')) hr = ((TW.qf('hour', hr) % 24) + 24) % 24;
      else if (qNight) hr = 22.5;
      else if (qDawn) hr = 5.42;
      if (qNight || qDawn) { S.hour = hr; S.night = hr >= 19.5 || hr < 5; }
      const dawnVal = qNight ? 0 : qDawn ? Math.max(dawn, 0.88) : dawn;

      // Mặt trời mọc 04:45–06:30 rực rỡ ở chân trời phía trước-phải, lên cao buổi trưa, lặn 18:45 phía trước-trái (nằm trọn trong khung dọc 9:19)
      const sunSpan = (hr - 5.0) / 13.75;
      const sunArc = TW.clamp(sunSpan, 0, 1) * Math.PI;
      const sunTrueEl = (hr >= 4.65 && hr <= 19.3) ? Math.sin(sunSpan * Math.PI) * 0.78 : -0.25;
      const sunVisEl = (hr >= 4.65 && hr <= 19.3) ? (sunTrueEl > 0 ? 0.032 + 0.215 * Math.pow(Math.sin(sunArc), 0.75) : sunTrueEl) : -0.25;
      const sunAzX = -Math.cos(sunArc) * 0.20;
      L.sunDir = TW.V.norm([sunAzX, sunVisEl, 0.96]);

      // Mặt trăng mọc 18:15, treo sáng trên bầu trời đêm phía trước mũi thuyền để soi đường trăng bạc, lặn 05:45
      const nhr = hr < 12 ? hr + 24 : hr;
      const moonSpan = (nhr - 18.15) / 11.6;
      const moonArc = TW.clamp(moonSpan, 0, 1) * Math.PI;
      const moonEl = (nhr >= 17.7 && nhr <= 30.1) ? Math.sin(moonArc) * 0.21 + 0.035 : -0.25;
      const moonAzX = Math.cos(moonArc) * 0.18;
      L.moonDir = TW.V.norm([moonAzX, moonEl, 0.96]);

      const dayUp = TW.smoothstep(-0.04, 0.11, sunTrueEl);
      const noon = TW.smoothstep(0.24, 0.68, sunTrueEl) * (1 - 0.55 * cloudDim);
      const golden = dayUp * (1 - TW.smoothstep(0.08, 0.46, sunTrueEl));
      const isDusk = hr > 12 ? 1 : 0;
      const sunset = golden * isDusk;
      const sunrise = golden * (1 - isDusk);
      const night = 1 - TW.smoothstep(-0.06, 0.10, sunTrueEl);
      const starVis = night * (1 - TW.smoothstep(0.28, 0.76, Math.max(storm, fogMood * 0.9)));

      L.noon = noon; L.sunset = sunset; L.starVis = starVis; L.fogMood = fogMood;

      const moonVis = TW.smoothstep(-0.02, 0.09, moonEl) * (1 - 0.88 * dayUp);
      const moonI = TW.lerp(1.25, 0.46, Math.max(storm, fogMood * 0.7)) * moonVis;
      L.moonColor = [0.56 * moonI, 0.74 * moonI, 0.98 * moonI];

      const sunClear = TW.lerp(1.0, 0.18, cloudDim) * TW.lerp(1.0, 0.45, fogMood);
      const sunI = dayUp * TW.lerp(5.2, 5.7, noon) * (1 + 0.22 * sunrise) * sunClear;
      const sunR = 1.0;
      const sunG = TW.lerp(sunset ? 0.34 : 0.46, 0.86, TW.smoothstep(0.04, 0.48, sunTrueEl));
      const sunB = TW.lerp(sunset ? 0.12 : 0.20, 0.74, TW.smoothstep(0.06, 0.52, sunTrueEl));
      L.sunColor = [sunR * sunI, sunG * sunI, sunB * sunI];

      const ambNight = V3scale([0.056, 0.088, 0.145], TW.lerp(1.35, 0.72, storm));
      const ambDawn  = sunset ? [0.38, 0.23, 0.31] : [0.46, 0.32, 0.37];
      const ambNoon  = mix3([0.36, 0.48, 0.62], [0.16, 0.20, 0.26], cloudDim);
      L.ambient = mix3(ambNight, mix3(ambDawn, ambNoon, TW.smoothstep(0.14, 0.55, sunTrueEl)), dayUp);

      const fogN = mix3([0.026, 0.046, 0.082], [0.038, 0.046, 0.064], storm);
      const fogGold = sunset ? [0.48, 0.19, 0.18] : [0.58, 0.28, 0.24];
      const fogDay = mix3([0.34, 0.48, 0.60], [0.12, 0.15, 0.20], cloudDim);
      let fogBase = mix3(fogN, mix3(fogGold, fogDay, TW.smoothstep(0.12, 0.52, sunTrueEl)), dayUp);
      if (fogMood > 0.01) {
        const mistTint = mix3([0.09, 0.12, 0.16], [0.46, 0.50, 0.54], dayUp);
        fogBase = mix3(fogBase, mistTint, fogMood * 0.78);
      }
      L.fogColor = fogBase;
      L.fogDensity = TW.lerp(0.00042, 0.00130, storm) * TW.lerp(1.0, 0.62, noon) + rain * 0.00048 + fogMood * 0.0036;

      // --- lantern world position ---
      TW.boatMatrix(boatMat);
      const lw = M.transformPoint(boatMat, LANTERN_LOCAL);
      env.lanternWorld = lw;
      const lI = S.lantern.intensity * S.lantern.flicker;

      // --- Hải đăng (05/12): một ngọn đèn trên mũi đá, mỗi vùng thấy ở một khoảng cách; cùng pha quay ở cả ba vùng.
      // Vịnh: bóng tháp xa lệch phải khung nhìn; Khơi xa: tháp trên mỏm đá cách ~230 m; Vực sâu: chỉ còn ánh đèn ở chân trời.
      const LH = env.lighthouse || (env.lighthouse = { on: 0, t: S.time });
      const lz = zoneNow | 0, lhR = lz === 0 ? 700 : lz === 1 ? 230 : 2600, lhAz = lz === 1 ? -0.16 : -0.125;
      LH.zone = lz; LH.x = S.boat.x + Math.sin(lhAz) * lhR; LH.z = S.boat.z + Math.cos(lhAz) * lhR; LH.y = lz === 0 ? 33.0 : 25.4;   // Vịnh: tháp cao gấp 1.3
      // ngày tắt; chạng vạng bật dần; rạng đông tắt dần; trời mù/bão nặng thì bật cả ban ngày
      const lhWant = Math.max(1 - TW.smoothstep(-0.03, 0.10, sunTrueEl), TW.smoothstep(0.55, 0.85, Math.max(storm, fogMood)));
      const lhDt = TW.clamp(S.time - LH.t, 0, 0.25); LH.t = S.time;
      LH.on = TW.q.has('lh') ? TW.qf('lh', 1) : (S.frame < 3 ? lhWant : LH.on + (lhWant - LH.on) * (1 - Math.exp(-lhDt * 0.7)));
      LH.angle = TW.q.has('lhang') ? TW.qf('lhang', 0) : (S.time / 9.0) * Math.PI * 2;   // lhang= chỉ để chụp ảnh kiểm tra  // một vòng 9 giây
      const lhTrail = TW.quality && TW.quality.auto === true && TW.quality.scale < 0.86 ? 0 : 1;      // tự hạ chất lượng: bỏ vệt trên nước trước

      // --- fill the block ---
      set4(O.camPos, cam.pos[0], cam.pos[1], cam.pos[2], S.time);
      set4(O.screen, env.sceneW, env.sceneH, 1 / env.sceneW, 1 / env.sceneH);
      set4(O.moonDir, L.moonDir[0], L.moonDir[1], L.moonDir[2], noon);
      set4(O.moonColor, L.moonColor[0], L.moonColor[1], L.moonColor[2], sunset);
      set4(O.sunDir, L.sunDir[0], L.sunDir[1], L.sunDir[2], starVis);
      set4(O.sunColor, L.sunColor[0], L.sunColor[1], L.sunColor[2], fogMood);
      set4(O.ambient, L.ambient[0], L.ambient[1], L.ambient[2], 0.4);
      set4(O.weather, storm, rain, S.flash, dawnVal);
      set4(O.wind, S.wind.dirX, S.wind.dirZ, S.wind.speed * (1 + S.wind.gust), S.tide);
      set4(O.fogColor, L.fogColor[0], L.fogColor[1], L.fogColor[2], L.fogDensity);
      set4(O.lantern, lw[0], lw[1], lw[2], lI);
      set4(O.lanternColor, 1.0, 0.56, 0.20, TW.lerp(4.4, 26.0, dayUp));
      set4(O.lightningPos, S.lightning.x, S.lightning.y, S.lightning.z, S.lightning.seed);
      set4(O.boat, S.boat.x, S.boat.y, S.boat.z, S.boat.heading);
      set4(O.boatVel, S.boat.vx, S.boat.vz, S.boat.speed, S.boat.hull);
      const vx = TW.world && TW.world.vortex;
      if (vx) set4(O.vortex, vx.x, vx.z, vx.r, S.vortexStrength); else set4(O.vortex, 0, 0, 1, 0);
      set4(O.beacons, LH.x, LH.y, LH.z, LH.on);
      // v2 (05/12): chùm quay thẳng vào thuyền thì không rửa sáng cả mặt nước; cảnh cá mập (nhìn từ trên) chỉ là một dải hẹp quét qua
      const lhShark = TW.q.get('sharkdemo') === '1';
      const lhToBoat = Math.atan2(S.boat.x - LH.x, S.boat.z - LH.z);
      const lhFaceBoat = Math.pow(Math.max(Math.cos(LH.angle - lhToBoat), 0), 8);
      set4(O.beacons + 4, Math.sin(LH.angle), Math.cos(LH.angle), lhShark ? 0.075 : 1.0, lhShark ? 0.24 : 0.09 * (1 - 0.9 * lhFaceBoat));
      set4(O.beaconCol, 1.0, 0.86, 0.60, lz === 0 ? 95 : 1100);   // w: chiều dài tắt dần của chùm (m); Vịnh ~1/4 bề ngang màn
      set4(O.beaconCol + 4, lhShark ? 0 : lz === 0 ? 0.60 : lz === 1 ? 1.0 : 0.85, lz === 2 ? 0 : TW.smoothstep(0.05, 0.25, sunTrueEl), lhTrail * (lz === 0 ? 0.25 : lz === 1 ? 1 : 0.7), lhShark ? 0 : lz === 2 ? 0.10 : 0.015);
      set4(O.misc, 0, NW, TW.quality ? TW.quality.level : 1, env.seaScale);
      buf.set(waveA, O.waveA); buf.set(waveB, O.waveB);
      gl.bindBuffer(gl.UNIFORM_BUFFER, ubo);
      gl.bufferSubData(gl.UNIFORM_BUFFER, 0, buf);
      gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
      // keep the shared textures bound on their reserved units
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, TW.glx.noiseTex);
      if (TW.world && TW.world.mapTex) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, TW.world.mapTex); }
      gl.activeTexture(gl.TEXTURE0);
    };
    function V3scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }

    // Project a world point to scene-target pixel coords (for DOM overlays). Returns [x01, y01(top=0), w] (w<=0: behind camera)
    env.project = function (p) {
      const m = env.viewProj, x = p[0], y = p[1], z = p[2];
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      const cx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, cy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
      return [cx * 0.5 + 0.5, 0.5 - cy * 0.5, w];
    };

    // ===========================================================================
    // GLSL chunks
    // ===========================================================================
    TW.glsl.env = `
layout(std140) uniform Env {
  mat4 uView; mat4 uProj; mat4 uViewProj; mat4 uInvViewProj;
  vec4 uCamPos;       // xyz camera position, w = time (s)
  vec4 uScreen;       // scene target: w, h, 1/w, 1/h
  vec4 uMoonDir;      // xyz = unit vector TOWARD the moon
  vec4 uMoonColor;    // rgb = moon radiance (already scaled by cloud cover / dawn)
  vec4 uSunDir;       // xyz = unit vector TOWARD the dawn sun
  vec4 uSunColor;     // rgb = sun radiance (0 at night)
  vec4 uAmbient;      // rgb = sky ambient radiance, w = ground-bounce fraction
  vec4 uWeather;      // x storm 0..1, y rain 0..1, z lightning flash 0..1.5, w dawn 0..1
  vec4 uWind;         // xy = wind direction in the xz plane (blows TOWARD), z = speed m/s (with gusts), w = tide (m)
  vec4 uFogColor;     // rgb base fog colour, w = density (1/m)
  vec4 uLantern;      // xyz world position of the skiff's lantern, w = intensity 0..~1.3 (0 = out)
  vec4 uLanternColor; // rgb, w = radius (m)
  vec4 uLightningPos; // xyz world position of the latest bolt, w = seed
  vec4 uBoat;         // xyz boat position, w = heading (rad). forward = (sin h, 0, cos h)
  vec4 uBoatVel;      // x = vx, y = vz, z = speed (m/s), w = hull 0..1
  vec4 uVortex;       // xy = maelstrom centre (world x, z), z = radius (m), w = strength 0..1
  vec4 uMisc;         // x = beacon count, y = wave count, z = quality level 0..2, w = sea scale
  vec4 uBeacons[8];   // unused (always zero); kept so the block layout and offsets stay put
  vec4 uBeaconCol[8]; // unused (always zero)
  vec4 uWaveA[8];     // xy = direction (xz plane), z = steepness, w = wavelength (m)
  vec4 uWaveB[8];     // x = phase speed (m/s), y = amplitude (m), z = phase offset
};
#define uTime (uCamPos.w)
#define uStorm (uWeather.x)
#define uRain (uWeather.y)
#define uFlash (uWeather.z)
#define uDawn (uWeather.w)
#define uNoon (uMoonDir.w)
#define uSunset (uMoonColor.w)
#define uStarVis (uSunDir.w)
#define uFogMood (uSunColor.w)
#define TW_WORLD_HALF 1536.0
uniform sampler2D uWorldMap; // unit 7 (auto-bound). RGBA16F over world xz in [-1536, 1536]^2. R = terrain height (m; <0 = seabed), G = distance to nearest shore (m, 0 on land, clamped 250), B = island mask/biome noise, A = reserved
vec2 twWorldUV(vec2 xz){ return xz/(2.0*TW_WORLD_HALF)+0.5; }
vec4 twWorld(vec2 xz){ return textureLod(uWorldMap, twWorldUV(xz), 0.0); }
// ---- Hải đăng (05/12). uBeacons[0] = buồng đèn (xyz) + độ bật đèn 0..1; uBeacons[1] = hướng chùm (cos, sin), cao chùm.
// uBeaconCol[0].rgb = màu đèn; uBeaconCol[1] = x độ đậm chùm trong sương, y lấp lánh kính ban ngày, z vệt trên nước (0 khi tự hạ chất lượng), w nhịp sương xa.
// (uMisc.x vẫn = 0 nên các ô này không đụng tới "Heartlight" cũ của bầu trời.)
#define uLhOn (uBeacons[0].w)
vec3 twLhDir(){ return normalize(vec3(uBeacons[1].x, -0.030, uBeacons[1].y)); }
float twLhR(float u){ return 1.1 + u*0.052; }
// tán xạ của chùm sáng trong sương dọc tia nhìn O + D*t, t trong [0, tMax] (đi từ buồng đèn ra, không chiếu ngược)
vec3 twLhBeam(vec3 O, vec3 D, float tMax){
  if (uLhOn < 0.003) return vec3(0.0);
  vec3 Lp = uBeacons[0].xyz, B = twLhDir(), w0 = O - Lp;
  float b = dot(D, B), den = max(1.0 - b*b, 1e-4);
  float s = clamp((b*dot(B, w0) - dot(D, w0))/den, 0.0, tMax);
  vec3 P = O + D*s; float u = dot(P - Lp, B), uc = max(u, 0.0);
  float r = twLhR(uc); vec3 q = P - Lp - B*uc;
  // nhìn dọc trục chùm (đang bị quét qua mặt) thì tích phân tán xạ phải có trần, không thì cả màn trắng xoá
  float k = min(exp(-dot(q, q)/(r*r))/(r*max(sqrt(den), 0.30)), 0.12)*(0.12 + 0.88*smoothstep(0.0, 90.0, s));
  // người xem đứng trong nón chùm (chùm quay thẳng vào mắt): chỉ giữ vệt hướng về buồng đèn, không phủ sữa cả khung
  float uo = max(dot(w0, B), 0.0); vec3 qo = w0 - B*uo; float ro = twLhR(uo);
  float inside = exp(-dot(qo, qo)/(ro*ro*2.0))*step(2.0, uo);
  k *= 1.0 - inside*(1.0 - pow(max(dot(D, -w0/max(length(w0), 1e-3)), 0.0), 400.0));
  float fogT = exp(-s*uFogColor.w*0.7);
  return uBeaconCol[0].rgb*(uLhOn*uBeaconCol[1].x*k*fogT*exp(-uc/max(uBeaconCol[0].w, 1.0))*smoothstep(-6.0, 5.0, u));
}
// 1 khi chùm đang hướng thẳng vào điểm X (dùng cho loé sáng và nhịp sương)
float twLhFace(vec3 X, float sharp){
  vec3 toX = X - uBeacons[0].xyz; vec2 h = normalize(toX.xz + vec2(1e-4));
  return pow(max(dot(h, normalize(uBeacons[1].xy + vec2(1e-5))), 0.0), sharp);
}
// đốm đèn + quầng; loé khi chùm quét qua mắt. Ban ngày: một điểm kính bắt nắng.
vec3 twLhGlow(vec3 O, vec3 D, float tMax){
  vec3 toL = uBeacons[0].xyz - O; float dl = length(toL);
  if (dl > tMax + 3.0) return vec3(0.0);
  float c = dot(D, toL/dl), a2 = max(2.0*(1.0 - c), 0.0);
  float sz = max(1.3/dl, 0.0016), fogT = exp(-dl*uFogColor.w*0.7);
  float face = twLhFace(O, 36.0);
  float core = exp(-a2/(sz*sz)), halo = exp(-a2/(sz*sz*(22.0 + 18.0*face))), wide = exp(-a2/0.0016);
  vec3 lamp = uBeaconCol[0].rgb*(uLhOn*((core*1.6 + halo*0.22)*(0.55 + 4.0*face) + wide*0.05*face*uBeaconCol[1].x));
  vec3 day = uSunColor.rgb*(uBeaconCol[1].y*(1.0 - uLhOn)*exp(-a2/(sz*sz*0.35))*0.10*(0.6 + 0.4*sin(uTime*2.3)));   // v2: chỉ một điểm lấp lánh nhỏ
  return (lamp + day)*fogT;
}
// sương sát chân trời sáng lên rồi tối lại mỗi lần chùm quét về phía người chơi
vec3 twLhPulse(vec3 O, vec3 D){
  if (uLhOn < 0.003) return vec3(0.0);
  vec2 toL = normalize(uBeacons[0].xz - O.xz + vec2(1e-4));
  float near = pow(max(dot(normalize(D.xz + vec2(1e-5)), toL), 0.0), 3.0);
  return uBeaconCol[0].rgb*(uLhOn*uBeaconCol[1].w*twLhFace(O, 5.0)*near*exp(-abs(D.y)/0.045));
}
// mức chùm sáng chạm tới điểm P (quạt ngang của thấu kính, dày hơn theo phương đứng)
float twLhAt(vec3 P){
  if (uLhOn < 0.003) return 0.0;
  vec3 B = twLhDir(), q = P - uBeacons[0].xyz; float u = dot(q.xz, normalize(B.xz));
  if (u < 2.0) return 0.0;
  vec2 side = q.xz - normalize(B.xz)*u; float r = twLhR(u), rw = r*max(uBeacons[1].z, 0.05);
  float vert = (q.y + 0.030*u)/(r*3.2 + 6.0);
  return uLhOn*exp(-dot(side, side)/(rw*rw*1.6) - vert*vert)*(220.0*220.0/(220.0*220.0 + u*u));
}
`;

    TW.glsl.waves = `
#include <env>
// Shallow-water attenuation (matches TW.env.waveAtten)
float twWaveAtten(vec2 p){ float h = twWorld(p).r; float t = clamp((-h-0.5)/22.0, 0.0, 1.0); return 0.16 + 0.84*t*t*(3.0-2.0*t); }
// Gerstner displacement of rest point p (world xz). Returns offset (xyz); n = unit surface normal.
// crest = 0..1 "how pinched is the crest here" (use for foam / translucency).
float twWaveMinL = 0.0;   // caller may set before twWave(): trains shorter than this (m) are dropped, fading in up to 2x
vec3 twWave(vec2 p, out vec3 n, out float crest){
  float t = uTime; float att = twWaveAtten(p);
  vec3 d = vec3(0.0); vec3 nn = vec3(0.0); float pinch = 0.0;
  for (int i=0;i<8;i++){
    vec4 A = uWaveA[i]; vec4 B = uWaveB[i];
    float k = 6.283185307/A.w; float a = B.y*att*clamp(A.w/max(twWaveMinL, 1e-3) - 1.0, 0.0, 1.0);
    float ph = k*dot(A.xy,p) - B.x*k*t + B.z;
    float s = sin(ph), c = cos(ph); float qa = A.z*a, wa = k*a;
    d.x += A.x*qa*c; d.z += A.y*qa*c; d.y += a*s;
    nn.x -= A.x*wa*c; nn.z -= A.y*wa*c; nn.y -= A.z*wa*s;
    pinch += A.z*wa*s;
  }
  if (uVortex.w > 0.001){
    vec2 o = p - uVortex.xy; float R = uVortex.z; float s2 = R*R*0.30;
    float f = uVortex.w*exp(-dot(o,o)/s2); float D = R*0.16;
    d.y -= D*f; nn.xz -= (D*2.0*o/s2)*f;
  }
  d.y += uWind.w;
  crest = clamp(pinch, 0.0, 1.0);
  n = normalize(vec3(nn.x, 1.0+nn.y, nn.z));
  return d;
}
`;

    TW.glsl.fog = `
#include <env>
// Colour of the haze in view direction dir (unit, camera -> point). The sky MUST converge to this at the horizon.
vec3 twFogColor(vec3 dir){
  vec3 c = uFogColor.rgb;
  float md = max(dot(dir, uMoonDir.xyz), 0.0);
  c += uMoonColor.rgb*(0.055*pow(md, 5.0));
  vec3 sdir = normalize(vec3(uSunDir.x, max(uSunDir.y, 0.02), uSunDir.z));
  float sd = max(dot(normalize(vec3(dir.x, dir.y*0.6, dir.z)), sdir), 0.0);
  c += uSunColor.rgb*(0.045*pow(sd, 3.0) + 0.16*pow(sd, 28.0));
  c += vec3(0.50, 0.62, 0.95)*(uFlash*0.10);
  return c;
}
float twFogAmount(vec3 P){
  float d = distance(P, uCamPos.xyz);
  float hf = exp(-max(P.y, 0.0)*0.010);
  return 1.0 - exp(-d*uFogColor.w*mix(0.30, 1.0, hf));
}
vec3 twFog(vec3 col, vec3 P){ return mix(col, twFogColor(normalize(P-uCamPos.xyz)), twFogAmount(P)); }
`;

    TW.glsl.light = `
#include <env>
// --- shared painterly lighting (linear HDR). P world pos, N unit normal, V unit vector from P to camera. ---
vec3 twAmbient(vec3 N){ float up = N.y*0.5+0.5; return uAmbient.rgb*mix(uAmbient.w, 1.0, up); }
float twWrap(float ndl, float w){ return clamp((ndl+w)/(1.0+w), 0.0, 1.0); }
// lantern radiance arriving at P (no N term)
vec3 twLanternAt(vec3 P){
  vec3 L = uLantern.xyz - P; float d2 = dot(L,L); float r = uLanternColor.w; float r0 = r*0.22;
  float a = uLantern.w/(1.0 + d2/(r0*r0)); a *= clamp(1.0 - d2/(r*r*12.0), 0.0, 1.0);
  return uLanternColor.rgb*(a*5.5);
}
// total diffuse irradiance (wrap-lit for a soft, painted falloff)
vec3 twIrradiance(vec3 P, vec3 N){
  vec3 e = twAmbient(N);
  e += uMoonColor.rgb*twWrap(dot(N, uMoonDir.xyz), 0.35);
  e += uSunColor.rgb*twWrap(dot(N, uSunDir.xyz), 0.25);
  vec3 Lf = normalize(uLightningPos.xyz - P);
  e += vec3(0.62, 0.74, 1.0)*(uFlash*1.5*twWrap(dot(N, Lf), 0.3));
  vec3 Ll = uLantern.xyz - P;
  e += twLanternAt(P)*twWrap(dot(N, normalize(Ll)), 0.45);
  e += uBeaconCol[0].rgb*(twLhAt(P)*0.55*twWrap(dot(N, normalize(uBeacons[0].xyz - P)), 0.3));
  return e;
}
float twSpecTerm(vec3 N, vec3 V, vec3 L, float shin){ vec3 H = normalize(L+V); return pow(max(dot(N,H), 0.0), shin)*(shin+8.0)/25.0; }
// total specular radiance for a surface of roughness rough (0 mirror .. 1 matte)
vec3 twSpecular(vec3 P, vec3 N, vec3 V, float rough){
  float shin = mix(220.0, 6.0, clamp(rough, 0.0, 1.0));
  vec3 s = uMoonColor.rgb*twSpecTerm(N, V, uMoonDir.xyz, shin);
  s += uSunColor.rgb*twSpecTerm(N, V, uSunDir.xyz, shin);
  s += vec3(0.62, 0.74, 1.0)*(uFlash*1.4)*twSpecTerm(N, V, normalize(uLightningPos.xyz-P), shin);
  s += twLanternAt(P)*twSpecTerm(N, V, normalize(uLantern.xyz-P), shin);
  return s;
}
// convenience: fully lit opaque surface
vec3 twLight(vec3 P, vec3 N, vec3 V, vec3 albedo, float rough, float spec){
  return albedo*twIrradiance(P, N) + spec*twSpecular(P, N, V, rough);
}
`;
  })();

