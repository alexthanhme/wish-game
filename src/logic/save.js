// journal[packId][fishId] = { count, bestKg } (số cá kéo lên, cân nặng kỷ lục theo kg). Không lọc các mã chưa được nạp.
(function () {
  const VERSION = 1;
  const KEY = 'wish.progress';
  const debtRules = { principal: 160, dailyInterest: 5 };
  const seaLevel = p => Math.max(0, (p?.wishes || 0) - (p?.calm || 0));
  const retired = new Set(['Duyên mới bên bến nước', 'Lời ước lọt tai Nhã']);
  function fresh(packId = 'vinh-nha') {
    return { version: VERSION, lang: CV.i18n.lang(), packId, wishes: 0, calm: 0, coins: 8, rod: 0, line: 0,
      boat: 'thuyen-thung', dryStreak: 0, tutorialSeen: false, starJellySeen: false, journal: {}, bestDays: 0, endings: [],
      runCatches:0, runGrams:0, rankEligible:true, goldenCaught: 0, family: { debt:debtRules.principal, interestDay:0, seaHours:0, stamina:1, request:null, seen:{}, flags:{}, pendingEvent:null, reply:null, reaction:0, day: 1, hour: 5.5, love: 70, house: 0, basket: [], atHome: false, meal: false, due: 0, ending: null, scene: "morning" } };
  }
  function normalize(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Bản lưu hỏng.');
    if (value.version !== undefined && value.version !== VERSION) throw new Error('Phiên bản lưu chưa hỗ trợ.');
    const state = Object.assign(fresh(), value, { version: VERSION });
    if (!['en','vi'].includes(state.lang)) state.lang = CV.i18n.lang();
    state.tutorialSeen = state.tutorialSeen === true;
    state.starJellySeen = state.starJellySeen === true;
    for (const key of ['wishes', 'calm', 'coins', 'rod', 'line', 'dryStreak']) {
      if (!Number.isSafeInteger(state[key]) || state[key] < 0) throw new Error('Bản lưu sai trường ' + key);
    }
    if (!state.journal || typeof state.journal !== 'object' || Array.isArray(state.journal) ||
        typeof state.packId !== 'string' || typeof state.boat !== 'string') throw new Error('Bản lưu hỏng.');
    state.family = Object.assign(fresh().family, value.family);
    if(value.runCatches===undefined && value.family)state.rankEligible=false;
    const h = state.family;
    state.endings = Array.isArray(state.endings) ? state.endings.filter(id => !retired.has(id)) : [];
    if (retired.has(h.ending)) h.ending = 'Ván cũ đã kết thúc';
    if (state.lastWish?.startsWith('Ước ')) delete state.lastWish;
    if (value.family && value.family.interestDay === undefined) h.interestDay = h.day - (h.hour < 5.5 ? 1 : 0);
    if(value.family && value.family.debt===undefined && h.day>7)h.debt=0;
    if (!Number.isInteger(h.house) || h.house < 0 || h.house > 3 || !Array.isArray(h.basket)) throw new Error('Bản lưu gia đình hỏng.');
    if (!Number.isFinite(value.family?.stamina)) h.stamina = Math.max(0, 1 - h.seaHours / 8);
    h.stamina = Math.min(1, Math.max(0,h.stamina));
    h.love = Math.min(h.love, [80,90,100,100][h.house]);
    state.goldenCaught = value.goldenCaught ?? Math.max(state.wishes, state.journal[state.packId]?.['ca-vang']?.count || 0);
    return state;
  }
  const readable = new WeakSet();
  function load(storage = localStorage) {
    const raw = storage.getItem(KEY);
    return raw === null ? fresh() : normalize(JSON.parse(raw));
  }
  function save(state, storage = localStorage) {
    const validated = normalize(state);
    // Giữ nguyên bản trên máy nếu phiên bản đó chưa đọc được. Chỉ cần kiểm một lần cho mỗi kho lưu.
    if (!readable.has(storage)) { load(storage); readable.add(storage); }
    storage.setItem(KEY, JSON.stringify(validated));
    return validated;
  }
  CV.logic.save = { version: VERSION, debtRules, seaLevel, fresh, load, save };
  let savedLang;
  try { savedLang = load().lang; } catch { /* Storage may be unavailable. */ }
  CV.i18n.restore(savedLang);
})();

