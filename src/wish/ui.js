// LÕI (Fable). Lớp chữ trên màn hình: gợi ý, thời tiết hôm nay, số cá, vòng ngón tay,
// bảng tên ở màn khoe cá, sổ cá (kèm bán cá lấy xu, mua bậc cần và dây), hộp điều ước của cá vàng.
// Chữ lấy màu từ palette.js. Chỉ sửa DOM khi nội dung đổi để không tốn khung hình.
(function () {
  'use strict';
  const t = CV.i18n.t;
  const TW = window.TW, S = TW.state;
  const PAL = CV.data.palette;
  const RARE = { common: 'Thường gặp', uncommon: 'Ít gặp', rare: 'Hiếm', golden: 'Huyền thoại' };
  // 05/12: bộ biểu tượng chung (nét 1.7) cho nút tròn, viên thông tin và thẻ.
  const svg = (d, cls) => '<svg class="k-i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ICON = TW.icons = {
    close: svg('<path d="m7 7 10 10M17 7 7 17"/>'),
    chevron: svg('<path d="m9 6 6 6-6 6"/>'),
    zoom: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5M11 8.5v5M8.5 11h5"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.1"/>'),
    share: svg('<path d="M12 15V4M8 7.5L12 3.5l4 4M5 12v6.5a1.5 1.5 0 001.5 1.5h11a1.5 1.5 0 001.5-1.5V12"/>'),
    sound: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/>'),
    mute: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>'),
    menu: svg('<path d="M5 7h14M5 12h14M5 17h14"/>'),
    book: svg('<path d="M5 4.5h10.5A2.5 2.5 0 0118 7v12.5H7.5A2.5 2.5 0 015 17zM5 17a2.5 2.5 0 012.5-2.5H18"/>'),
    settings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.75v3m0 12.5v3M2.75 12h3m12.5 0h3M5.46 5.46l2.12 2.12m8.84 8.84 2.12 2.12m0-13.08-2.12 2.12m-8.84 8.84-2.12 2.12"/><circle cx="12" cy="12" r="7"/>'),
    rename: svg('<path d="M5 19h14M6 15.5l1-4L15.5 3 19 6.5 10.5 15zM13.5 5l3.5 3.5"/>'),
    boost: svg('<path d="M12 2.75c0 5.5 3.75 9.25 9.25 9.25C15.75 12 12 15.75 12 21.25 12 15.75 8.25 12 2.75 12 8.25 12 12 8.25 12 2.75z"/>'),
    up: svg('<path d="M12 19V6M6.5 11L12 5.5 17.5 11"/>'),
    basket: svg('<path d="M4 10h16l-1.6 9H5.6zM8 10l3-5.5M16 10l-3-5.5"/>', 'k-i19'),
    heart: svg('<path d="M12 20s-7-4.4-7-9.6A3.9 3.9 0 0112 8a3.9 3.9 0 017 2.4C19 15.6 12 20 12 20z"/>', 'k-i18 k-heart'),
    moon: svg('<path d="M19 14.5A8 8 0 019.5 5a7.5 7.5 0 109.5 9.5z"/>', 'k-i18'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>', 'k-i18'),
    cloud: svg('<path d="M7 18h10a4 4 0 000-8 5.5 5.5 0 00-10.6 1.5A3.3 3.3 0 007 18z"/>', 'k-i18'),
    rain: svg('<path d="M7 15h10a4 4 0 000-8 5.5 5.5 0 00-10.6 1.5A3.3 3.3 0 007 15zM9 18l-1 2.5M13 18l-1 2.5M17 18l-1 2.5"/>', 'k-i18'),
    storm: svg('<path d="M7 15h10a4 4 0 000-8 5.5 5.5 0 00-10.6 1.5A3.3 3.3 0 007 15zM12.5 15l-2 3.5h3l-2 3"/>', 'k-i18'),
    wind: svg('<path d="M3 9h11a2.5 2.5 0 10-2.5-2.5M3 13h15a2.5 2.5 0 11-2.5 2.5M3 17h7"/>', 'k-i18'),
    bolt: svg('<path d="M13 3L6 13.5h5L10 21l7-10.5h-5z"/>', 'k-i18')
  };
  const KTAG = { common: 'com', uncommon: 'unc', rare: 'rare', golden: 'gold' };
  let el = {}, lastHint = '', lastCount = '', showFps = false, fpsT = 0, lastShow = null, lastWish = null;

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
      game.actionDown(ev);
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
    el.skip.textContent = t('Bỏ qua hướng dẫn');
    el.skip.onclick = () => TW.game.finishTutorial();
    ui.appendChild(el.skip);
    // 05/12 (mẫu 1): góc phải trên là viên ngày giờ + nút âm thanh; dưới là cột nút tròn sổ cá, nâng cấp, menu.
    el.hudr = mk(ui, 'w-hudr');
    TW.cleanHUD.init(ui, el.hudr);
    el.boost = mk(el.hudr, 'w-boost');
    el.boost.innerHTML = ICON.boost;
    el.boostCount = mk(el.boost, 'w-boost-count');
    el.boost.setAttribute('role', 'img');
    el.boost.hidden = true;
    el.clockPill = mk(el.hudr, 'k-pill w-clockpill'); el.clockIcon = mk(el.clockPill, 'k-ic');
    el.clock = mk(el.clockPill, 'w-clock');
    el.dayLabel = mk(el.clock, 'w-day-label');
    el.dayShort = mk(el.clock, 'w-day-short');
    el.clockTime = mk(el.clock, 'w-clock-time');
    el.hudc = mk(ui, 'w-hudc');
    el.sound = button(el.hudc, 'k-rnd k-rnd36 w-sound', '', toggleSound);
    el.haloArrow=mk(ui,'w-halo-arrow','➤');
  }

  // Nút âm thanh trên màn: tắt hẳn hoặc bật lại đúng như trước khi tắt (nhạc nền / tiếng biển chỉnh riêng trong Cài đặt).
  let soundBefore = null, soundKey = '';
  const soundOn = A => !(A.muted || (A.musicMuted && A.sfxMuted));
  function toggleSound() {
    const A = TW.audio; if (!A) return;
    if (!A._started && A.start) A.start();
    if (soundOn(A)) {
      soundBefore = { m: A.musicMuted, s: A.sfxMuted };
      A.setMusicMuted(true); A.setSfxMuted(true);
    } else {
      if (A.muted) A.setMuted(false);
      const back = soundBefore || { m: false, s: false };
      A.setSfxMuted(back.s); A.setMusicMuted(back.m);
      if (A.musicMuted && A.sfxMuted) A.setSfxMuted(false);
    }
    soundKey = '';
    syncSound();
  }
  function syncSound() {
    const A = TW.audio, on = !A || soundOn(A), key = on + CV.i18n.lang();
    if (key === soundKey) return; soundKey = key;
    el.sound.innerHTML = on ? ICON.sound : ICON.mute;
    const label = on ? t('Tắt âm thanh') : t('Bật âm thanh');
    el.sound.setAttribute('aria-label', label); el.sound.title = label;
    el.sound.setAttribute('aria-pressed', String(on));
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
  function pointToHalo(show,halo) {
    const arrow=el.haloArrow;
    arrow.hidden=true;
    if(!show || !halo.on) return;
    const [x,y,w]=TW.env.project([halo.x,0,halo.z]);
    if(w>0 && x>=0 && x<=1 && y>=0 && y<=1) return;
    const dx=(x-.5)*Math.sign(w), dy=(y-.5)*Math.sign(w);
    if(!Number.isFinite(dx+dy)) return;
    const scale=Math.min(.45/Math.max(.001,Math.abs(dx)),.37/Math.max(.001,Math.abs(dy)));
    arrow.hidden=false;
    arrow.style.left=(50+100*dx*scale)+'%';
    arrow.style.top=(50+100*dy*scale)+'%';
    arrow.style.transform='translate(-50%,-50%) rotate('+Math.atan2(dy*innerHeight,dx*innerWidth)+'rad)';
  }
  // 04/12: thêm mẹo có ích
  const tips=['Cá Vàng sẽ ban cho ông một điều ước','Đêm có bão, Hắc Ngư mới xuất hiện','Thả câu lúc gặp đàn cá heo, biết đâu gặp điều kỳ diệu','Nhớ trả nợ trước 7 ngày','Nâng cấp đồ nghề sẽ câu cá hiệu quả hơn',
    'Khi kéo cá, chạm chỗ nào trên màn hình cũng được','Cá chỉ thành xu khi mang về nhà bán','Đừng bỏ bữa tối, Nhã sẽ buồn và tâm tình tụt nhanh','Cá Kiếm chỉ ra ở Khơi xa, Vực Sâu, ngay sau khi gặp đàn cá heo','Hết sức thì về nhà ăn cơm, ngủ một đêm','Mưa bão cá hiếm cắn nhiều hơn, nhưng ra khơi xa dễ hỏng ghe'];
  let tipUntil=0;
  function legendTip(family,eligible) {
    if(!eligible){tipUntil=0;return '';}
    let plan=family.legendTips;
    if(plan?.day!==family.day){
      plan=family.legendTips={day:family.day,left:2+Math.floor(Math.random()*2),next:family.hour+Math.random()*.5,index:plan?.index??Math.floor(Math.random()*tips.length)};
    }
    if(plan.left && family.hour>=plan.next){
      plan.left--;plan.next=family.hour+1+3*Math.random();
      plan.index=(plan.index+1)%tips.length;
      // Mẹo trả nợ chỉ hiện khi còn nợ và chưa qua ngày 7
      if(tips[plan.index]==='Nhớ trả nợ trước 7 ngày'&&(!family.debt||family.day>7))plan.index=(plan.index+1)%tips.length;
      tipUntil=performance.now()+4000;
      TW.game.persist();
    }
    return performance.now()<tipUntil ? t(tips[plan.index]) : '';
  }
  function init() {
    const ui = document.getElementById('tw-ui');
    ui.style.color = PAL.text;
    el.ui = ui;
    el.race=mk(ui,'w-race');
    el.raceLabel=mk(el.race,'w-race-label'); el.arrow=mk(el.race,'w-arrow','↑');
    el.distance=mk(el.race,'w-distance');el.distanceBar=mk(el.distance,'w-distance-bar');
    el.mood = mk(ui, 'w-mood'); el.mood.setAttribute('role','status');
    el.hint = mk(ui, 'w-hint');
    el.sub = mk(ui, 'w-sub');
    
    installControls(ui);
    el.book = button(el.hudc, 'k-rnd k-rnd36 w-rbook', '', () => { TW.game.panel(true); }); el.book.innerHTML = ICON.book;
    el.shop = button(el.hudc, 'k-rnd k-rnd36 w-rshop', '', () => TW.game.panel('shop')); el.shop.innerHTML = ICON.up;
    el.dial = mk(ui, 'w-dial');
    el.needle = mk(el.dial, 'w-needle');
    // bảng tên ở màn khoe cá
    // 05/12 (anh Thanh): thẻ cá gọn ở đáy màn, cá chiếm phần lớn màn hình, không gì đè lên cá.
    // Tên khoa học, thước đo và lời dẫn nằm trong nút "i" ở góc.
    el.card = mk(ui, 'w-card');
    for(const type of ['pointerdown','pointerup','click'])el.card.addEventListener(type,e=>e.stopPropagation());
    const cHead=mk(el.card,'w-chead');
    el.cName = mk(cHead, 'w-cname'); el.cTag = mk(cHead, 'k-tag'); el.cNew = mk(cHead, 'k-chip k-new');
    const cRow=mk(el.card,'w-crow');
    el.cSize = mk(cRow, 'w-csize'); el.cPrice = mk(cRow, 'k-chip'); el.cCoin = mk(el.cPrice, 'k-coin'); el.cPriceText = mk(el.cPrice, 'w-cprice');
    el.recordSlot=mk(el.card,'w-record-slot');
    for(const type of ['pointerdown','pointerup','click','keydown','keyup'])el.recordSlot.addEventListener(type,e=>e.stopPropagation());
    const cBtns=mk(el.card,'w-cbtns');
    el.cShare=button(cBtns,'k-btn k-sec w-cshare','',()=>TW.catchPhoto.request());el.cShare.innerHTML=ICON.share+'<span>'+t('Khoe')+'</span>';el.cShare.setAttribute('aria-label',t('Khoe ảnh cá'));
    el.cNext=button(cBtns,'k-btn k-pri w-cnext','',()=>{if(TW.game.state.state==='show')TW.game.tap();});
    // nút góc trên: "i" và soi vảy (nút soi vảy do fish3d.js gắn vào cùng hàng)
    el.cCorner=mk(ui,'w-ccorner');
    el.cInfoBtn=button(el.cCorner,'k-rnd w-cinfo-btn','',()=>setInfo(!el.infoOpen));
    el.cInfoBtn.innerHTML=ICON.info;
    el.cInfo=mk(ui,'w-cinfo k-card');
    for(const type of ['pointerdown','pointerup','click','wheel','touchmove'])el.cInfo.addEventListener(type,e=>e.stopPropagation());
    el.cSci = mk(el.cInfo, 'w-sci');
    el.ruler = mk(el.cInfo, 'w-ruler'); el.marker = mk(el.ruler, 'w-marker'); el.meter = mk(el.ruler, 'w-meter', '1 m');
    el.cBadge = mk(el.cInfo, 'w-badge');
    el.cDesc = mk(el.cInfo, 'w-desc');
    el.cOtherZones = mk(el.cInfo, 'w-badge');
    el.cOtherZones.hidden = true;
    function setInfo(open){
      el.infoOpen=open;
      el.ui.classList.toggle('w-info-open',open);
      el.cInfoBtn.setAttribute('aria-expanded',String(open));
    }
    el.setInfo=setInfo;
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

    TW.home.init(ui, row, el.wish);
    TW.seaNews.init(ui);
    const lang = el.lang = document.createElement('button');
    lang.type = 'button';
    lang.className = 'w-lang';
    lang.textContent = 'VI / EN';
    lang.onclick = ev => { ev.stopPropagation(); CV.i18n.set(CV.i18n.lang() === 'vi' ? 'en' : 'vi'); };
    const actions = mk(ui, 'w-top-actions');
    const menu = el.menu = button(el.hudc, 'k-rnd k-rnd36 w-rmenu', '', () => toggleMenu(actions.hidden));
    menu.innerHTML=ICON.menu;
    let resetTimer;
    const veil=button(ui,'w-sheet-veil','',()=>toggleMenu(false));
    veil.tabIndex=-1;veil.setAttribute('aria-hidden','true');
    function toggleMenu(open) {
      if(!open && resetTimer!==undefined) disarmReset();
      TW.game.state.menu=open;veil.hidden=!open;
      ui.classList.toggle('w-options-open',open);
      actions.hidden = !open;
      menu.setAttribute('aria-expanded', String(open));
    }
    el.closeMenu=()=>toggleMenu(false);
    toggleMenu(false);
    menu.setAttribute('aria-controls', 'tw-top-actions');
    const dock=ui.querySelector('.w-housebtn');
    for(const item of [dock]){
      actions.appendChild(item);
      item.addEventListener('click',()=>toggleMenu(false),true);
    }
    // 05/12: bảng xếp hạng và chế độ chụp cảnh chuyển vào menu để màn biển gọn như mẫu
    el.crown=button(actions,'w-crown w-sheet-item','',()=>{toggleMenu(false);TW.rankings.open(TW.game.prog());});
    el.photo = button(actions, 'w-photo w-sheet-item', '', () => {toggleMenu(false); setPhoto(true);});
    const crownIcon='<svg viewBox="0 0 24 24" aria-hidden="true" fill="#ffd36b" stroke="#6b4318" stroke-width=".8" stroke-linejoin="round"><rect x="8.5" y="8" width="7" height="13" rx="1"/><rect x="2" y="12" width="6.5" height="9" rx="1" fill="#e8edf0"/><rect x="15.5" y="15" width="6.5" height="6" rx="1" fill="#e0a46a"/><path fill="#fff3b8" stroke="none" d="m12 2 1 2.2 2.4.3-1.8 1.6.5 2.4L12 7.3 9.9 8.5l.5-2.4-1.8-1.6 2.4-.3Z"/></svg>';
    const settings=document.createElement('details');
    const summary=document.createElement('summary');
    const settingsLabel=()=>summary.innerHTML=ICON.settings+'<span>'+(CV.i18n.lang()==='vi'?'Cài đặt':'Settings')+'</span>';
    settingsLabel();summary.className='w-menu-row';settings.appendChild(summary);actions.appendChild(settings);
    settings.appendChild(document.getElementById('tw-audio-ctl') || document.createElement('div'));

    window.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && !actions.hidden) { toggleMenu(false); menu.focus(); }
    });
    actions.id = 'tw-top-actions';
    settings.appendChild(lang);
    el.touchTime=performance.now();
    const root=document.getElementById('tw-root');
    for(const kind of ['pointerdown','pointerup','pointercancel','click','keydown']){
      root.addEventListener(kind,ev=>{
        el.touchTime=performance.now();
        // 04/12 (anh Thanh): một lần chạm vừa làm sáng giao diện vừa thực hiện luôn thao tác, không nuốt lần chạm.
        if(kind==='pointerdown'&&el.dim){el.dim=false;ui.classList.remove('w-dim');}
      },true);
    }
    function setPhoto(on) {
      TW.game.state.photo = on;
      ui.classList.toggle('w-photo-mode', on);
      (on ? el.restore : el.photo).focus?.({preventScroll:true});
    }
    el.restore = button(ui, 'w-restore', '', () => setPhoto(false));
    const rename=button(actions,'w-rename w-sheet-item','',()=>{toggleMenu(false);TW.rankings.rename(TW.game.prog());});
    const reset=button(settings, 'w-reset', '', () => {
      if(resetTimer!==undefined){TW.game.restart();location.reload();return;}
      reset.textContent=t('Chạm lần nữa để chơi lại');
      reset.classList.add('w-confirm');
      resetTimer=setTimeout(disarmReset,4000);
    });
    function disarmReset(){
      clearTimeout(resetTimer);resetTimer=undefined;
      reset.textContent=t('Chơi lại từ đầu');
      reset.classList.remove('w-confirm');
    }
    settings.addEventListener('toggle',()=>{if(!settings.open)disarmReset();});
    const done=button(actions,'w-menu-done','',()=>{toggleMenu(false);menu.focus?.();});
    function photoLabels() {
      rename.innerHTML=ICON.rename+'<span>'+(CV.i18n.lang()==='vi'?'Đổi tên trên bảng':'Rename player')+'</span>';
      disarmReset();done.textContent=t('Đóng');
      menu.setAttribute('aria-label', CV.i18n.lang()==='vi'?'Tùy chọn':'Options');
      el.photo.innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 12Q12-2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
      el.photo.innerHTML+='<span>'+t('Chụp cảnh, ẩn nút')+'</span>';
      el.crown.innerHTML=crownIcon+'<span>'+t('Bảng xếp hạng')+'</span>';
      el.crown.setAttribute('aria-label',t('Bảng xếp hạng'));
      el.book.setAttribute('aria-label',t('Sổ cá'));el.book.title=t('Sổ cá');
      el.shop.setAttribute('aria-label',t('Nâng cấp'));el.shop.title=t('Nâng cấp');
      el.photo.title = t('Ẩn giao diện để chụp cảnh');
      el.photo.setAttribute('aria-label', el.photo.title);
      el.restore.setAttribute('aria-label', t('Hiện lại giao diện'));
    }
    photoLabels();
    function refreshLanguage() {
      photoLabels();settingsLabel();
      el.cShare.innerHTML=ICON.share+'<span>'+t('Khoe')+'</span>';
      el.cShare.setAttribute('aria-label',t('Khoe ảnh cá'));
      el.cInfoBtn.setAttribute('aria-label',t('Thông tin về loài cá'));
      lang.setAttribute('aria-label', CV.i18n.lang() === 'vi' ? 'Switch to English' : 'Chuyển sang tiếng Việt');
      el.stick.setAttribute('aria-label', t('Cần chèo'));
      el.skip.textContent = t('Bỏ qua hướng dẫn');
      el.wLead.textContent = t('Cá vàng cất tiếng: “Thả ta về biển, ta cho ông một điều ước.”');
      el.normalWish.textContent = t('Ước');
      el.release.textContent = t('Thả cá, không ước');
      if(currentNotice) el.mood.textContent=t(currentNotice);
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
    TW.on('mood', weatherNotice);
    TW.on('sea-warning',()=>queueNotice('Sóng tạt qua mạn, cuốn mất một con cá.'));
    TW.on('panel', (on) => {
      if (on && !(on === true && returningToJournal)) renderPanel();
      el.panel.classList.toggle('w-show', !!on);
      if (on) returningToJournal = false;
    });
    TW.on('interest',()=>queueNotice(t('Lãi sáng nay: +{n} xu tiền nợ.',{n:CV.logic.save.debtRules.dailyInterest})));
    TW.on('wish',event=>queueNotice(event?.calm?'Biển dịu lại một bậc.':'Điều ước thành sự thật. Biển dữ thêm một bậc.'));
    if (TW.weather?.mood) weatherNotice(TW.weather.mood);
  }

  const notices=[];
  let currentNotice='', noticeUntil=0, lowStamina=false;
  function queueNotice(key) {
    if (key!==currentNotice && !notices.includes(key)) notices.push(key);
  }
  function weatherNotice(mood) {
    if (['storm','squall'].includes(mood.id)) queueNotice('Bão tới. Thu dây sớm hoặc về nhà trú bão.');
  }
  function updateNotices(hidden,atHome,stamina) {
    if(atHome) {
      notices.length=0;
      currentNotice=''; lowStamina=false;
    } else if(!hidden) {
      const low=stamina<=.2;
      if(low && !lowStamina) queueNotice('Sức ông Tư sắp hết. Chèo về nhà nghỉ nhé.');
      lowStamina=low;
    }
    el.mood.hidden=hidden;
    if(hidden){
      if(currentNotice) notices.unshift(currentNotice);
      currentNotice=''; noticeUntil=0;
      el.mood.classList.remove('w-show');
      return;
    }
    const now=performance.now();
    if(now<noticeUntil)return;
    if(currentNotice){
      currentNotice=''; el.mood.classList.remove('w-show');
      noticeUntil=now+220;
    } else if(notices.length){
      currentNotice=notices.shift();
      const text=t(currentNotice);
      el.mood.textContent=text;
      el.mood.classList.add('w-show');
      noticeUntil=now+Math.min(3000,2000+40*text.length);
    }
  }

  // ---- sổ cá
  function variant(id){
    const labels={albino:['Bạch tạng ánh ngọc','Pearl albino'],giant:['Khổng lồ','Giant'],iridescent:['Ánh kim bảy màu','Iridescent'],glow:['Dạ quang','Luminous']};
    return labels[id]?.[CV.i18n.lang()==='en'?1:0] || String(id).replace(/-/g,' ');
  }
  // Cá biến dị không ghi "Thường gặp": ghi "Cá/Mực/Bạch tuộc biến dị · kiểu biến dị".
  function mutantTag(f, id){
    const en=CV.i18n.lang()==='en', n=f.name||'';
    const kind=/^Mực/.test(n)?['Mực','squid']:/^Bạch tuộc/.test(n)?['Bạch tuộc','octopus']:/^Cua/.test(n)?['Cua','crab']:/^Lươn/.test(n)?['Lươn','eel']:['Cá','fish'];
    return (en?'Mutant '+kind[1]:kind[0]+' biến dị')+' · '+variant(id);
  }
  function rarityLabel(f) {
    return t(RARE[f.rarity]);
  }
  const SILH_PATHS = {
    'ca-nuc': 'M6,21 C13,15 24,14 37,15 L44,12 L48,16 L54,18 L63,11 L58,21 L63,31 L54,24 L42,26 L26,27 C15,27 9,24 6,21 Z M24,14 L30,9 L34,14',
    'ca-com': 'M6,20 C14,16 32,16 52,18 L62,12 L57,21 L62,30 L52,24 C34,26 17,26 9,23 L13,22 L6,20 Z M28,16 L34,11 L38,16',
    'ca-bac-ma': 'M7,21 C14,13 26,11 40,14 L46,11 L50,17 L55,18 L63,10 L58,21 L63,32 L55,24 L44,28 L39,27 C25,30 14,28 7,21 Z M23,12 L29,6 L34,12',
    'ca-thu': 'M4,21 C12,15 25,14 40,15 L45,9 L49,16 L55,18 L65,7 L59,21 L65,35 L55,24 L49,26 L45,33 L40,27 C25,28 12,26 4,21 Z M19,15 L36,12 L38,15',
    'ca-bop': 'M5,20 C12,16 26,16 40,16 L45,11 L54,17 L64,10 L58,21 L62,30 L53,24 L42,29 L37,26 C24,27 12,26 5,20 Z M21,15 L23,13 M26,15 L28,13 M31,15 L33,13',
    'ca-doi': 'M7,20 C14,14 27,13 42,15 L48,10 L53,16 L62,12 L58,21 L62,30 L53,26 L48,31 L42,27 C27,29 14,28 7,20 Z M30,13 L34,8 L37,13',
    'ca-chim': 'M11,21 C15,12 24,8 34,9 L42,3 L47,15 L52,18 L62,11 L56,21 L64,34 L52,24 L47,27 L42,39 L34,33 C24,34 15,30 11,21 Z',
    'ca-phen': 'M8,22 C13,13 24,11 38,14 L44,10 L48,17 L54,18 L63,11 L58,21 L63,31 L54,24 L45,28 L39,26 L16,26 Z M22,12 L27,5 L32,12 M13,26 L16,33 M16,26 L20,32',
    'ca-mu': 'M6,23 L10,18 C16,11 28,10 42,12 C48,13 52,16 54,18 L62,14 C65,18 65,24 62,28 L54,25 C50,29 44,31 36,30 L24,30 C15,30 9,27 6,23 Z M22,11 L38,7 L50,10 L52,15',
    'ca-hong': 'M8,22 C14,12 24,8 37,10 L46,8 L52,16 L62,13 L60,21 L62,29 L52,26 L45,32 L38,28 C25,31 14,29 8,22 Z',
    'ca-mat-trang': 'M12,21 C12,12 22,7 36,9 L42,2 L47,12 C51,14 53,16 54,18 C56,19 56,23 54,24 C53,26 51,28 47,30 L42,40 L36,33 C22,35 12,30 12,21 Z',
    'cua-bien': 'M23,21 C23,13 30,10 37,10 C44,10 51,13 51,21 C51,28 45,32 37,32 C29,32 23,28 23,21 Z M24,15 L17,11 L10,13 L14,17 L18,16 L24,19 M24,26 L16,30 L8,27 L12,23 L17,24 L23,23 M48,14 L58,10 L62,12 M50,18 L61,17 L64,19 M50,23 L60,25 L63,28 M47,28 L55,34 L62,36 L58,31 Z M26,13 L23,9 M48,13 L51,9',
    'luon-bien': 'M6,16 C12,13 18,16 25,19 C33,22 41,17 49,21 C55,24 60,26 64,25 C61,28 54,28 47,25 C39,21 31,26 23,23 C16,20 11,18 6,16 Z',
    'muc-ong': 'M7,21 L18,11 L24,16 L40,17 L44,18 L62,14 L54,19 L61,21 L53,23 L62,27 L44,24 L40,25 L24,26 L18,31 Z',
    'bach-tuoc': 'M11,18 C11,10 18,7 25,10 C30,12 31,17 31,20 C38,16 48,12 58,15 C51,18 44,19 36,21 C46,21 56,22 62,26 C52,26 44,24 35,24 C43,27 50,31 55,35 C45,33 38,29 31,26 C34,31 37,35 39,38 C32,35 27,30 24,25 C17,27 11,24 11,18 Z',
    'ca-duoi': 'M8,21 L26,7 L40,18 L64,21 L40,24 L26,35 Z',
    'ca-ngua': 'M24,12 L17,13 L18,15 L25,15 C28,17 29,21 26,25 C24,29 26,34 31,36 C36,37 39,34 38,30 C36,28 33,29 33,31 C35,33 33,34 31,33 C29,31 29,28 32,24 C36,19 36,12 31,8 L29,5 L26,8 Z',
    'ca-noc': 'M12,21 C12,11 22,8 33,9 C42,10 47,15 51,19 L60,14 L58,21 L60,28 L51,23 C47,27 42,32 33,33 C22,34 12,31 12,21 Z',
    'ca-buom': 'M9,21 L19,16 C23,9 33,6 44,11 L51,18 L60,15 L58,21 L60,27 L51,24 L44,31 C33,36 23,33 19,26 Z',
    'ca-co': 'M4,22 L19,20 C24,11 33,5 45,8 L48,17 L56,18 L64,10 L59,21 L64,32 L56,24 L42,26 L24,25 L19,23 Z',
    'ca-kiem-anh-kim': 'M2,21 L22,19 L27,16 L31,7 L35,16 L51,18 L54,16 L55,19 L65,9 L59,21 L65,33 L55,23 L48,26 L44,24 L27,25 L22,22 Z',
    'ca-den-long': 'M14,22 C14,13 22,9 34,11 C42,12 48,16 52,19 L61,13 L59,21 L61,29 L52,23 C48,27 41,31 31,31 C20,31 14,27 14,22 Z M23,12 C18,6 11,8 9,14',
    'ca-vang': 'M10,21 C13,13 22,10 33,11 L40,6 L45,14 C51,10 58,8 63,12 C59,17 57,19 63,21 C57,23 59,25 63,30 C58,34 51,32 45,28 L37,33 L32,30 C21,32 13,29 10,21 Z',
    'hac-ngu': 'M5,22 L10,18 C16,14 23,13 29,14 L34,6 L38,12 L42,7 L46,15 L53,16 L65,8 L58,21 L65,34 L53,26 L46,31 L40,27 C26,29 13,27 5,22 Z'
  };
  function codexSvg(f, caught) {
    const look = CV.data.fishLookFor ? CV.data.fishLookFor(f.id) : null;
    let d = SILH_PATHS[f.id];
    if (!d && look && look.body && look.body.profileCurve) {
      const B = look.body, H = Math.min(13.5, Math.max(5.5, 42 / (B.aspect || 3.4)));
      const x0 = 9, w = 42, yc = 21, ptsT = [], ptsB = [];
      for (const [u, top, bot] of B.profileCurve) {
        ptsT.push((x0 + u * w).toFixed(1) + ',' + (yc - top * H).toFixed(1));
        ptsB.unshift((x0 + u * w).toFixed(1) + ',' + (yc + bot * H).toFixed(1));
      }
      const sh = look.tail?.shape, tx = x0 + w;
      const tail = sh === 'rounded'
        ? ` L${(tx + 10).toFixed(1)},${(yc - H * 0.72).toFixed(1)} Q${(tx + 14).toFixed(1)},${yc} ${(tx + 10).toFixed(1)},${(yc + H * 0.72).toFixed(1)}`
        : sh === 'lunate'
        ? ` L${(tx + 12).toFixed(1)},${(yc - H * 1.05).toFixed(1)} L${(tx + 5).toFixed(1)},${yc} L${(tx + 12).toFixed(1)},${(yc + H * 1.05).toFixed(1)}`
        : ` L${(tx + 11).toFixed(1)},${(yc - H * 0.85).toFixed(1)} L${(tx + 5).toFixed(1)},${yc} L${(tx + 11).toFixed(1)},${(yc + H * 0.85).toFixed(1)}`;
      const fin = ` M${(x0 + w * 0.34).toFixed(1)},${(yc - H * 0.86).toFixed(1)} L${(x0 + w * 0.56).toFixed(1)},${(yc - H * 1.38).toFixed(1)} L${(x0 + w * 0.72).toFixed(1)},${(yc - H * 0.68).toFixed(1)}`;
      d = 'M' + ptsT.join(' L') + tail + ' L' + ptsB.join(' L') + ' Z' + fin;
    }
    const isLeg = f.rarity === 'golden';
    if (!caught) {
      const stroke = isLeg ? 'rgba(248,208,120,.65)' : 'rgba(170,210,235,.42)';
      const dot = f.id === 'ca-den-long' ? '<circle cx="9" cy="14" r="2.1" fill="rgba(110,245,255,.55)"/>' : '';
      return '<svg class="w-silh w-silh-off" viewBox="0 0 68 42" width="56" height="34" aria-hidden="true"><path d="' + (d || 'M10,21 Q32,10 56,21 Q32,32 10,21 Z') + '" fill="#060c14" stroke="' + stroke + '" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"/>' + dot + '</svg>';
    }
    const cTop = look?.gradient?.dorsal || '#4b8ca8', cMid = look?.gradient?.lateral || '#9ac6d6';
    const gid = 'g_' + f.id.replace(/[^a-z0-9]/g, '');
    return '<svg class="w-silh" viewBox="0 0 68 42" width="56" height="34" aria-hidden="true"><defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + cTop + '"/><stop offset="100%" stop-color="' + cMid + '"/></linearGradient></defs><path d="' + (d || 'M10,21 Q32,10 56,21 Q32,32 10,21 Z') + '" fill="url(#' + gid + ')" stroke="rgba(255,255,255,.35)" stroke-width="1" stroke-linejoin="round"/></svg>';
  }
  let returningToJournal = false;
  const journalTiers = ['common', 'uncommon', 'rare'];
  function journalZoneName(zone) {
    return CV.data.zones[zone].name[CV.i18n.lang() === 'en' ? 1 : 0];
  }

  function journalTier(f, tables) {
    const home = f.zone || 0;
    return CV.logic.tierAt(f, home, tables[home]);
  }

  function journalZoneTables() {
    return CV.data.zones.map((_, seaZone) => CV.logic.zones.fishTable({family: {seaZone}}));
  }

  function journalOtherZones(f) {
    if (f.rarity === 'golden') return '';
    const names = journalZoneTables().flatMap((table, zone) =>
      zone !== (f.zone || 0) && table.includes(f) && CV.logic.tierAt(f, zone, table)
        ? [journalZoneName(zone)] : []
    );
    return names.length ? t('Cũng gặp ở {zones}', {zones: names.join(', ')}) : '';
  }

  function renderJournal(p, title, P, pack, journal) {
    const active = pack.fish.filter(f => !f.retired);
    const got = active.filter(f => journal[f.id]).length;
    const fish = pack.fish.filter(f => !f.retired || journal[f.id]);
    const tables = journalZoneTables();
    const entries = fish.map(f => {
      const tier = journalTier(f, tables);
      return {f, tier, region: tier === 'golden' ? CV.data.zones.length : (f.zone || 0)};
    });
    entries.sort((a, b) => a.region - b.region || journalTiers.indexOf(a.tier) - journalTiers.indexOf(b.tier));
    const stats=mk(title,'w-collection');
    mk(stats,'w-collection-label',t('Loài đã câu'));
    mk(stats,'w-collection-count',got+' / '+active.length);
    const progress=document.createElement('progress');
    progress.max=active.length || 1; progress.value=got;
    progress.setAttribute('aria-label',t('Loài đã câu')); stats.appendChild(progress);
    const ledger=mk(p,'w-collection-ledger w-sheet-row');
    mk(ledger,'w-ledger',P.coins+t(' xu')+' · '+P.wishes+t(' điều ước đã nhận'));
    if(P.escapedTornado)mk(ledger,'w-ledger',t('Thoát vòi rồng'));
    if (P.starJellySeen) {
      const memory = mk(ledger, 'w-star-memory');
      mk(memory, 'w-star-memory-icon', '✦').setAttribute('aria-hidden', 'true');
      mk(memory, 'w-star-memory-label', CV.i18n.lang() === 'vi' ? 'Đã gặp Sứa Ôm Sao' : 'Met the Star-Hugging Jellyfish');
    }
    const filters=mk(p,'w-catalog-filters w-sheet-tabs');
    const scroll=mk(p,'w-sheet-scroll'), grid=mk(scroll,'w-catalog-grid'), footer=mk(p,'w-catalog-pages');
    const prev=button(footer,'', '‹',()=>draw(page-1));
    prev.setAttribute('aria-label',t('Trang trước'));
    const counter=mk(footer,'');
    counter.setAttribute('aria-live','polite');
    const next=button(footer,'', '›',()=>draw(page+1));
    next.setAttribute('aria-label',t('Trang sau'));
    let selected = 0, page = 0;
    const labels = CV.i18n.lang() === 'en'
      ? ['All', 'Bay', 'Open Sea', 'Depths', 'Legends']
      : [t('Tất cả'), ...CV.data.zones.map((_, zone) => journalZoneName(zone)), t(RARE.golden)];
    const tabs = labels.map((label, index) => button(filters, '', label, () => {
      selected = index;
      draw(0);
    }));
    function draw(index){
      page=index;scroll.scrollTop=0;
      tabs.forEach((tab, index) => tab.setAttribute('aria-pressed', String(index === selected)));
      const group = selected ? entries.filter(({region}) => region === selected - 1) : entries;
      grid.replaceChildren();
      for(const {f, tier} of group.slice(page*9,page*9+9)){
        const e=journal[f.id];
        const card=e?button(grid,'w-specimen w-sheet-row','',()=>{
          TW.game.view(f.id);
          returningToJournal = !!TW.game.state.show?.view;
        }):mk(grid,'w-specimen w-sheet-row w-undiscovered');
        mk(card,'w-specimen-art').innerHTML=codexSvg(f,!!e);
        mk(card,'w-specimen-name',e?t(f.name):t('Chưa gặp'));
        mk(card, 'w-specimen-meta', t(RARE[tier]));
        if (e) mk(card, 'w-specimen-meta', kg(e.bestKg));
        if(e){
          const details=[e.count+t(' con'),f.sellPrice?f.sellPrice+t(' xu'):'',...Object.entries(e.variants||{}).map(([id,n])=>variant(id)+' ×'+n)].filter(Boolean).join(' · ');
          card.title = details;
          card.setAttribute('aria-label', [t(f.name), t(RARE[tier]), kg(e.bestKg), details].join(' · '));
        }else if(f.id==='ca-vang')card.title=t('Chỉ gặp trong quầng sáng vàng');
      }
      const pages=Math.ceil(group.length/9);
      counter.textContent=t('Trang')+' '+(page+1)+' / '+Math.max(1,pages);
      prev.disabled=page===0;next.disabled=page+1>=pages;
      footer.hidden=pages<=1;
    }
    draw(0);
  }

  function gearCost(parent, label, amount, onBuy, canBuy) {
    if (!amount) {
      mk(parent, 'w-gear-max', t('Tối đa'));
      return;
    }
    const buy = button(parent, 'k-btn ' + (canBuy ? 'k-pri' : 'k-sec'), '', onBuy);
    const coin = document.createElement('span');
    coin.className = 'k-coin';
    coin.setAttribute('aria-hidden', 'true');
    buy.appendChild(coin);
    const price = document.createElement('span');
    price.textContent = label + amount + t(' xu');
    buy.appendChild(price);
    buy.disabled = !canBuy;
  }

  function renderGear(shop, refresh) {
    const g = TW.game, P = g.prog();
    const boatLevel = P.family.boatLevel || (P.boat === 'thuyen-go' ? 1 : 0);
    const boat = mk(shop, 'w-sheet-row w-gear-row');
    const boatArt = mk(boat, 'w-gear-art w-up-preview');
    TW.boatLook?.renderPreview(boatArt, Math.min(2, boatLevel + 1));
    const boatInfo = mk(boat, 'w-gear-info');
    mk(boatInfo, 'w-gear-name', t(boatLevel ? 'Mui và đèn bão' : 'Ghe gỗ (đi Khơi xa)'));
    mk(boatInfo, 'w-gear-description', (CV.i18n.lang() === 'vi' ? 'Bậc ' : 'Level ') + boatLevel + '/2');
    const cost = boatLevel < 2 ? (boatLevel ? 220 : CV.logic.zones.woodenBoatPrice) : 0;
    gearCost(boat, '', cost, () => {
      if (P.coins < cost) return;
      P.coins -= cost; P.boat = 'thuyen-go'; P.family.boatLevel = boatLevel + 1; g.persist(); refresh();
    }, P.coins >= cost);

    const vi = CV.i18n.lang() === 'vi';
    const nextRod = n => vi ? 'Bậc ' + n + ': vùng xanh rộng thêm 16%, cá nặng thêm 4%' : 'Level ' + n + ': green zone +16%, fish 4% heavier';
    const nextLine = n => (vi ? 'Bậc ' + n + ': kim chậm hơn 10%' : 'Level ' + n + ': needle 10% slower') +
      (Math.ceil(n / 2) > Math.ceil((n - 1) / 2) ? (vi ? ', thêm 1 lượt bấm lệch' : ', +1 miss allowed') : '');
    const maxed = vi ? 'Đã nâng tối đa' : 'Fully upgraded';
    for (const [key, name, describe] of [['rod', 'Cần câu', nextRod], ['line', 'Dây câu', nextLine]]) {
      const level = P[key], price = g.price(key);
      const row = mk(shop, 'w-sheet-row w-gear-row');
      const art = mk(row, 'w-gear-art w-up-preview');
      if (key === 'rod') TW.rodLook?.renderPreview(art, Math.min(4, level + 1));
      else art.innerHTML = svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 16h7l2 3"/>');
      const info = mk(row, 'w-gear-info');
      mk(info, 'w-gear-name', t(name) + t(' · bậc ') + level + '/5');
      mk(info, 'w-gear-description', price ? describe(level + 1) : maxed);
      gearCost(row, t('Nâng: '), price, () => { if (g.buy(key)) refresh(); }, P.coins >= price);
    }
    if (P.boat === 'thuyen-go') mk(shop, 'w-gear-note w-sheet-row', t('Ông lão đang có thuyền gỗ: chèo nhanh hơn.'));
  }

  function renderPanel() {
    const g = TW.game, P = g.prog(), pack = g.pack(), j = (P.journal[P.packId] || {}), p = el.panel;
    p.textContent = '';
    const isShop = g.state.panel === 'shop';
    p.classList.toggle('w-gear', isShop);
    p.classList.toggle('w-journal', !isShop);
    if (isShop) {
      const sheet = mk(p, 'w-sheet k-card'), head = document.createElement('header');
      sheet.appendChild(head); head.className = 'w-sheet-head';
      const heading = mk(head, 'w-journal-title'), title = document.createElement('h2');
      title.className = 'w-sheet-title'; title.textContent = t('Nâng cấp'); heading.appendChild(title);
      const balance = mk(heading, 'w-gear-balance');
      const coin = document.createElement('span');
      coin.className = 'k-coin'; coin.setAttribute('aria-hidden', 'true'); balance.appendChild(coin);
      const amount = mk(balance, 'w-gear-amount', P.coins + t(' xu'));
      const close = button(head, 'w-sheet-close', '', () => g.panel(false));
      close.innerHTML = ICON.close; close.setAttribute('aria-label', t('Đóng'));
      const shop = mk(sheet, 'w-sheet-scroll w-gear-list');
      const refresh = () => {
        const offset = shop.scrollTop;
        const focused = Array.from(shop.querySelectorAll('.w-gear-row')).findIndex(row => row.contains(document.activeElement));
        shop.textContent = '';
        renderGear(shop, refresh);
        shop.scrollTop = offset;
        amount.textContent = P.coins + t(' xu');
        if (focused >= 0) {
          const action = shop.querySelectorAll('.w-gear-row')[focused]?.querySelector('button:not(:disabled)');
          (action || close).focus({ preventScroll: true });
        }
      };
      renderGear(shop, refresh);
      return;
    }
    const sheet = mk(p,'w-sheet k-card'), head = document.createElement('header');
    sheet.appendChild(head);head.className='w-sheet-head';
    const title=mk(head,'w-journal-title'), heading=document.createElement('h2');
    heading.className='w-sheet-title';heading.textContent=t('Sổ cá · ')+t(pack.name);
    title.appendChild(heading);
    const close=button(head,'w-sheet-close','',()=>g.panel(false));
    close.innerHTML=ICON.close;close.setAttribute('aria-label',t('Đóng'));
    renderJournal(sheet,title,P,pack,j);
  }

  // Lúc ghì dây: mấy con đầu thì nhắc từng nhịp GIỮ / NHẢ, quen tay rồi chỉ còn một dòng nhắc chung.
  function fightHint(G) {
    const f = G.fight;
    return (f.feedback ? t(f.feedback) + ' · ' : '') + t('Bấm khi kim vào vùng xanh') +
      (f.needed > 1 ? ' · ' + f.hits + '/' + f.needed : '');
  }
  function update(dt) {
    const G = TW.game.state, halo = TW.game.halo;
    TW.home.update();
    if(!TW.awaitStart && !G.tutStep && (G.state==='sail'||G.state==='home'||G.state==='show'))TW.rankings.checkpoint(TW.game.prog());
    TW.seaNews.update(dt);
    const race=TW.tornado, racing=race.phase!=='off', question=TW.seaEvents.busy();
    el.ui.classList.toggle('w-question',question);
    el.ui.classList.toggle('w-circling',question&&TW.seaEvent.type==='shark'&&TW.seaEvent.phase==='warn');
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
      // 05/12: viên "Ngày 1 · 22:00", biểu tượng trăng ban đêm, ban ngày là biểu tượng thời tiết
      const night = S.hour >= 19 || S.hour < 5, wid = TW.weather?.mood?.id;
      el.clockIcon.innerHTML = (night && wid !== 'storm' && wid !== 'rain' ? ICON.moon : ({calm:ICON.sun,storm:ICON.storm,rain:ICON.rain,wind:ICON.wind}[wid] || ICON.cloud));
      el.dayLabel.textContent = t('Ngày ') + S.day;
      el.dayShort.textContent = (CV.i18n.lang() === 'vi' ? 'N' : 'D') + S.day;
      el.clockTime.textContent = '· ' + time;
      const wname = t(TW.weather?.mood?.name || '');
      el.clockPill.title = wname; el.clockPill.setAttribute('aria-label', el.dayLabel.textContent + ' ' + el.clockTime.textContent + (wname ? ' · ' + wname : ''));
      el.clock.classList.toggle('w-dusk', S.hour >= 17 && S.hour < 19.5);
    }
    let loveTip = '';
    if (G.loveTip && !lesson && !G.panel && ['sail','cast','wait'].includes(G.state)) {
      const now = performance.now();
      if (!G.loveTipAt) G.loveTipAt = now;
      // 04/12 anh Thanh: đầu game nói rõ nhà đang nợ bao nhiêu
      const fam = TW.game.prog()?.family, debt = fam?.debt && fam.day <= 7 ? fam.debt : 0, en = CV.i18n.lang() === 'en';
      const lead = debt ? 8000 : 0;
      if (debt && now - G.loveTipAt < lead) loveTip = '⚠ ' + (en ? 'The family owes the trader ' + debt + ' coins. Pay it off by the end of day 7, or Nhã leaves with him.' : 'Nhà đang nợ lái buôn ' + debt + ' xu. Hết ngày 7 chưa trả xong, Nhã sẽ theo gã.');
      else if (now - G.loveTipAt < lead + 6000) loveTip = '♥ ' + t('Tâm tình của Nhã về 0 thì Nhã sẽ giận bỏ nhà đi');
      else G.loveTip = false;
    }
    const hint = lesson || loveTip || (G.panel ? '' : G.state === 'result' ? t(G.msg) :
      G.state === 'fight' ? [G.cast && G.cast.sharkBite && (CV.i18n.lang() === 'en' ? '🦈 A shark fin trails your line!' : '🦈 Vây cá mập bám theo dây!'), G.fight.feedback && t(G.fight.feedback) + ' · ' + t('Dây bền giữ lại cá!'), G.fight.needed > 1 && (G.fight.hits + '/' + G.fight.needed)].filter(Boolean).join(' · ') : '');
    if (hint !== lastHint) { lastHint = hint; el.hint.textContent = hint; el.hint.classList.toggle('w-big', G.state === 'result' || G.state === 'fight'); el.hint.classList.toggle('w-goldtxt', halo.on && (sail || G.state === 'wait')); }
    const fighting = G.state === 'fight' && G.fight;
    const P = TW.game.prog(), atHome = !!(P && P.family && P.family.atHome), modal = atHome || !!G.panel || G.state === 'wish';
    updateNotices(modal || racing || question || G.menu || G.photo || G.state==='show' || TW.awaitStart,atHome,P.family.stamina);
    const clear=!modal && !racing && !question && !G.menu && !G.photo && !TW.awaitStart;
    pointToHalo(clear && (sail || G.state==='wait' || G.state==='cast'),halo);
    const sub=legendTip(P.family,clear && !currentNotice && !notices.length && !lesson && G.state==='wait');
    if(el.sub.textContent!==sub) el.sub.textContent=sub;
    el.menu.hidden = modal || G.state === 'show';
    if (el.menu.hidden && !document.getElementById('tw-top-actions').hidden) el.closeMenu();
    const free=!modal&&!racing&&!question&&!G.tutStep&&!G.menu&&['sail','wait'].includes(G.state)&&!TW.game.rig.tell;
    if(!free || TW.game.stick.sx || TW.game.stick.sy)el.touchTime=performance.now();
    el.dim=free&&!G.photo&&performance.now()-el.touchTime>=6000;
    el.ui.classList.toggle('w-dim',el.dim);
    el.photo.hidden=modal||racing||question||!['sail','wait'].includes(G.state)||!!TW.game.rig.tell;
    el.hudr.hidden = modal || G.state === 'show';
    el.sound.hidden = modal || G.state === 'show'; if (!el.sound.hidden) syncSound();
    {
      const label = TW.seaEvents.boostLabel(P.family);
      if (el.boost.title !== label) {
        el.boost.title = label;
        el.boost.setAttribute('aria-label', label);
        el.boostCount.textContent = label ? P.family.encounters.boost.left : '';
      }
      el.boost.hidden = !label;
    }
    TW.cleanHUD.update(P,modal || G.state==='show');
    if (el.lang) el.lang.hidden = modal;
    el.crown.hidden=atHome||el.photo.hidden;
    if (atHome) { el.stick.hidden = true; el.action.hidden = true; el.book.hidden = true; el.shop.hidden = true; el.dial.hidden = true; return; }
    el.book.hidden = !(sail && !G.panel);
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
      el.recordSlot.replaceChildren();
      lastShow = G.show; const s = G.show;
      el.card.classList.toggle('w-show', !!s); el.ui.classList.toggle('w-showing', !!s);
      el.ui.classList.toggle('w-journal-detail', !!s?.view);
      if (s) {
        const f = s.fish;
        if(!s.view && ['hac-ngu','ca-kiem-anh-kim'].includes(f.id))TW.rankings.entry(mk(el.recordSlot,'w-entry'),P,s);
        const tier = s.view ? journalTier(f, journalZoneTables()) : f.rarity;
        el.card.className = 'w-card k-card w-show w-r-' + tier;
        el.cTag.className = 'k-tag k-' + (KTAG[tier] || 'com');
        el.cTag.textContent = s.mutant ? (tier === 'golden' ? rarityLabel(f) + ' · ' : '') + mutantTag(f, s.mutant) : t(RARE[tier]);
        el.cName.textContent = t(f.name);
        el.cSci.textContent = f.scientificName || '';
        const length = TW.game.catchLength(f, s.weightKg, s.lengthCm);
        el.cSize.textContent = kg(s.weightKg) + ' · ' + cm(length);
        const meters = Math.ceil(length / 100);
        el.meter.hidden = meters === 1;
        el.ruler.dataset.end = meters + ' m';
        el.ruler.style.setProperty('--meter', (100 / meters) + '%');
        el.marker.style.left = (length / meters) + '%';
        // 05/12: thẻ chỉ ghi "★ Loài mới" hoặc "Kỷ lục mới" và "Giá N xu"; phần còn lại vào nút "i".
        const flag = s.view ? '' : s.isNew ? '★ ' + t('Loài mới') : s.record ? t('Kỷ lục mới') : '';
        el.cNew.textContent = flag; el.cNew.hidden = !flag;
        el.cCoin.hidden = !s.coins || !!s.view;
        el.cPriceText.textContent = s.view ? t('Đã câu {n} con', {n: s.count}) : s.coins ? t('Giá {n} xu', {n: s.coins}) : '';
        el.cPrice.hidden = !el.cPriceText.textContent;
        el.cBadge.textContent = s.view ? t('Con nặng nhất · đã câu ') + s.count : s.perfect ? t('Quăng câu hoàn hảo') : '';
        el.cBadge.hidden = !el.cBadge.textContent;
        el.cDesc.textContent = t(f.description) || '';
        el.cOtherZones.textContent = s.view ? journalOtherZones(f) : '';
        el.cOtherZones.hidden = !el.cOtherZones.textContent;
        el.cNext.textContent = s.view ? t('Về sổ cá') : f.id === 'ca-vang' ? t('Nghe Cá Vàng nói') : t('Câu tiếp');
        el.setInfo(false);
      }
    }
    if (!G.show && el.infoOpen) el.setInfo(false);
    // "Câu tiếp" chỉ bấm được khi cá đã hiện xong (cùng mốc với chạm màn hình trong game.js)
    el.cNext.disabled = !(G.state === 'show' && G.t > 0.9);
    if (G.wish !== lastWish) {
      lastWish = G.wish;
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

    if (showFps) { fpsT -= dt; if (fpsT <= 0) { fpsT = 0.5; el.fps.textContent = TW.stats.fps + ' fps · q' + TW.quality.level + ' · ' + TW.canvas.width + '×' + TW.canvas.height + ' · ×' + TW.quality.scale.toFixed(2); } }
  }
  TW.ui = { init, update, renderGear };
})();
