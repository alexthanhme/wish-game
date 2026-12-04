// CHỦ FILE: GPT-Sol. Lõi chỉ gọi, không sửa.
//
// Hàm dùng nguồn ngẫu nhiên do bên gọi truyền vào để có thể mô phỏng bằng Node.
// spot và bait dành cho bảng tỷ lệ theo điểm câu và mồi. Hiện chỉ có vịnh, mồi cơ bản.
// rareRule (tùy chọn) gồm chance và guaranteeAt để thử phương án cân bằng khác.
// dryStreak đếm lượt cá cắn liên tiếp chưa gặp cá hiếm, dù kéo lên được hay để sổng.
(function () {
  var DEFAULT_RARE_RULE = { chance: 0.08, guaranteeAt: Infinity };
  // 03/12 anh Thanh: gốc 65 / 27 / 8 ở cả ba vùng; cá hiếm tối đa 39% dù cộng mọi buff.
  var UNCOMMON_SHARE = 27 / (65 + 27);
  var RARE_CAP = 0.39;
  // Cá hiếm gốc theo thời tiết (thay cho hệ số nhân cũ): đẹp 8, gió 10, sương 11, mưa 14, bão 20, giông 22.
  var WEATHER_RARE = { calm: 0.08, wind: 0.10, fog: 0.11, rain: 0.14, storm: 0.20, squall: 0.22 };
  // Khơi xa chưa có loài riêng thì tạm giữ hai cá biển khơi này làm cá hiếm; Vực Sâu tạm lấy bốn con làm cá thường.
  var OPEN_SEA_STANDIN = ['ca-co', 'ca-mat-trang'];
  var DEEP_COMMON_STANDIN = ['ca-co', 'ca-mat-trang', 'luon-bien', 'ca-duoi'];

  // Hạng của một loài tại vùng đang câu. null = không có mặt ở vùng đó.
  function tierAt(fish, zone, table) {
    var home = fish.zone || 0, r = fish.rarity;
    if (r === 'golden' || zone === 0) return r;
    var hasOpen = table.some(function (f) { return f.zone === 1; });
    if (zone === 1) {
      if (home === 1) return 'rare';
      if (fish.nightOnly) return r;
      if (!hasOpen && OPEN_SEA_STANDIN.indexOf(fish.id) >= 0) return 'rare';
      return r === 'rare' ? 'uncommon' : r === 'uncommon' ? 'common' : r;
    }
    if (home === 2) return 'rare';
    if (home === 1) return 'common';
    if (fish.id === 'bach-tuoc' || fish.id === 'ca-den-long') return 'rare';
    if (fish.id === 'muc-ong') return 'uncommon';
    if (!hasOpen && DEEP_COMMON_STANDIN.indexOf(fish.id) >= 0) return 'common';
    return r === 'rare' ? 'uncommon' : null;
  }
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

  function rareChance(rule, weather) {
    // rule.bonus: điểm cộng thêm (mồi xịn/đèn đêm 4, Chim biển 12). rule.chance cũ vẫn dùng được cho thử nghiệm.
    var base = rule.bonus !== undefined ? (weather && WEATHER_RARE[weather.id] !== undefined ? WEATHER_RARE[weather.id] : 0.08) + rule.bonus
      : rule.chance * (weather ? weather.rareFactor : 1);
    return Math.min(RARE_CAP, base);
  }

  function roll(input) {
    var rand = input.rand;
    var weather = input.weather;
    var rule = input.rareRule || DEFAULT_RARE_RULE;
    var zone = input.zone || 0;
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
      var tier = tierAt(fish, zone, input.fishTable);
      if (!tier) continue;
      // Vực Sâu tối sẵn: Bạch tuộc và Cá đèn lồng cắn cả ban ngày.
      var dayOk = zone === 2 && tier === 'rare' && fish.nightOnly;
      if (hasTime && fish.nightOnly && !isNight && !dayOk && qFish !== fish.id) continue;
      pools[tier].push(fish);
      // Ban đêm ưu tiên tăng nhẹ tỷ lệ gặp loài biển đêm để thưởng công ở lại
      if (hasTime && isNight && fish.nightOnly && !dayOk && !qFish) pools[tier].push(fish);
    }

    var hasOrdinaryFish = pools.common.length || pools.uncommon.length;
    var isRare = pools.rare.length > 0 && (
      !hasOrdinaryFish || input.dryStreak >= rule.guaranteeAt - 1 || rand() < rareChance(rule, weather)
    );

    var pool;
    const night = input.night ?? isNight;
    // Hắc Ngư chỉ ở Khơi xa và Vực Sâu, đêm bão 8%, giông 14%; đủ 12 lần cắn chưa ra thì lần 13 chắc chắn.
    const stormy = ['storm','squall'].includes(weather?.id);
    const blackOk = black && night && stormy && (zone >= 1 || input.zone === undefined);
    const blackChance = blackOk ? ((input.blackDry || 0) >= 12 ? 1 : weather.id === 'squall' ? .14 : .08) : 0; // 04/12 anh Thanh: bão 8%
    const swordChance = sword && input.afterDolphins && (input.zone===undefined || input.zone>=1) ? .08 : 0; // 04/12 anh Thanh: 8% mỗi lần cắn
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
      dryStreak: caughtFish.rarity === 'golden' ? input.dryStreak : (pool === pools.rare ? 0 : input.dryStreak + 1),
      tier: caughtFish.rarity === 'golden' ? 'golden' : pool === pools.rare ? 'rare' : pool === pools.uncommon ? 'uncommon' : 'common',
      blackChance: blackChance,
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
  CV.logic.tierAt = tierAt;
  CV.logic.rareChance = rareChance;
})();



// Each completed trip without a golden bite raises the next trip?s chance.
CV.logic.goldChance = misses => misses > 0 ? 1 : .15;
