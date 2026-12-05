(function () {
  'use strict';
  const TW = window.TW;
  const DURATION = 6.4;
  const CHANCE = 0.008;
  const RELEASE = 2.65;
  const TOUCH = 2.15;
  const preview = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === 'file:';
  const demo = preview && TW.q.get('starjelly') === '1';
  let pendingPreview = demo;
  let elapsed = -1, screen, ctx, reduced;
  const smooth = (a, b, t) => {
    const p = TW.saturate((t - a) / (b - a));
    return p * p * (3 - 2 * p);
  };

  function shouldAppear(progress, random = Math.random) {
    // A separate roll. Catch boosts, gear, weather and fish odds do not enter this calculation.
    return progress.family.day >= 2 && !progress.starJellySeen && random() < CHANCE;
  }

  function sound(freq, end, duration, volume, overtone) {
    const audio = TW.audio?.raw?.();
    if (!audio) return;
    const {ctx: ac, out} = audio, now = ac.currentTime;
    const tone = ac.createOscillator(), gain = ac.createGain();
    tone.frequency.setValueAtTime(freq, now);
    tone.frequency.exponentialRampToValueAtTime(end, now + duration);
    gain.gain.setValueAtTime(.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + .045);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    tone.connect(gain).connect(out);
    tone.onended = () => { tone.disconnect(); gain.disconnect(); };
    tone.start(now);
    tone.stop(now + duration);
    if (overtone) sound(freq * 2.01, end * 2.01, duration * .62, volume * .27, false);
  }

  function start() {
    screen = document.getElementById('tw-star-jelly');
    ctx = screen.getContext('2d');
    elapsed = 0;
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    screen.hidden = false;
    const hud = document.getElementById('tw-ui');
    hud.inert = true;
    screen.parentElement.classList.add('w-star-jelly');
    sound(640, 340, .29, .012);
  }

  function stop() {
    if (elapsed < 0) return;
    elapsed = -1;
    screen.hidden = true;
    document.getElementById('tw-ui').inert = false;
    screen.parentElement.classList.remove('w-star-jelly');
  }

  function advance(dt) {
    if (elapsed < 0) return false;
    const before = elapsed;
    elapsed += dt;
    if (before < TOUCH && elapsed >= TOUCH) sound(500, 210, .44, .028);
    if (before < RELEASE && elapsed >= RELEASE) sound(740, 736, 1.65, .072, true);
    if (elapsed < DURATION) return true;
    stop();
    return false;
  }

  function camera(cam, yaw, boat) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const portrait = TW.env.sceneH > TW.env.sceneW;
    const back = portrait ? 8.3 : 8.6;
    const slide = portrait ? .8 : 1.3;
    const tilt = reduced ? 0 : smooth(RELEASE, 4.7, elapsed);
    const weight = reduced ? 1 : smooth(0, .68, elapsed);
    cam.pos[0] = TW.lerp(cam.pos[0], boat.x - fx * back - fz * slide, weight);
    cam.pos[1] = TW.lerp(cam.pos[1], boat.y + 3.15, weight);
    cam.pos[2] = TW.lerp(cam.pos[2], boat.z - fz * back + fx * slide, weight);
    cam.target[0] = TW.lerp(cam.target[0], boat.x + fx * 3.45 - fz * 1.15, weight);
    cam.target[1] = TW.lerp(cam.target[1], boat.y + .12 + .65 * tilt, weight);
    cam.target[2] = TW.lerp(cam.target[2], boat.z + fz * 3.45 + fx * 1.15, weight);
  }

  function glow(x, y, radius, rgb, intensity, flatten = 1) {
    if (intensity <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, flatten);
    const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    fade.addColorStop(0, `rgba(${rgb},${intensity})`);
    fade.addColorStop(.32, `rgba(${rgb},${intensity * .42})`);
    fade.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = fade;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function star(x, y, r, alpha, night) {
    if (alpha <= 0) return;
    glow(x, y, r * 3.9, '255,173,68', alpha * (night ? .6 : .8));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(r, r);
    ctx.globalAlpha *= alpha;
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.quadraticCurveTo(.12, -.15, .83, 0);
    ctx.quadraticCurveTo(.13, .13, 0, 1);
    ctx.quadraticCurveTo(-.12, .13, -.83, 0);
    ctx.quadraticCurveTo(-.12, -.14, 0, -1);
    const light = ctx.createLinearGradient(0, -1, 0, 1);
    light.addColorStop(0, '#ffe6a4');
    light.addColorStop(.48, '#fffdf2');
    light.addColorStop(1, '#ffd36e');
    ctx.fillStyle = light;
    ctx.fill();
    ctx.restore();
  }

  function jelly(x, y, radius, alpha, t, submerged, night) {
    if (alpha <= 0) return;
    const pulse = reduced ? .4 : .5 + .5 * Math.sin(t * 5.4);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius, radius);
    ctx.globalAlpha *= alpha;
    glow(0, .07, 1.8, '72,223,224', night ? .42 : .31, .78);
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const x0 = (i - 2) * .26, sway = reduced ? .08 : Math.sin(t * 4.4 + i * .52) * .22;
      const length = .78 + .46 * Math.sin((i + 1) / 6 * Math.PI);
      const fade = ctx.createLinearGradient(0, .04, 0, length);
      fade.addColorStop(0, '#bbfff4d9');
      fade.addColorStop(.47, '#80dcd9b8');
      fade.addColorStop(1, '#60abb938');
      ctx.strokeStyle = fade;
      ctx.lineWidth = i % 2 ? .034 : .044;
      ctx.beginPath();
      ctx.moveTo(x0, .12);
      ctx.bezierCurveTo(x0 + sway * .52, .44, x0 - sway * .7, length * .72, x0 + sway, length);
      ctx.stroke();
    }

    const width = .98 + .11 * pulse, height = .79 - .14 * pulse;
    ctx.beginPath();
    ctx.moveTo(-width, .09);
    ctx.bezierCurveTo(-width * .98, -height * 1.3, width * .85, -height * 1.38, width, .09);
    ctx.bezierCurveTo(width * .67, .34, -width * .68, .38, -width, .09);
    ctx.closePath();
    const glass = ctx.createLinearGradient(-.6, -height, .45, .36);
    glass.addColorStop(0, '#dcfff5e8');
    glass.addColorStop(.31, '#61e6e274');
    glass.addColorStop(.68, submerged ? '#16697869' : '#185f8270');
    glass.addColorStop(1, '#9bf5eeb0');
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.strokeStyle = submerged ? '#8af4e5ae' : '#befff2ed';
    ctx.lineWidth = .047;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, .105, width * .9, .21, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#affff095';
    ctx.lineWidth = .035;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-.29, -height * .6, .3, .06, -.4, Math.PI, 2 * Math.PI);
    ctx.strokeStyle = '#ecfffaad';
    ctx.stroke();
    ctx.restore();
  }

  function reflection(x, horizon, water, width, intensity, t) {
    if (intensity <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 27; i++) {
      const d = (i + 1) / 28;
      const wobble = Math.sin(i * 3.29 + t * 1.9);
      const dy = TW.lerp(horizon, water, d ** 1.3) + wobble * width * .016;
      const dx = x + width * (.36 + d * .54) * wobble;
      const spread = width * (.25 + .76 * d) * (.68 + .32 * Math.cos(i * 2.7 + t * 1.3));
      const lit = (.63 + .37 * Math.cos(i * 5.1 + t * 2.7)) * intensity;
      glow(dx, dy, spread, '255,181,75', lit, .15 + .045 * d);
      if (i % 3 !== 1) glow(dx, dy, spread * .65, '255,231,160', lit * .9, .14);
    }
    ctx.restore();
  }

  function draw() {
    if (!ctx || elapsed < 0) return;
    const t = elapsed;
    const w = screen.clientWidth, h = screen.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt(1.35e6 / (w * h)));
    const cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (screen.width !== cw || screen.height !== ch) { screen.width = cw; screen.height = ch; }
    ctx.setTransform(cw / w, 0, 0, ch / h, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const { pos, target } = TW.state.cam;
    const [, horizonY] = TW.env.project([pos[0] + (target[0] - pos[0]) * 260, 0,
      pos[2] + (target[2] - pos[2]) * 260]);
    const hour = TW.state.hour;
    const night = hour >= 19.5 || hour < 5;
    const radius = Math.min(w * .067, h * .058);
    const x = w * (w < h ? .72 : .66);
    const horizon = h * TW.clamp(horizonY, .12, .66);
    const water = Math.max(h * .59, horizon + h * .16);
    const motion = reduced ? 0 : .09 * Math.sin(t * 4.2);
    const lift = smooth(0, 1, t) * (1 - smooth(1.25, TOUCH, t));
    const sink = smooth(TOUCH, 5.95, t);
    const drift = smooth(TOUCH, 5, t);
    const jx = x + radius * (.33 * drift + motion);
    const jy = water + radius * (motion - 2.64 * lift + 2.22 * sink);
    const dive = smooth(4.35, 6.16, t);
    const alpha = smooth(0, .35, t) * (1 - dive);

    if (t < TOUCH + .18) {
      const [tx, ty, depth] = TW.env.project(TW.boat.tip);
      if (depth > 0) {
        ctx.strokeStyle = `rgba(225,243,237,${alpha * (1 - smooth(1.46, TOUCH + .18, t)) * .72})`;
        ctx.lineWidth = .9;
        ctx.beginPath();
        ctx.moveTo(tx * w, ty * h);
        ctx.quadraticCurveTo((tx * w + jx) * .5, (ty * h + jy) * .5 + 7 * (1 - lift), jx, jy - radius * .48);
        ctx.stroke();
      }
    }
    if (t > TOUCH - .12 && t < 4.58) {
      for (let i = 0; i < 2; i++) {
        const ripple = TW.saturate((t - TOUCH + .12 - i * .25) / 2.1);
        if (ripple <= 0 || ripple >= 1) continue;
        ctx.beginPath();
        ctx.ellipse(x, water, radius * (.35 + 2.42 * ripple), radius * (.105 + .56 * ripple), 0, 0, 2 * Math.PI);
        ctx.strokeStyle = `rgba(177,244,243,${.64 * Math.sin(ripple * Math.PI)})`;
        ctx.lineWidth = 1.25 - .42 * ripple;
        ctx.stroke();
      }
    }

    const release = smooth(RELEASE, 3.72, t);
    const climb = smooth(4.25, 5.93, t);
    const sx = TW.lerp(jx, x - radius * (.13 + .25 * climb), release);
    const top = Math.max(h * .065, horizon - h * (.115 + .07 * climb));
    const sy = TW.lerp(jy - radius * .12, top, release);
    const light = smooth(2.78, 3.72, t) * (1 - smooth(4.46, 6.27, t)) * (night ? .84 : .65);
    reflection(sx, horizon + 3, water, radius * 1.25, light, reduced ? 0 : t);
    jelly(jx, jy, radius, alpha * (1 - .27 * sink), t, t >= TOUCH, night);
    star(sx, sy, radius * TW.lerp(.53, .19, climb), smooth(.24, .62, t) * (1 - .9 * smooth(5.51, 6.37, t)), night);

    if (t < 1.47 && !reduced) {
      for (let i = 0; i < 6; i++) {
        const fall = (t * 1.7 + i * .173) % 1;
        const px = jx + radius * .53 * Math.sin(i * 2.89) * (.27 + fall);
        const py = jy + radius * (.95 + 1.95 * fall * fall);
        if (py >= water) continue;
        ctx.fillStyle = `rgba(191,247,247,${.7 * (1 - fall) * lift})`;
        ctx.beginPath();
        ctx.ellipse(px, py, 1.15, 1.9, 0, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  }

  TW.starJelly = {
    preview: demo,
    shouldAppear, start, stop, advance, draw, camera,
    active: () => elapsed >= 0,
    quiet: () => smooth(1.28, 2.18, elapsed) * (1 - smooth(4.55, DURATION, elapsed)),
    takePreview() {
      if (!pendingPreview) return false;
      pendingPreview = false;
      return true;
    }
  };
})();
