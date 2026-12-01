// journal[packId][fishId] = { count, bestKg } (số cá kéo lên, cân nặng kỷ lục theo kg). Không lọc các mã chưa được nạp.
(function () {
  const VERSION = 1;
  const KEY = 'wish.progress';
  function fresh(packId = 'vinh-nha') {
    return { version: VERSION, lang: CV.i18n.lang(), packId, wishes: 0, coins: 0, rod: 0, line: 0,
      boat: 'thuyen-thung', dryStreak: 0, tutorialSeen: false, journal: {}, bestDays: 0, endings: [],
      family: { day: 1, hour: 5.5, love: 70, house: 0, basket: [], atHome: false, meal: false, due: 0, ending: null, scene: "morning" } };
  }
  function normalize(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Bản lưu hỏng.');
    if (value.version !== undefined && value.version !== VERSION) throw new Error('Phiên bản lưu chưa hỗ trợ.');
    const state = Object.assign(fresh(), value, { version: VERSION });
    if (!['en','vi'].includes(state.lang)) state.lang = CV.i18n.lang();
    state.tutorialSeen = state.tutorialSeen === true;
    for (const key of ['wishes', 'coins', 'rod', 'line', 'dryStreak']) {
      if (!Number.isSafeInteger(state[key]) || state[key] < 0) throw new Error('Bản lưu sai trường ' + key);
    }
    if (!state.journal || typeof state.journal !== 'object' || Array.isArray(state.journal) ||
        typeof state.packId !== 'string' || typeof state.boat !== 'string') throw new Error('Bản lưu hỏng.');
    return state;
  }
  function load(storage = localStorage) {
    const raw = storage.getItem(KEY);
    return raw === null ? fresh() : normalize(JSON.parse(raw));
  }
  function save(state, storage = localStorage) {
    const validated = normalize(state);
    load(storage); // Giữ nguyên bản trên máy nếu phiên bản đó chưa đọc được.
    storage.setItem(KEY, JSON.stringify(validated));
    return validated;
  }
  function applyWish(state, pack = CV.data.packs[state.packId]) {
    const wish = pack.wishes[state.wishes];
    if (!wish) throw new RangeError('Không có điều ước tiếp theo.');
    const effect = wish.effect;
    if (effect.reset) return Object.assign(fresh(state.packId), { lang: state.lang, journal: state.journal, tutorialSeen: state.tutorialSeen === true });
    const next = Object.assign({}, state, { wishes: state.wishes + 1 });
    for (const key of ['coins', 'rod', 'line']) next[key] += effect[key] || 0;
    if (effect.boat) next.boat = effect.boat;
    return next;
  }
  CV.logic.save = { version: VERSION, fresh, load, save, applyWish };
  let savedLang;
  try { savedLang = load().lang; } catch { /* Storage may be unavailable. */ }
  CV.i18n.restore(savedLang);
})();

