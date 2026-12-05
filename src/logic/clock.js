// speed = số giây trong game trôi qua mỗi giây thật.
(function () {
  const params = new URLSearchParams(globalThis.location?.search || '');
  const duration = Number(params.get('day'));
  const speed = 86400 / (Number.isFinite(duration) && duration > 0 ? duration : 320);
  const rawHour = params.get('hour')?.trim();
  const hour = Number(rawHour);
  const departure = rawHour && hour >= 0 && hour <= 24 ? hour % 24 : 5.5;
  const start = performance.now();
  const pinned = CV.data.weather.find(w => w.id === params.get('mood'));
  const strength = { calm: 0, wind: .25, fog: .4, rain: .6, storm: .88, squall: 1 };
  CV.logic.clock = { now() {
    const family = globalThis.TW?.game?.prog?.()?.family;
    if (family && !params.has("hour")) return {hour: family.hour, day: family.day, speed};
    const hours = departure + (performance.now() - start) * speed / 3600000;
    return { hour: hours % 24, day: 1 + Math.floor(hours / 24), speed };
  } };

  function forecast(day, pack, wishes) {
    let seed = Math.imul(day, 2654435761) >>> 0;
    function rand() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    // Bảy đoạn, xê dịch ranh giới tối đa 0,6 giờ: mỗi đoạn dài 2,23–4,63 giờ.
    // Ván đầu tiên (ngày 1, chưa ước) mở màn lúc 05:30 luôn là trời êm bình minh trước khi thời tiết chuyển động.
    return Array.from({ length: 7 }, (_, i) => {
      const m = CV.logic.rollWeather(pack, wishes + (wishes>=4?1:0) + (day>=15&&day<=21?1:0), rand).id;
      return {
        start: i === 0 ? 0 : i * 24 / 7 + (rand() - .5) * 1.2,
        mood: (day === 1 && wishes === 0 && i === 1) ? 'calm' : m
      };
    });
  }
  let cache;
  CV.logic.sky = { at(hour, day) {
    if (pinned) return { mood: pinned.id, intensity: strength[pinned.id], next: pinned.id, blend: 0 };
    const progress = globalThis.TW?.game?.prog?.();
    const pack = CV.data.packs[progress?.packId || 'vinh-nha'];
    const wishes = CV.logic.save.seaLevel(progress);
    // Mạch Nhã ốm: đêm có trong h.stormNights thì từ ~17 giờ tới rạng sáng hôm sau là bão.
    const fam = progress?.family, stormy = fam?.arcTarget === 'hac-ngu' && Array.isArray(fam.stormNights) ? fam.stormNights.join(',') : '';
    day += Math.floor(hour / 24);
    hour %= 24;
    if (hour < 0) hour += 24;
    if (!cache || cache.day !== day || cache.wishes !== wishes || cache.pack !== pack || cache.stormy !== stormy) {
      const nights = stormy ? stormy.split(',').map(Number) : [];
      const slots = forecast(day, pack, wishes);
      slots.push({ start: 24, mood: forecast(day + 1, pack, wishes)[0].mood });
      slots.forEach((slot, i) => {
        if (slot.start === 24) { if (nights.includes(day)) slot.mood = 'storm'; }
        else if ((nights.includes(day) && slot.start >= 17) || (nights.includes(day - 1) && i === 0)) slot.mood = slot.start >= 20 ? 'squall' : 'storm';
      });
      cache = { day, pack, wishes, slots, stormy };
    }
    const i = cache.slots.findIndex(slot => slot.start > hour);
    const { mood } = cache.slots[i - 1];
    const { mood: next, start: end } = cache.slots[i];
    const t = Math.max(0, 1 - (end - hour) / .75);
    const blend = t * t * (3 - 2 * t);
    const intensity = strength[mood] + ((strength[next] - strength[mood]) * blend);
    return { mood, intensity, next, blend };
  } };
})();
