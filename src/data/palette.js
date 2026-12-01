// CHỦ FILE: Gemini-Neon. Lõi chỉ đọc theo TÊN VAI, không viết mã màu ở chỗ khác.
//
// CẬP NHẬT VẬT LIỆU THẬT (bỏ hẳn cảm giác đồ nhựa bóng/đỏ chói):
//   - Thúng tre đan phủ dầu rái nâu hắc ín sẫm, nhám lì (roughness 0.88, spec 0.03), cạp tre già hun khói
//     có dây mây buộc và vết sờn bạc nắng (bỏ vành đỏ chói #b82e1e và bỏ mảng trắng đáy thúng).
//   - Ông lão miền biển: áo bà ba vải thô nâu sồng nhám lì (roughness 0.96, spec 0.01), quần đen chàm phai,
//     da rám nắng mặn mòi, râu tóc bạc muối tiêu, nón lá cọ khô có nan vòng tre (không vàng tươi như nhựa).
//   - Cần câu trúc/tầm vông già có mắt đốt sẫm (`rodNode`), tách biệt rõ với sào đèn thô (`lanternPole`).
//
// TỔNG HỢP KHÓA CHO FABLE:
//   1) Khóa gốc (giữ nguyên tên cho test.mjs & code cũ, đã chỉnh sang sắc vật liệu thật):
//        sky, seaDeep, seaNear, foam, boat, boatRim, man, rod, bobber, fishShadow, gold, text, tension
//   2) Khóa màu vật liệu thúng / ông lão / cần tre mới:
//        boatInner, boatWeaveLight, boatWeaveDark, boatRimWorn, boatLashing, boatBench, boatWood,
//        skin, skinShade, shirt, shirtFold, pants, hat, hatRib, beard, beardShade,
//        rodNode, rodWrap, lanternPole
//   3) Bảng thông số bề mặt PBR/nhám cho shader 3D (`CV.data.palette.materials`):
//        hullOuter, hullInner, hullRim, bench, woodHull, shirt, pants, skin, hat, beard, rod, lanternPole
//   4) Thời tiết & điều ước:
//        haloGlow, moods (calm/wind/rain/storm), wishSky[0..3], wishStageFor(n), resolve(moodId, wishCount),
//        hexToRgb01(hex), hexToLinear(hex)
(function () {
  function hexToRgb01(hex) {
    var h = String(hex || '#000000').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16) || 0;
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function hexToLinear(hex) {
    var c = hexToRgb01(hex);
    return [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)];
  }

  function mixHex(a, b, t) {
    var k = t < 0 ? 0 : t > 1 ? 1 : t;
    var ca = hexToRgb01(a), cb = hexToRgb01(b);
    var r = Math.round((ca[0] + (cb[0] - ca[0]) * k) * 255);
    var g = Math.round((ca[1] + (cb[1] - ca[1]) * k) * 255);
    var bl = Math.round((ca[2] + (cb[2] - ca[2]) * k) * 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
  }

  function mat(color, shade, accent, roughness, specular, extra) {
    var o = {
      color: color,
      shade: shade || color,
      accent: accent || color,
      roughness: roughness,
      specular: specular,
      linear: {
        color: hexToLinear(color),
        shade: hexToLinear(shade || color),
        accent: hexToLinear(accent || color)
      }
    };
    if (extra) {
      for (var k in extra) o[k] = extra[k];
    }
    return o;
  }

  // 4 tâm trạng biển khớp mã trong src/data/weather.js: 'calm' | 'wind' | 'rain' | 'storm'
  var moods = {
    calm: {
      id: 'calm',
      name: 'Ngày đẹp',
      sky: '#1f436e',
      skyHorizon: '#e29a63',
      seaDeep: '#0d2e47',
      seaNear: '#1c556e',
      foam: '#f5ebd6',
      fog: '#8c7a78',
      sunLight: '#f5b971',
      ambient: '#3d5570',
      fishShadow: '#040d16',
      look: { dawn: 1.0, storm: 0.05, rain: 0, wind: 3, bolts: 0, gust: 0 },
      tw: { storm: 0.05, rain: 0.0, dawn: 1.0, windSpeed: 3.0, seaCalm: 0.22, exposure: 1.52 }
    },
    wind: {
      id: 'wind',
      name: 'Gió nhẹ',
      sky: '#162c4a',
      skyHorizon: '#58748c',
      seaDeep: '#0b2238',
      seaNear: '#19425c',
      foam: '#efe6d2',
      fog: '#384e63',
      sunLight: '#cfa074',
      ambient: '#24384f',
      fishShadow: '#030911',
      look: { dawn: 0.78, storm: 0.36, rain: 0, wind: 9, bolts: 0, gust: 0.25 },
      tw: { storm: 0.36, rain: 0.0, dawn: 0.78, windSpeed: 9.0, seaCalm: 0.32, exposure: 1.56 }
    },
    rain: {
      id: 'rain',
      name: 'Mưa',
      sky: '#121d2e',
      skyHorizon: '#344457',
      seaDeep: '#091625',
      seaNear: '#162e42',
      foam: '#dfd6c3',
      fog: '#273444',
      sunLight: '#8aa0b8',
      ambient: '#192638',
      fishShadow: '#03070d',
      look: { dawn: 0.42, storm: 0.52, rain: 0.8, wind: 11, bolts: 0, gust: 0.3 },
      tw: { storm: 0.52, rain: 0.80, dawn: 0.42, windSpeed: 11.0, seaCalm: 0.38, exposure: 1.60 }
    },
    storm: {
      id: 'storm',
      name: 'Bão',
      sky: '#090f1c',
      skyHorizon: '#1e2636',
      seaDeep: '#060d18',
      seaNear: '#122436',
      foam: '#ece3cf',
      fog: '#161e2b',
      sunLight: '#6d85a8',
      ambient: '#101826',
      fishShadow: '#020408',
      look: { dawn: 0.0, storm: 0.92, rain: 1, wind: 20, bolts: 1, gust: 0.45 },
      tw: { storm: 0.92, rain: 1.0, dawn: 0.0, windSpeed: 20.0, seaCalm: 0.45, exposure: 1.65 }
    }
  };

  // 4 mốc màu trời theo số điều ước: chàm -> lục sẫm -> rêu đồng ám khói -> đỏ bầm sơn huyết
  var wishSky = [
    {
      stage: 0, id: 'chua-uoc', wishes: [0, 0], name: 'Chưa ước',
      sky: '#1b2a4a', skyHorizon: '#2e476b', fog: '#223552', seaTint: '#0e243d', tintWeight: 0.0
    },
    {
      stage: 1, id: 'uoc-1-2', wishes: [1, 2], name: 'Ước 1–2',
      sky: '#193836', skyHorizon: '#2c544c', fog: '#1f3f3b', seaTint: '#0d2b29', tintWeight: 0.36
    },
    {
      stage: 2, id: 'uoc-3-4', wishes: [3, 4], name: 'Ước 3–4',
      sky: '#2f291e', skyHorizon: '#543524', fog: '#3a2c22', seaTint: '#1f1c16', tintWeight: 0.64
    },
    {
      stage: 3, id: 'uoc-5', wishes: [5, 99], name: 'Ước 5 · bão',
      sky: '#4a1c1e', skyHorizon: '#732824', fog: '#3d181a', seaTint: '#291014', tintWeight: 0.88
    }
  ];

  function wishStageFor(wishCount) {
    var w = Math.max(0, wishCount | 0);
    if (w === 0) return wishSky[0];
    if (w <= 2) return wishSky[1];
    if (w <= 4) return wishSky[2];
    return wishSky[3];
  }

  function resolve(moodId, wishCount) {
    var m = moods[moodId] || moods.calm;
    var ws = wishStageFor(wishCount);
    var calmKeep = m.id === 'calm' ? 0.42 : m.id === 'wind' ? 0.72 : 1.0;
    var k = ws.tintWeight * calmKeep;
    var sky = mixHex(m.sky, ws.sky, k);
    var skyHorizon = mixHex(m.skyHorizon, ws.skyHorizon, k * 0.85);
    var seaDeep = mixHex(m.seaDeep, ws.seaTint, k * 0.55);
    var seaNear = mixHex(m.seaNear, ws.seaTint, k * 0.35);
    var fog = mixHex(m.fog, ws.fog, k * 0.8);
    return {
      mood: m.id,
      wishStage: ws.stage,
      wishId: ws.id,
      sky: sky,
      skyHorizon: skyHorizon,
      seaDeep: seaDeep,
      seaNear: seaNear,
      foam: m.foam,
      fog: fog,
      fishShadow: m.fishShadow,
      tintWeight: k,
      tw: {
        storm: m.tw.storm,
        rain: m.tw.rain,
        dawn: m.tw.dawn * (1 - k * 0.45),
        windSpeed: m.tw.windSpeed,
        seaCalm: m.tw.seaCalm,
        exposure: m.tw.exposure
      },
      linear: {
        sky: hexToLinear(sky),
        skyHorizon: hexToLinear(skyHorizon),
        seaDeep: hexToLinear(seaDeep),
        seaNear: hexToLinear(seaNear),
        fog: hexToLinear(fog),
        wishTint: hexToLinear(ws.sky)
      }
    };
  }

  // Thông số vật liệu chi tiết (roughness cao + specular cực thấp = tuyệt đối không bóng nhựa dưới nắng 5.2x)
  var materials = {
    // Thúng tre đan quét dầu rái / phân bò + hắc ín truyền thống miền Trung
    hullOuter:   mat('#2d2219', '#1b140f', '#3d2f22', 0.88, 0.025, { weaveContrast: 0.22, waterlineDarken: 0.35 }),
    hullInner:   mat('#4a3827', '#2e2217', '#614b35', 0.90, 0.018, { weaveContrast: 0.28 }),
    hullRim:     mat('#523e2c', '#33261b', '#7d684e', 0.86, 0.022, { wornEdge: '#7d684e', lashing: '#211912', lashingCount: 16 }),
    bench:       mat('#57422f', '#382a1e', '#735940', 0.84, 0.025),
    woodHull:    mat('#4f3825', '#302115', '#6e5036', 0.82, 0.030, { plankSeams: 7 }),
    // Ông lão: vải thô nhám lì, da rám nắng biển, nón lá cọ phơi sương, râu bạc muối tiêu
    shirt:       mat('#4a3c31', '#30261f', '#5c4c3f', 0.96, 0.008, { weaveScale: 48 }),
    pants:       mat('#23262b', '#15171b', '#32363d', 0.95, 0.010),
    skin:        mat('#9c6b49', '#6e472e', '#b37f5b', 0.78, 0.035),
    hat:         mat('#b5a078', '#786443', '#cab792', 0.91, 0.015, { ribRings: 9, leafStreaks: 32 }),
    beard:       mat('#cfc9be', '#8a847a', '#e6e1d8', 0.92, 0.015),
    // Cần câu trúc già có đốt sẫm vs sào treo đèn thô
    rod:         mat('#8c7243', '#3f2e19', '#a68956', 0.58, 0.075, { nodeCount: 6, nodeColor: '#3f2e19', nodeWidth: 0.018, wrapColor: '#261c15' }),
    lanternPole: mat('#3b2d20', '#241b13', '#4f3d2c', 0.88, 0.020)
  };

  CV.data.palette = {
    // --- Khóa gốc giữ nguyên tên (đã chuyển màu sang vật liệu trầm thật, bỏ cam/đỏ nhựa) ---
    sky: '#0e1424',
    seaDeep: '#0a1424',
    seaNear: '#1a3048',
    foam: '#ece3cf',
    boat: '#2d2219',           // vỏ thúng phủ dầu rái nâu sẫm trầm (thay #5e2c18 cam nhựa)
    boatRim: '#523e2c',        // cạp tre già hun khói (thay #b82e1e đỏ tươi chói)
    man: '#9c6b49',            // da người rám nắng biển (thay #ede2c8 trắng bệch)
    rod: '#8c7243',            // thân cần trúc già ấm trầm (thay #cfb07e vàng sáng)
    bobber: '#d93822',         // phao câu đỏ son truyền thống (nhỏ gọn, nổi trên sóng để đọc dấu báo)
    fishShadow: '#03060c',
    gold: '#f2c549',           // vàng kim lá thếp — ĐỘC QUYỀN cá vàng, quầng sáng may mắn, tim đèn bão
    text: '#f0e6d2',
    tension: ['#ece3cf', '#e89c31', '#e0321e'],

    // --- Khóa mới: Vật liệu Thúng dầu rái & Ghe gỗ ---
    boatInner: '#4a3827',      // lòng thúng nan tre ngả nâu mật trầm, không lóa nắng
    boatWeaveLight: '#614b35', // thớ nan tre bắt sáng nhẹ
    boatWeaveDark: '#211810',  // khe nan đan ngấm dầu rái sẫm
    boatRimWorn: '#7d684e',    // vết sờn xước bạc nắng trên mép cạp tre
    boatLashing: '#211912',    // dây mây / cước đen buộc nút quanh vành cạp
    boatBench: '#57422f',      // thanh ván gỗ ngang ngồi giữa thúng
    boatWood: '#4f3825',       // ván ghe gỗ mũi nhọn sẫm dầu rái

    // --- Khóa mới: Vật liệu Ông lão & Cần tre có đốt ---
    skin: '#9c6b49',           // da rám nắng miền biển
    skinShade: '#6e472e',      // vùng khuất nắng trên da
    shirt: '#4a3c31',          // áo bà ba nâu sồng vải thô nhám lì
    shirtFold: '#30261f',      // nếp gấp áo bà ba & đường tà
    pants: '#23262b',          // quần vải thô đen chàm phai
    hat: '#b5a078',            // nón lá cọ khô dịu mắt
    hatRib: '#786443',         // vòng tre khâu nón & chóp nón sẫm
    beard: '#cfc9be',          // râu tóc bạc phơ
    beardShade: '#8a847a',     // chân râu muối tiêu
    rodNode: '#3f2e19',        // mắt đốt tre sẫm gồ nhẹ dọc thân cần câu
    rodWrap: '#261c15',        // dây quấn gốc cần & đầu cần
    lanternPole: '#3b2d20',    // sào tre thô treo đèn mũi thuyền (tối và thô hơn cần câu)

    // --- Khóa thời tiết, điều ước & bảng vật liệu PBR ---
    haloGlow: '#f5d26b',
    materials: materials,
    moods: moods,
    wishSky: wishSky,
    wishStageFor: wishStageFor,
    resolve: resolve,
    hexToRgb01: hexToRgb01,
    hexToLinear: hexToLinear
  };
})();
