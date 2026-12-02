// CHỦ FILE: GPT-Sol. Lõi chỉ gọi, không sửa.
//
// Hàm dùng nguồn ngẫu nhiên do bên gọi truyền vào để có thể mô phỏng bằng Node.
// spot và bait dành cho bảng tỷ lệ theo điểm câu và mồi. Hiện chỉ có vịnh, mồi cơ bản.
// rareRule (tùy chọn) gồm chance và guaranteeAt để thử phương án cân bằng khác.
// dryStreak đếm lượt cá cắn liên tiếp chưa gặp cá hiếm, dù kéo lên được hay để sổng.
(function () {
  var DEFAULT_RARE_RULE = { chance: 0.05, guaranteeAt: Infinity };
  var UNCOMMON_SHARE = 20 / (75 + 20);
  var MUTANT_CHANCE = 0.04;
  var MUTANT_DAY = ['albino', 'giant', 'iridescent'];
  var MUTANT_NIGHT = ['albino', 'giant', 'iridescent', 'glow'];

  function normalizeMutant(id) {
    if (!id) return null;
    var s = String(id).toLowerCase();
    if (s === 'rainbow') return 'iridescent';
    return MUTANT_NIGHT.indexOf(s) >= 0 ? s : null;
  }

  function pick(pool, rand) {
    return pool.length === 1 ? pool[0] : pool[Math.floor(rand() * pool.length)];
  }

  function roll(input) {
    var rand = input.rand;
    var weather = input.weather;
    var rule = input.rareRule || DEFAULT_RARE_RULE;
    var pools = { common: [], uncommon: [], rare: [], golden: [] };
    var tw = typeof window !== 'undefined' ? window.TW : null;
    var qFish = tw && tw.q ? tw.q.get('fish') : null;
    var qMutant = normalizeMutant(input.mutant || (tw && tw.q ? tw.q.get('mutant') : null));
    var hasTime = input.hour !== undefined || !!(tw && tw.state && typeof tw.state.hour === 'number');
    var hr = input.hour !== undefined ? input.hour : (tw && tw.state ? tw.state.hour : 12);
    var isNight = hasTime
      ? (input.hour === undefined && tw && tw.state && typeof tw.state.night === 'boolean' ? tw.state.night : (hr >= 19 || hr < 5))
      : false;

    // Cá vàng được xử lý ở điểm may mắn, ngoài bảng cá cắn câu thông thường.
    let black, sword;
    for (var fish of input.fishTable) {
      if (fish.id === 'hac-ngu') { black = fish; continue; }
      if (fish.id === 'ca-kiem-anh-kim') { sword = fish; continue; }
      if (fish.retired && qFish !== fish.id) continue;
      if (hasTime && fish.nightOnly && !isNight && qFish !== fish.id) continue;
      pools[fish.rarity].push(fish);
      // Ban đêm ưu tiên tăng nhẹ tỷ lệ gặp loài biển đêm để thưởng công ở lại
      if (hasTime && isNight && fish.nightOnly && !qFish) pools[fish.rarity].push(fish);
    }

    var hasOrdinaryFish = pools.common.length || pools.uncommon.length;
    var isRare = pools.rare.length > 0 && (
      !hasOrdinaryFish || input.dryStreak >= rule.guaranteeAt - 1 || rand() < rule.chance * (weather ? weather.rareFactor : 1)
    );

    var pool;
    const night = input.night ?? isNight;
    const blackChance = black && night && ['storm','squall'].includes(weather?.id) ? .05 : 0;
    const swordChance = sword && input.afterDolphins ? .05 : 0;
    const draw = !(input.inHalo && pools.golden.length) && (swordChance || blackChance) ? rand() : 1;
    if (input.inHalo && pools.golden.length) {
      pool = pools.golden;
    } else if (black && (input.fishTable.length === 1 || draw < blackChance)) {
      pool = [black];
    } else if (sword && (input.fishTable.length === 1 || draw < blackChance + swordChance)) {
      pool = [sword];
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

    // Đột biến hiếm (4% mỗi lần câu, hoặc ép qua ?mutant=<id>): trả về mutant & mult: 3
    var mutant = qMutant || null;
    if (!mutant && rand() < MUTANT_CHANCE) {
      var mList = (isNight || !hasTime) ? MUTANT_NIGHT : MUTANT_DAY;
      mutant = pick(mList, rand);
    }
    if (mutant === 'giant') {
      weightKg = weight[0] + (weight[1] - weight[0]) * (0.94 + 0.06 * rand());
    }

    weightKg = Math.min(weight[1], weightKg * (1 + .04 * (input.rod || 0)));
    var res = {
      fish: weather ? Object.assign({}, caughtFish, { strength: caughtFish.strength * weather.reelFactor }) : caughtFish,
      pattern: pattern,
      weightKg: weightKg,
      lengthCm: caughtFish.lengthAtKg ? caughtFish.lengthAtKg(weightKg) : undefined,
      dryStreak: caughtFish.rarity === 'golden' ? input.dryStreak : (caughtFish.rarity === 'rare' ? 0 : input.dryStreak + 1),
      mult: mutant ? 3 : 1
    };
    if (mutant) res.mutant = mutant;
    return res;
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
  CV.logic.afterDolphins = h => h.day*24+h.hour < h.dolphinsUntil;
  CV.logic.roll = roll;
})();



// Each completed trip without a golden bite raises the next trip?s chance.
CV.logic.goldChance = misses => misses > 0 ? 1 : .15;
