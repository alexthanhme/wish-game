// Gói mở rộng tự đăng ký sau file này bằng CV.data.registerPack(pack).
(function () {
  const packs = Object.create(null);
  function registerPack(pack) {
    if (!pack.id || packs[pack.id]) throw new Error('Mã gói bị thiếu hoặc trùng.');
    for (const key of ['fish', 'weather', 'wishes', 'events']) {
      if (!Array.isArray(pack[key])) throw new TypeError('Gói thiếu danh sách ' + key);
      if (new Set(pack[key].map(item => item.id)).size !== pack[key].length) {
        throw new Error('Trùng mã trong ' + key);
      }
    }
    packs[pack.id] = pack;
    return pack;
  }
  CV.data.packs = packs;
  CV.data.registerPack = registerPack;
  registerPack({ id: 'vinh-nha', name: 'Vịnh nhà', fish: CV.data.fish, wishes: CV.data.wishes,
    weather: CV.data.weather, events: [{ id: 'quang-vang', minMinutes: 30, maxMinutes: 40, durationSeconds: 28 }] });
})();

