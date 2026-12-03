// CHỦ FILE: Gemini-Neon. Lõi chỉ đọc.
//
// Mỗi hình là danh sách điểm 2D [x, y], chiều dài chuẩn hóa = 1, mũi hướng +x, tâm (0, 0):
//   outline       đường viền nhìn từ trên xuống, đi kín một vòng theo chiều kim đồng hồ (+y trước, -y sau).
//   innerOutline  (thuyền) lòng thuyền thu vào cho mặt nạ stencil/depth để nước biển không tràn vào lòng thuyền.
//   profile       nửa mặt cắt ngang [tỷ lệ bán kính 0..0.5, độ cao] để lõi xoay/dựng khối 3D.
//   buoyancy      (thuyền) 4 điểm nổi [x, y] theo hệ tọa độ thân thuyền để sóng đẩy thật.
//   fill          tên vai màu trong palette.js (cá vàng độc quyền 'gold').
(function () {
  // Tạo mảng đối xứng gương qua trục x từ nửa trên (+y) sang nửa dưới (-y) để đảm bảo khép kín, không lệch.
  function symmetricOutline(noseX, upperPts, tailCenterX) {
    var out = [[noseX, 0]];
    for (var i = 0; i < upperPts.length; i++) out.push([upperPts[i][0], upperPts[i][1]]);
    if (tailCenterX !== null && tailCenterX !== undefined) out.push([tailCenterX, 0]);
    for (var j = upperPts.length - 1; j >= 0; j--) out.push([upperPts[j][0], -upperPts[j][1]]);
    return out;
  }

  function scalePoly(pts, sx, sy) {
    var out = [];
    for (var i = 0; i < pts.length; i++) {
      out.push([+(pts[i][0] * sx).toFixed(4), +(pts[i][1] * sy).toFixed(4)]);
    }
    return out;
  }

  var thungOutline = [
    [0.5, 0], [0.483, 0.129], [0.433, 0.25], [0.354, 0.354],
    [0.25, 0.433], [0.129, 0.483], [0, 0.5], [-0.129, 0.483],
    [-0.25, 0.433], [-0.354, 0.354], [-0.433, 0.25], [-0.483, 0.129],
    [-0.5, 0], [-0.483, -0.129], [-0.433, -0.25], [-0.354, -0.354],
    [-0.25, -0.433], [-0.129, -0.483], [0, -0.5], [0.129, -0.483],
    [0.25, -0.433], [0.354, -0.354], [0.433, -0.25], [0.483, -0.129]
  ];

  // Ghe gỗ mũi nhọn miền Trung (cấp nâng cấp): mũi vút nhọn rẽ sóng, bụng thon đầm, lái hơi thu.
  var gheOutline = symmetricOutline(0.5, [
    [0.42, 0.048],
    [0.31, 0.108],
    [0.18, 0.158],
    [0.03, 0.186],
    [-0.12, 0.184],
    [-0.27, 0.162],
    [-0.40, 0.124],
    [-0.48, 0.076]
  ], -0.5);

  var gheShape = {
    kind: 'boat',
    fill: 'boatWood',
    rimFill: 'boatRim',
    outline: gheOutline,
    innerOutline: scalePoly(gheOutline, 0.88, 0.80),
    buoyancy: [[0.34, 0], [-0.34, 0], [0.02, 0.15], [0.02, -0.15]],
    lanternPos: [0.45, 0, 0.15],
    profile: [
      [0, -0.155],
      [0.12, -0.135],
      [0.28, -0.095],
      [0.40, -0.025],
      [0.47, 0.055],
      [0.50, 0.115]
    ]
  };

  CV.data.shapes = {
    // --- THUYỀN ---
    // 1. Thuyền thúng (cấp khởi đầu / khi tham quá bị trả về)
    'thuyen-thung': {
      kind: 'boat',
      fill: 'boat',
      rimFill: 'boatRim',
      outline: thungOutline,
      innerOutline: scalePoly(thungOutline, 0.89, 0.89),
      buoyancy: [[0.34, 0], [-0.34, 0], [0, 0.34], [0, -0.34]],
      lanternPos: [0.43, 0, 0.14],
      profile: [
        [0, -0.14],
        [0.16, -0.135],
        [0.3, -0.11],
        [0.4, -0.055],
        [0.46, 0.015],
        [0.49, 0.075],
        [0.5, 0.105]
      ]
    },

    // 2. Ghe gỗ mũi nhọn (cấp nâng cấp — khớp 'thuyen-go' trong wishes.js và tên 'ghe-mui-nhon')
    'thuyen-go': gheShape,
    'ghe-mui-nhon': gheShape,

    // --- ĐỘI HÌNH CÁ (khớp toàn bộ id trong src/data/fish.js + cá chim mở rộng) ---

    // 1. Cá cơm (common, 6–25g): mình mảnh như lá tre, vây nhỏ, lao nhanh theo đàn
    'ca-com': {
      kind: 'fish',
      fill: 'fishShadow',
      outline: symmetricOutline(0.5, [
        [0.41, 0.036],
        [0.26, 0.062],
        [0.10, 0.068],
        [0.02, 0.115],
        [-0.02, 0.062],
        [-0.18, 0.048],
        [-0.35, 0.022],
        [-0.50, 0.095]
      ], -0.43),
      profile: [[0, 0.055], [0.25, 0.042], [0.5, 0]]
    },

    // 2. Cá nục (common, 0.2–0.6kg): thân thoi tròn săn chắc, đuôi chẻ chữ V gọn
    'ca-nuc': {
      kind: 'fish',
      fill: 'fishShadow',
      outline: symmetricOutline(0.5, [
        [0.42, 0.055],
        [0.28, 0.10],
        [0.16, 0.11],
        [0.05, 0.185],
        [0.01, 0.105],
        [-0.12, 0.088],
        [-0.26, 0.052],
        [-0.36, 0.024],
        [-0.50, 0.135]
      ], -0.42),
      profile: [[0, 0.085], [0.25, 0.068], [0.5, 0]]
    },

    // 3. Cá bạc má (uncommon, 0.15–0.55kg): mình bầu dẹt hình thoi rộng hơn cá nục, mang nở, đuôi xòe sắc
    'ca-bac-ma': {
      kind: 'fish',
      fill: 'fishShadow',
      outline: symmetricOutline(0.5, [
        [0.41, 0.072],
        [0.28, 0.138],
        [0.14, 0.156],
        [0.03, 0.225],
        [-0.02, 0.142],
        [-0.16, 0.112],
        [-0.29, 0.058],
        [-0.37, 0.026],
        [-0.50, 0.168]
      ], -0.40),
      profile: [[0, 0.095], [0.25, 0.072], [0.5, 0]]
    },

    // 4. Cá thu (rare, 2–9kg): thân thuôn dài săn mồi, vây ngực lưỡi liềm, đuôi trăng khuyết rộng
    'ca-thu': {
      kind: 'fish',
      fill: 'fishShadow',
      outline: symmetricOutline(0.5, [
        [0.42, 0.048],
        [0.29, 0.092],
        [0.15, 0.106],
        [0.04, 0.215],
        [-0.02, 0.102],
        [-0.16, 0.086],
        [-0.29, 0.048],
        [-0.37, 0.020],
        [-0.50, 0.215]
      ], -0.40),
      profile: [[0, 0.082], [0.25, 0.065], [0.5, 0]]
    },

    // 5. Cá bớp (rare, 3–14kg): đầu bè khỏe, vai dày, cặp vây ngực lớn như cánh cá mập, đuôi bản rộng
    'ca-bop': {
      kind: 'fish',
      fill: 'fishShadow',
      outline: symmetricOutline(0.5, [
        [0.45, 0.092],
        [0.34, 0.158],
        [0.20, 0.176],
        [0.06, 0.285],
        [-0.03, 0.155],
        [-0.17, 0.125],
        [-0.31, 0.068],
        [-0.38, 0.052],
        [-0.50, 0.195]
      ], -0.44),
      profile: [[0, 0.125], [0.28, 0.098], [0.5, 0]]
    },

    // 6. Cá chim trắng (uncommon, 0.25–2kg): thân dẹt quả trám rộng đặc trưng, không lẫn với cá thoi
    'ca-chim': {
      kind: 'fish',
      fill: 'fishShadow',
      outline: symmetricOutline(0.5, [
        [0.42, 0.095],
        [0.26, 0.215],
        [0.08, 0.275],
        [-0.08, 0.245],
        [-0.24, 0.135],
        [-0.35, 0.038],
        [-0.50, 0.185]
      ], -0.40),
      profile: [[0, 0.065], [0.3, 0.045], [0.5, 0]]
    },

    // 7. Cá mòi (common, 0.04–0.22kg): bụng hơi bầu mảnh, lưng thon, đuôi chẻ sâu
    'ca-moi': {
      kind: 'fish',
      fill: 'fishShadow',
      outline: symmetricOutline(0.5, [
        [0.41, 0.048],
        [0.27, 0.096],
        [0.10, 0.118],
        [0.02, 0.165],
        [-0.04, 0.102],
        [-0.20, 0.068],
        [-0.35, 0.026],
        [-0.50, 0.132]
      ], -0.41),
      profile: [[0, 0.068], [0.25, 0.050], [0.5, 0]]
    },

    // 8. Cá đối (common, 0.15–1.6kg): đầu dẹt rộng, mình lẳn khỏe, đuôi bản vuông vức hơi khuyết
    'ca-doi': {
      kind: 'fish',
      fill: 'fishShadow',
      outline: symmetricOutline(0.5, [
        [0.44, 0.078],
        [0.30, 0.112],
        [0.14, 0.120],
        [0.04, 0.178],
        [-0.04, 0.110],
        [-0.18, 0.095],
        [-0.33, 0.052],
        [-0.50, 0.145]
      ], -0.45),
      profile: [[0, 0.098], [0.28, 0.078], [0.5, 0]]
    },

    // 9. Cá trích (common, 0.08–0.5kg): thân thuôn dẹt ánh bạc, vây lưng gọn giữa mình
    'ca-trich': {
      kind: 'fish',
      fill: 'fishShadow',
      outline: symmetricOutline(0.5, [
        [0.42, 0.046],
        [0.28, 0.092],
        [0.12, 0.108],
        [0.03, 0.168],
        [-0.03, 0.098],
        [-0.18, 0.074],
        [-0.35, 0.025],
        [-0.50, 0.142]
      ], -0.41),
      profile: [[0, 0.070], [0.25, 0.052], [0.5, 0]]
    },

    // 10. Cá phèn (uncommon, 0.08–0.65kg): trán dốc, hai vây lưng tách rõ, đuôi chẻ thanh thoát
    'ca-phen': {
      kind: 'fish',
      fill: 'fishShadow',
      outline: symmetricOutline(0.5, [
        [0.43, 0.068],
        [0.29, 0.118],
        [0.15, 0.124],
        [0.05, 0.192],
        [-0.02, 0.108],
        [-0.17, 0.086],
        [-0.34, 0.034],
        [-0.50, 0.148]
      ], -0.42),
      profile: [[0, 0.084], [0.26, 0.064], [0.5, 0]]
    },

    // 11. Cá mú (rare, 1–8kg): đầu lớn hàm rộng, mình dày vạm vỡ, đuôi quạt tròn khỏe khoắn
    'ca-mu': {
      kind: 'fish',
      fill: 'fishShadow',
      outline: symmetricOutline(0.5, [
        [0.44, 0.098],
        [0.31, 0.168],
        [0.16, 0.188],
        [0.04, 0.265],
        [-0.05, 0.172],
        [-0.20, 0.142],
        [-0.34, 0.078],
        [-0.48, 0.168]
      ], -0.50),
      profile: [[0, 0.128], [0.28, 0.102], [0.5, 0]]
    },

    // 12. Cá hồng (rare, 0.7–5kg): lưng cao cong vồng kiêu hãnh, cuống đuôi gọn khỏe
    'ca-hong': {
      kind: 'fish',
      fill: 'fishShadow',
      outline: symmetricOutline(0.5, [
        [0.42, 0.082],
        [0.28, 0.162],
        [0.12, 0.196],
        [0.02, 0.258],
        [-0.06, 0.168],
        [-0.20, 0.132],
        [-0.34, 0.062],
        [-0.49, 0.172]
      ], -0.44),
      profile: [[0, 0.105], [0.26, 0.080], [0.5, 0]]
    },

    // 13. Cá vàng (golden, 0.8–2.4kg): đầu tròn vương giả, vây lụa mềm, đuôi voan 3 thùy uyển chuyển — độc quyền màu 'gold'
    'ca-vang': {
      kind: 'fish',
      fill: 'gold',
      outline: symmetricOutline(0.5, [
        [0.45, 0.082],
        [0.34, 0.152],
        [0.19, 0.188],
        [0.06, 0.295],
        [-0.03, 0.162],
        [-0.15, 0.118],
        [-0.24, 0.068],
        [-0.46, 0.275],
        [-0.37, 0.105],
        [-0.50, 0.048]
      ], -0.45),
      profile: [[0, 0.115], [0.26, 0.088], [0.5, 0]]
    },

    // 14. Cá nóc: thân tròn bầu căng phồng, vây nhỏ, đuôi quạt gọn
    'ca-noc': {
      kind: 'fish', fill: 'fishShadow',
      outline: symmetricOutline(0.46, [[0.38, 0.16], [0.22, 0.28], [0.02, 0.32], [-0.18, 0.25], [-0.34, 0.10], [-0.48, 0.12]], -0.46),
      profile: [[0, 0.24], [0.25, 0.20], [0.5, 0]]
    },
    // 15. Cá đuối: đôi cánh hình thoi rộng dẹt + đuôi roi dài mảnh
    'ca-duoi': {
      kind: 'fish', fill: 'fishShadow',
      outline: symmetricOutline(0.48, [[0.36, 0.16], [0.14, 0.44], [-0.04, 0.48], [-0.18, 0.26], [-0.26, 0.05], [-0.50, 0.02]], -0.50),
      profile: [[0, 0.045], [0.28, 0.032], [0.5, 0]]
    },
    // 16. Cá cờ mũi kiếm: mũi kiếm dài nhọn, mình thuôn khỏe, đuôi trăng khuyết lớn
    'ca-co': {
      kind: 'fish', fill: 'fishShadow',
      outline: symmetricOutline(0.50, [[0.30, 0.018], [0.20, 0.072], [0.06, 0.102], [-0.04, 0.195], [-0.10, 0.088], [-0.32, 0.028], [-0.50, 0.215]], -0.40),
      profile: [[0, 0.082], [0.25, 0.062], [0.5, 0]]
    },
    // 17. Cá ngựa: dáng gọn đầu mõm ống, bụng cong tròn, đuôi cuộn thuôn
    'ca-ngua': {
      kind: 'fish', fill: 'fishShadow',
      outline: symmetricOutline(0.48, [[0.34, 0.032], [0.24, 0.11], [0.06, 0.145], [-0.12, 0.105], [-0.30, 0.052], [-0.46, 0.035]], -0.48),
      profile: [[0, 0.088], [0.25, 0.070], [0.5, 0]]
    },
    // 18. Cá bướm sọc: thân đĩa tròn dẹt cao nổi bật
    'ca-buom': {
      kind: 'fish', fill: 'fishShadow',
      outline: symmetricOutline(0.48, [[0.36, 0.095], [0.18, 0.285], [-0.04, 0.315], [-0.24, 0.215], [-0.36, 0.048], [-0.48, 0.155]], -0.45),
      profile: [[0, 0.052], [0.28, 0.036], [0.5, 0]]
    },
    // 19. Mực ống: mũi nhọn cánh tam giác sau + chùm xúc tu dài
    'muc-ong': {
      kind: 'fish', fill: 'fishShadow',
      outline: symmetricOutline(0.50, [[0.34, 0.185], [0.18, 0.098], [-0.08, 0.105], [-0.22, 0.082], [-0.36, 0.135], [-0.50, 0.085]], -0.46),
      profile: [[0, 0.086], [0.26, 0.068], [0.5, 0]]
    },
    // 20. Bạch tuộc: đầu tròn phồng + chùm 8 xúc tu xòe rộng
    'bach-tuoc': {
      kind: 'fish', fill: 'fishShadow',
      outline: symmetricOutline(0.46, [[0.34, 0.18], [0.16, 0.21], [0.02, 0.13], [-0.18, 0.26], [-0.36, 0.24], [-0.48, 0.14]], -0.44),
      profile: [[0, 0.155], [0.26, 0.115], [0.5, 0]]
    },
    // 21. Cá đèn lồng: thân cầu đầu lớn, đuôi ngắn, cần đèn ló trước trán
    'ca-den-long': {
      kind: 'fish', fill: 'fishShadow',
      outline: symmetricOutline(0.50, [[0.36, 0.08], [0.24, 0.235], [0.04, 0.275], [-0.16, 0.215], [-0.32, 0.085], [-0.48, 0.165]], -0.44),
      profile: [[0, 0.195], [0.25, 0.155], [0.5, 0]]
    }
  };
  // Half-widths from snout to tail, in units of body length.
  function shadow(id, widths, notch) {
    const stations = [.42, .24, .02, -.21, -.35, -.5];
    CV.data.shapes[id] = {
      kind: 'fish', fill: 'fishShadow',
      outline: symmetricOutline(.5, stations.map((x, i) => [x, widths[i]]), notch),
      profile: [[0, widths[1]], [.25, widths[1] * .75], [.5, 0]]
    };
  }
  shadow('ca-ngu-vay-vang', [0.045, 0.112, 0.13, 0.069, 0.022, 0.16], -0.4);
  shadow('ca-heo-co', [0.1, 0.14, 0.122, 0.09, 0.024, 0.12], -0.41);
  shadow('ca-chuon', [0.035, 0.065, 0.16, 0.25, 0.018, 0.105], -0.42);
  shadow('ca-thu-ngang', [0.022, 0.072, 0.083, 0.052, 0.016, 0.102], -0.44);
  shadow('ca-cam', [0.052, 0.136, 0.145, 0.088, 0.03, 0.154], -0.4);
  shadow('ca-mat-to', [0.093, 0.18, 0.15, 0.075, 0.024, 0.17], -0.39);
  shadow('ca-ngu-soc', [0.065, 0.134, 0.14, 0.075, 0.022, 0.145], -0.42);
  shadow('ca-nham', [0.065, 0.077, 0.082, 0.056, 0.044, 0.059], -0.49);
  shadow('ca-riu', [0.08, 0.15, 0.16, 0.09, 0.027, 0.072], -0.42);
  shadow('ca-vay-quat', [0.12, 0.25, 0.27, 0.28, 0.043, 0.12], -0.48);
  shadow('ca-rong-den', [0.027, 0.054, 0.049, 0.037, 0.022, 0.021], -0.49);
  shadow('ca-mu-do', [0.11, 0.19, 0.184, 0.112, 0.047, 0.108], -0.47);
  shadow('ca-duoi-chuot', [0.11, 0.125, 0.098, 0.067, 0.027, 0.008], -0.5);
  shadow('ca-mat-ong', [0.094, 0.151, 0.134, 0.076, 0.037, 0.095], -0.48);
  shadow('ca-dai-bac', [0.044, 0.055, 0.053, 0.046, 0.027, 0.013], -0.49);
  shadow('ca-mieng-tui', [0.13, 0.133, 0.072, 0.041, 0.018, 0.009], -0.5);
  shadow('ca-rang-nanh', [0.104, 0.178, 0.185, 0.085, 0.037, 0.104], -0.46);
  shadow('ca-den-sau', [0.046, 0.102, 0.104, 0.066, 0.025, 0.095], -0.43);
})();
