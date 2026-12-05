// LÕI (Fable). Khởi động, vòng khung hình, thứ tự các module, tự hạ độ phân giải khi máy chậm.
// Rút gọn từ 90-main.js của Tidewright: bỏ phần hải đăng, thêm lượt vẽ 'rig' sau biển và bước ống kính sau cùng.
// Trần điểm ảnh: máy cảm ứng khoảng 1 triệu, máy tính khoảng 2 triệu.
// Địa chỉ thử: #probe (bảng đo fps, tắt tiếng) · ?fps=1 · ?scale= · ?q=0|1|2 · ?mood= · ?storm= ?rain= ?dawn= · ?ghe=1 · ?show= · ?cam=px,py,pz,tx,ty,tz
(function () {
  'use strict';
  const TW = window.TW;
  const S = TW.state;
  TW.analytics.visit();
  TW.stats = { fps: 0, frameMs: 0, scale: 1, frames: 0, errors: 0, renderer: '' };
  TW.quality = { level: 1, scale: 1, auto: true, dprCap: 2 };

  const errCount = Object.create(null);
  let lost = false;
  // Module nào ném lỗi liên tục thì tạm tắt, để một lỗi không kéo sập cả khung hình.
  function safe(tag, fn, arg) {
    if (!fn) return;
    if (errCount[tag] > 4 && (S.frame & 127) !== 0) return;
    try { const r = fn(arg); if (errCount[tag]) errCount[tag] = 0; return r; } catch (e) {
      errCount[tag] = (errCount[tag] || 0) + 1; TW.stats.errors++;
      console.error('[Wish] ' + tag + ' lỗi' + (errCount[tag] > 4 ? ' (tạm tắt)' : '') + ':', e && e.stack ? e.stack : e);
    }
  }
  TW.safe = safe;

  const RENDER = ['sky', 'boat', 'upgradeVisual', 'ocean', 'rig', 'fx'];
  const UPDATE = ['weather', 'game', 'ocean', 'sky', 'boat','upgradeVisual', 'fx', 'audio', 'ui'];
  const INIT = ['post', 'world', 'sky', 'ocean', 'weather', 'boat','upgradeVisual', 'show', 'fx', 'audio', 'game', 'ui'];

  function boot() {
    const root = document.getElementById('tw-root');
    const canvas = document.getElementById('tw-canvas');
    const gl = TW.initGL(canvas);
    const loading = document.getElementById('tw-loading');
    const nogl = document.getElementById('tw-nogl');
    if (!gl) { if (nogl) nogl.hidden = false; if (loading) loading.hidden = true; return; }
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); lost = true;
      if (nogl) {
        const syncLost = () => {
          const en = !!(window.CV && CV.i18n && CV.i18n.lang() === 'en');
          nogl.textContent = en ? 'Graphics memory was reclaimed by the browser. Reload the page to keep sailing.' : 'Trình duyệt vừa thu lại bộ nhớ đồ họa. Mở lại trang để ra khơi tiếp.';
        };
        syncLost();
        if (window.CV && CV.i18n && CV.i18n.onChange) CV.i18n.onChange(syncLost);
        nogl.hidden = false;
      }
    });
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    TW.stats.renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'unknown';
    const software = /swiftshader|llvmpipe|software/i.test(TW.stats.renderer);
    const iGPU = /intel|uhd graphics|iris|hd graphics|radeon\s+\d+m|radeon\(tm\)\s+graphics|microsoft basic/i.test(TW.stats.renderer);
    const coarse = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    TW.isTouch = coarse;
    TW.quality.level = TW.qf('q', (coarse || software || iGPU) ? 0 : 1) | 0;
    TW.quality.dprCap = coarse ? 2 : 1.75;
    TW.quality.bloom = !software && TW.q.get('bloom') !== '0';
    if (TW.q.has('scale')) { TW.quality.scale = TW.qf('scale', 1); TW.quality.auto = false; }
    else if (software) { TW.quality.scale = 1; TW.quality.auto = false; }
    else TW.quality.scale = coarse ? 0.8 : 0.85;

    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.disable(gl.BLEND);
    TW.awaitStart=!!loading;
    TW.env.init();
    for (const name of INIT) TW[name]?.init?.();

    const updates = UPDATE.filter(name => TW[name]?.update)
      .map(name => [name + '.update', TW[name].update.bind(TW[name])]);
    const renders = RENDER.map(name => [name + '.draw', TW[name]?.draw?.bind(TW[name])]);
    const beginScene = TW.post.begin.bind(TW.post);
    const endScene = TW.post.end.bind(TW.post);
    let cw = 0, ch = 0, lastScale = 0;
    function resize() {
      const cssW = Math.max(1, root.clientWidth), cssH = Math.max(1, root.clientHeight);
      const budget = TW.qf('px', TW.isTouch ? 1.35e6 : 1.45e6);
      const dpr = Math.min(window.devicePixelRatio || 1, TW.quality.dprCap, Math.sqrt(budget / (cssW * cssH))) * (TW.quality.canvasK || 1);
      const w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr));
      if (w !== cw || h !== ch || lastScale !== TW.quality.scale) {
        cw = w; ch = h; lastScale = TW.quality.scale;
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        safe('post.resize', () => TW.post.resize(w, h, TW.quality.scale));
        TW.stats.scale = TW.quality.scale;
        TW.emit('resize', { w, h, scale: TW.quality.scale });
      }
    }
    TW.requestResize = resize;
    window.addEventListener('resize', resize);
    resize();

    let probe = null;
    if (/probe/i.test(String(location.hash || ''))) {
      probe = document.createElement('div');
      probe.className = 'w-probe';
      probe.textContent = 'đang đo…';
      root.appendChild(probe);
      safe('audio.setMuted', () => TW.audio.setMuted && TW.audio.setMuted(true));
    }
    const fixdt = TW.qf('fixdt', 0);
    let last = performance.now(), acc = 0, accN = 0, slow = 0, fast = 0, cap = 1, capHold = 180;
    const floorScale = 0.55;
    function frame(now) {
      nextFrame = requestAnimationFrame(TW.stats.frames < 1 ? launchFrame : frame);
      if (lost || TW.rankings?.active) { last = now; return; }
      let rdt = (now - last) / 1000; last = now;
      if (!(rdt > 0)) rdt = 1 / 60;
      const dt = fixdt > 0 ? fixdt : Math.min(rdt, 0.05);
      resize();
      S.dt = dt; S.frame++;
      if (S.phase !== 'paused') S.time += dt;

      if(S.frame%30===0){TW.art.tick();const p=TW.game.prog();if(!TW.q.has('boat'))TW.boatLook?.apply(p.family.boatLevel||(p.boat==='thuyen-go'?1:0));if(!TW.q.has('rod'))TW.rodLook?.apply(p.rod);}
      for (const [tag, update] of updates) safe(tag, update, dt);
      safe('game.camera', TW.game.camera, dt);
      debugOverrides();
      // Khung đầu (còn sau màn chờ): mồi nhẹ nhánh hiệu ứng để trình duyệt liên kết pipeline ngay dưới màn logo
      let warm = null;
      if (TW.stats.frames === 0 && !TW.q.has('nowarm')) {
        warm = { flash: S.flash, dawn: S.dawn, rain: S.rain };
        S.flash = 0.25; S.dawn = 0.5; S.rain = 0.25;
      }
      const atHome = TW.stats.frames >= 3 && TW.game && TW.game.state && TW.game.state.state === 'home';
      if (!atHome) {
        safe('env.update', TW.env.update);

        const gallery = TW.show?.state;
        if (!(gallery?.on && gallery.cur && gallery.k >= .85)) {
          safe('post.begin', beginScene);
          for (const [tag, draw] of renders) {
            safe(tag, draw);
            gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.colorMask(true, true, true, true); gl.blendEquation(gl.FUNC_ADD); gl.activeTexture(gl.TEXTURE0);
            if (TW.post.scene) TW.post.scene.bind();
          }
          safe('post.end', endScene);
        }
        safe('show.draw', TW.show && TW.show.draw);TW.catchPhoto.capture();   // màn khoe cá vẽ đè sau cùng
        safe('starJelly.draw', TW.starJelly.draw);
      }
      if (warm) { S.flash = warm.flash; S.dawn = warm.dawn; S.rain = warm.rain; }
      if (TW.stats.frames < 2 && loading && TW.stats.errors) throw new Error('Wish could not render the launch scene');

      // ---- đo và tự chỉnh độ phân giải ----
      TW.stats.frames++;
      if (TW.stats.frames === 2 && loading) {
        const controls=loading.querySelector('.w-launch-controls');
        const btn=document.createElement('button');btn.className='k-btn k-pri w-go';btn.textContent=CV.i18n.lang()==='vi'?'Chạm để ra khơi':'Tap to set sail';controls.appendChild(btn);
        const langBar=document.createElement('div');langBar.className='w-langs';
        const langBtns=[['vi','Tiếng Việt'],['en','English']].map(([code,label])=>{const b=document.createElement('button');b.textContent=label;b.onclick=ev=>{ev.stopPropagation();CV.i18n.set(code);};langBar.appendChild(b);return [code,b];});
        const markLang=lang=>langBtns.forEach(([code,b])=>b.setAttribute('aria-pressed',String(code===lang)));markLang(CV.i18n.lang());controls.appendChild(langBar);
        // 05/12 (anh Thanh): Android có nút toàn màn hình; iPhone không cho trang web toàn màn hình nên gợi ý thêm vào Màn hình chính
        // (thẻ apple-mobile-web-app-capable trong build.mjs giúp mở ra không còn thanh trình duyệt).
        const docEl=document.documentElement,standalone=navigator.standalone||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches;
        const fsLabel=lang=>'<svg class="k-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'+(lang==='vi'?'Toàn màn hình':'Full screen');
        const a2hsLabel=lang=>lang==='vi'?'Mẹo: bấm Chia sẻ rồi “Thêm vào MH chính” để chơi toàn màn hình':'Tip: tap Share, then “Add to Home Screen” to play full screen';
        let fsBtn=null,a2hs=null;
        if(!standalone&&(document.fullscreenEnabled||document.webkitFullscreenEnabled)){
          fsBtn=document.createElement('button');fsBtn.className='k-btn k-glass w-fs';fsBtn.innerHTML=fsLabel(CV.i18n.lang());
          fsBtn.onclick=ev=>{ev.stopPropagation();const req=docEl.requestFullscreen||docEl.webkitRequestFullscreen;
            try{const p=req.call(docEl,{navigationUI:'hide'});if(p&&p.then)p.then(()=>{try{screen.orientation?.lock?.('portrait')?.catch?.(()=>{});}catch(e){}}).catch(()=>{});}catch(e){}};
          document.addEventListener('fullscreenchange',()=>{fsBtn.hidden=!!document.fullscreenElement;});
          controls.appendChild(fsBtn);
        }else if(!standalone&&/iPhone|iPad|iPod/.test(navigator.userAgent)){a2hs=document.createElement('div');a2hs.className='w-a2hs';a2hs.textContent=a2hsLabel(CV.i18n.lang());controls.appendChild(a2hs);}
        const offLang=CV.i18n.onChange&&CV.i18n.onChange(lang=>{if(loading.hidden)return;btn.textContent=lang==='vi'?'Chạm để ra khơi':'Tap to set sail';markLang(lang);if(fsBtn)fsBtn.innerHTML=fsLabel(lang);if(a2hs)a2hs.textContent=a2hsLabel(lang);});
        loading.onclick=()=>{TW.analytics.mark(TW.game.prog(),'start');TW.game.persist();TW.awaitStart=false;loading.hidden=true;loading.onclick=null;if(offLang)offLang();};
        loading.classList.add('w-start');
        btn.focus({preventScroll:true});
      }
      if (rdt > 0.25) { acc = 0; accN = 0; slow = 0; } else { acc += rdt; accN++; }
      if (accN >= 15) {
        const ms = (acc / accN) * 1000; acc = 0; accN = 0;
        TW.stats.frameMs = Math.round(ms * 10) / 10; TW.stats.fps = Math.round(1000 / ms);
        if (probe) probe.textContent = TW.stats.fps + ' fps  ' + TW.stats.frameMs + ' ms   ×' + TW.quality.scale.toFixed(2) + '   mức ' + TW.quality.level + '   ' + canvas.width + '×' + canvas.height + '\n' + TW.stats.renderer.slice(0, 90) + (TW.stats.errors ? '   lỗi ' + TW.stats.errors : '') + (TW.shaderErrors ? '\nshader lỗi: ' + TW.shaderErrorNames.slice(0, 6).join(', ') : '');
        if (!atHome && TW.quality.auto && S.frame > 24 && document.visibilityState !== 'hidden') {
          // Đích chung 60 fps trên cả điện thoại tầm trung 2021 và máy tính: nếu tụt dưới ~53 fps thì tự hạ q rồi hạ scale.
          const bad = 18.8, good = 14.8;
          if (ms > bad) { slow++; fast = 0; } else if (ms < good) { fast++; slow = 0; } else { slow = 0; fast = 0; }
          if (slow >= 2 && TW.quality.bloom) { TW.quality.bloom = false; slow = 0; }
          else if (slow >= 2 && TW.quality.level > 0) { TW.quality.level = 0; if (TW.ocean && TW.ocean.setShaderQuality) TW.ocean.setShaderQuality(0); slow = 0; cap = 1; capHold = 180; }
          else if (slow >= 2 && TW.quality.scale > floorScale) { cap = Math.max(floorScale, TW.quality.scale - 0.05); capHold = 180; TW.quality.scale = Math.max(floorScale, TW.quality.scale - 0.1); slow = 0; }
          else if (slow >= 2 && (TW.quality.canvasK || 1) > 0.7) { TW.quality.canvasK = (TW.quality.canvasK || 1) - 0.14; slow = 0; }
          else if (fast >= 6 && TW.quality.scale < Math.min(1, cap)) { TW.quality.scale = Math.min(1, cap, TW.quality.scale + 0.05); fast = 0; }
          else if (fast >= 6 && cap < 1 && --capHold <= 0) { cap = Math.min(1, cap + 0.05); capHold = 180; }
        }
      }
    }
    function launchFrame(now) {
      try { frame(now); } catch (error) {
        cancelAnimationFrame(nextFrame);
        launchFailed(error);
      }
    }
    let nextFrame = requestAnimationFrame(launchFrame);
  }

  // Ghi đè qua địa chỉ trang, để chỉnh hình và chụp ảnh.
  function debugOverrides() {
    const q = TW.q;
    if (q.has('storm')) S.storm = TW.qf('storm', S.storm);
    if (q.has('rain')) S.rain = TW.qf('rain', S.rain);
    if (q.has('dawn')) S.dawn = TW.qf('dawn', S.dawn);
    if (q.has('flash')) S.flash = TW.qf('flash', S.flash);
    if (q.has('cam')) {
      const a = q.get('cam').split(',').map(Number);
      if (a.length >= 6) { S.cam.pos = [a[0], a[1], a[2]]; S.cam.target = [a[3], a[4], a[5]]; if (a[6]) S.cam.fov = a[6]; }
    }
  }

  function launchFailed(error) {
    console.error(error);
    window.dispatchEvent(new Event('wish:boot-error'));
  }
  const go = () => requestAnimationFrame(() => setTimeout(() => {
    try { boot(); } catch (error) { launchFailed(error); }
  }, 0));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
