// CHỦ FILE: Gemini-Neon. Lõi đọc để dựng cá 3D / 2.5D trên màn khoe cá và sổ cá.
//
// Triết lý hiển thị (chuẩn hồ cá Koi — cá tươi sống vừa nhấc khỏi mặt biển, ướt bóng và óng vảy):
//   - Không tô một màu bẹt: thân luôn chuyển 5 tầng từ Lưng sẫm -> Hông trên -> Đường bên -> Hông dưới -> Bụng ngọc trai.
//   - Lớp nhớt nước biển (wetness) + ánh xà cừ theo góc nghiêng (iridescence Fresnel) tạo cảm giác cá thật đang thở.
//   - Vây mỏng bán trong suốt (opacity giảm dần từ gốc ra ngọn) có tia xương vây (rayColor) và viền vây (rimColor).
//   - Mắt ướt nhiều lớp: mống mắt chuyển sắc + con ngươi đen sâu + đốm phản quang trắng sắc nét.
//   - Cá Vàng ('ca-vang') là tuyệt tác trung tâm: vảy lớn ánh vàng lá thếp 24K, điểm vân đỏ chu sa Kohaku trên đỉnh đầu,
//     bộ vây lụa voan 3 thùy dài thướt tha uốn sóng mềm như dải lụa sống.
//
// Khóa xuất ra (báo Fable):
//   CV.data.fishLook      — bảng tra theo id loài cá ('ca-nuc', 'ca-com', 'ca-bac-ma', 'ca-thu', 'ca-bop', 'ca-vang', 'ca-chim')
//   CV.data.fishLookFor   — hàm (fishId) trả về cấu hình ngoại hình (kèm sẵn mảng màu tuyến tính .linear cho WebGL)
(function () {
  function hexToLinear(hex) {
    var h = String(hex || '#000000').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16) || 0;
    return [
      Math.pow(((n >> 16) & 255) / 255, 2.2),
      Math.pow(((n >> 8) & 255) / 255, 2.2),
      Math.pow((n & 255) / 255, 2.2)
    ];
  }

  // Đường cong mặt cắt dọc thân chuẩn hóa: [x01 (0=mũi..1=gốc đuôi), caoLưng 0..1, sâuBụng 0..1, dàyNgang 0..1]
  // Giúp lõi dựng lưới 3D tròn lẳn tự nhiên thay vì dẹt phẳng.
  var LOOKS = {
    // 1. CÁ NỤC SUÔN (Decapterus macarellus) — thân thoi dẹp, sọc vàng dọc thân, đốm đen mép nắp mang, hàng vảy cứng đuôi (scute), đuôi chẻ sâu
    'ca-nuc': {
      id: 'ca-nuc',
      commonName: 'Cá nục suôn',
      body: {
        form: 'scad',
        aspect: 4.15,         // thân thoi dài gọn, dẹp hai bên
        thickness: 0.48,      // dẹp ngang hơn bản cũ để khác rõ cá cơm/cá mòi
        headRatio: 0.245,
        snoutSharpness: 0.74,
        peduncleHeight: 0.068,// cuống đuôi rất mảnh có hàng vảy cứng (scute)
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.08, 0.34, 0.28, 0.34],
          [0.22, 0.78, 0.70, 0.76],
          [0.38, 1.00, 0.94, 0.98],
          [0.56, 0.90, 0.86, 0.88],
          [0.74, 0.58, 0.54, 0.60],
          [0.88, 0.24, 0.22, 0.30],
          [0.95, 0.12, 0.12, 0.19],
          [1.00, 0.10, 0.10, 0.14]
        ]
      },
      gradient: {
        dorsal: '#0e354d',     // lưng xanh biển sâu ánh lam lục
        upperFlank: '#2b6a86', // hông trên xanh thép óng
        lateral: '#9bc0cf',    // trục giữa ánh bạc sáng
        lowerFlank: '#d7e5ec', // hông dưới bạc mượt
        belly: '#f4f8fa',      // bụng trắng xà cừ
        stops: [0.0, 0.27, 0.50, 0.74, 1.0]
      },
      iridescence: {
        strength: 0.78,
        fresnelPower: 2.3,
        wetness: 0.93,
        roughness: 0.16,
        tintPrimary: '#5cdcc8',
        tintSecondary: '#d6b6f0'
      },
      scales: {
        size: 0.025,
        relief: 0.34,
        rimTint: '#e6f3f8'
      },
      markings: {
        lateralStripe: { color: '#ebc546', y: 0.53, width: 0.056, alpha: 0.92, metallic: 0.62, scutesFrom: 0.58 },
        gillSpot: { color: '#080e14', x: 0.235, y: 0.60, radius: 0.028, alpha: 0.96 },
        bars: null,
        spots: null,
        patches: null
      },
      fins: {
        baseColor: '#b5c8b4',
        tipColor: '#decb6c',
        rimColor: '#3f524c',
        rayColor: '#eef4ea',
        pectoralColor: '#d9e7ec',
        opacityBase: 0.78,
        opacityTip: 0.34,
        lengthScale: 1.02,
        finlets: 1
      },
      tail: {
        shape: 'forked-deep',
        lengthRatio: 0.25,
        spread: 0.55,
        notchDepth: 0.72,
        flowWave: 0.28
      },
      eye: {
        pos: [0.105, 0.58],
        sizeRatio: 0.060,
        irisInner: '#ebd89a',
        irisOuter: '#7c8f9e',
        pupil: '#06090e',
        specular: '#ffffff',
        gloss: 0.96
      }
    },

    // 2. CÁ CƠM NGỌC (Stolephorus indicus) — thân mảnh trong mờ, mõm nhô hàm dưới sâu, 1 vây lưng đơn, dải gương bạc chói
    'ca-com': {
      id: 'ca-com',
      commonName: 'Cá cơm ngọc',
      body: {
        form: 'anchovy',
        aspect: 5.25,
        thickness: 0.45,
        headRatio: 0.21,
        snoutSharpness: 0.58,
        peduncleHeight: 0.088,
        translucency: 0.42,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.09, 0.38, 0.26, 0.35],
          [0.22, 0.74, 0.66, 0.72],
          [0.40, 0.96, 0.92, 0.96],
          [0.58, 0.88, 0.84, 0.88],
          [0.76, 0.58, 0.52, 0.60],
          [0.90, 0.30, 0.28, 0.34],
          [1.00, 0.18, 0.18, 0.20]
        ]
      },
      gradient: {
        dorsal: '#3a6978',     // lưng xanh lục ngọc trong
        upperFlank: '#7ba3b0',
        lateral: '#dce8ed',
        lowerFlank: '#e6eff2',
        belly: '#f5f9fa',
        stops: [0.0, 0.30, 0.50, 0.76, 1.0]
      },
      iridescence: {
        strength: 0.85,
        fresnelPower: 2.1,
        wetness: 0.94,
        roughness: 0.14,
        tintPrimary: '#b8f2ec',
        tintSecondary: '#f2d5e8'
      },
      scales: {
        size: 0.032,          // vảy mỏng óng dễ bắt sáng
        relief: 0.22,
        rimTint: '#ffffff'
      },
      markings: {
        lateralStripe: { color: '#dce8ee', y: 0.54, width: 0.083, alpha: 0.78, metallic: 0.44 }, // dải bạc sáng như gương
        gillSpot: null,
        bars: null,
        spots: { color: '#284957', zone: 'dorsal-line', count: 16, size: 0.007, alpha: 0.45 },
        patches: null
      },
      fins: {
        baseColor: '#d9e6eb',
        tipColor: '#eef5f7',
        rimColor: '#90a8b3',
        rayColor: '#ffffff',
        pectoralColor: '#e8f1f5',
        opacityBase: 0.52,    // vây mỏng tang trong suốt
        opacityTip: 0.16,
        lengthScale: 0.92,
        finlets: 0
      },
      tail: {
        shape: 'forked-deep',
        lengthRatio: 0.20,
        spread: 0.42,
        notchDepth: 0.58,
        flowWave: 0.32
      },
      eye: {
        pos: [0.095, 0.57],
        sizeRatio: 0.064,
        irisInner: '#f0f4f7',
        irisOuter: '#9cb0bd',
        pupil: '#06090d',
        specular: '#ffffff',
        gloss: 0.96
      }
    },

    // 3. CÁ BẠC MÁ (Rastrelliger kanagurta) — thân bầu thoi cao, lưng xanh lục bảo vân sóng, má ánh bạc, 2 vây lưng tách + 5 vây phụ
    'ca-bac-ma': {
      id: 'ca-bac-ma',
      commonName: 'Cá bạc má',
      body: {
        form: 'mackerel',
        aspect: 3.10,
        thickness: 0.50,
        headRatio: 0.26,
        snoutSharpness: 0.65,
        peduncleHeight: 0.075,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.09, 0.40, 0.34, 0.38],
          [0.24, 0.84, 0.80, 0.82],
          [0.42, 1.00, 1.00, 1.00],
          [0.60, 0.88, 0.86, 0.86],
          [0.76, 0.54, 0.52, 0.56],
          [0.89, 0.22, 0.22, 0.28],
          [1.00, 0.12, 0.12, 0.15]
        ]
      },
      gradient: {
        dorsal: '#124d54',     // xanh lục bảo biển sâu
        upperFlank: '#2e7d82', // lục lam óng kim
        lateral: '#9fc4c7',
        lowerFlank: '#ddebed',
        belly: '#f5f9fa',
        stops: [0.0, 0.30, 0.54, 0.74, 1.0]
      },
      iridescence: {
        strength: 0.82,
        fresnelPower: 2.3,
        wetness: 0.92,
        roughness: 0.16,
        tintPrimary: '#4be3c8',   // ánh ngọc bích tươi
        tintSecondary: '#f0d27d'  // ánh vàng kim nhạt dọc hông trên
      },
      scales: {
        size: 0.030,
        relief: 0.35,
        rimTint: '#e1f5f2'
      },
      markings: {
        cheekGlow: { color: '#f7fbfc', x: 0.16, y: 0.44, rx: 0.055, ry: 0.075, metallic: 0.96 }, // má bạc lấp lánh đúng tên gọi
        lateralStripe: { color: '#dfbe6b', y: 0.56, width: 0.032, alpha: 0.55 },
        gillSpot: { color: '#0e242b', x: 0.25, y: 0.55, radius: 0.020, alpha: 0.75 },
        bars: {
          type: 'wavy-dorsal',    // các dải vằn xiên gợn sóng trên vùng lưng xanh lục
          color: '#092830',
          count: 14,
          xMin: 0.26,
          xMax: 0.86,
          yMin: 0.58,
          yMax: 0.96,
          tilt: 0.34,
          width: 0.018,
          alpha: 0.68
        },
        spots: { color: '#0a262e', zone: 'dorsal-base', count: 6, size: 0.014, alpha: 0.80 },
        patches: null
      },
      fins: {
        baseColor: '#a6c2ba',
        tipColor: '#e0ca79',      // vây lưng và vây đuôi phớt vàng chanh dịu
        rimColor: '#2d474a',      // viền mép vây sẫm mảnh
        rayColor: '#e8f2ee',
        pectoralColor: '#c9dde0',
        opacityBase: 0.78,
        opacityTip: 0.30,
        lengthScale: 1.05,
        finlets: 5                // 5 vây phụ nhỏ rải dọc cuống đuôi họ cá thu-bạc má
      },
      tail: {
        shape: 'forked-deep',
        lengthRatio: 0.24,
        spread: 0.56,
        notchDepth: 0.66,
        flowWave: 0.26
      },
      eye: {
        pos: [0.115, 0.57],
        sizeRatio: 0.056,
        irisInner: '#ede2b4',
        irisOuter: '#789199',
        pupil: '#06090d',
        specular: '#ffffff',
        gloss: 0.95
      }
    },

    // 4. CÁ THU VẠCH (Scomberomorus commerson) — ngư lôi dài săn mồi, vây lưng 1 dài thấp + 8 vây phụ, gờ đuôi, vằn hổ lượn sóng, đuôi trăng khuyết
    'ca-thu': {
      id: 'ca-thu',
      commonName: 'Cá thu ảo',
      body: {
        form: 'kingfish',
        aspect: 4.85,
        thickness: 0.52,
        headRatio: 0.22,
        snoutSharpness: 0.58, // v6: mõm thon nhọn nhưng bo tù đầu, không nhọn như kim
        peduncleHeight: 0.068,// cuống đuôi cực thon khỏe có gờ bên
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.08, 0.35, 0.29, 0.36],
          [0.20, 0.68, 0.62, 0.68],
          [0.36, 0.94, 0.90, 0.94],
          [0.54, 1.00, 0.96, 1.00],
          [0.72, 0.74, 0.70, 0.76],
          [0.86, 0.36, 0.34, 0.42],
          [0.95, 0.14, 0.14, 0.22],
          [1.00, 0.12, 0.12, 0.16]
        ]
      },
      gradient: {
        dorsal: '#102945',     // xanh chàm thép đại dương
        upperFlank: '#2c5b80', // lam ánh kim lạnh
        lateral: '#9eb6c7',    // bạc crôm
        lowerFlank: '#d7e2ea',
        belly: '#f2f6fa',
        stops: [0.0, 0.26, 0.48, 0.74, 1.0]
      },
      iridescence: {
        strength: 0.88,
        fresnelPower: 2.6,
        wetness: 0.94,
        roughness: 0.13,      // da trơn bóng loáng như kim loại ướt
        tintPrimary: '#5aa9f5',   // ánh xanh coban điện tử
        tintSecondary: '#c79bf2'  // ánh tím bạc xa khơi
      },
      scales: {
        size: 0.012,          // vảy cực nhỏ gần như da trơn bóng gương
        relief: 0.12,
        rimTint: '#dcebf5'
      },
      markings: {
        lateralStripe: { color: '#7090a6', y: 0.46, width: 0.018, alpha: 0.50, waveDropAt: 0.58 }, // đường bên uốn lượn xuống dưới vây lưng thứ 2
        gillSpot: null,
        bars: {
          type: 'tiger-vertical', // hàng chục vạch vằn hổ lượn sóng đứng đặc trưng cá thu vạch
          color: '#17324d',
          count: 26,
          xMin: 0.24,
          xMax: 0.90,
          yMin: 0.26,
          yMax: 0.88,
          tilt: 0.08,
          wave: 0.18,
          width: 0.011,
          alpha: 0.74
        },
        spots: null,
        patches: null
      },
      fins: {
        baseColor: '#2d4963',
        tipColor: '#6f8ca3',
        rimColor: '#132233',
        rayColor: '#b8cddb',
        pectoralColor: '#3a5975', // vây ngực lưỡi liềm sẫm khỏe
        opacityBase: 0.86,
        opacityTip: 0.42,
        lengthScale: 1.08,
        finlets: 8                // 8 vây phụ nhỏ dọc cuống đuôi cá thu thật
      },
      tail: {
        shape: 'lunate',          // đuôi trăng khuyết sải rộng đầy uy lực
        lengthRatio: 0.26,
        spread: 0.74,
        notchDepth: 0.54,
        flowWave: 0.20
      },
      eye: {
        pos: [0.095, 0.56],
        sizeRatio: 0.046,
        irisInner: '#dce6f0',
        irisOuter: '#5b768f',
        pupil: '#05080c',
        specular: '#ffffff',
        gloss: 0.96
      }
    },

    // 5. CÁ BỚP (Rachycentron canadum) — đầu bè dẹt rộng, hàng gai lưng ngắn rời, vây ngực cánh cá mập, sọc kem-nâu sắc
    'ca-bop': {
      id: 'ca-bop',
      commonName: 'Cá bớp biển',
      body: {
        form: 'cobia',
        aspect: 3.95,
        thickness: 0.82,
        headRatio: 0.25,
        snoutSharpness: 0.04, // v5: đầu tù, dẹt, bè rộng
        peduncleHeight: 0.135,// cuống đuôi dày lực lưỡng
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.05, 0.50, 0.48, 0.70],
          [0.15, 0.82, 0.84, 0.98],
          [0.28, 1.00, 1.00, 1.00],
          [0.44, 0.92, 0.92, 0.88],
          [0.62, 0.68, 0.68, 0.64],
          [0.80, 0.40, 0.40, 0.40],
          [0.92, 0.24, 0.24, 0.26],
          [1.00, 0.20, 0.20, 0.22]
        ]
      },
      gradient: {
        dorsal: '#22190f',     // v5: lưng nâu sẫm
        upperFlank: '#36281c',
        lateral: '#6b5643',    // chuyển màu quanh sọc tối
        lowerFlank: '#cbbfa8',
        belly: '#efe6d4',      // bụng trắng ngà
        stops: [0.0, 0.26, 0.44, 0.58, 0.80]
      },
      iridescence: {
        strength: 0.05,       // v5: ánh ướt nhẹ, không ánh thép
        fresnelPower: 3.2,
        wetness: 0.70,
        roughness: 0.30,
        tintPrimary: '#a88a66',
        tintSecondary: '#7d705e'
      },
      scales: {
        size: 0.015,          // vảy nhỏ chìm trong lớp da dày mượt
        relief: 0.16,
        rimTint: '#8a7b6a'
      },
      markings: {
        // Đặc trưng không thể nhầm của cá bớp: dải kem bạc sáng nổi bật giữa hai dải nâu đen từ mõm qua mắt tới đuôi
        stripes: [
          { color: '#17110c', y: 0.50, width: 0.085, alpha: 0.86 }
        ],
        lateralStripe: { color: '#17110c', y: 0.50, width: 0.085, alpha: 0.86 },
        gillSpot: null,
        bars: null,
        spots: null,
        patches: null
      },
      fins: {
        baseColor: '#2a2516', // v6: nâu sẫm ngả ô-liu, gốc vây đậm
        tipColor: '#6b6040',
        rimColor: '#6f6548',  // mép vây trong dần, không viền xám trắng
        rayColor: '#4a422c',
        pectoralColor: '#2e2819',
        opacityBase: 0.95,
        opacityTip: 0.60,
        lengthScale: 1.22,    // vây ngực sải rộng như vây cá mập
        finlets: 0
      },
      tail: {
        shape: 'forked',      // v5: đuôi chẻ, thùy trên hơi vươn dài hơn thùy dưới
        lengthRatio: 0.25,
        spread: 0.64,
        notchDepth: 0.46,
        upperLobeBoost: 1.12,
        flowWave: 0.24
      },
      eye: {
        pos: [0.105, 0.56],
        sizeRatio: 0.042,
        irisInner: '#c99b59', // mống mắt nâu hổ phách sắc sảo
        irisOuter: '#4a3823',
        pupil: '#060708',
        specular: '#ffffff',
        gloss: 0.94
      }
    },

    // 6. CÁ VÀNG HOÀNG GIA (Tâm điểm thẩm mỹ của Wish — thân tròn Ryukin, vàng lá thếp 24K, điểm son Kohaku, vây lụa voan 3 thùy)
    'ca-vang': {
      id: 'ca-vang',
      commonName: 'Cá vàng vương giả',
      isGolden: true,
      body: {
        form: 'goldfish',
        aspect: 2.18,
        thickness: 0.72,
        headRatio: 0.26,
        snoutSharpness: 0.35, // đầu tròn đầy đặn vương giả
        peduncleHeight: 0.145,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.08, 0.46, 0.38, 0.46],
          [0.20, 0.86, 0.82, 0.84],
          [0.38, 1.00, 1.00, 1.00],
          [0.56, 0.94, 0.96, 0.94],
          [0.74, 0.68, 0.70, 0.68],
          [0.88, 0.38, 0.36, 0.40],
          [1.00, 0.24, 0.24, 0.26]
        ]
      },
      gradient: {
        dorsal: '#d96914',     // sống lưng cam vàng rực lửa sơn son
        upperFlank: '#f2a81d', // hông trên vàng mật ong đậm
        lateral: '#f7ca44',    // giữa thân vàng kim lá thếp (#f2c549)
        lowerFlank: '#fae17a', // hông dưới vàng tơ óng ả
        belly: '#fff4c7',      // bụng trắng kem ánh vàng ngọc trai
        stops: [0.0, 0.24, 0.50, 0.76, 1.0]
      },
      iridescence: {
        strength: 0.96,        // vảy kim hoàn bắt sáng mạnh nhất game
        fresnelPower: 1.9,
        wetness: 0.96,
        roughness: 0.12,
        tintPrimary: '#ffe875',   // ánh vàng ròng 24K lấp lánh trên từng chiếc vảy
        tintSecondary: '#ff9459'  // ánh xà cừ hồng cam đào ở rìa bụng
      },
      scales: {
        size: 0.068,           // vảy tròn lớn xếp lớp rõ nét như cá Koi Kin-Kabuto / Yamabuki Ogon
        relief: 0.86,
        rimTint: '#fff099',    // viền mỗi vảy mạ vàng kim sáng rực (fukurin)
        coreTint: '#e68a19'
      },
      markings: {
        lateralStripe: { color: '#ffe98a', y: 0.54, width: 0.04, alpha: 0.55, metallic: 1.0 },
        gillSpot: { color: '#ffcf5c', x: 0.22, y: 0.50, radius: 0.042, alpha: 0.70 }, // nắp mang ánh vàng ròng
        bars: null,
        spots: { color: '#fff6bd', zone: 'flank-sparkle', count: 18, size: 0.013, alpha: 0.85 }, // vảy kim tuyến điểm xuyết
        // Vân đỏ son cẩm thạch trên đỉnh đầu và lưng trước như cá Koi Tancho/Kohaku quý hiếm
        patches: [
          { color: '#d63218', x: 0.14, y: 0.76, rx: 0.085, ry: 0.13, softness: 0.42, alpha: 0.88 },
          { color: '#de451b', x: 0.44, y: 0.84, rx: 0.120, ry: 0.15, softness: 0.48, alpha: 0.78 }
        ]
      },
      fins: {
        baseColor: '#f5b32e',  // gốc vây vàng cam mật
        tipColor: '#fff8e3',   // ngọn vây chuyển sang trắng lụa ngà trong mờ
        rimColor: '#ffe794',   // viền tơ ánh vàng kim mảnh ở mép lụa
        rayColor: '#ffdf78',   // tia vây mảnh óng ánh như sợi tơ vàng
        pectoralColor: '#fae296',
        opacityBase: 0.82,
        opacityTip: 0.18,      // mép vây mỏng tang như lụa sống dưới nước
        lengthScale: 1.75,     // vây ngực, vây lưng và vây bụng rủ dài thướt tha
        finlets: 0
      },
      tail: {
        shape: 'veil-triple',  // đuôi voan lụa 3 thùy xòe rộng mềm mại
        lengthRatio: 0.58,     // đuôi dài bằng hơn nửa thân cá, uốn lượn kiêu kỳ
        spread: 0.78,
        notchDepth: 0.44,
        flowWave: 1.0          // biên độ uốn sóng tơ lụa mềm nhất game
      },
      eye: {
        pos: [0.11, 0.56],
        sizeRatio: 0.056,
        irisInner: '#ffd966',  // mắt viền vàng kim trong veo
        irisOuter: '#c95b16',
        pupil: '#090608',
        specular: '#ffffff',
        gloss: 0.98
      }
    },

    // 7. CÁ CHIM TRẮNG (Pampus argenteus) — thân dẹt quả trám cực cao, không vây bụng, vây lưng & hậu môn lưỡi liềm dài, đuôi chẻ sâu thùy dưới dài
    'ca-chim': {
      id: 'ca-chim',
      commonName: 'Cá chim trắng',
      body: {
        form: 'pomfret',
        aspect: 1.58,
        thickness: 0.24,
        headRatio: 0.20,
        snoutSharpness: 0.26,
        peduncleHeight: 0.09,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.14, 0.62, 0.58, 0.55],
          [0.36, 1.00, 1.00, 1.00],
          [0.62, 0.86, 0.84, 0.82],
          [0.84, 0.42, 0.40, 0.45],
          [1.00, 0.16, 0.16, 0.20]
        ]
      },
      gradient: {
        dorsal: '#4a6678',
        upperFlank: '#8eaab8',
        lateral: '#d5e2e8',
        lowerFlank: '#ebf2f5',
        belly: '#f7fafc',
        stops: [0.0, 0.32, 0.55, 0.78, 1.0]
      },
      iridescence: {
        strength: 0.84,
        fresnelPower: 2.2,
        wetness: 0.94,
        roughness: 0.14,
        tintPrimary: '#b8e8f5',
        tintSecondary: '#f5d3e6'
      },
      scales: { size: 0.018, relief: 0.18, rimTint: '#ffffff' },
      markings: { lateralStripe: null, gillSpot: null, bars: null, spots: null, patches: null },
      fins: {
        baseColor: '#b5c7d1',
        tipColor: '#697c87',
        rimColor: '#485863',
        rayColor: '#e4eef2',
        pectoralColor: '#d0dfe6',
        opacityBase: 0.80,
        opacityTip: 0.34,
        lengthScale: 1.25,
        finlets: 0
      },
      tail: { shape: 'forked-deep', lengthRatio: 0.30, spread: 0.68, notchDepth: 0.70, flowWave: 0.30 },
      eye: {
        pos: [0.10, 0.52],
        sizeRatio: 0.048,
        irisInner: '#e6eef2',
        irisOuter: '#7d929e',
        pupil: '#06080b',
        specular: '#ffffff',
        gloss: 0.95
      }
    },

    // 8. CÁ MÒI (Sardinella gibbosa) — lưng xanh ngọc biển cạn, bụng bạc cong mềm, chỉ vàng óng dọc hông
    'ca-moi': {
      id: 'ca-moi',
      commonName: 'Cá mòi',
      body: {
        aspect: 3.7,
        thickness: 0.44,
        headRatio: 0.22,
        snoutSharpness: 0.66,
        peduncleHeight: 0.09,
        translucency: 0.18,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.09, 0.36, 0.34, 0.36],
          [0.24, 0.78, 0.86, 0.78],
          [0.42, 0.94, 1.04, 0.96],
          [0.60, 0.84, 0.90, 0.86],
          [0.78, 0.54, 0.56, 0.58],
          [0.92, 0.24, 0.24, 0.28],
          [1.00, 0.14, 0.14, 0.16]
        ]
      },
      gradient: {
        dorsal: '#1b5563',
        upperFlank: '#4c8e99',
        lateral: '#c5dce0',
        lowerFlank: '#e5eff2',
        belly: '#f8fbfc',
        stops: [0.0, 0.28, 0.50, 0.74, 1.0]
      },
      iridescence: {
        strength: 0.84,
        fresnelPower: 2.2,
        wetness: 0.93,
        roughness: 0.15,
        tintPrimary: '#8af0d8',
        tintSecondary: '#f5e29d'
      },
      scales: { size: 0.036, relief: 0.34, rimTint: '#eef9fa' },
      markings: {
        lateralStripe: { color: '#ebc65b', y: 0.56, width: 0.042, alpha: 0.88, metallic: 0.85 },
        gillSpot: { color: '#d4a63f', x: 0.22, y: 0.56, radius: 0.022, alpha: 0.65 },
        bars: null,
        spots: { color: '#173e4a', zone: 'dorsal-base', count: 1, size: 0.016, alpha: 0.75 },
        patches: null
      },
      fins: {
        baseColor: '#d0ded9',
        tipColor: '#e6cf73',
        rimColor: '#5c6e69',
        rayColor: '#f2f7f4',
        pectoralColor: '#dfecee',
        opacityBase: 0.68,
        opacityTip: 0.24,
        lengthScale: 0.96,
        finlets: 0
      },
      tail: { shape: 'forked-deep', lengthRatio: 0.23, spread: 0.48, notchDepth: 0.62, flowWave: 0.30 },
      eye: {
        pos: [0.10, 0.57],
        sizeRatio: 0.058,
        irisInner: '#f2e4a8',
        irisOuter: '#8fa3ad',
        pupil: '#06090d',
        specular: '#ffffff',
        gloss: 0.95
      }
    },

    // 9. CÁ ĐỐI (Mugil cephalus) — đầu bằng dẹt rộng, mình trụ tròn, 2 vây lưng tách xa, vây ngực gắn cao, sọc chì dọc vảy lớn
    'ca-doi': {
      id: 'ca-doi',
      commonName: 'Cá đối',
      body: {
        form: 'mullet',
        aspect: 3.75,
        thickness: 0.72,
        headRatio: 0.23,
        snoutSharpness: 0.38,
        peduncleHeight: 0.125,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.08, 0.44, 0.38, 0.52],
          [0.22, 0.80, 0.76, 0.88],
          [0.42, 0.96, 0.96, 1.00],
          [0.62, 0.88, 0.86, 0.92],
          [0.80, 0.62, 0.60, 0.66],
          [0.93, 0.36, 0.36, 0.40],
          [1.00, 0.24, 0.24, 0.26]
        ]
      },
      gradient: {
        dorsal: '#2d3f42',
        upperFlank: '#63787a',
        lateral: '#aebdbf',
        lowerFlank: '#d8e0e2',
        belly: '#f2f5f5',
        stops: [0.0, 0.28, 0.52, 0.76, 1.0]
      },
      iridescence: {
        strength: 0.68,
        fresnelPower: 2.5,
        wetness: 0.91,
        roughness: 0.19,
        tintPrimary: '#b8dbd9',
        tintSecondary: '#dbc9b4'
      },
      scales: { size: 0.044, relief: 0.48, rimTint: '#e8eff0' },
      markings: {
        stripes: [
          { color: '#4c5d61', y: 0.64, width: 0.022, alpha: 0.55 },
          { color: '#58696d', y: 0.54, width: 0.020, alpha: 0.50 },
          { color: '#6b7c80', y: 0.44, width: 0.018, alpha: 0.42 },
          { color: '#7d8e91', y: 0.35, width: 0.016, alpha: 0.32 }
        ],
        gillSpot: { color: '#1b2b36', x: 0.25, y: 0.48, radius: 0.022, alpha: 0.68 },
        bars: null,
        spots: null,
        patches: null
      },
      fins: {
        baseColor: '#9aa8ab',
        tipColor: '#69777a',
        rimColor: '#434f52',
        rayColor: '#dce3e6',
        pectoralColor: '#b4c2c4',
        opacityBase: 0.78,
        opacityTip: 0.34,
        lengthScale: 1.02,
        finlets: 0
      },
      tail: { shape: 'emarginate', lengthRatio: 0.22, spread: 0.50, notchDepth: 0.36, flowWave: 0.25 },
      eye: {
        pos: [0.095, 0.58],
        sizeRatio: 0.052,
        irisInner: '#e3ddc8',
        irisOuter: '#788285',
        pupil: '#080a0c',
        specular: '#ffffff',
        gloss: 0.93
      }
    },

    // 10. CÁ TRÍCH (Clupea pallasii) — lưng xanh thẫm lam thép chuyển sang hông gương bạc lấp lánh ánh cầu vồng
    'ca-trich': {
      id: 'ca-trich',
      commonName: 'Cá trích',
      body: {
        aspect: 4.25,
        thickness: 0.46,
        headRatio: 0.22,
        snoutSharpness: 0.70,
        peduncleHeight: 0.088,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.09, 0.36, 0.30, 0.36],
          [0.23, 0.78, 0.74, 0.76],
          [0.42, 0.98, 0.96, 0.98],
          [0.60, 0.88, 0.86, 0.88],
          [0.78, 0.56, 0.54, 0.58],
          [0.91, 0.25, 0.25, 0.30],
          [1.00, 0.14, 0.14, 0.16]
        ]
      },
      gradient: {
        dorsal: '#102f54',
        upperFlank: '#2f6594',
        lateral: '#b8d4e6',
        lowerFlank: '#e3eff7',
        belly: '#f7fbff',
        stops: [0.0, 0.26, 0.48, 0.72, 1.0]
      },
      iridescence: {
        strength: 0.90,
        fresnelPower: 2.0,
        wetness: 0.95,
        roughness: 0.13,
        tintPrimary: '#7be3ff',
        tintSecondary: '#f2b8eb'
      },
      scales: { size: 0.038, relief: 0.36, rimTint: '#f2faff' },
      markings: {
        lateralStripe: { color: '#eaf6fc', y: 0.52, width: 0.065, alpha: 0.75, metallic: 0.95 },
        gillSpot: null,
        bars: null,
        spots: null,
        patches: null
      },
      fins: {
        baseColor: '#c2d4e0',
        tipColor: '#8ba4b5',
        rimColor: '#566d7d',
        rayColor: '#edf6fc',
        pectoralColor: '#dae9f2',
        opacityBase: 0.66,
        opacityTip: 0.22,
        lengthScale: 0.95,
        finlets: 0
      },
      tail: { shape: 'forked-deep', lengthRatio: 0.22, spread: 0.46, notchDepth: 0.64, flowWave: 0.30 },
      eye: {
        pos: [0.10, 0.57],
        sizeRatio: 0.056,
        irisInner: '#e8f1f7',
        irisOuter: '#7c96ab',
        pupil: '#05080d',
        specular: '#ffffff',
        gloss: 0.96
      }
    },

    // 11. CÁ PHÈN HỒNG (Upeneus moluccensis) — đôi râu cằm 3D dò cát, đầu dốc, bụng phẳng, 2 vây lưng cao tách rời, sọc vàng nghệ
    'ca-phen': {
      id: 'ca-phen',
      commonName: 'Cá phèn',
      body: {
        form: 'goatfish',
        aspect: 3.35,
        thickness: 0.52,
        headRatio: 0.25,
        snoutSharpness: 0.48,
        peduncleHeight: 0.105,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.09, 0.52, 0.24, 0.44],
          [0.24, 0.90, 0.62, 0.84],
          [0.42, 1.00, 0.78, 0.98],
          [0.60, 0.86, 0.72, 0.86],
          [0.78, 0.56, 0.48, 0.60],
          [0.92, 0.28, 0.26, 0.32],
          [1.00, 0.18, 0.18, 0.20]
        ]
      },
      gradient: {
        dorsal: '#b82e43',
        upperFlank: '#e35d6a',
        lateral: '#f59aa0',
        lowerFlank: '#fad2d4',
        belly: '#fff5f5',
        stops: [0.0, 0.28, 0.52, 0.76, 1.0]
      },
      iridescence: {
        strength: 0.78,
        fresnelPower: 2.2,
        wetness: 0.92,
        roughness: 0.16,
        tintPrimary: '#ffd970',
        tintSecondary: '#ff9ec4'
      },
      scales: { size: 0.042, relief: 0.42, rimTint: '#ffe3e6' },
      markings: {
        cheekGlow: { color: '#ffe6a3', x: 0.16, y: 0.46, rx: 0.050, ry: 0.065, metallic: 0.88 },
        lateralStripe: { color: '#f7c639', y: 0.56, width: 0.054, alpha: 0.94, metallic: 0.85 },
        gillSpot: null,
        bars: null,
        spots: null,
        patches: null
      },
      fins: {
        baseColor: '#f5d27a',
        tipColor: '#e35656',
        rimColor: '#b8353b',
        rayColor: '#fff5d6',
        pectoralColor: '#fad4d4',
        opacityBase: 0.76,
        opacityTip: 0.30,
        lengthScale: 1.06,
        finlets: 0
      },
      tail: { shape: 'forked-deep', lengthRatio: 0.24, spread: 0.50, notchDepth: 0.56, flowWave: 0.32 },
      eye: {
        pos: [0.11, 0.60],
        sizeRatio: 0.058,
        irisInner: '#ffdf85',
        irisOuter: '#c94f4f',
        pupil: '#080507',
        specular: '#ffffff',
        gloss: 0.95
      }
    },

    // 12. CÁ MÚ ĐỎ CHẤM (Epinephelus / Cephalopholis) — thân dày vạm vỡ, miệng rộng hàm dưới nhô, chấm tròn khắp thân & vây, đuôi tròn
    'ca-mu': {
      id: 'ca-mu',
      commonName: 'Cá mú',
      body: {
        form: 'grouper',
        aspect: 2.52,
        thickness: 0.72,
        headRatio: 0.34,
        snoutSharpness: 0.44,
        peduncleHeight: 0.18,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.08, 0.44, 0.48, 0.52],
          [0.24, 0.88, 0.86, 0.90],
          [0.44, 1.02, 1.00, 1.00],
          [0.64, 0.92, 0.88, 0.90],
          [0.82, 0.68, 0.64, 0.68],
          [0.94, 0.48, 0.46, 0.48],
          [1.00, 0.38, 0.38, 0.40]
        ]
      },
      gradient: {
        dorsal: '#7a1c14',
        upperFlank: '#b83522',
        lateral: '#d95838',
        lowerFlank: '#eb8b66',
        belly: '#f6dac8',
        stops: [0.0, 0.28, 0.54, 0.78, 1.0]
      },
      iridescence: {
        strength: 0.56,
        fresnelPower: 2.4,
        wetness: 0.94,
        roughness: 0.19,
        tintPrimary: '#ff8a48',
        tintSecondary: '#ffd28c'
      },
      scales: { size: 0.023, relief: 0.36, rimTint: '#f5b89a' },
      markings: {
        lateralStripe: null,
        gillSpot: null,
        bars: {
          type: 'vertical',
          color: '#4f0e0a',
          count: 5,
          xMin: 0.26,
          xMax: 0.86,
          yMin: 0.34,
          yMax: 0.96,
          tilt: 0.14,
          width: 0.052,
          alpha: 0.28
        },
        spots: { color: '#590d0a', zone: 'all-over', count: 36, size: 0.017, alpha: 0.88 },
        patches: null
      },
      fins: {
        baseColor: '#a82c1d',
        tipColor: '#d95432',
        rimColor: '#f7c288',
        rayColor: '#e88b68',
        pectoralColor: '#cf482b',
        opacityBase: 0.90,
        opacityTip: 0.54,
        lengthScale: 1.12,
        finlets: 0
      },
      tail: { shape: 'rounded', lengthRatio: 0.24, spread: 0.56, notchDepth: 0.0, flowWave: 0.22 },
      eye: {
        pos: [0.135, 0.65],
        sizeRatio: 0.056,
        irisInner: '#ffba42',
        irisOuter: '#8c2214',
        pupil: '#070505',
        specular: '#ffffff',
        gloss: 0.96
      }
    },

    // 13. CÁ HỒNG ĐỎ (Lutjanus erythropterus) — trán dốc cao thẳng, lưng vồng, vây lưng gai-mềm góc cạnh, đuôi cắt bằng, đốm yên ngựa
    'ca-hong': {
      id: 'ca-hong',
      commonName: 'Cá hồng',
      body: {
        form: 'snapper',
        aspect: 2.38,
        thickness: 0.50,
        headRatio: 0.28,
        snoutSharpness: 0.54,
        peduncleHeight: 0.125,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.10, 0.48, 0.36, 0.46],
          [0.26, 0.92, 0.78, 0.88],
          [0.44, 1.04, 0.94, 1.00],
          [0.64, 0.88, 0.82, 0.86],
          [0.82, 0.56, 0.52, 0.58],
          [0.94, 0.32, 0.32, 0.36],
          [1.00, 0.24, 0.24, 0.26]
        ]
      },
      gradient: {
        dorsal: '#8a1426',
        upperFlank: '#cf2d42',
        lateral: '#eb6574',
        lowerFlank: '#f7adb4',
        belly: '#ffebed',
        stops: [0.0, 0.28, 0.54, 0.78, 1.0]
      },
      iridescence: {
        strength: 0.82,
        fresnelPower: 2.1,
        wetness: 0.94,
        roughness: 0.15,
        tintPrimary: '#ffb366',
        tintSecondary: '#ff7aa8'
      },
      scales: { size: 0.044, relief: 0.52, rimTint: '#ffc7cc' },
      markings: {
        cheekGlow: { color: '#ff9ea6', x: 0.17, y: 0.46, rx: 0.055, ry: 0.070, metallic: 0.80 },
        lateralStripe: { color: '#ffbfa8', y: 0.55, width: 0.028, alpha: 0.42 },
        gillSpot: null,
        bars: null,
        spots: null,
        patches: [
          { color: '#4a0b15', x: 0.89, y: 0.66, rx: 0.048, ry: 0.075, softness: 0.45, alpha: 0.68 }
        ]
      },
      fins: {
        baseColor: '#d9384a',
        tipColor: '#8c1626',
        rimColor: '#450912',
        rayColor: '#ff9ca6',
        pectoralColor: '#f06e7b',
        opacityBase: 0.84,
        opacityTip: 0.38,
        lengthScale: 1.18,
        finlets: 0
      },
      tail: { shape: 'emarginate', lengthRatio: 0.23, spread: 0.54, notchDepth: 0.28, flowWave: 0.26 },
      eye: {
        pos: [0.11, 0.60],
        sizeRatio: 0.055,
        irisInner: '#ffba42',
        irisOuter: '#a81e2b',
        pupil: '#080406',
        specular: '#ffffff',
        gloss: 0.96
      }
    },

    // =========================================================================
    // 8 LOÀI MỚI — dáng riêng nhận ra ngay (5 ban ngày + 3 ban đêm)
    // =========================================================================
    'ca-noc': {
      id: 'ca-noc',
      body: {
        form: 'puffer', aspect: 1.55, thickness: 0.96, headRatio: 0.34, snoutSharpness: 0.32, peduncleHeight: 0.11,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00], [0.12, 0.62, 0.58, 0.66], [0.30, 0.96, 0.98, 0.98],
          [0.52, 1.00, 1.04, 1.00], [0.74, 0.72, 0.72, 0.74], [0.90, 0.28, 0.26, 0.30], [1.00, 0.16, 0.15, 0.16]
        ]
      },
      gradient: { dorsal: '#5b4c1c', upperFlank: '#b99d3b', lateral: '#e8d06c', lowerFlank: '#f8ecc2', belly: '#fffaf0', stops: [0.0, 0.26, 0.50, 0.74, 1.0] },
      iridescence: { strength: 0.45, fresnelPower: 2.3, wetness: 0.92, roughness: 0.24, tintPrimary: '#ffe38c', tintSecondary: '#9fe2c8' },
      scales: { size: 0.062, relief: 0.18, rimTint: '#fff2cc' },
      markings: {
        spots: { color: '#2e2412', zone: 'dorsal-base', count: 14, size: 0.036, alpha: 0.82 },
        patches: [
          { color: '#2b2210', x: 0.42, y: 0.80, rx: 0.16, ry: 0.16, softness: 0.42, alpha: 0.72 },
          { color: '#382a12', x: 0.70, y: 0.76, rx: 0.12, ry: 0.14, softness: 0.45, alpha: 0.65 }
        ],
        cheekGlow: { color: '#eed27a', x: 0.25, y: 0.46, rx: 0.045, ry: 0.05, metallic: 0.15 }, // v6: dịu, nhỏ lại
        bars: null, gillSpot: null
      },
      fins: { baseColor: '#e6c660', tipColor: '#fff0b8', rimColor: '#8f6b22', rayColor: '#fff5d0', pectoralColor: '#f5dc82', opacityBase: 0.76, opacityTip: 0.32, lengthScale: 0.78, finlets: 0 },
      tail: { shape: 'emarginate', lengthRatio: 0.20, spread: 0.46, notchDepth: 0.06, flowWave: 0.35 },
      eye: { pos: [0.16, 0.64], sizeRatio: 0.088, irisInner: '#ffde59', irisOuter: '#42b8a6', pupil: '#06080a', specular: '#ffffff', gloss: 0.98 }
    },

    'ca-duoi': {
      id: 'ca-duoi',
      body: {
        form: 'ray', aspect: 1.85, thickness: 1.55, headRatio: 0.24, snoutSharpness: 0.48, peduncleHeight: 0.06,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00], [0.15, 0.32, 0.18, 0.56], [0.42, 0.46, 0.22, 1.00],
          [0.68, 0.38, 0.18, 0.84], [0.88, 0.18, 0.10, 0.28], [1.00, 0.10, 0.08, 0.10]
        ]
      },
      gradient: { dorsal: '#6c5a2c', upperFlank: '#a48d48', lateral: '#c7b068', lowerFlank: '#e4dec4', belly: '#f7f4ea', stops: [0.0, 0.28, 0.54, 0.76, 1.0] },
      iridescence: { strength: 0.68, fresnelPower: 2.0, wetness: 0.95, roughness: 0.16, tintPrimary: '#38e8ff', tintSecondary: '#ffe082' },
      scales: { size: 0.075, relief: 0.10, rimTint: '#8bf4ff' },
      markings: {
        spots: { color: '#24e2ff', zone: 'flank-sparkle', count: 48, size: 0.036, alpha: 0.96 },
        patches: null,
        bars: null, gillSpot: null
      },
      fins: { baseColor: '#7a6936', tipColor: '#25d4ee', rimColor: '#1a6e82', rayColor: '#9cf7ff', pectoralColor: '#9c8646', opacityBase: 0.88, opacityTip: 0.52, lengthScale: 0.95, finlets: 0 },
      tail: { shape: 'emarginate', lengthRatio: 0.14, spread: 0.22, notchDepth: 0.0, flowWave: 0.45 },
      eye: { pos: [0.21, 0.62], sizeRatio: 0.036, irisInner: '#ffe074', irisOuter: '#2d7a78', pupil: '#05080a', specular: '#ffffff', gloss: 0.96 }
    },

    'ca-co': {
      id: 'ca-co',
      body: {
        form: 'sailfish', aspect: 4.35, thickness: 0.48, headRatio: 0.24, snoutSharpness: 0.95, peduncleHeight: 0.075,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00], [0.12, 0.42, 0.34, 0.40], [0.28, 0.94, 0.78, 0.88],
          [0.48, 1.00, 0.88, 1.00], [0.70, 0.74, 0.66, 0.72], [0.88, 0.34, 0.32, 0.34], [1.00, 0.18, 0.18, 0.18]
        ]
      },
      gradient: { dorsal: '#0a1f66', upperFlank: '#1854b8', lateral: '#5ea4e8', lowerFlank: '#c6e2f8', belly: '#f2f9ff', stops: [0.0, 0.26, 0.50, 0.74, 1.0] },
      iridescence: { strength: 0.94, fresnelPower: 1.9, wetness: 0.97, roughness: 0.11, tintPrimary: '#30d4ff', tintSecondary: '#a078ff' },
      scales: { size: 0.026, relief: 0.32, rimTint: '#8ce2ff' },
      markings: {
        bars: { type: 'vertical', color: '#8ae8ff', count: 14, width: 0.015, tilt: 0.08, xMin: 0.24, xMax: 0.82, yMin: 0.38, yMax: 0.84, alpha: 0.56 },
        lateralStripe: { color: '#7ee4ff', y: 0.58, width: 0.024, alpha: 0.55, metallic: 0.9 },
        spots: null, gillSpot: null
      },
      fins: { baseColor: '#123896', tipColor: '#2284e8', rimColor: '#061238', rayColor: '#8ad8ff', pectoralColor: '#1b4fb0', opacityBase: 0.92, opacityTip: 0.58, lengthScale: 1.45, finlets: 0 },
      tail: { shape: 'lunate', lengthRatio: 0.30, spread: 0.72, notchDepth: 0.68, flowWave: 0.22 },
      eye: { pos: [0.13, 0.58], sizeRatio: 0.048, irisInner: '#9ce6ff', irisOuter: '#144296', pupil: '#030610', specular: '#ffffff', gloss: 0.98 }
    },

    'ca-ngua': {
      id: 'ca-ngua',
      body: {
        form: 'seahorse', aspect: 1.65, thickness: 0.62, headRatio: 0.26, snoutSharpness: 0.65, peduncleHeight: 0.10,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00], [0.15, 0.56, 0.44, 0.52], [0.35, 0.82, 0.86, 0.80],
          [0.58, 0.76, 0.94, 0.82], [0.80, 0.46, 0.48, 0.48], [1.00, 0.18, 0.18, 0.18]
        ]
      },
      gradient: { dorsal: '#b84214', upperFlank: '#e87a24', lateral: '#f7b238', lowerFlank: '#ffdb78', belly: '#fff2bf', stops: [0.0, 0.25, 0.52, 0.78, 1.0] },
      iridescence: { strength: 0.62, fresnelPower: 2.2, wetness: 0.90, roughness: 0.22, tintPrimary: '#ffd25a', tintSecondary: '#ff7a45' },
      scales: { size: 0.048, relief: 0.62, rimTint: '#ffe89c' },
      markings: {
        bars: { type: 'vertical', color: '#7a2508', count: 16, width: 0.016, tilt: 0.0, xMin: 0.18, xMax: 0.92, yMin: 0.10, yMax: 0.95, alpha: 0.52 },
        spots: { color: '#fff3c4', zone: 'flank-sparkle', count: 28, size: 0.022, alpha: 0.68 },
        gillSpot: null
      },
      fins: { baseColor: '#f7b63a', tipColor: '#ffe994', rimColor: '#9c3e10', rayColor: '#fff4c2', pectoralColor: '#ffca54', opacityBase: 0.78, opacityTip: 0.30, lengthScale: 0.85, finlets: 0 },
      tail: { shape: 'emarginate', lengthRatio: 0.08, spread: 0.18, notchDepth: 0.0, flowWave: 0.42 },
      eye: { pos: [0.18, 0.66], sizeRatio: 0.064, irisInner: '#ffcf48', irisOuter: '#8a2b0c', pupil: '#080402', specular: '#ffffff', gloss: 0.97 }
    },

    'ca-buom': {
      id: 'ca-buom',
      body: {
        form: 'butterfly', aspect: 1.38, thickness: 0.26, headRatio: 0.24, snoutSharpness: 0.86, peduncleHeight: 0.10,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00], [0.10, 0.34, 0.28, 0.36], [0.26, 0.86, 0.78, 0.86],
          [0.48, 1.08, 1.02, 1.00], [0.72, 0.94, 0.90, 0.84], [0.88, 0.46, 0.44, 0.42], [1.00, 0.18, 0.18, 0.18]
        ]
      },
      gradient: { dorsal: '#f5b812', upperFlank: '#ffd930', lateral: '#fff4d4', lowerFlank: '#ffea94', belly: '#ffffff', stops: [0.0, 0.26, 0.52, 0.76, 1.0] },
      iridescence: { strength: 0.72, fresnelPower: 2.0, wetness: 0.95, roughness: 0.14, tintPrimary: '#fff078', tintSecondary: '#8ceeff' },
      scales: { size: 0.036, relief: 0.40, rimTint: '#fff8d4' },
      markings: {
        bars: { type: 'vertical', color: '#14161c', count: 5, width: 0.048, tilt: -0.22, xMin: 0.12, xMax: 0.86, yMin: 0.04, yMax: 0.96, alpha: 0.92 },
        patches: [
          { color: '#11141a', x: 0.74, y: 0.74, rx: 0.075, ry: 0.088, softness: 0.22, alpha: 0.95 },
          { color: '#ffffff', x: 0.74, y: 0.74, rx: 0.095, ry: 0.108, softness: 0.30, alpha: 0.32 }
        ],
        spots: null, gillSpot: null
      },
      fins: { baseColor: '#ffc818', tipColor: '#ff960c', rimColor: '#161820', rayColor: '#fff6b8', pectoralColor: '#ffe878', opacityBase: 0.88, opacityTip: 0.42, lengthScale: 1.24, finlets: 0 },
      tail: { shape: 'emarginate', lengthRatio: 0.21, spread: 0.52, notchDepth: 0.12, flowWave: 0.36 },
      eye: { pos: [0.16, 0.58], sizeRatio: 0.068, irisInner: '#ffe040', irisOuter: '#1c1814', pupil: '#050506', specular: '#ffffff', gloss: 0.98 }
    },

    'muc-ong': {
      id: 'muc-ong',
      body: {
        form: 'squid', aspect: 3.45, thickness: 0.64, headRatio: 0.68, snoutSharpness: 0.90, peduncleHeight: 0.14, translucency: 0.46,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00], [0.16, 0.44, 0.44, 0.44], [0.40, 0.84, 0.84, 0.84],
          [0.64, 0.90, 0.90, 0.90], [0.78, 0.68, 0.68, 0.68], [1.00, 0.54, 0.54, 0.54]
        ]
      },
      gradient: { dorsal: '#8c2d34', upperFlank: '#c76868', lateral: '#e8b6b0', lowerFlank: '#f7e4df', belly: '#fff6f4', stops: [0.0, 0.26, 0.52, 0.78, 1.0] },
      iridescence: { strength: 0.78, fresnelPower: 1.9, wetness: 0.97, roughness: 0.12, tintPrimary: '#ffb4c8', tintSecondary: '#a8e6ff' },
      scales: { size: 0.072, relief: 0.0, rimTint: '#ffe2e0' },
      markings: {
        spots: { color: '#7a1c1e', zone: 'all-over', count: 48, size: 0.013, alpha: 0.82 },
        bars: null, gillSpot: null
      },
      fins: { baseColor: '#d98a8a', tipColor: '#f5cdc8', rimColor: '#7a252a', rayColor: '#ffe4e0', pectoralColor: '#ebaba6', opacityBase: 0.78, opacityTip: 0.34, lengthScale: 1.0, finlets: 0 },
      tail: { shape: 'emarginate', lengthRatio: 0.12, spread: 0.30, notchDepth: 0.0, flowWave: 0.46 },
      eye: { pos: [0.70, 0.54], sizeRatio: 0.088, irisInner: '#80d8f0', irisOuter: '#1c1428', pupil: '#040206', specular: '#ffffff', gloss: 0.99 }
    },

    'bach-tuoc': {
      id: 'bach-tuoc',
      body: {
        form: 'octopus', aspect: 2.05, thickness: 0.84, headRatio: 0.44, snoutSharpness: 0.30, peduncleHeight: 0.20,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00], [0.14, 0.74, 0.66, 0.76], [0.32, 1.00, 0.92, 1.00],
          [0.50, 0.72, 0.68, 0.74], [0.76, 0.48, 0.48, 0.48], [1.00, 0.24, 0.24, 0.24]
        ]
      },
      gradient: { dorsal: '#6b182c', upperFlank: '#a82c3e', lateral: '#d45258', lowerFlank: '#ec8c82', belly: '#ffd2c4', stops: [0.0, 0.26, 0.54, 0.78, 1.0] },
      iridescence: { strength: 0.68, fresnelPower: 2.1, wetness: 0.96, roughness: 0.15, tintPrimary: '#ff8a66', tintSecondary: '#c468ff' },
      scales: { size: 0.068, relief: 0.12, rimTint: '#ffbca8' },
      markings: {
        spots: { color: '#ffbfa0', zone: 'flank-sparkle', count: 36, size: 0.030, alpha: 0.76 },
        patches: [
          { color: '#450d1c', x: 0.24, y: 0.70, rx: 0.14, ry: 0.14, softness: 0.48, alpha: 0.66 }
        ],
        bars: null, gillSpot: null
      },
      fins: { baseColor: '#c43e4c', tipColor: '#ff9c88', rimColor: '#5c1220', rayColor: '#ffd8cc', pectoralColor: '#e0686c', opacityBase: 0.92, opacityTip: 0.68, lengthScale: 1.0, finlets: 0 },
      tail: { shape: 'emarginate', lengthRatio: 0.10, spread: 0.20, notchDepth: 0.0, flowWave: 0.55 },
      eye: { pos: [0.40, 0.62], sizeRatio: 0.072, irisInner: '#ffbe38', irisOuter: '#6e1c14', pupil: '#080404', specular: '#ffffff', gloss: 0.98 }
    },

    'ca-den-long': {
      id: 'ca-den-long',
      body: {
        form: 'angler', aspect: 1.58, thickness: 0.92, headRatio: 0.44, snoutSharpness: 0.26, peduncleHeight: 0.14,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00], [0.12, 0.70, 0.74, 0.76], [0.30, 1.02, 1.00, 1.00],
          [0.54, 0.94, 0.92, 0.92], [0.76, 0.60, 0.56, 0.58], [0.92, 0.26, 0.24, 0.26], [1.00, 0.16, 0.16, 0.16]
        ]
      },
      gradient: { dorsal: '#0a0f1f', upperFlank: '#182442', lateral: '#28385e', lowerFlank: '#1c2640', belly: '#111728', stops: [0.0, 0.28, 0.54, 0.78, 1.0] },
      iridescence: { strength: 0.85, fresnelPower: 2.0, wetness: 0.94, roughness: 0.20, tintPrimary: '#20f5ff', tintSecondary: '#7e62ff' },
      scales: { size: 0.058, relief: 0.24, rimTint: '#4ef8ff' },
      markings: {
        spots: { color: '#38f8ff', zone: 'flank-sparkle', count: 32, size: 0.024, alpha: 0.92 },
        bars: null, gillSpot: null
      },
      fins: { baseColor: '#1b2c4e', tipColor: '#2cf2ff', rimColor: '#091224', rayColor: '#88fbff', pectoralColor: '#243c66', opacityBase: 0.88, opacityTip: 0.48, lengthScale: 1.12, finlets: 0 },
      tail: { shape: 'emarginate', lengthRatio: 0.26, spread: 0.58, notchDepth: 0.18, flowWave: 0.34 },
      eye: { pos: [0.18, 0.66], sizeRatio: 0.068, irisInner: '#54ffff', irisOuter: '#145878', pupil: '#02060c', specular: '#ffffff', gloss: 0.99 }
    },

    // 22. HẮC NGƯ (Umbra abyssalis) — quái ngư biển đen dài >2 m, hàm răng nanh, mào gai lưng rồng, vây ngực lưỡi hái, vảy than ánh lửa & ngọc bích
    'hac-ngu': {
      id: 'hac-ngu',
      commonName: 'Hắc Ngư',
      body: {
        form: 'leviathan',
        aspect: 3.62,
        thickness: 0.78,
        headRatio: 0.24,
        snoutSharpness: 0.88,
        peduncleHeight: 0.085,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.07, 0.42, 0.26, 0.36],
          [0.18, 0.78, 0.60, 0.72],
          [0.34, 1.00, 0.84, 0.96],
          [0.54, 0.92, 0.78, 0.90],
          [0.74, 0.62, 0.52, 0.62],
          [0.90, 0.26, 0.22, 0.26],
          [1.00, 0.14, 0.14, 0.14]
        ]
      },
      gradient: {
        dorsal: '#06070a',
        upperFlank: '#10141c',
        lateral: '#191b22',
        lowerFlank: '#221818',
        belly: '#141014',
        stops: [0.0, 0.28, 0.54, 0.78, 1.0]
      },
      iridescence: {
        strength: 1.05,
        fresnelPower: 1.85,
        wetness: 0.98,
        roughness: 0.11,
        tintPrimary: '#ff6e1a',
        tintSecondary: '#00e8a8'
      },
      scales: { size: 0.036, relief: 0.62, rimTint: '#ff8a34' },
      markings: {
        lateralStripe: { color: '#00e6a8', y: 0.52, width: 0.026, alpha: 0.72, metallic: 0.95 },
        spots: { color: '#ff6e1a', zone: 'flank-sparkle', count: 28, size: 0.018, alpha: 0.82 },
        bars: null,
        gillSpot: { color: '#ff5214', x: 0.23, y: 0.50, rx: 0.018, ry: 0.13, alpha: 0.85 },
        patches: null
      },
      fins: {
        baseColor: '#12151d',
        tipColor: '#ff6319',
        rimColor: '#00dba0',
        rayColor: '#ff9c42',
        pectoralColor: '#181c26',
        opacityBase: 0.92,
        opacityTip: 0.52,
        lengthScale: 1.32,
        finlets: 6
      },
      tail: { shape: 'lunate', lengthRatio: 0.28, spread: 0.64, notchDepth: 0.78, flowWave: 0.26 },
      eye: { pos: [0.095, 0.58], sizeRatio: 0.048, irisInner: '#ffb732', irisOuter: '#b81d0a', pupil: '#050202', specular: '#fff2c2', gloss: 1.0 }
    },

    // =========================================================================
    // PREVIEW LOÀI MỚI — Cua biển (Scylla serrata) & Lươn biển (Conger cinereus)
    // =========================================================================
    'cua-bien': {
      id: 'cua-bien',
      commonName: 'Cua biển',
      body: {
        form: 'crab', aspect: 1.45, thickness: 1.35, headRatio: 0.28, snoutSharpness: 0.35, peduncleHeight: 0.14,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00], [0.25, 0.55, 0.45, 0.75], [0.55, 0.82, 0.60, 1.00], [1.00, 0.40, 0.32, 0.60]
        ]
      },
      gradient: { dorsal: '#23351d', upperFlank: '#3d522a', lateral: '#5e6b36', lowerFlank: '#9a8e56', belly: '#dfd4ad', stops: [0.0, 0.28, 0.54, 0.78, 1.0] },
      iridescence: { strength: 0.22, fresnelPower: 2.8, wetness: 0.44, roughness: 0.48, tintPrimary: '#7ec472', tintSecondary: '#c48e44' },
      scales: { size: 0.068, relief: 0.0, rimTint: '#c8cf9c' },
      markings: { spots: null, bars: null, gillSpot: null, patches: null },
      fins: { baseColor: '#3a4c28', tipColor: '#b56c32', rimColor: '#1f2b16', rayColor: '#d9c58e', pectoralColor: '#566434', opacityBase: 0.96, opacityTip: 0.92, lengthScale: 1.0, finlets: 0 },
      tail: { shape: 'emarginate', lengthRatio: 0.08, spread: 0.20, notchDepth: 0.0, flowWave: 0.12 },
      eye: { pos: [0.25, 0.60], sizeRatio: 0.042, irisInner: '#2e3824', irisOuter: '#14180e', pupil: '#050604', specular: '#ffffff', gloss: 0.99 }
    },

    'ca-kiem-anh-kim': {
      id: 'ca-kiem-anh-kim',
      commonName: 'Cá Kiếm Ánh Kim',
      body: {
        form: 'swordfish', aspect: 4.05, thickness: 0.64, headRatio: 0.25, snoutSharpness: 0.92, peduncleHeight: 0.072,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00], [0.10, 0.46, 0.36, 0.44], [0.24, 0.94, 0.80, 0.88],
          [0.42, 1.00, 0.92, 1.00], [0.64, 0.74, 0.68, 0.76], [0.84, 0.32, 0.30, 0.38],
          [0.94, 0.15, 0.15, 0.24], [1.00, 0.12, 0.12, 0.18]
        ]
      },
      gradient: { dorsal: '#121648', upperFlank: '#2c3ca8', lateral: '#7a8ce8', lowerFlank: '#c2ccf8', belly: '#eef4ff', stops: [0.0, 0.27, 0.52, 0.76, 1.0] },
      iridescence: { strength: 1.08, fresnelPower: 1.85, wetness: 0.97, roughness: 0.10, tintPrimary: '#6c98ff', tintSecondary: '#dc72ff' },
      scales: { size: 0.032, relief: 0.16, rimTint: '#c2d8ff' },
      markings: {
        lateralStripe: { color: '#9ab4ff', y: 0.54, width: 0.036, alpha: 0.62, metallic: 0.98 },
        spots: null, bars: null, gillSpot: null, patches: null
      },
      fins: { baseColor: '#1d2778', tipColor: '#6d5ce8', rimColor: '#0c1036', rayColor: '#b8c8ff', pectoralColor: '#28368f', opacityBase: 0.92, opacityTip: 0.58, lengthScale: 1.22, finlets: 0 },
      tail: { shape: 'lunate', lengthRatio: 0.30, spread: 0.82, notchDepth: 0.78, flowWave: 0.20 },
      eye: { pos: [0.11, 0.56], sizeRatio: 0.056, irisInner: '#9ed8ff', irisOuter: '#282680', pupil: '#040410', specular: '#ffffff', gloss: 0.99 }
    },

    'luon-bien': {
      id: 'luon-bien',
      commonName: 'Lươn biển',
      body: {
        form: 'eel', aspect: 9.2, thickness: 0.92, headRatio: 0.15, snoutSharpness: 0.78, peduncleHeight: 0.04,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00], [0.12, 0.78, 0.72, 0.78], [0.42, 1.00, 0.96, 0.96],
          [0.75, 0.62, 0.58, 0.50], [1.00, 0.16, 0.16, 0.10]
        ]
      },
      gradient: { dorsal: '#223036', upperFlank: '#44585e', lateral: '#829599', lowerFlank: '#c5d2d6', belly: '#e4ecef', stops: [0.0, 0.28, 0.54, 0.78, 1.0] },
      iridescence: { strength: 0.62, fresnelPower: 2.2, wetness: 0.97, roughness: 0.12, tintPrimary: '#7ec8c8', tintSecondary: '#c4b8d8' },
      scales: { size: 0.060, relief: 0.0, rimTint: '#d0e2e6' },
      markings: {
        lateralStripe: { color: '#b8ccd0', y: 0.54, width: 0.022, alpha: 0.42 },
        spots: null, bars: null, gillSpot: null, patches: null
      },
      fins: { baseColor: '#56686c', tipColor: '#303c40', rimColor: '#10161a', rayColor: '#98aeb2', pectoralColor: '#6c7e82', opacityBase: 0.86, opacityTip: 0.68, lengthScale: 1.0, finlets: 0 },
      tail: { shape: 'rounded', lengthRatio: 0.08, spread: 0.24, notchDepth: 0.0, flowWave: 0.42 },
      eye: { pos: [0.068, 0.62], sizeRatio: 0.026, irisInner: '#e0c678', irisOuter: '#4c5c58', pupil: '#05080a', specular: '#ffffff', gloss: 0.98 }
    },

    // 23. CÁ MẶT TRĂNG (Mola mola) — thân tròn dẹt như đĩa khổng lồ, vây lưng & hậu môn dựng cao đối xứng, mép sau gợn sóng (clavus), da xám bạc sần
    'ca-mat-trang': {
      id: 'ca-mat-trang',
      commonName: 'Cá mặt trăng',
      body: {
        form: 'sunfish',
        aspect: 1.24,
        thickness: 0.24,
        headRatio: 0.30,
        snoutSharpness: 0.26,
        peduncleHeight: 0.44,
        profileCurve: [
          [0.00, 0.00, 0.00, 0.00],
          [0.09, 0.52, 0.48, 0.44],
          [0.24, 0.88, 0.84, 0.80],
          [0.46, 1.02, 1.00, 1.00],
          [0.70, 0.94, 0.92, 0.82],
          [0.88, 0.74, 0.74, 0.48],
          [0.96, 0.56, 0.56, 0.26],
          [1.00, 0.42, 0.42, 0.14]
        ]
      },
      gradient: {
        dorsal: '#3d4c57',
        upperFlank: '#6e7f8c',
        lateral: '#a9b7c2',
        lowerFlank: '#cfd8df',
        belly: '#e8eef2',
        stops: [0.0, 0.28, 0.54, 0.78, 1.0]
      },
      iridescence: {
        strength: 0.30,
        fresnelPower: 2.6,
        wetness: 0.58,
        roughness: 0.42,
        tintPrimary: '#a6c6d8',
        tintSecondary: '#d4dce2'
      },
      scales: { size: 0.068, relief: 0.0, rimTint: '#dce6ec' },
      markings: {
        lateralStripe: null,
        gillSpot: { color: '#27323b', x: 0.30, y: 0.52, radius: 0.018, alpha: 0.65 },
        bars: null,
        spots: { color: '#dde6ec', zone: 'all-over', count: 22, size: 0.032, alpha: 0.32 },
        patches: [
          { color: '#586975', x: 0.56, y: 0.66, rx: 0.18, ry: 0.16, softness: 0.55, alpha: 0.36 },
          { color: '#dce4ea', x: 0.62, y: 0.38, rx: 0.20, ry: 0.15, softness: 0.55, alpha: 0.32 }
        ]
      },
      fins: {
        baseColor: '#5c6d7a',
        tipColor: '#3a4752',
        rimColor: '#253038',
        rayColor: '#98a9b5',
        pectoralColor: '#8d9da8',
        opacityBase: 0.94,
        opacityTip: 0.76,
        lengthScale: 1.0,
        finlets: 0
      },
      tail: { shape: 'rounded', lengthRatio: 0.12, spread: 0.62, notchDepth: 0.0, flowWave: 0.18 },
      eye: { pos: [0.155, 0.58], sizeRatio: 0.044, irisInner: '#d8e0e6', irisOuter: '#4c5b66', pupil: '#070a0d', specular: '#ffffff', gloss: 0.95 }
    }
  };

  // Tính sẵn mảng màu tuyến tính [r, g, b] để shader WebGL của Fable dùng thẳng không tốn phép mũ mỗi khung hình
  // Regional species reuse the rig of a related body type. Each has its own
  // proportions, fins, and markings. Material colours are compiled below.
  function regionalLook(id, model, aspect, back, flank, accent, details) {
    const base = LOOKS[model];
    LOOKS[id] = {
      ...base, id, commonName: CV.data.fish.find(f => f.id === id).name,
      body: { ...base.body, aspect, ...details.body },
      gradient: { ...base.gradient, dorsal: back, upperFlank: back, lateral: flank, lowerFlank: flank },
      fins: { ...base.fins, baseColor: accent, tipColor: accent, pectoralColor: accent, ...details.fins },
      eye: { ...base.eye, ...details.eye },
      tail: { ...base.tail, ...details.tail },
      markings: details.markings || {}
    };
  }
  const stripe = (color, y) => ({ color, y, width: .045, alpha: .95, metallic: .5 });
  const lamps = (color, count) => ({ color, count, size: .045, zone: 'flank-sparkle', alpha: .95 });
  regionalLook('ca-ngu-vay-vang', 'ca-thu', 3.6, '#173963', '#509bd0', '#ffdb40',
    { tail: { shape: 'lunate', spread: .8 }, fins: { finlets: 7 }, markings: { lateralStripe: stripe('#509bd0', .48) } });
  regionalLook('ca-heo-co', 'ca-bop', 3.8, '#096659', '#75d788', '#ffdf37',
    { body: { headRatio: .32, snoutSharpness: .14 }, markings: { spots: lamps('#ffdf37', 24) } });
  regionalLook('ca-chuon', 'ca-com', 4.8, '#274477', '#85c3dd', '#687bb9',
    { fins: { lengthScale: 2.1 }, tail: { spread: .78 } });
  regionalLook('ca-thu-ngang', 'ca-thu', 6.1, '#183651', '#74cbd9', '#2054ac',
    { markings: { bars: { color: '#2054ac', count: 14, tilt: .16, alpha: .94, xMin: .18, xMax: .89, yMin: .35, yMax: .96, width: .035 } } });
  regionalLook('ca-cam', 'ca-bac-ma', 3.1, '#514e39', '#b7ac76', '#edb74c',
    { markings: { lateralStripe: stripe('#edb74c', .56) } });
  regionalLook('ca-mat-to', 'ca-chim', 2.9, '#274656', '#a3c7ca', '#345461',
    { eye: { sizeRatio: .12 }, tail: { shape: 'lunate', spread: .85 } });
  regionalLook('ca-ngu-soc', 'ca-bac-ma', 3.35, '#152e4b', '#9faebd', '#2e3253',
    { markings: { stripes: [.25,.34,.425].map((y, i) => ({
      ...stripe('#2c3447', y), width: [.025,.032,.029][i], alpha: [.64,.78,.67][i], wave: .027
    })) } });
  regionalLook('ca-nham', 'ca-bop', 5.6, '#3d373d', '#948985', '#5e5552',
    { body: { headRatio: .35, snoutSharpness: .12 }, markings: { patches: [{color: '#5e5552',x:.19,y:.86,rx:.16,ry:.12,softness:.12,alpha:.94}] } });
  regionalLook('ca-riu', 'ca-chim', 2.0, '#314052', '#c9edfa', '#6eedff',
    { body: { thickness: .23 }, markings: { spots: lamps('#6eedff', 12) } });
  regionalLook('ca-vay-quat', 'ca-den-long', 1.95, '#382650', '#79659d', '#daaddc',
    { fins: { lengthScale: 1.65 }, tail: { shape: 'rounded', spread: .77 } });
  regionalLook('ca-rong-den', 'luon-bien', 8.2, '#191c36', '#494562', '#c9a3ff',
    { markings: { spots: lamps('#c9a3ff', 19) } });
  regionalLook('ca-mu-do', 'ca-mu', 2.65, '#733826', '#e99751', '#f3744a',
    { eye: { sizeRatio: .095, irisInner: '#f3744a' }, markings: { spots: { ...lamps('#e99751', 40), zone: 'all-over', alpha: .5 } } });
  regionalLook('ca-duoi-chuot', 'ca-bop', 5.2, '#414051', '#968696', '#c0a9a1',
    { body: { profileCurve: [[0,0,0,0],[.1,.85,.8,.72],[.28,1,.9,.98],[.48,.65,.62,.72],[.76,.28,.24,.3],[1,.025,.025,.03]] }, tail: { lengthRatio: .055, spread: .12 } });
  regionalLook('ca-mat-ong', 'ca-noc', 2.8, '#205653', '#799d93', '#9dff8b',
    { body: { form: 'normal', translucency: .45, headRatio: .39 }, eye: { irisInner: '#9dff8b', sizeRatio: .13 }, tail: { shape: 'rounded' } });
  regionalLook('ca-dai-bac', 'luon-bien', 11, '#777689', '#d3d8df', '#f05558',
    { fins: { lengthScale: 1.55 }, markings: { lateralStripe: stripe('#d3d8df',.52) } });
  regionalLook('ca-mieng-tui', 'luon-bien', 6.4, '#211e32', '#635479', '#e897aa',
    { body: { form: 'normal', headRatio: .35, profileCurve: [[0,0,0,0],[.08,.46,.8,.65],[.22,.6,1.9,.85],[.38,.48,1,.63],[.65,.21,.29,.3],[1,.04,.04,.04]] }, tail: { lengthRatio:.05, spread:.1 } });
  regionalLook('ca-rang-nanh', 'ca-mu', 2.35, '#3c2b30', '#916b5e', '#e9cfa5',
    { body: { headRatio: .38, snoutSharpness: .21 }, eye: { sizeRatio: .046 }, markings: { gillSpot: {color:'#e9cfa5',x:.21,y:.35,radius:.055,alpha:.95} } });
  regionalLook('ca-den-sau', 'ca-nuc', 3.95, '#263858', '#7698c2', '#8affe6',
    { eye: { sizeRatio:.088 }, markings: { spots: lamps('#8affe6', 9), lateralStripe: stripe('#7698c2',.53) } });


  // Silhouettes and pigment landmarks for the small catch-card view.
  const shape = (form, aspect, thickness, headRatio, snoutSharpness, profileCurve) =>
    ({ form, aspect, thickness, headRatio, snoutSharpness, profileCurve: [[0, 0, 0, 0], ...profileCurve] });
  const tail = (shape, lengthRatio, spread, notchDepth) => ({ shape, lengthRatio, spread, notchDepth });
  const fork = (length = .25, spread = .73) => tail('forked-deep', length, spread, .72);
  const crescent = (length = .29, spread = .77) => tail('lunate', length, spread, .92);
  const matte = (strength, roughness) => ({ strength, roughness, wetness: .35 });
  function cardLook(id, body, parts) {
    const L = LOOKS[id];
    Object.assign(L, {
      body: { ...L.body, ...body },
      markings: parts.markings ?? L.markings,
      gradient: { ...L.gradient, ...parts.gradient },
      eye: { ...L.eye, ...parts.eye },
      fins: { ...L.fins, finlets: 0, ...parts.fins },
      tail: { ...L.tail, ...parts.tail },
      iridescence: { ...L.iridescence, ...parts.iridescence }
    });
  }
  const row = (color, count, size, alpha) => ({ color, count, size, alpha, zone: 'lateral-row' });
  const flank = (back, upper, side, belly) => ({ dorsal: back, upperFlank: upper, lateral: side, lowerFlank: belly, belly });
  const tunaCurve = [[.06,.37,.31,.41],[.19,.83,.71,.81],[.38,1,.94,1],[.60,.72,.69,.74],[.82,.29,.27,.29],[.95,.09,.09,.16],[1,.085,.085,.14]];
  cardLook('ca-ngu-vay-vang', shape('tuna', 3.15, .70, .24, .17, tunaCurve), {
    tail: crescent(.32), fins: { finlets: 7, lengthScale: 1.4, tipColor: '#edbd29', rayColor: '#fddd6a' },
    gradient: flank('#112941','#22466a','#6c98b0','#d9e7e8'), eye: { pos: [.10,.60], sizeRatio: .064 }
  });
  cardLook('ca-ngu-soc', shape('tuna', 3.32, .78, .25, .13, tunaCurve), {
    tail: crescent(.29), fins: { finlets: 6, lengthScale: .82 },
    gradient: flank('#192e43','#3d596e','#96a9b4','#d5e0df'), eye: { pos: [.11,.60], sizeRatio: .065 }
  });
  cardLook('ca-thu-ngang', shape('wahoo', 4.85, .79, .32, .12, [[.04,.31,.27,.48],[.12,.53,.48,.67],[.31,.93,.81,.92],[.48,1,.89,1],[.68,.65,.63,.71],[.84,.23,.24,.37],[.96,.13,.11,.18],[1,.10,.10,.14]]), {
    tail: { ...crescent(.25,.73), notchDepth: .48 }, fins: { finlets: 8 }, eye: { pos: [.16,.64], sizeRatio: .052 },
    gradient: flank('#19334b','#285f89','#9fc2cf','#dbe9e8')
  });
  cardLook('ca-heo-co', shape('mahi', 3.75, .70, .31, .05, [[.045,.69,.39,.52],[.13,1.25,.69,.93],[.30,1.33,.95,1],[.52,1.03,.87,.90],[.76,.54,.44,.50],[.94,.18,.15,.23],[1,.12,.12,.15]]), {
    tail: fork(.31,.81), eye: { pos: [.095,.59], sizeRatio: .062 },
    gradient: flank('#124753','#20776f','#93be62','#dae899'), fins: { baseColor: '#1e747a', tipColor: '#278b92', rayColor: '#72b4a3' }
  });
  cardLook('ca-chuon', shape('flying-fish', 4.6, .82, .22, .18, [[.09,.48,.36,.64],[.23,.77,.72,1],[.48,.86,.76,.93],[.69,.59,.56,.62],[.88,.27,.22,.37],[1,.13,.11,.20]]), {
    tail: fork(.25,.70), eye: { pos: [.105,.62], sizeRatio: .092 },
    fins: { baseColor: '#46638d', tipColor: '#92abc8', pectoralColor: '#445985', rayColor: '#a8c9dd' },
    gradient: flank('#223b64','#3b6088','#a3c2d4','#deedf0')
  });
  cardLook('ca-cam', shape('amberjack', 2.85, .62, .25, .20, [[.10,.51,.48,.50],[.30,1,.86,.96],[.50,1,.89,1],[.69,.64,.63,.74],[.88,.26,.24,.34],[1,.13,.12,.18]]), {
    tail: fork(.27), eye: { pos: [.113,.63], sizeRatio: .073 },
    gradient: flank('#414e58','#677684','#b1b3a5','#d9d5b7')
  });
  cardLook('ca-mat-to', shape('trevally', 2.65, .51, .29, .25, [[.07,.52,.47,.58],[.22,.97,.91,.86],[.41,1,.95,1],[.66,.64,.59,.77],[.87,.24,.22,.36],[1,.10,.10,.18]]), {
    tail: fork(.29,.84), eye: { pos: [.125,.64], sizeRatio: .106, irisInner:'#d8c497' },
    gradient: flank('#243e4f','#456878','#adc6c8','#d4dddb'),
    markings: { gillSpot: { color:'#1b2229',x:.276,y:.74,radius:.03,alpha:.94 } }
  });
  cardLook('ca-nham', shape('remora', 5.25, .94, .29, .1, [[.07,.30,.40,.76],[.23,.46,.76,1],[.44,.55,.73,.83],[.67,.46,.50,.63],[.85,.28,.23,.36],[1,.17,.15,.26]]), {
    tail: tail('emarginate', .19, .53, .45), eye: { pos: [.095,.58], sizeRatio: .062 },
    markings: { lateralStripe: { ...stripe('#282631', .46), width:.16, metallic:0 } },
    gradient: flank('#45434c','#57515a','#817a7d','#b3aaa1'), iridescence: matte(.23,.58)
  });
  cardLook('ca-riu', shape('hatchetfish', 2.16, .24, .27, .30, [[.09,.39,.48,.75],[.24,.56,1.36,.94],[.47,.49,1.62,1],[.62,.38,1.27,.82],[.76,.23,.18,.47],[.94,.13,.12,.26],[1,.10,.09,.21]]), {
    tail: fork(.17,.65), eye: { pos: [.14,.635], sizeRatio: .107, irisInner:'#82ccd1' },
    gradient: flank('#293748','#536f7d','#9ac8d4','#c4d4d6'), markings: {}, iridescence: matte(.38,.44)
  });
  cardLook('ca-vay-quat', shape('fanfin', 2.45, .67, .42, .18, [[.10,.66,.60,.72],[.29,1.24,1.05,1],[.49,.91,.82,.87],[.67,.54,.50,.65],[.86,.21,.20,.34],[1,.13,.13,.18]]), {
    tail: tail('rounded', .24, .89, .10), eye: { pos:[.115,.67], sizeRatio:.078 },
    fins: { baseColor:'#5a335e', tipColor:'#ae708f', rayColor:'#dcbbca' }, iridescence: matte(.25,.62)
  });
  cardLook('ca-rong-den', shape('dragonfish', 10.3, .73, .30, .2, [[.08,.80,.59,.78],[.22,1.10,.99,1.22],[.37,.85,.72,.92],[.62,.51,.46,.53],[.80,.29,.25,.31],[.97,.14,.13,.19],[1,.09,.09,.10]]), {
    tail: fork(.09,.68), eye: { pos:[.083,.65], sizeRatio:.050, irisInner:'#a89dab' },
    gradient: flank('#100f17','#22212a','#42424a','#55535c'), markings: {}, iridescence: matte(.22,.57)
  });
  cardLook('ca-mu-do', shape('roughy', 2.62, .64, .35, .22, [[.08,.51,.54,.57],[.24,1.1,.94,.90],[.40,1.32,1.02,1],[.63,.64,.61,.68],[.83,.28,.24,.36],[1,.13,.10,.19]]), {
    tail: fork(.26,.80), eye: { pos:[.14,.68], sizeRatio:.106, irisInner:'#dd9a56' },
    gradient: flank('#632520','#b34a28','#e98d52','#f3b888'), fins: { baseColor:'#a94330', tipColor:'#d65d3d' }, iridescence: matte(.31,.48)
  });
  cardLook('ca-duoi-chuot', shape('grenadier', 4.5, .96, .31, .16, [[.045,.60,.48,.60],[.13,1.12,.83,.94],[.23,1.22,.94,1],[.34,.91,.73,.80],[.49,.51,.48,.47],[.68,.26,.22,.23],[.88,.10,.09,.12],[1,.018,.018,.024]]), {
    eye: { pos:[.128,.69], sizeRatio:.124, irisInner:'#d4c7ab' },
    gradient: flank('#232738','#474655','#8b7c80','#b0a3a2'), iridescence: matte(.26,.73)
  });
  cardLook('ca-mat-ong', shape('barreleye', 4.08, 1.14, .36, .13, [[.045,.13,.29,.49],[.14,.18,.54,.91],[.25,.29,.70,1],[.36,.55,.81,1],[.49,.61,.72,.87],[.67,.43,.45,.61],[.84,.20,.20,.30],[1,.10,.09,.13]]), {
    tail: fork(.18,.67), eye: { sizeRatio:0 },
    fins: { baseColor:'#252c2b', tipColor:'#414a46', pectoralColor:'#333d39', rimColor:'#292a25', rayColor:'#4f5650', softMembrane:.92, lengthScale:.62 },
    gradient: flank('#110e14','#21191a','#302625','#51413a'), markings: {}, iridescence: { ...matte(.10,.85), wetness:.09 }
  });
  cardLook('ca-dai-bac', shape('oarfish', 10.8, .48, .16, .16, [[.048,.70,.54,.72],[.14,.95,.89,1],[.29,1,.91,.82],[.55,.74,.66,.59],[.80,.39,.32,.31],[1,.033,.025,.035]]), {
    eye: { pos:[.070,.62], sizeRatio:.050 }, fins: { baseColor:'#a8203c',tipColor:'#ff575c',rayColor:'#f8a294' },
    gradient: flank('#474959','#797c90','#b7bac6','#e3dfe2'), markings: {}
  });
  cardLook('ca-mieng-tui', shape('gulper', 7.1, .78, .35, .2, [[.08,.45,.62,.59],[.22,.65,1.74,1],[.40,.45,.85,.73],[.61,.28,.37,.42],[.84,.16,.18,.20],[1,.025,.030,.033]]), {
    eye: { pos:[.047,.66], sizeRatio:.041 },
    gradient: flank('#18151e','#312936','#554558','#786071'), iridescence: matte(.21,.65)
  });
  cardLook('ca-rang-nanh', shape('fangtooth', 2.21, .53, .43, .21, [[.05,.51,.38,.58],[.13,.85,.64,.90],[.23,1.12,.92,1],[.34,1.19,.98,1],[.48,1.13,.94,.82],[.61,.86,.68,.60],[.76,.50,.43,.37],[.89,.22,.23,.23],[1,.12,.12,.15]]), {
    tail: fork(.16,.54), eye: { pos:[.128,.71], sizeRatio:.057, irisInner:'#bc8c69' },
    fins: { baseColor:'#28212a', tipColor:'#50414a', pectoralColor:'#312630', rimColor:'#30232b', rayColor:'#59474f', softMembrane:.87, lengthScale:.75 },
    gradient: flank('#19161c','#2d2429','#46353b','#645052'), markings: {}, iridescence: { ...matte(.08,.96), wetness:.035 }
  });
  cardLook('ca-den-sau', shape('lanternfish', 3.6, .64, .34, .23, [[.08,.45,.47,.52],[.24,.91,.93,1],[.43,.92,.86,.89],[.62,.64,.55,.65],[.82,.26,.24,.36],[1,.12,.12,.20]]), {
    tail: fork(.23,.69), eye: { pos:[.116,.64], sizeRatio:.099, irisInner:'#baccc9' },
    gradient: flank('#18253e','#394568','#746e8c','#a694aa'), markings:{}, iridescence: matte(.32,.51)
  });
  cardLook('ca-moi', shape('sardine', 4.0, .51, .22, .30, [[.09,.46,.42,.40],[.25,.78,.83,.84],[.46,.91,1.04,1],[.65,.70,.86,.83],[.86,.30,.43,.51],[1,.14,.13,.16]]), {
    markings: { spots: row('#233e52', 9, .025, .87) },
    fins: { tipColor:'#a9bfc4' }, eye: { irisInner:'#9aadb3' }
  });
  cardLook('ca-trich', shape('herring', 3.22, .42, .24, .27, [[.09,.45,.41,.46],[.25,.92,.75,.85],[.46,1.07,.97,1],[.68,.76,.70,.76],[.88,.32,.30,.48],[1,.13,.13,.18]]), {
    gradient: flank('#2d4058','#4c6680','#adbecd','#e0e8eb'),
    fins: { baseColor:'#738da1', tipColor:'#8e9eae' }, markings:{}, tail: fork(.23,.70)
  });

  const softFinSpecies = [
    'ca-nuc', 'ca-com', 'ca-bac-ma', 'ca-moi', 'ca-doi', 'ca-trich', 'ca-chim',
    'ca-hong', 'ca-cam', 'ca-ngu-soc', 'ca-thu-ngang', 'ca-mat-to', 'ca-den-sau',
    'ca-duoi-chuot'
  ];
  for (const id of softFinSpecies) {
    const look = LOOKS[id], finish = look.iridescence;
    finish.strength *= .72;
    finish.wetness *= .50;
    finish.roughness = Math.max(.61, finish.roughness);
    look.scales = { ...look.scales, relief: look.scales.relief * .66 };
    look.fins.softMembrane = .88;
  }
  Object.assign(LOOKS['ca-doi'].gradient, flank('#202e36','#455963','#a6b6b9','#e9e9dd'));
  Object.assign(LOOKS['ca-hong'].gradient, flank('#642c36','#a74d4f','#c77d78','#efd2b5'));
  Object.assign(LOOKS['ca-rong-den'].fins, { baseColor:'#28252e', tipColor:'#4b4451', rimColor:'#211d27', rayColor:'#81767e' });
  Object.assign(LOOKS['ca-chuon'].fins, { pectoralColor:'#456b95', tipColor:'#9bbcd4', softMembrane:.72 });
  Object.assign(LOOKS['hac-ngu'].fins, { baseColor:'#641e25', tipColor:'#aa4839', rimColor:'#773039', softMembrane:.64 });
  Object.assign(LOOKS['hac-ngu'].iridescence, { strength:.48, wetness:.32, roughness:.51, tintPrimary:'#784449', tintSecondary:'#577786' });
  Object.assign(LOOKS['hac-ngu'].scales, { relief:.27, rimTint:'#703839' });
  LOOKS['hac-ngu'].fins.softMembrane = .88;
  LOOKS['hac-ngu'].markings.spots = null;
  Object.assign(LOOKS['ca-kiem-anh-kim'].gradient, flank('#19314c','#386481','#91adb9','#dce2df'));
  Object.assign(LOOKS['ca-kiem-anh-kim'].iridescence, { tintPrimary:'#80b8b6', tintSecondary:'#8a83af', strength:.37, roughness:.46 });
  Object.assign(LOOKS['ca-kiem-anh-kim'].fins, { baseColor:'#283d62', tipColor:'#67939e', rimColor:'#4b6681', softMembrane:.78 });
  LOOKS['luon-bien'].fins.softMembrane = .72;

  // Detail changes apply only to these existing models.
  LOOKS['ca-ngua'].eye.sizeRatio = 0;
  Object.assign(LOOKS['ca-duoi'].iridescence, matte(.12,.73));
  Object.assign(LOOKS['ca-duoi'].gradient, flank('#484139','#62584a','#8d7963','#b9a991'));
  LOOKS['ca-duoi'].markings.spots = null;
  Object.assign(LOOKS['cua-bien'].iridescence, matte(.14,.77), { wetness: .12 });
  Object.assign(LOOKS['bach-tuoc'].iridescence, matte(.18,.72));
  Object.assign(LOOKS['ca-den-long'].iridescence, matte(.22,.65));
  Object.assign(LOOKS['ca-mat-trang'].eye, { pos:[.16,.61], sizeRatio:.060, irisInner:'#a6c8ca' });

  Object.keys(LOOKS).forEach(function (id) {
    var L = LOOKS[id], G = L.gradient, I = L.iridescence, F = L.fins, E = L.eye;
    L.linear = {
      dorsal: hexToLinear(G.dorsal),
      upperFlank: hexToLinear(G.upperFlank),
      lateral: hexToLinear(G.lateral),
      lowerFlank: hexToLinear(G.lowerFlank),
      belly: hexToLinear(G.belly),
      iriPrimary: hexToLinear(I.tintPrimary),
      iriSecondary: hexToLinear(I.tintSecondary),
      finBase: hexToLinear(F.baseColor),
      finTip: hexToLinear(F.tipColor),
      finRim: hexToLinear(F.rimColor),
      finRay: hexToLinear(F.rayColor),
      eyeIrisInner: hexToLinear(E.irisInner),
      eyeIrisOuter: hexToLinear(E.irisOuter)
    };
  });

  function fishLookFor(id) {
    return LOOKS[id] || LOOKS['ca-nuc'];
  }

  CV.data.fishLook = LOOKS;
  CV.data.fishLookFor = fishLookFor;
})();
