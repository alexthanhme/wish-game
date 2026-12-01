// CHỦ FILE: GPT-Sol. Lõi chỉ gọi, không sửa.
//
// Hàm dùng nguồn ngẫu nhiên do bên gọi truyền vào để có thể mô phỏng bằng Node.
// spot và bait dành cho bảng tỷ lệ theo điểm câu và mồi. Hiện chỉ có vịnh, mồi cơ bản.
// rareRule (tùy chọn) gồm chance và guaranteeAt để thử phương án cân bằng khác.
// dryStreak đếm lượt cá cắn liên tiếp chưa gặp cá hiếm, dù kéo lên được hay để sổng.
(function () {
  var DEFAULT_RARE_RULE = { chance: 0.05, guaranteeAt: Infinity };
  var UNCOMMON_SHARE = 20 / (75 + 20);

  function pick(pool, rand) {
    return pool.length === 1 ? pool[0] : pool[Math.floor(rand() * pool.length)];
  }

  function roll(input) {
    var rand = input.rand;
    var weather = input.weather;
    var rule = input.rareRule || DEFAULT_RARE_RULE;
    var pools = { common: [], uncommon: [], rare: [], golden: [] };

    // Cá vàng được xử lý ở điểm may mắn, ngoài bảng cá cắn câu thông thường.
    for (var fish of input.fishTable) {
      pools[fish.rarity].push(fish);
    }

    var hasOrdinaryFish = pools.common.length || pools.uncommon.length;
    var isRare = pools.rare.length > 0 && (
      !hasOrdinaryFish || input.dryStreak >= rule.guaranteeAt - 1 || rand() < rule.chance * (weather ? weather.rareFactor : 1)
    );

    var pool;
    if (input.inHalo && pools.golden.length) {
      pool = pools.golden;
    } else if (isRare) {
      pool = pools.rare;
    } else if (!pools.common.length || (pools.uncommon.length && rand() < UNCOMMON_SHARE * (weather ? weather.uncommonFactor : 1))) {
      pool = pools.uncommon;
    } else {
      pool = pools.common;
    }

    if (!pool.length) throw new RangeError('Bảng cá cần ít nhất một loài cá biển.');
    var caughtFish = pick(pool, rand);
    var weight = caughtFish.weightKg;
    var pattern = caughtFish.patterns[Math.floor(rand() * caughtFish.patterns.length)];
    var weightKg = weight[0] + (weight[1] - weight[0]) * rand();
    return {
      fish: weather ? Object.assign({}, caughtFish, { strength: caughtFish.strength * weather.reelFactor }) : caughtFish,
      pattern: pattern,
      weightKg: weightKg,
      lengthCm: caughtFish.lengthAtKg ? caughtFish.lengthAtKg(weightKg) : undefined,
      dryStreak: caughtFish.rarity === 'golden' ? input.dryStreak : (isRare ? 0 : input.dryStreak + 1)
    };
  }

  // Bốc một lần cho mỗi ngày và một lần cho mỗi cơ hội hiện quầng.
  CV.logic.rollWeather = function (pack, wishes, rand) {
    var stage = Math.min(pack.wishes.length, Math.max(0, wishes));
    var weights = pack.weather.map(mood => Math.max(0, mood.base + stage * mood.perWish));
    var draw = rand() * weights.reduce((sum, weight) => sum + weight, 0);
    for (var i = 0; i < weights.length; i++) {
      draw -= weights[i];
      if (draw < 0) return pack.weather[i];
    }
    throw new RangeError("Gói cần ít nhất một tâm trạng có trọng số dương.");
  };
  CV.logic.rollHalo = (weather, rand) => rand() < weather.haloChance;
  CV.logic.roll = roll;
})();


