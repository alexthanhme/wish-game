// Tin từ nhà khi đang ở biển: huy hiệu mặt Nhã + thanh Tâm tình, bong bóng tin trượt xuống, tin có lựa chọn.
// Dữ liệu: TW.data.seaNews (src/data/seaNews.js). Trạng thái lưu trong family.news.
(function () {
  'use strict';
  const t = CV.i18n.t;
  const slots = [[6, 9], [9, 12], [12, 16], [16, 19]];
  const game = () => TW.game, family = () => game().prog().family;
  let badge, face, bar, fill, bubble, who, text, choices, shown = null, hideT = 0, faceKey = '';
  const say = (v) => typeof v === 'string' ? t(v) : (v && (v[CV.i18n.lang()] || v.vi)) || '';

  function mk(parent, cls, tag = 'div') { const e = document.createElement(tag); if (cls) e.className = cls; parent.appendChild(e); return e; }

  function state() {
    const h = family();
    if (!h.news || h.news.day !== h.day) {
      // giờ phát tin trong ngày: mỗi khung một tin, khung trưa có thể thêm một tin
      const times = slots.map(([a, b]) => a + .3 + Math.random() * (b - a - .8));
      if (Math.random() < .5) times.push(12.5 + Math.random() * 3);
      h.news = { day: h.day, times: times.sort((a, b) => a - b), seen: (h.news && h.news.seen) || {}, open: null };
    }
    return h.news;
  }

  function ok(n, h) {
    const c = n.cond || {};
    if (c.loveMin != null && h.love < c.loveMin) return false;
    if (c.loveMax != null && h.love > c.loveMax) return false;
    if (c.houseMin != null && h.house < c.houseMin) return false;
    if (c.flag && !(h.flags && h.flags[c.flag])) return false;
    if (c.basketLt != null) {
      const need = c.basketLt === 'meal' ? TW.home.portion() : c.basketLt;
      if (h.basket.length >= need) return false;
    }
    if (n.choices && n.choices.some(ch => (ch.fish || 0) < 0) && h.basket.length < 1) return false;
    return true;
  }

  function pick(hour) {
    const h = family(), s = state();
    const slot = slots.find(([a, b]) => hour >= a && hour < b) || slots[3];
    const pool = (TW.data.seaNews || []).filter(n => n.at[0] === slot[0] && ok(n, h) && h.day - (s.seen[n.id] ?? -9) >= 2);
    let roll = Math.random() * pool.reduce((sum, n) => sum + (n.weight || 1), 0);
    for (const n of pool) { roll -= n.weight || 1; if (roll < 0) return n; }
    return null;
  }

  function open(n) {
    const s = state();
    s.seen[n.id] = family().day; s.open = n.choices ? n.id : null;
    who.textContent = say(n.who) + ':';
    text.textContent = say(n.text);
    choices.replaceChildren();
    if (n.choices) n.choices.forEach((c, i) => {
      const b = mk(choices, '', 'button'); b.type = 'button'; b.textContent = say(c.label) + effect(c);
      b.onclick = (e) => { e.stopPropagation(); choose(n, i); };
    });
    bubble.classList.toggle('w-ask', !!n.choices);
    bubble.classList.add('w-show');
    shown = n; hideT = n.choices ? 0 : 4.5;
    TW.game.persist();
  }

  function effect(c) {
    const parts = [];
    if (c.coin) parts.push((c.coin > 0 ? '+' : '−') + Math.abs(c.coin) + t(' xu'));
    if (c.fish) parts.push((c.fish > 0 ? '+' : '−') + Math.abs(c.fish) + t(' cá'));
    if (c.hours) parts.push('−' + c.hours + t(' giờ câu'));
    if (c.love) parts.push((c.love > 0 ? '+' : '−') + Math.abs(c.love) + t(' Tâm tình'));
    return parts.length ? ' · ' + parts.join(', ') : '';
  }

  function choose(n, i) {
    const h = family(), p = game().prog(), c = n.choices[i], s = state();
    if (c.coin && p.coins + c.coin < 0) return;
    p.coins += c.coin || 0;
    if (c.fish < 0) h.basket.splice(0, Math.min(h.basket.length, -c.fish));
    if (c.hours) game().spendSeaTime(c.hours);
    if (c.flag) (h.flags ||= {})[c.flag] = true;
    s.open = null; shown = null;
    const reply = say(c.reply) || (c.love ? (c.love > 0 ? t('Nhã vui hẳn lên.') : t('Ngoài bờ, Nhã chau mày.')) : '');
    if (reply) { text.textContent = reply; who.textContent = ''; choices.replaceChildren(); bubble.classList.remove('w-ask'); hideT = 2.5; }
    else bubble.classList.remove('w-show');
    TW.home.affect(c.love || 0);
  }

  function update(dt) {
    const g = game().state, h = family();
    const atSea = !h.atHome && !h.ending;
    const busy = !atSea || g.menu || ['warn','chase'].includes(TW.tornado?.phase) || g.panel || ['fight', 'show', 'wish'].includes(g.state);
    badge.hidden = !atSea || !!g.panel || g.state === 'wish';
    if (!badge.hidden) {
      const m = TW.home.mood(), cap = TW.home.cap();
      const src=TW.home.expression(m,h.day);
      if (faceKey!==src) { faceKey=src; TW.home.setArt(face,src); }
      const percent = Math.round(100 * h.love / cap) + '%';
      if (fill.style.width !== percent) fill.style.width = percent;
      badge.classList.toggle('w-low', h.love < 30);
      badge.title = t('Tâm tình của Nhã ') + h.love + '/' + cap;
      if (h.love !== badge._love) { if (badge._love != null && h.love < badge._love) { badge.classList.remove('w-shake'); void badge.offsetWidth; badge.classList.add('w-shake'); } badge._love = h.love; }
    }
    if (busy) { bubble.classList.remove('w-show'); return; }
    if (shown) { bubble.classList.add('w-show'); if (hideT > 0 && (hideT -= dt) <= 0) { bubble.classList.remove('w-show'); shown = null; } return; }
    if (hideT > 0) { if ((hideT -= dt) <= 0) bubble.classList.remove('w-show'); else return; }
    if (!['sail', 'cast', 'wait', 'result'].includes(g.state)) return;
    const s = state();
    if (s.open) { const n = (TW.data.seaNews || []).find(x => x.id === s.open); if (n) return open(n); s.open = null; }
    if (s.times.length && h.hour >= s.times[0]) {
      s.times.shift();
      const n = pick(h.hour);
      if (n) open(n); else TW.game.persist();
    }
  }

  function init(ui) {
    badge = mk(ui, 'w-nha');
    face = mk(badge, '', 'img'); face.alt = 'Nhã'; face.width = 44; face.height = 44;
    bar = mk(badge, 'w-nha-bar'); fill = mk(bar, 'w-nha-fill');
    badge.hidden = true;
    bubble = mk(ui, 'w-news');
    who = mk(bubble, 'w-news-who', 'b'); text = mk(bubble, 'w-news-text', 'span'); choices = mk(bubble, 'w-news-ask', 'nav');
    bubble.onclick = () => { if (shown && !shown.choices) { hideT = 0.01; } };
    CV.i18n.onChange(() => { if (shown) open(shown); });
  }

  TW.seaNews = { init, update, _test: { ok, pick, state } };
})();
