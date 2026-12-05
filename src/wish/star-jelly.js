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

  // Bake the front of the ellipsoidal bell once. The rear bell and the star
  // are composited behind it so the star remains visibly enclosed.
  let bell;
  function bellSurface() {
    if (bell) return bell;
    bell = document.createElement('canvas');
    bell.width = 144;
    bell.height = 100;
    const brush = bell.getContext('2d');
    const tex = brush.createImageData(bell.width, bell.height);
    for (let y = 0; y < bell.height; y++) for (let x = 0; x < bell.width; x++) {
      const nx = ((x + .5) / bell.width * 2 - 1) / .98;
      const ny = (y + .5) / bell.height * 1.40 - 1.04;
      const r2 = nx * nx + ny * ny;
      if (r2 >= 1) continue;
      const nz = Math.sqrt(1 - r2);
      const rim = (1 - nz) ** 2;
      const sheen = Math.max(0, -.34 * nx - .63 * ny + .70 * nz) ** 24;
      const fold = Math.exp(-((ny - (.24 * nz - .04)) ** 2) / .014);
      const light = Math.min(1, rim * .9 + sheen * .78 + fold * .36);
      const i = (y * bell.width + x) * 4;
      tex.data[i] = 22 + light * 204;
      tex.data[i + 1] = 151 + light * 103;
      tex.data[i + 2] = 170 + light * 81;
      tex.data[i + 3] = 255 * Math.min(.94, .13 + rim * .80 + sheen * .49 + fold * .42)
        * smooth(0, .027, 1 - r2);
    }
    brush.putImageData(tex, 0, 0);
    return bell;
  }

  function jelly(x, y, radius, alpha, t, submerged, night, innerStar) {
    if (alpha <= 0) return;
    const pulse = reduced ? .4 : .5 + .5 * Math.sin(t * 5.4);
    const width = 1 + .10 * pulse, height = 1.02 - .13 * pulse;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius, radius);
    ctx.globalAlpha *= alpha;
    glow(0, -.31, 1.9, '49,246,211', night ? .47 : .37, .72);
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const x0 = (i - 2) * .29;
      const phase = reduced ? 0 : t * 4.2 - i * .69;
      const length = .88 + .54 * Math.sin((i + 1) / 6 * Math.PI);
      const fade = ctx.createLinearGradient(0, .07, 0, length);
      fade.addColorStop(0, '#c2fff4e5');
      fade.addColorStop(.38, '#54f4ddd8');
      fade.addColorStop(1, '#34bfd536');
      ctx.strokeStyle = fade;
      ctx.lineWidth = i % 2 ? .051 : .064;
      ctx.beginPath();
      ctx.moveTo(x0, .10);
      ctx.bezierCurveTo(x0 + .13 * Math.sin(phase), .50,
        x0 + .33 * Math.sin(phase - 1.13), length * .74,
        x0 + .40 * Math.sin(phase - 2.28), length);
      ctx.stroke();
    }
    const body = ctx.createRadialGradient(-.30, -.54, .08, 0, -.27, 1.03);
    body.addColorStop(0, night ? '#7dfadba8' : '#79f6d6d4');
    body.addColorStop(.55, night ? '#1d8d9b73' : '#1a8798a6');
    body.addColorStop(1, night ? '#1039599c' : '#123756ca');
    ctx.beginPath();
    ctx.moveTo(-width * .98, .02);
    ctx.bezierCurveTo(-width, -height * 1.36, width, -height * 1.36, width * .98, .02);
    ctx.bezierCurveTo(width * .81, .34, -width * .81, .34, -width * .98, .02);
    ctx.fillStyle = body;
    ctx.fill();
    if (innerStar > 0) star(0, -.37, .38, innerStar, night);
    ctx.drawImage(bellSurface(), -width, -height * 1.04, 2 * width, height * 1.40);
    const lip = ctx.createLinearGradient(-width, 0, width, .24);
    lip.addColorStop(0, '#5ceac9a3');
    lip.addColorStop(.35, '#dcfff4ec');
    lip.addColorStop(.70, night ? '#76e8da91' : '#9dfff2e0');
    lip.addColorStop(1, '#4ebfc96b');
    ctx.beginPath();
    ctx.moveTo(-width * .94, .10);
    ctx.bezierCurveTo(-width * .65, .35, width * .70, .37, width * .94, .10);
    ctx.strokeStyle = lip;
    ctx.lineWidth = submerged ? (night ? .067 : .082) : (night ? .093 : .108);
    ctx.stroke();
    ctx.restore();
  }

  function reflection(starX, jellyX, horizon, water, width, intensity, t, night) {
    if (intensity <= 0) return;
    const color = night ? '255,205,99' : '190,110,22';
    ctx.save();
    glow((starX + jellyX) * .5, (horizon + water) * .5, (water - horizon) * .55,
      color, intensity * .17, .98);
    for (let i = 0; i < 31; i++) {
      const d = (i + .35) / 31;
      const wave = Math.sin(i * 2.39 + t * 2.1);
      const y = TW.lerp(horizon, water, d ** 1.19);
      const x = TW.lerp(starX, jellyX, d) + width * (.16 + .31 * d) * wave;
      const span = width * (.19 + .67 * d) * (.68 + .32 * Math.cos(i * 3.1 + t * 1.4));
      const lit = intensity * (.67 + .33 * Math.cos(i * 3.7 + t * 2.7));
      const edge = ctx.createLinearGradient(x - span, y, x + span, y);
      edge.addColorStop(0, 'transparent');
      edge.addColorStop(.36, `rgba(${color},${lit * .75})`);
      edge.addColorStop(.60, `rgba(${night ? "255,235,155" : "255,207,87"},${lit})`);
      edge.addColorStop(1, 'transparent');
      ctx.beginPath();
      ctx.moveTo(x - span, y + wave * 1.3);
      ctx.quadraticCurveTo(x, y - (1.1 + d * 2.0), x + span, y + wave * 1.1);
      if (!night) {
        const amberShadow = ctx.createLinearGradient(x - span, y, x + span, y);
        amberShadow.addColorStop(0, 'transparent');
        amberShadow.addColorStop(.35, `rgba(104,64,21,${lit*.76})`);
        amberShadow.addColorStop(.66, `rgba(104,64,21,${lit*.76})`);
        amberShadow.addColorStop(1, 'transparent');
        ctx.strokeStyle = amberShadow;
        ctx.lineWidth = 2.7 + 3.8 * d;
        ctx.stroke();
      }
      ctx.strokeStyle = edge;
      ctx.lineWidth = (night ? .9 : 1.4) + 2.7 * d;
      ctx.stroke();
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
    const radius = Math.min(w * .097, h * .065);
    const x = w * (w < h ? (night ? .72 : .79) : .66);
    const horizon = h * TW.clamp(horizonY, .12, .66);
    const water = Math.max(h * .62, horizon + h * .18);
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
        ctx.quadraticCurveTo((tx * w + jx) * .5, (ty * h + jy) * .5 + 7 * (1 - lift), jx, jy - radius * .96);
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

    const release = smooth(RELEASE, 3.55, t);
    const climb = smooth(4.25, 5.93, t);
    const sx = TW.lerp(jx, x - radius * (.13 + .25 * climb), release);
    const top = Math.max(h * .065, horizon - h * (.115 + .07 * climb));
    const sy = TW.lerp(jy - radius * .37, top, release);
    const light = smooth(2.65, 3.55, t) * (1 - smooth(4.62, 6.20, t)) * (night ? .97 : .90);
    reflection(sx, jx, horizon + 3, water, radius * (night ? 1.24 : 1.42), light, reduced ? 0 : t, night);
    const immersion = smooth(TOUCH - .09, TOUCH + .29, t);
    glow(jx, water, radius * 2.09, '43,249,204', immersion * alpha * (night ? .78 : .56), .25);
    const starAlpha = smooth(.24, .62, t);
    jelly(jx + motion * radius * immersion, jy, radius,
      alpha * (1 - .45 * sink - .15 * immersion), t, immersion > .5, night,
      starAlpha * (1 - smooth(RELEASE, RELEASE + .23, t)));
    star(sx, sy, radius * TW.lerp(.46, .17, climb),
      smooth(RELEASE, RELEASE + .23, t) * (1 - .9 * smooth(5.51, 6.37, t)), night);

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
