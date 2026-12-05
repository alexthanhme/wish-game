(function () {
  'use strict';
  const TW = window.TW, rules = CV.logic.zones;
  const tr = (vi, en) => CV.i18n.lang() === 'en' ? en : vi;
  const label = zone => tr(...CV.data.zones[zone].name);
  let notice, timer;
  function depart(p, zone, leave) {
    const changed = rules.current(p) !== zone;
    if (!rules.enter(p, zone)) return;
    leave();
    if (!changed) return;
    notice ||= document.createElement('div');
    notice.setAttribute('role', 'status');
    notice.style.cssText = 'position:absolute;top:28%;left:50%;transform:translateX(-50%);padding:.55em 1em;background:#0a263bee;color:#ffe5ae;border-radius:1em;z-index:30;pointer-events:none;white-space:nowrap';
    notice.textContent = tr('Đã đến ', 'Arrived at ') + label(zone);
    document.getElementById('tw-root')?.appendChild(notice);
    clearTimeout(timer);
    timer = setTimeout(() => notice.remove(), 2500);
  }
  function departures(parent, p, leave, disabled) {
    CV.data.zones.forEach((zone, i) => {
      if (p.family.day < zone.day) return;
      const unlocked = rules.available(p, i);
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = tr('Ra biển · ', 'Set sail · ') + label(i) +
        (unlocked ? '' : tr(' · cần ghe gỗ và dây bậc 2', ' · wooden boat and level 2 line required'));
      b.disabled = disabled || !unlocked;
      b.style.minHeight = '44px';
      if (i === rules.current(p)) b.className = 'primary';
      b.onclick = () => depart(p, i, leave);
      parent.appendChild(b);
    });
  }
  TW.stages = { departures, current: () => TW.q?.has('zone') ? Math.max(0, Math.min(2, +TW.q.get('zone') | 0)) : rules.current(TW.game?.prog?.()) };
})();
