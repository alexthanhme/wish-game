// LÕI (Fable). Lớp chữ trên màn hình: gợi ý, thời tiết hôm nay, số cá, vòng ngón tay,
// bảng tên ở màn khoe cá, sổ cá (kèm bán cá lấy xu, mua bậc cần và dây), hộp điều ước của cá vàng.
// Chữ lấy màu từ palette.js. Chỉ sửa DOM khi nội dung đổi để không tốn khung hình.
(function () {
  'use strict';
  const t = CV.i18n.t;
  const TW = window.TW, S = TW.state;
  const PAL = CV.data.palette;
  const RARE = { common: 'Thường gặp', uncommon: 'Ít gặp', rare: 'Hiếm', golden: 'Huyền thoại' };
  let el = {}, lastHint = '', lastCount = '', moodT = 0, showFps = false, fpsT = 0, lastShow = null, lastWish = null, lastCoach = -1;

  function mk(parent, cls, text) { const d = document.createElement('div'); d.className = cls; if (text) d.textContent = text; parent.appendChild(d); return d; }
  // Cá dưới 1 kg ghi theo gam để con cá cơm không thành "0,02 kg".
  const kg = (v) => (v < 1 ? Math.round(v * 1000) + ' g' : v.toFixed(2).replace('.', CV.i18n.lang() === 'vi' ? ',' : '.') + ' kg');
  const cm = (v) => (v ? String(Math.round(v * 10) / 10).replace('.', CV.i18n.lang() === 'vi' ? ',' : '.') + ' cm' : '');
  // Nút bấm: tự nhận chạm, không để lọt xuống lớp điều khiển thuyền.
  function button(parent, cls, text, fn) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.textContent = text; parent.appendChild(b);
    b.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); });
    b.addEventListener('click', (ev) => { ev.stopPropagation(); fn(ev); });
    return b;
  }
  function installControls(ui) {
    const game = TW.game;
    el.stick = mk(ui, 'w-stick');
    el.stick.setAttribute('aria-label', t('Cần chèo'));
    el.knob = mk(el.stick, 'w-knob');
    el.action = document.createElement('button');
    el.action.className = 'w-action';
    el.action.textContent = t('Thả câu');
    ui.appendChild(el.action);
    let stickId = null, actionId = null, bounds;
    function steer(ev) {
      ev.stopPropagation();
      if (ev.pointerId !== stickId) return;
      const x = ev.clientX - bounds.left - bounds.width / 2;
      const y = bounds.top + bounds.height / 2 - ev.clientY;
      const scale = Math.max(1, bounds.width * .34, Math.hypot(x, y));
      game.setStick(x / scale, y / scale, true);
      el.knob.style.transform = 'translate(' + game.stick.sx * 26 + 'px,' + -game.stick.sy * 26 + 'px)';
    }
    function center() {
      stickId = null;
      game.setStick(0, 0, false);
      el.knob.style.transform = '';
    }
    el.stick.onpointerdown = ev => {
      ev.stopPropagation();
      if (stickId !== null || ev.button !== 0) return;
      stickId = ev.pointerId;
      bounds = el.stick.getBoundingClientRect();
      el.stick.setPointerCapture(stickId);
      steer(ev);
    };
    el.stick.onpointermove = steer;
    el.stick.onpointerup = el.stick.onpointercancel = el.stick.onlostpointercapture = ev => { ev.stopPropagation(); if (ev.pointerId === stickId) center(); };
    el.action.onpointerdown = ev => {
      ev.stopPropagation();
      if (actionId !== null || ev.button !== 0) return;
      actionId = ev.pointerId;
      el.action.setPointerCapture(actionId);
      game.actionDown();
    };
    function release(ev) {
      ev.stopPropagation();
      if (actionId !== ev.pointerId) return;
      actionId = null;
      game.actionUp();
    }
    el.action.onpointerup = el.action.onpointercancel = el.action.onlostpointercapture = release;
    el.action.onclick = ev => {
      ev.stopPropagation();
      if (ev.detail === 0) { game.actionDown(); game.actionUp(); }
    };
    el.action.onkeydown = ev => {
      if (ev.code !== 'Space' && ev.code !== 'Enter') return;
      ev.preventDefault();
      ev.stopPropagation();
      if (!ev.repeat) game.actionDown();
    };
    el.action.onkeyup = ev => {
      if (ev.code !== 'Space' && ev.code !== 'Enter') return;
      ev.preventDefault();
      game.actionUp();
    };
    window.addEventListener('blur', () => { center(); actionId = null; game.actionUp(); });
    el.hand = mk(ui, 'w-hand', '↓');
    el.hand.setAttribute('aria-hidden', 'true');
    el.skip = document.createElement('button');
    el.skip.className = 'w-skip';
    el.skip.textContent = t('Bỏ qua');
    el.skip.onclick = () => TW.game.finishTutorial();
    ui.appendChild(el.skip);
    el.clock = mk(ui, 'w-clock');
  }

  function controlHint(G, sail) {
    const game = TW.game;
    const active = !G.panel && (sail || ['wait', 'cast', 'fight'].includes(G.state));
    const step = active ? G.tutStep : 0;
    const lesson = step > 0;
    const wait = G.state === 'cast' || G.state === 'wait';
    el.hand.hidden = !lesson;
    el.skip.hidden = !lesson;
    const result = G.state === 'result' && !G.panel;
    el.stick.hidden = G.state === 'fight' || !(active || result);
    el.action.hidden = !(active || (result && !game.rig.landed && G.t > .5));
    const warn = G.state === 'fight' && G.fight.position >= G.fight.lo && G.fight.position <= G.fight.hi;
    const boat = TW.boat.rest, halo = game.halo;
    const near = sail && halo.on && Math.hypot(boat.px - halo.x, boat.pz - halo.z) < 10.5;
    el.action.classList.toggle('w-alert', !!warn);
    el.action.classList.toggle('w-hooked',G.state==='fight');
    el.action.classList.toggle('w-near', near);
    el.stick.classList.toggle('w-pulse', step === 1);
    el.action.classList.toggle('w-pulse', step === 2 || step === 4);
    el.action.classList.toggle('w-retract', wait);
    const label = G.state === 'fight' ? t('Giật cá') : wait ? t(lesson ? 'Chờ cá…' : 'Thu dây') : result ? t('Câu tiếp') : t('Thả câu');
    if (el.action.textContent !== label) el.action.textContent = label;
    if (!lesson) return '';
    if (el.hand.dataset.step !== String(step)) el.hand.dataset.step = step;
    if (step === 3) {
      const b = TW.boat.bobber;
      const [x,y,w] = TW.env.project([b.wx,b.wy,b.wz]);
      el.hand.hidden = !(w > 0 && x > 0 && x < 1 && y > 0 && y < 1);
      el.hand.style.setProperty('--x', x * 100 + '%');
      el.hand.style.setProperty('--y', y * 100 + '%');
    }
    if (step === 1) return '1/3 · ' + t(TW.isTouch ? 'Kéo cần trái để chèo' : 'Dùng phím mũi tên để chèo');
    if (step === 4) return '3/3 · ' + fightHint(G);
    return wait ? t('Chờ cá cắn…') : '2/3 · ' + t('Chạm để thả câu');
  }
  function init() {
    const ui = document.getElementById('tw-ui');
    ui.style.color = PAL.text;
    el.ui = ui;
    el.race=mk(ui,'w-race');
    el.raceLabel=mk(el.race,'w-race-label'); el.arrow=mk(el.race,'w-arrow','↑');
    el.distance=mk(el.race,'w-distance');el.distanceBar=mk(el.distance,'w-distance-bar');
    el.mood = mk(ui, 'w-mood');
    el.hint = mk(ui, 'w-hint');
    el.sub = mk(ui, 'w-sub');
    
    el.bar = mk(ui, 'w-bar'); el.safe = mk(el.bar, 'w-safe'); el.fill = mk(el.bar, 'w-fill');
    installControls(ui);
    const T = CV.logic.reel.TUNE;
    el.safe.style.bottom = T.SAFE_LO * 100 + '%'; el.safe.style.height = (T.SAFE_HI - T.SAFE_LO) * 100 + '%';
    el.book = button(ui, 'w-btn w-book', t('Sổ cá'), () => { TW.game.panel(true); });
    el.shop = button(ui, 'w-btn w-shop', t('Nâng cấp'), () => TW.game.panel('shop'));
    el.dial = mk(ui, 'w-dial');
    el.needle = mk(el.dial, 'w-needle');
    // bảng tên ở màn khoe cá
    el.card = mk(ui, 'w-card');
    el.cTag = mk(el.card, 'w-tag'); el.cName = mk(el.card, 'w-name'); el.cSci = mk(el.card, 'w-sci');
    el.cSize = mk(el.card, 'w-size'); el.ruler = mk(el.card, 'w-ruler'); el.marker = mk(el.ruler, 'w-marker'); el.meter = mk(el.ruler, 'w-meter', '1 m'); el.cBadge = mk(el.card, 'w-badge'); const brand=mk(el.card,'w-brand');TW.brand?.(brand);mk(brand,'w-domain','wish.games.nine.vn');
    button(el.card,'w-catch-photo',CV.i18n.lang()==='vi'?'Lưu ảnh':'Save photo',()=>TW.catchPhoto.request());
    el.cDesc = mk(el.card, 'w-desc'); el.cTap = mk(el.card, 'w-tap');
    // sổ cá
    el.panel = mk(ui, 'w-panel');
    ['pointerdown', 'pointermove', 'pointerup', 'click', 'wheel', 'touchmove'].forEach((n) => el.panel.addEventListener(n, (ev) => ev.stopPropagation()));
    // hộp điều ước
    el.wish = mk(ui, 'w-wish');
    ['pointerdown', 'pointerup', 'click'].forEach((n) => el.wish.addEventListener(n, (ev) => ev.stopPropagation()));
    el.wBox = mk(el.wish, 'w-wbox');
    el.wLead = mk(el.wBox, 'w-wlead', t('Cá vàng cất tiếng: “Thả ta về biển, ta cho ông một điều ước.”'));
    el.wAnswer=mk(el.wBox,'w-comic-answer');
    el.wName = mk(el.wBox, 'w-wname'); el.wReward = mk(el.wBox, 'w-wline'); el.wCost = mk(el.wBox, 'w-wcost');
    const row = mk(el.wBox, 'w-wrow');
    el.normalWish = button(row, 'w-btn w-gold', t('Ước'), () => TW.game.answerWish(true));
    el.release = button(row, 'w-btn', t('Thả cá, không ước'), () => TW.game.answerWish(false));

    TW.home.init(ui, row);
    TW.cleanHUD.init(ui);
    TW.seaNews.init(ui);
    const lang = el.lang = document.createElement('button');
    lang.type = 'button';
    lang.className = 'w-lang';
    lang.textContent = 'VI / EN';
    lang.onclick = ev => { ev.stopPropagation(); CV.i18n.set(CV.i18n.lang() === 'vi' ? 'en' : 'vi'); };
    const actions = mk(ui, 'w-top-actions');
    const menu = el.menu = button(ui, 'w-menu', '', () => toggleMenu(actions.hidden));
    menu.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
    let resetArmed=false;
    const veil=button(ui,'w-sheet-veil','',()=>toggleMenu(false));
    veil.tabIndex=-1;veil.setAttribute('aria-hidden','true');
    function toggleMenu(open) {
      if(!open && resetArmed){resetArmed=false;reset.textContent=t('Chơi lại từ đầu');}
      TW.game.state.menu=open;veil.hidden=!open;
      ui.classList.toggle('w-options-open',open);
      actions.hidden = !open;
      menu.setAttribute('aria-expanded', String(open));
    }
    el.closeMenu=()=>toggleMenu(false);
    toggleMenu(false);
    menu.setAttribute('aria-controls', 'tw-top-actions');
    const dock=ui.querySelector('.w-housebtn');
    for(const item of [dock,el.shop,el.book]){
      actions.appendChild(item);
      item.addEventListener('click',()=>toggleMenu(false),true);
    }
    const settings=document.createElement('details');
    const summary=document.createElement('summary');
    const settingsLabel=()=>summary.textContent=CV.i18n.lang()==='vi'?'⚙  Cài đặt':'⚙  Settings';
    settingsLabel();settings.appendChild(summary);actions.appendChild(settings);
    settings.appendChild(document.getElementById('tw-audio-ctl') || document.createElement('div'));

    window.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && !actions.hidden) { toggleMenu(false); menu.focus(); }
    });
    actions.id = 'tw-top-actions';
    settings.appendChild(lang);
    let wakePointer=null;
    el.touchTime=performance.now();
    const root=document.getElementById('tw-root');
    for(const kind of ['pointerdown','pointerup','pointercancel','click','keydown']){
      root.addEventListener(kind,ev=>{
        el.touchTime=performance.now();
        if(kind==='pointerdown'){
          wakePointer=null;
          if(el.dim){wakePointer=ev.pointerId;el.dim=false;ui.classList.remove('w-dim');}
        }
        if(wakePointer!==null && (ev.pointerId===wakePointer || kind==='click')){
          ev.preventDefault();ev.stopImmediatePropagation();
          if(kind==='click'||kind==='pointercancel')wakePointer=null;
        }
      },true);
    }
    function setPhoto(on) {
      TW.game.state.photo = on;
      ui.classList.toggle('w-photo-mode', on);
      (on ? el.restore : el.photo).focus?.({preventScroll:true});
    }
    el.photo = button(ui, 'w-photo', '', () => {toggleMenu(false); setPhoto(true);});
    el.restore = button(ui, 'w-restore', '', () => setPhoto(false));
    const reset=button(settings, 'w-reset', '', () => {
      if(resetArmed){TW.game.restart();location.reload();return;}
      resetArmed=true;reset.textContent=t('Bấm lần nữa: xóa tiền, ngày và nhà, làm lại từ ngày 1');
    });
    settings.addEventListener('toggle',()=>{if(!settings.open){resetArmed=false;reset.textContent=t('Chơi lại từ đầu');}});
    const done=button(actions,'w-menu-done','',()=>{toggleMenu(false);menu.focus?.();});
    function photoLabels() {
      resetArmed=false;done.textContent=t('Đóng');
      menu.setAttribute('aria-label', CV.i18n.lang()==='vi'?'Tùy chọn':'Options');
      reset.textContent=t('Chơi lại từ đầu');
      el.photo.innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 12Q12-2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
      el.photo.title = t('Ẩn giao diện để chụp cảnh');
      el.photo.setAttribute('aria-label', el.photo.title);
      el.restore.setAttribute('aria-label', t('Hiện lại giao diện'));
    }
    photoLabels();
    function refreshLanguage() {
      photoLabels();settingsLabel();
      el.card.querySelector('.w-catch-photo').textContent=CV.i18n.lang()==='vi'?'Lưu ảnh':'Save photo';
      lang.setAttribute('aria-label', CV.i18n.lang() === 'vi' ? 'Switch to English' : 'Chuyển sang tiếng Việt');
      el.stick.setAttribute('aria-label', t('Cần chèo'));
      el.skip.textContent = t('Bỏ qua');
      el.book.textContent = t('Sổ cá');
      el.shop.textContent = t('Nâng cấp');
      el.wLead.textContent = t('Cá vàng cất tiếng: “Thả ta về biển, ta cho ông một điều ước.”');
      el.normalWish.textContent = t('Ước');
      el.release.textContent = t('Thả cá, không ước');
      el.mood.textContent = el.moodWish ? t('Điều ước thành sự thật. Biển dữ thêm một bậc.') : t('Thời tiết: ') + t(TW.weather?.mood?.name || '');
      el.minute = -1;
      lastShow = lastWish = undefined;
      lastHint = lastCount = null;
      if (TW.game.state.panel) renderPanel();
      update(0);
    }
    CV.i18n.onChange(refreshLanguage);
    lang.setAttribute('aria-label', CV.i18n.lang() === 'vi' ? 'Switch to English' : 'Chuyển sang tiếng Việt');
    // Phím tắt tiện dụng cho trình duyệt máy tính: H Về nhà, U Nâng cấp, J Sổ cá, Esc Đóng bảng
    window.addEventListener('keydown', (ev) => {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const g = TW.game, G = g && g.state;
      if (G?.photo) {
        if (ev.code === 'Escape') { ev.preventDefault(); setPhoto(false); }
        return;
      }
      if (!G || g.blocked() || g.prog?.()?.family?.atHome || G.state === 'wish' || G.state === 'show') return;
      if (ev.code === 'Escape' && G.panel) { ev.preventDefault(); g.panel(false); }
      else if (ev.code === 'KeyU' && G.state === 'sail') { ev.preventDefault(); g.panel(G.panel === 'shop' ? false : 'shop'); }
      else if (ev.code === 'KeyJ' && G.state === 'sail') { ev.preventDefault(); g.panel(G.panel === true ? false : true); }
      else if (ev.code === 'KeyH' && ['sail', 'cast', 'wait'].includes(G.state) && !G.panel) { ev.preventDefault(); TW.home.requestVisit(); }
    });
    showFps = TW.q.get('fps') === '1';
    if (showFps) el.fps = mk(ui, 'w-fps');
    TW.on('mood', (m) => { el.moodWish = false; el.mood.textContent = t('Thời tiết: ') + t(m.name); el.mood.classList.add('w-show'); moodT = 5.5; });
    TW.on('sea-warning',()=>{el.mood.textContent=CV.i18n.lang()==='vi'?'Sóng tạt qua mạn, cuốn mất một con cá.':'A wave swept a fish overboard.';el.mood.classList.add('w-show');moodT=4;});
    TW.on('panel', (on) => { if (on) renderPanel(); el.panel.classList.toggle('w-show', !!on); });
    TW.on('wish', (d) => { el.moodWish = true; el.mood.textContent = t('Điều ước thành sự thật. Biển dữ thêm một bậc.'); el.mood.classList.add('w-show'); moodT = 7; });
    if (TW.weather && TW.weather.mood) { el.mood.textContent = t('Thời tiết: ') + t(TW.weather.mood.name); el.mood.classList.add('w-show'); moodT = 5.5; }
  }

  // ---- sổ cá
  function variant(id){
    const labels={albino:['Bạch tạng ánh ngọc','Pearl albino'],giant:['Khổng lồ','Giant'],iridescent:['Ánh kim bảy màu','Iridescent'],glow:['Dạ quang','Luminous']};
    return labels[id]?.[CV.i18n.lang()==='en'?1:0] || String(id).replace(/-/g,' ');
  }
  // Cá biến dị không ghi "Thường gặp": ghi "Cá/Mực/Bạch tuộc biến dị · kiểu biến dị".
  function mutantTag(f, id){
    const en=CV.i18n.lang()==='en', n=f.name||'';
    const kind=/^Mực/.test(n)?['Mực','squid']:/^Bạch tuộc/.test(n)?['Bạch tuộc','octopus']:['Cá','fish'];
    return (en?'Mutant '+kind[1]:kind[0]+' biến dị')+' · '+variant(id);
  }
  function renderPanel() {
    const g = TW.game, P = g.prog(), pack = g.pack(), j = (P.journal[P.packId] || {}), p = el.panel;
    p.textContent = '';
    const head = mk(p, 'w-phead');
    mk(head, 'w-ptitle', g.state.panel === 'shop' ? t('Nâng cấp') : t('Sổ cá · ') + t(pack.name));
    button(head, 'w-btn', t('Đóng'), () => g.panel(false));
    if (g.state.panel === 'shop') {
      mk(p, 'w-pstat', P.coins + t(' xu'));
      const shop = mk(p, 'w-plist');
      const boatLevel=P.family.boatLevel||(P.boat==='thuyen-go'?1:0);
      for(const [look,lvl] of [[TW.boatLook,Math.min(2,boatLevel+1)],[TW.rodLook,Math.min(4,P.rod+1)]]){
        if(!look?.renderPreview)continue;
        const preview=mk(shop,'w-up-preview');look.renderPreview(preview,lvl);
      }
      if(boatLevel<2){
        const cost=boatLevel?220:80;
        const buyBoat=button(shop,'w-row',(boatLevel?'Mui và đèn bão':'Sơn mắt thuyền')+' · '+cost+t(' xu'),()=>{
          if(P.coins<cost)return;P.coins-=cost;P.boat='thuyen-go';P.family.boatLevel=boatLevel+1;g.persist();renderPanel();
        });buyBoat.disabled=P.coins<cost;
      }
      [['rod', t('Cần câu'), t('Vùng xanh rộng thêm 10% mỗi bậc')], ['line', t('Dây câu'), t('Chịu thêm lần bấm lệch')]].forEach((it) => {
        const lvl = P[it[0]], cost = g.price(it[0]), can = cost && P.coins >= cost;
        const r = button(shop, 'w-row' + (can ? ' w-can' : ' w-cannot'), '', () => { if (g.buy(it[0])) renderPanel(); });
        const a = mk(r, 'w-rmain');
        mk(a, 'w-rname', it[1] + t(' · bậc ') + lvl + '/5');
        mk(a, 'w-rsub', it[2]);
        mk(r, 'w-rprice', cost ? t('Nâng: ') + cost + t(' xu') : t('Tối đa'));
      });
      if (P.boat === 'thuyen-go') mk(p, 'w-pnote', t('Ông lão đang có thuyền gỗ: chèo nhanh hơn.'));
      // chơi lại từ đầu: bấm 2 lần để khỏi lỡ tay; giữ sổ cá, kỷ lục và kết cục đã gặp
      let sure = false;
      const foot = mk(p, 'w-pfoot');
      const reset = button(foot, 'w-mini w-reset', '↺ ' + t('Chơi lại từ đầu'), () => {
        if (!sure) { sure = true; reset.textContent = t('Bấm lần nữa: xóa tiền, ngày và nhà, làm lại từ ngày 1'); return; }
        g.restart(); location.reload();
      });
      return;
    }
    if(P.escapedTornado)mk(p,'w-pstat',CV.i18n.lang()==='vi'?'✦ Thoát vòi rồng':'✦ Waterspout survivor');
    const got = pack.fish.filter((f) => j[f.id]).length;
    mk(p, 'w-pstat', P.coins + t(' xu · ') + got + '/' + pack.fish.length + t(' loài · ') + P.wishes + t(' điều ước đã nhận'));
    const list = mk(p, 'w-plist');
    pack.fish.forEach((f) => {
      const e = j[f.id], r = e ? button(list, 'w-row w-r-' + f.rarity, '', () => g.view(f.id)) : mk(list, 'w-row w-unknown');
      const a = mk(r, 'w-rmain');
      mk(a, 'w-rname', e ? t(f.name) : '???');
      mk(a, 'w-rsub', e ? t(RARE[f.rarity]) + t(' · đã câu ') + e.count + t(' · nặng nhất ') + kg(e.bestKg) : f.rarity === 'golden' ? t('Chỉ gặp trong quầng sáng vàng') : t(RARE[f.rarity]) + t(' · chưa câu được'));
      for(const [id,n] of Object.entries(e?.variants||{}))mk(a,'w-rsub',variant(id)+' ×'+n);
      mk(r, 'w-rprice', e ? (f.rarity === 'golden' ? t('xem ›') : f.sellPrice + t(' xu ›')) : '');
    });
    mk(p, 'w-pnote', t('Cá nằm trong giỏ. Về nhà để bán hoặc nấu bữa tối. Chạm vào một loài để ngắm lại con nặng nhất.'));

  }

  // Lúc ghì dây: mấy con đầu thì nhắc từng nhịp GIỮ / NHẢ, quen tay rồi chỉ còn một dòng nhắc chung.
  function fightHint(G) {
    const f = G.fight;
    return (f.feedback ? t(f.feedback) + ' · ' : '') + t('Bấm khi kim vào vùng xanh') +
      (f.needed > 1 ? ' · ' + f.hits + '/' + f.needed : '');
  }
  function update(dt) {
    const G = TW.game.state, T = CV.logic.reel.TUNE, halo = TW.game.halo;
    TW.home.update();
    TW.seaNews.update(dt);
    const race=TW.tornado, racing=race.phase!=='off', question=TW.seaEvents.busy();
    el.ui.classList.toggle('w-question',question);
    el.ui.classList.toggle('w-racing',racing);
    el.race.hidden=!racing;
    if(racing){
      const en=CV.i18n.lang()==='en';
      const labels={warn:en?'Waterspout approaching':'Vòi rồng đang tới',chase:en?'Hold the paddle in the arrow direction':'Giữ cần chèo theo mũi tên',win:en?'Waterspout escaped!':'Thoát vòi rồng!',lose:en?'Catch lost · half stamina left':'Mất giỏ cá · sức còn một nửa'};
      el.raceLabel.textContent=labels[race.phase];
      el.arrow.hidden=el.distance.hidden=race.phase!=='chase';
      el.arrow.style.transform='rotate('+race.arrow+'deg)';
      el.distanceBar.style.transform='scaleX('+race.dist01+')';
    }
    const sail = G.state === 'sail';
    const lesson = controlHint(G, sail);
    const mins = Math.floor(S.hour * 60);
    if (mins !== el.minute || S.day !== el.day || S.weatherMood !== el.weatherMood) {
      el.minute = mins;
      el.day = S.day;
      el.weatherMood = S.weatherMood;
      const time = [Math.floor(mins / 60), mins % 60].map(v => String(v).padStart(2, '0')).join(':');
      el.clock.textContent = t('Ngày ') + S.day + ' · ' + time + ' · ' + ({calm:'☀',storm:'ϟ',rain:'☂',wind:'≈'}[TW.weather?.mood?.id]||'☁') + ' ' + t(TW.weather?.mood?.name || '');
      el.clock.classList.toggle('w-dusk', S.hour >= 17 && S.hour < 19.5);
    }
    const hint = lesson || (G.panel ? '' : G.state === 'result' ? t(G.msg) :
      G.state === 'fight' ? [G.fight.feedback && t(G.fight.feedback) + ' · ' + t('Dây bền giữ lại cá!'), G.fight.needed > 1 && (G.fight.hits + '/' + G.fight.needed)].filter(Boolean).join(' · ') : '');
    if (hint !== lastHint) { lastHint = hint; el.hint.textContent = hint; el.hint.classList.toggle('w-big', G.state === 'result' || G.state === 'fight'); el.hint.classList.toggle('w-goldtxt', halo.on && (sail || G.state === 'wait')); }
    // lời nhắc từng nhịp mờ dần từ con cá thứ tư
    const fighting = G.state === 'fight' && G.fight;
    const co = fighting && G.coach && !(G.fight.graceMs > 0) ? 0.25 + 0.75 * G.coachK : 1;
    if (co !== lastCoach) { lastCoach = co; el.hint.style.opacity = co; }
    const sub = '';
    if (el.sub.textContent !== sub) el.sub.textContent = sub;
    const P = TW.game.prog(), atHome = !!(P && P.family && P.family.atHome), modal = atHome || !!G.panel || G.state === 'wish';
    el.menu.hidden = modal || G.state === 'show';
    if (el.menu.hidden && !document.getElementById('tw-top-actions').hidden) el.closeMenu();
    const free=!modal&&!racing&&!question&&!G.tutStep&&!G.menu&&['sail','wait'].includes(G.state)&&!TW.game.rig.tell;
    if(!free || TW.game.stick.sx || TW.game.stick.sy)el.touchTime=performance.now();
    el.dim=free&&!G.photo&&performance.now()-el.touchTime>=6000;
    el.ui.classList.toggle('w-dim',el.dim);
    el.photo.hidden=modal||racing||question||!['sail','wait'].includes(G.state)||!!TW.game.rig.tell;
    el.clock.hidden = modal;
    TW.cleanHUD.update(P,modal || G.state==='show');
    if (el.lang) el.lang.hidden = modal;
    if (atHome) { el.stick.hidden = true; el.action.hidden = true; el.book.classList.remove('w-show'); el.shop.hidden = true; el.dial.hidden = true; return; }
    el.book.classList.toggle('w-show', sail && !G.panel);
    el.shop.hidden = !(sail && !G.panel);
    el.shop.classList.toggle('w-affordable', ['rod', 'line'].some(k => TW.game.price(k) > 0 && P.coins >= TW.game.price(k)));
    el.dial.hidden = !fighting;
    if (fighting) {
      const f = G.fight;
      const b = TW.boat.bobber;
      const [x, y, w] = TW.env.project([b.wx, b.wy, b.wz]);
      el.dial.style.left = Math.max(14, Math.min(86, w > 0 ? x * 100 : 50)) + '%';
      el.dial.style.top = Math.max(30, Math.min(68, w > 0 ? y * 100 - 7 : 48)) + '%';
      el.dial.style.setProperty('--gold-lo', f.goldLo + 'turn');
      el.dial.style.setProperty('--gold-hi', f.goldHi + 'turn');
      el.dial.style.setProperty('--lo', f.lo + 'turn');
      el.dial.style.setProperty('--hi', f.hi + 'turn');
      el.needle.style.transform = 'rotate(' + f.position + 'turn)';
    }

    // bảng tên màn khoe cá
    if (G.show !== lastShow) {
      lastShow = G.show; const s = G.show;
      el.card.classList.toggle('w-show', !!s); el.ui.classList.toggle('w-showing', !!s);
      if (s) {
        const f = s.fish;
        el.card.className = 'w-card w-show w-r-' + f.rarity;
        el.cTag.textContent = s.mutant ? mutantTag(f, s.mutant) : t(RARE[f.rarity]);
        el.cName.textContent = t(f.name);
        el.cSci.textContent = f.scientificName || '';
        const length = TW.game.catchLength(f, s.weightKg, s.lengthCm);
        el.cSize.textContent = kg(s.weightKg) + ' · ' + cm(length);
        const meters = Math.ceil(length / 100);
        el.meter.hidden = meters === 1;
        el.ruler.dataset.end = meters + ' m';
        el.ruler.style.setProperty('--meter', (100 / meters) + '%');
        el.marker.style.left = (length / meters) + '%';
        el.cBadge.textContent = s.view ? t('Con nặng nhất · đã câu ') + s.count : [s.perfect ? t('Quăng câu hoàn hảo') : '', s.isNew ? t('Loài mới vào sổ') : s.record ? t('Kỷ lục mới') : '', s.coins ? t('Trong giỏ · giá ') + s.coins + t(' xu') : ''].filter(Boolean).join(' · ');
        el.cDesc.textContent = t(f.description) || '';
        el.cTap.textContent = s.view ? t('Chạm để về sổ cá · kéo ngang để xoay') : f.rarity === 'golden' ? t('Chạm để nghe cá vàng nói') : t('Chạm để về thuyền · kéo ngang để xoay');
      }
    }
    el.cTap.style.opacity = G.state === 'show' && G.t > 0.9 ? 0.85 : 0;
    if (G.wish !== lastWish) {
      lastWish = G.wish; el.wish.classList.toggle('w-show', !!G.wish);
      if (G.wish) {
        const n=Math.max(1,P.goldenCaught), i=n<=3?n-1:3+(n-4)%2;
        const speech=[
          ['Ông Tư · Đừng quẫy, để ta gỡ dây.','Cá Vàng · Ông thả tôi nhé? Tôi có thể giúp ông một việc.','Tư · Easy, let me free your fin.','Goldfish · Let me go? I can help you in return.'],
          ['Ông Tư · Lại mắc dây của ta à?','Cá Vàng · Lại gặp ông nữa rồi! Nhà ông dạo này sao?','Tư · My line again?','Goldfish · You again! How is home?'],
          ['Ông Tư · Ta còn nợ mi một lời cảm ơn.','Cá Vàng · Vậy ông kể tôi nghe chuyện trên bờ đi.','Tư · I still owe you thanks.','Goldfish · Then tell me a story from shore.'],
          ['Ông Tư · Sóng lớn, mi vẫn ra đây sao?','Cá Vàng · Tôi nhận ra tiếng mái chèo của ông.','Tư · Out here in this swell?','Goldfish · I know the sound of your oars.'],
          ['Ông Tư · Ta gỡ móc rồi đấy.','Cá Vàng · Khoan về! Hôm nay ông mong gì?','Tư · There, the hook is out.','Goldfish · Stay a moment! What do you wish for?']
        ][i],en=CV.i18n.lang()==='en';
        el.wLead.textContent=speech[en?2:0];el.wAnswer.textContent=speech[en?3:1]+(P.lastWish?(en?' Your last wish was “':' Lần trước ông ước “')+t(P.lastWish)+'”.':'');
        el.normalWish.hidden = false; el.wName.textContent = t(G.wish.name); el.wReward.textContent = t(G.wish.reward); el.wCost.textContent = t('Cái giá: ') + t(G.wish.cost); }
    }

    if (moodT > 0) { moodT -= dt; if (moodT <= 0) el.mood.classList.remove('w-show'); }
    if (showFps) { fpsT -= dt; if (fpsT <= 0) { fpsT = 0.5; el.fps.textContent = TW.stats.fps + ' fps · q' + TW.quality.level + ' · ' + TW.canvas.width + '×' + TW.canvas.height + ' · ×' + TW.quality.scale.toFixed(2); } }
  }
  TW.ui = { init, update };
})();
