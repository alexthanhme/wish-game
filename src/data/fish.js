// CHỦ FILE: GPT-Sol. Lõi chỉ đọc, không sửa.
//
// Mỗi loài:
//   id        chuỗi không dấu, duy nhất
//   name      tên hiển thị
//   rarity    'common' | 'uncommon' | 'rare' | 'golden'
//   weightKg  [nhỏ nhất, lớn nhất]
//   lengthCm  [nhỏ nhất, lớn nhất] ước tính từ weightKg theo từng loài
//   strength  hệ số nhân lực kéo của cả loài (1 = chuẩn)
//   stamina   số giây tích lũy khi dây căng trong vùng an toàn
//   patterns  danh sách nhịp giãy; mỗi lần cá cắn, lõi chọn ngẫu nhiên một nhịp
//
// Mỗi nhịp là chuỗi đoạn, chạy hết thì lặp lại từ đầu:
//   ms      thời lượng đoạn (mili giây)
//   pull    lực cá kéo trong đoạn, 0..1 (0 = cá nghỉ, 1 = giật mạnh nhất)
//   tell    dấu báo trước đoạn này: 'bob' (phao nghiêng) | 'line' (dây rung) | null
//   tellMs  báo trước bao nhiêu mili giây (bỏ qua nếu tell = null)
//
// Quy ước: đoạn nào pull >= 0.7 thì bắt buộc có tell, để người chơi kịp nhả tay.
// Bản thử dùng hai nhịp: hai cú quẫy ngắn và một cú kéo dài.
CV.data.fish = [
  {
    id: 'ca-nuc',
    name: 'Cá nục',
    rarity: 'common',
    weightKg: [0.2, 0.6],
    strength: 1.0,
    stamina: 5,
    patterns: [
      {
        id: 'giat-ngan',
        segments: [
          { ms: 1150, pull: 0.25, tell: null },
          { ms: 320, pull: 0.88, tell: 'bob', tellMs: 500 },
          { ms: 1050, pull: 0.2, tell: null },
          { ms: 350, pull: 0.91, tell: 'bob', tellMs: 500 }
        ]
      },
      {
        id: 'keo-dai',
        segments: [
          { ms: 1250, pull: 0.25, tell: null },
          { ms: 980, pull: 0.78, tell: 'line', tellMs: 700 },
          { ms: 1500, pull: 0.2, tell: null }
        ]
      }
    ]
  }
];

// Mỗi dòng mô tả một nhịp riêng, với thời gian nghỉ trước từng cú kéo.
(function () {
  function rest(ms, pull) { return { ms: ms, pull: pull, tell: null }; }
  function strike(ms, pull, tell, tellMs) { return { ms: ms, pull: pull, tell: tell, tellMs: tellMs }; }
  function species(id, name, rarity, weightKg, strength, stamina, rhythm, segments) {
    return { id, name, rarity, weightKg, strength, stamina, patterns: [{ id: rhythm, segments }] };
  }
  CV.data.fish.push(
    species('ca-com', 'Cá cơm', 'common', [0.006, 0.025], 0.85, 4, 'rung-lien-hoi',
      [rest(850, 0.32), strike(220, 0.76, 'bob', 300), rest(550, 0.34), strike(180, 0.8, 'bob', 300)]),
    species('ca-bac-ma', 'Cá bạc má', 'uncommon', [0.15, 0.55], 1, 6, 'doi-huong',
      [rest(1100, 0.28), strike(420, 0.85, 'line', 450), rest(800, 0.35), strike(620, 0.79, 'bob', 400)]),
    species('ca-thu', 'Cá thu', 'rare', [2, 9], 1.12, 7, 'lao-xa',
      [rest(1600, 0.24), strike(1200, 0.87, 'line', 650), rest(850, 0.4)]),
    species('ca-bop', 'Cá bớp', 'rare', [3, 14], 1.16, 8, 'lan-sau',
      [rest(1500, 0.3), strike(750, 0.95, 'bob', 550), rest(950, 0.36), strike(950, 0.84, 'line', 500)]),
    species('ca-vang', 'Cá vàng', 'golden', [0.8, 2.4], 1.22, 10, 'ba-dot-song',
      [rest(1500, 0.3), strike(400, 0.91, 'bob', 450), rest(800, 0.34), strike(500, 0.94, 'line', 400),
       rest(1200, 0.28), strike(1000, 0.98, 'line', 600)])
  );
})();

// Hệ số FishBase (Bayesian length-weight): W gram = a × L(cm)^b.
// Giá theo độ hiếm, làm tròn từ 2 xu chia xác suất gặp (một cơ hội quầng/lượt).
(function () {
  function profile(scientificName, a, b, sellPrice, description) {
    return { scientificName, a, b, sellPrice, description };
  }
  const profiles = {
    'ca-nuc': profile('Decapterus macarellus', 0.01202, 2.99, 6,
      'Lưng xanh vừa ló khỏi mạn thúng đã gợi nồi cá nục kho tiêu ở nhà.'),
    'ca-com': profile('Stolephorus indicus', 0.00468, 3.15, 6,
      'Một vệt bạc mảnh bằng ngón tay, cùng đàn cá theo ghe về bến mắm.'),
    'ca-bac-ma': profile('Rastrelliger kanagurta', 0.00871, 3.07, 10,
      'Bên mạn thúng, đôi má bạc lóe lên như nắng sớm ngoài cửa biển.'),
    'ca-thu': profile('Scomberomorus commerson', 0.00661, 3.01, 29,
      'Vằn xanh vừa lướt qua con sóng thì sợi dây câu đã rít sát vành thúng.'),
    'ca-bop': profile('Rachycentron canadum', 0.00490, 3.11, 29,
      'Từ bóng bè ngoài vịnh, con bớp ghì một hơi làm chúi cả đầu cần.'),
    'ca-vang': profile('Carassius auratus', 0.01148, 3.04, 60,
      'Dân vạn chài kể rằng đêm nào vảy vàng sáng dưới trăng, biển sẽ nghe một lời ước.')
  };
  for (const fish of CV.data.fish) {
    const { scientificName, a, b, sellPrice, description } = profiles[fish.id];
    Object.assign(fish, { scientificName, sellPrice, description,
      lengthAtKg: kg => Math.round(10 * Math.pow(kg * 1000 / a, 1 / b)) / 10 });
    fish.lengthCm = fish.weightKg.map(fish.lengthAtKg);
  }
})();

// Chiều dài ước lượng phục vụ trò chơi, nội suy theo căn bậc ba khối lượng.
for (const [id, name, rarity, min, max, short, long, description, scientificName, retired] of [
  ["ca-moi","Cá mòi","common",0.04,0.22,12,23,"Một dải bạc lấp lánh theo đàn sát mặt nước.","Sardinella gibbosa",true],
  ["ca-doi","Cá đối","common",0.15,1.6,20,46,"Chiếc đuôi khỏe quẫy tung nước lợ ngoài cửa vịnh.","Mugil cephalus"],
  ["ca-trich","Cá trích","common",0.08,0.5,16,33,"Vảy xanh bạc rơi lấp lánh trong lòng thúng.","Clupea pallasii",true],
  ["ca-chim","Cá chim trắng","uncommon",0.25,2,17,39,"Thân cá dẹt như chiếc lá bạc giữa làn sóng.","Pampus argenteus"],
  ["ca-phen","Cá phèn","uncommon",0.08,0.65,14,30,"Đôi râu dưới cằm lần tìm mồi dưới đáy cát.","Upeneus moluccensis"],
  ["ca-mu","Cá mú","rare",1,8,34,72,"Những đốm cam nổi bật khi cá rời hốc đá.","Epinephelus coioides"],
  ["ca-hong","Cá hồng","rare",0.7,5,30,64,"Ánh hồng trên vảy vẫn rực khi mặt trời xuống thấp.","Lutjanus erythropterus"]
]) {
  const base = CV.data.fish.find(f => f.rarity === rarity);
  const lengthAtKg = kg => Math.round(10 * (short + (long - short) *
    (Math.cbrt(kg) - Math.cbrt(min)) / (Math.cbrt(max) - Math.cbrt(min)))) / 10;
  CV.data.fish.push({ ...base, id, name, scientificName, description, weightKg: [min, max],
    lengthCm: [short, long], lengthAtKg, ...(retired ? { retired: true } : {}) });
}

// 8 loài mới (Neon): 5 loài ban ngày dáng độc đáo + 3 loài biển đêm (chỉ cắn khi trời tối, giá cao đáng tiền)
(function () {
  function r(ms, pull) { return { ms, pull, tell: null }; }
  function s(ms, pull, tell, tellMs) { return { ms, pull, tell, tellMs }; }
  const extra = [
    {
      id: 'ca-noc', name: 'Cá nóc', scientificName: 'Takifugu rubripes',
      rarity: 'uncommon', weightKg: [0.25, 1.4], lengthCm: [15, 32],
      strength: 0.98, stamina: 5.5, sellPrice: 14, biteTime: 'day',
      description: 'Hễ nhấc khỏi nước là phồng tròn căng như quả bóng gai đầy cá tính.',
      patterns: [{ id: 'phong-tron', segments: [r(1100, 0.26), s(380, 0.82, 'bob', 420), r(900, 0.30), s(420, 0.78, 'line', 400)] }]
    },
    {
      id: 'ca-duoi', name: 'Cá đuối', scientificName: 'Neotrygon orientalis',
      rarity: 'rare', weightKg: [1.8, 11.0], lengthCm: [36, 88],
      strength: 1.14, stamina: 7.5, sellPrice: 34, biteTime: 'day',
      description: 'Đôi cánh dẹt lượn êm như diều biển, kéo theo chiếc đuôi roi chấm xanh ngọc.',
      patterns: [{ id: 'luon-day', segments: [r(1550, 0.28), s(1050, 0.86, 'line', 620), r(950, 0.34), s(580, 0.88, 'bob', 480)] }]
    },
    {
      id: 'ca-co', name: 'Cá cờ mũi kiếm', scientificName: 'Istiophorus platypterus',
      rarity: 'rare', weightKg: [6.0, 28.0], lengthCm: [75, 155],
      strength: 1.18, stamina: 8.5, sellPrice: 46, biteTime: 'day',
      description: 'Mũi kiếm sắc lẹm và vây lưng xanh biếc dựng cao như cánh buồm lướt sóng.',
      patterns: [{ id: 'xe-song', segments: [r(1500, 0.25), s(900, 0.94, 'line', 600), r(900, 0.32), s(650, 0.90, 'bob', 520)] }]
    },
    {
      id: 'ca-ngua', name: 'Cá ngựa', scientificName: 'Hippocampus kuda',
      rarity: 'uncommon', weightKg: [0.015, 0.08], lengthCm: [9, 20],
      strength: 0.92, stamina: 4.5, sellPrice: 18, biteTime: 'day',
      description: 'Thân cong chữ S cùng đuôi cuộn tròn, lững lờ trôi theo cành rong biển.',
      patterns: [{ id: 'nhap-nho', segments: [r(1050, 0.24), s(300, 0.76, 'bob', 380), r(850, 0.28), s(320, 0.78, 'bob', 380)] }]
    },
    {
      id: 'ca-buom', name: 'Cá bướm sọc', scientificName: 'Chaetodon auriga',
      rarity: 'common', weightKg: [0.06, 0.32], lengthCm: [11, 22],
      strength: 0.94, stamina: 4.5, sellPrice: 8, biteTime: 'day',
      description: 'Thân dẹt vàng rực khoác sọc đen trắng nổi bật như cánh bướm rạn san hô.',
      patterns: [{ id: 'vo-canh', segments: [r(1000, 0.28), s(280, 0.79, 'bob', 380), r(800, 0.26), s(310, 0.81, 'bob', 380)] }]
    },
    // Ban đêm (3 loài — chỉ cắn khi trời tối, giá cao)
    {
      id: 'muc-ong', name: 'Mực ống', scientificName: 'Uroteuthis duvaucelii',
      rarity: 'uncommon', weightKg: [0.20, 1.2], lengthCm: [18, 42],
      strength: 1.02, stamina: 6.0, sellPrice: 24, biteTime: 'night', nightOnly: true,
      description: 'Thân ống hồng trong mờ ánh tím, phụt nước lao vút về phía ánh đèn đêm.',
      patterns: [{ id: 'phut-nuoc', segments: [r(1150, 0.26), s(450, 0.86, 'line', 460), r(850, 0.32), s(380, 0.82, 'bob', 420)] }]
    },
    {
      id: 'bach-tuoc', name: 'Bạch tuộc', scientificName: 'Octopus cyanea',
      rarity: 'rare', weightKg: [0.80, 4.8], lengthCm: [28, 68],
      strength: 1.15, stamina: 8.0, sellPrice: 52, biteTime: 'night', nightOnly: true,
      description: 'Tám xúc tu uốn lượn ghì chắc tay câu, chỉ rời hang đá khi màn đêm buông.',
      patterns: [{ id: 'bam-chat', segments: [r(1500, 0.32), s(820, 0.92, 'bob', 540), r(980, 0.36), s(860, 0.85, 'line', 520)] }]
    },
    {
      id: 'ca-den-long', name: 'Cá đèn lồng', scientificName: 'Himantolophus groenlandicus',
      rarity: 'rare', weightKg: [1.2, 7.5], lengthCm: [26, 62],
      strength: 1.18, stamina: 8.5, sellPrice: 64, biteTime: 'night', nightOnly: true,
      description: 'Sinh vật biển sâu treo ngọn đèn xanh lân tinh lơ lửng trước hàm răng nhọn.',
      patterns: [{ id: 'den-bien-sau', segments: [r(1600, 0.28), s(780, 0.94, 'bob', 560), r(950, 0.34), s(920, 0.88, 'line', 540)] }]
    },
    {
      id: 'hac-ngu', name: 'Hắc Ngư', scientificName: 'Umbra abyssalis',
      rarity: 'golden', weightKg: [38, 120], lengthCm: [210, 340],
      strength: 1.32, stamina: 11.5, sellPrice: 500, blackSeaOnly: true,
      description: 'Quái ngư biển đen dài quá hai mét, vảy than ánh lửa ngọc cùng hào quang u tối chỉ hiện khi biển nổi giận.',
      patterns: [{ id: 'bi-an-bien-den', segments: [r(1400, 0.32), s(650, 0.95, 'bob', 520), r(900, 0.38), s(980, 0.96, 'line', 580)] }]
    },
    {
      id: 'cua-bien', name: 'Cua biển', scientificName: 'Scylla serrata',
      rarity: 'uncommon', weightKg: [0.45, 1.8], lengthCm: [14, 24],
      strength: 1.06, stamina: 6.5, sellPrice: 28, retired: true,
      description: 'Mai xanh rêu có hàng răng cưa hai bên, đôi càng lệch chắc khỏe và cặp chân bơi dẹt.',
      patterns: [{ id: 'kep-cang', segments: [r(1100, 0.28), s(420, 0.84, 'bob', 440), r(900, 0.30), s(460, 0.80, 'line', 420)] }]
    },
    {
      id: 'luon-bien', name: 'Lươn biển', scientificName: 'Conger cinereus',
      rarity: 'rare', weightKg: [1.2, 6.5], lengthCm: [68, 138],
      strength: 1.14, stamina: 7.5, sellPrice: 38,
      description: 'Thân trụ dài uốn lượn mềm dẻo, vây lưng và vây hậu môn chạy liền một dải tới tận chóp đuôi.',
      patterns: [{ id: 'uon-song', segments: [r(1350, 0.26), s(680, 0.88, 'line', 500), r(920, 0.32), s(540, 0.85, 'bob', 460)] }]
    },
    {
      id: 'ca-kiem-anh-kim', name: 'Cá Kiếm Ánh Kim', scientificName: 'Xiphias gladius',
      rarity: 'golden', weightKg: [60, 250], lengthCm: [165, 310],
      strength: 1.28, stamina: 10.5, sellPrice: 400,
      description: 'Thanh kiếm dẹt dài bằng một phần ba thân mình, vây lưng lưỡi liềm dựng sắc và lớp vảy ánh kim xanh tím rực sáng giữa khơi xa.',
      patterns: [{ id: 'luoi-kiem-khơi-xa', segments: [r(1450, 0.30), s(680, 0.94, 'line', 520), r(950, 0.36), s(880, 0.95, 'bob', 560)] }]
    },
    {
      id: 'ca-mat-trang', name: 'Cá mặt trăng', scientificName: 'Mola mola',
      rarity: 'rare', weightKg: [50, 250], lengthCm: [95, 220],
      strength: 1.20, stamina: 9.0, sellPrice: 48,
      description: 'Thân tròn dẹt như chiếc đĩa khổng lồ với đôi vây dựng cao đối xứng, trôi chậm giữa đại dương.',
      patterns: [{ id: 'chao-nang', segments: [r(1750, 0.34), s(1100, 0.88, 'line', 680), r(1100, 0.36), s(820, 0.86, 'bob', 540)] }]
    },
    {
      id: 'ca-ngu-vay-vang', name: 'Cá ngừ vây vàng', scientificName: 'Thunnus albacares', zone: 1, rarity: 'rare',
      weightKg: [2,40], lengthCm: [50,145], strength: 1.08, stamina: 7, sellPrice: 75,
      description: 'Đôi vây vàng cong như lưỡi liềm rạch nước ngay sau ghe.',
      patterns: [{ id: 'ca-ngu-vay-vang-quay', segments: [r(1600, 0.24), s(1000, 0.87, 'line', 650), r(1050, 0.28)] }]
    },
    {
      id: 'ca-heo-co', name: 'Cá nục heo cờ', scientificName: 'Coryphaena hippurus', zone: 1, rarity: 'rare',
      weightKg: [1,18], lengthCm: [45,125], strength: 1.10, stamina: 7.5, sellPrice: 70,
      description: 'Trán cao ló khỏi sóng, lưng xanh chớp vàng mỗi lần trở mình.',
      patterns: [{ id: 'ca-heo-co-quay', segments: [r(1200, 0.28), s(423, 0.89, 'line', 550), r(950, 0.30), s(580, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-chuon', name: 'Cá chuồn cánh dài', scientificName: 'Exocoetus volitans', zone: 1, rarity: 'rare',
      weightKg: [0.08,0.9], lengthCm: [18,43], strength: 1.12, stamina: 8, sellPrice: 55,
      description: 'Hai vây ngực xòe dài đưa con cá bạc lướt qua ngọn sóng.',
      patterns: [{ id: 'ca-chuon-quay', segments: [r(1300, 0.28), s(496, 0.89, 'bob', 550), r(950, 0.30), s(680, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-thu-ngang', name: 'Cá thu ngàng', scientificName: 'Acanthocybium solandri', zone: 1, rarity: 'rare',
      weightKg: [2,25], lengthCm: [60,150], strength: 1.14, stamina: 8.5, sellPrice: 72,
      description: 'Những vạch lam lướt qua nhanh đến nỗi ông Tư tưởng nước vừa nứt đôi.',
      patterns: [{ id: 'ca-thu-ngang-quay', segments: [r(1400, 0.28), s(569, 0.89, 'line', 550), r(950, 0.30), s(780, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-cam', name: 'Cá cam sọc', scientificName: 'Seriola dumerili', zone: 1, rarity: 'rare',
      weightKg: [1,20], lengthCm: [40,110], strength: 1.16, stamina: 9, sellPrice: 68,
      description: 'Một vệt hổ phách chạy dọc sườn con cá đang ghì dây sát mạn.',
      patterns: [{ id: 'ca-cam-quay', segments: [r(1500, 0.28), s(642, 0.89, 'bob', 550), r(950, 0.30), s(480, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-mat-to', name: 'Cá tráo mắt to', scientificName: 'Caranx sexfasciatus', zone: 1, rarity: 'rare',
      weightKg: [0.4,9], lengthCm: [25,85], strength: 1.18, stamina: 7, sellPrice: 58,
      description: 'Con mắt tròn ánh bạc dõi theo chiếc phao giữa đàn cá đang xoay vòng.',
      patterns: [{ id: 'ca-mat-to-quay', segments: [r(1600, 0.24), s(1000, 0.87, 'line', 650), r(1050, 0.28)] }]
    },
    {
      id: 'ca-ngu-soc', name: 'Cá ngừ vằn', scientificName: 'Katsuwonus pelamis', zone: 1, rarity: 'rare',
      weightKg: [0.8,8], lengthCm: [32,75], strength: 1.20, stamina: 7.5, sellPrice: 62,
      description: 'Những sọc mực chạy dài dưới bụng bạc khi con cá ngừ nghiêng mình.',
      patterns: [{ id: 'ca-ngu-soc-quay', segments: [r(1200, 0.28), s(788, 0.89, 'bob', 550), r(950, 0.30), s(680, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-nham', name: 'Cá ép đĩa', scientificName: 'Remora remora', zone: 1, rarity: 'rare',
      weightKg: [0.2,2], lengthCm: [24,64], strength: 1.08, stamina: 8, sellPrice: 55,
      description: 'Chiếc đĩa dẹt trên đầu chú cá đi nhờ trông như đế dép tí hon.',
      patterns: [{ id: 'ca-nham-quay', segments: [r(1300, 0.28), s(861, 0.89, 'line', 550), r(950, 0.30), s(780, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-riu', name: 'Cá rìu bạc', scientificName: 'Argyropelecus aculeatus', zone: 2, rarity: 'rare',
      weightKg: [0.003,0.03], lengthCm: [3,8], strength: 1.10, stamina: 8.5, sellPrice: 80,
      description: 'Bụng dẹp như lưỡi rìu mang một hàng đèn xanh bé xíu.',
      patterns: [{ id: 'ca-riu-quay', segments: [r(1400, 0.28), s(934, 0.89, 'bob', 550), r(950, 0.30), s(480, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-vay-quat', name: 'Cá vây quạt', scientificName: 'Caulophryne jordani', zone: 2, rarity: 'rare',
      weightKg: [0.02,0.4], lengthCm: [7,20], strength: 1.12, stamina: 9, sellPrice: 105,
      description: 'Những tia vây dài đung đưa như nan quạt quanh thân tròn.',
      patterns: [{ id: 'ca-vay-quat-quay', segments: [r(1500, 0.28), s(367, 0.89, 'line', 550), r(950, 0.30), s(580, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-rong-den', name: 'Cá rồng đen', scientificName: 'Idiacanthus antrostomus', zone: 2, rarity: 'rare',
      weightKg: [0.01,0.3], lengthCm: [12,55], strength: 1.14, stamina: 7, sellPrice: 90,
      description: 'Hai hàng chấm sáng đánh dấu đường đi của thân cá mảnh như dải lụa.',
      patterns: [{ id: 'ca-rong-den-quay', segments: [r(1600, 0.24), s(1000, 0.87, 'line', 650), r(1050, 0.28)] }]
    },
    {
      id: 'ca-mu-do', name: 'Cá tráp cam biển sâu', scientificName: 'Hoplostethus atlanticus', zone: 2, rarity: 'rare',
      weightKg: [0.5,5], lengthCm: [24,55], strength: 1.16, stamina: 7.5, sellPrice: 110,
      description: 'Chiếc đầu sần màu gạch nhô ra khỏi bóng nước trước đôi vây cam.',
      patterns: [{ id: 'ca-mu-do-quay', segments: [r(1200, 0.28), s(513, 0.89, 'line', 550), r(950, 0.30), s(780, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-duoi-chuot', name: 'Cá đuôi chuột', scientificName: 'Coryphaenoides rupestris', zone: 2, rarity: 'rare',
      weightKg: [0.3,3], lengthCm: [35,95], strength: 1.18, stamina: 8, sellPrice: 95,
      description: 'Đầu tròn lắc nhẹ rồi chiếc đuôi nhọn ngoắt mất trong tối.',
      patterns: [{ id: 'ca-duoi-chuot-quay', segments: [r(1300, 0.28), s(586, 0.89, 'bob', 550), r(950, 0.30), s(480, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-mat-ong', name: 'Cá mắt ống', scientificName: 'Macropinna microstoma', zone: 2, rarity: 'rare',
      weightKg: [0.015,0.15], lengthCm: [7,15], strength: 1.20, stamina: 8.5, sellPrice: 115,
      description: 'Hai mắt xanh hướng lên qua vòm đầu trong veo.',
      patterns: [{ id: 'ca-mat-ong-quay', segments: [r(1400, 0.28), s(659, 0.89, 'line', 550), r(950, 0.30), s(580, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-dai-bac', name: 'Cá mái chèo', scientificName: 'Regalecus glesne', zone: 2, rarity: 'rare',
      weightKg: [2,40], lengthCm: [110,370], strength: 1.08, stamina: 9, sellPrice: 120,
      description: 'Một chiếc mào đỏ lướt theo dải thân bạc dài hơn cả mái chèo.',
      patterns: [{ id: 'ca-dai-bac-quay', segments: [r(1500, 0.28), s(732, 0.89, 'bob', 550), r(950, 0.30), s(680, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-mieng-tui', name: 'Lươn miệng túi', scientificName: 'Eurypharynx pelecanoides', zone: 2, rarity: 'rare',
      weightKg: [0.06,0.9], lengthCm: [28,85], strength: 1.10, stamina: 7, sellPrice: 100,
      description: 'Hàm dưới xòe như túi lưới và cuối đuôi lóe một đốm hồng.',
      patterns: [{ id: 'ca-mieng-tui-quay', segments: [r(1600, 0.24), s(1000, 0.87, 'line', 650), r(1050, 0.28)] }]
    },
    {
      id: 'ca-rang-nanh', name: 'Cá răng nanh', scientificName: 'Anoplogaster cornuta', zone: 2, rarity: 'rare',
      weightKg: [0.03,0.25], lengthCm: [8,17], strength: 1.12, stamina: 7.5, sellPrice: 85,
      description: 'Hai chiếc răng màu ngà nhô ra khi chú cá bé xíu ngoạm đầu dây.',
      patterns: [{ id: 'ca-rang-nanh-quay', segments: [r(1200, 0.28), s(878, 0.89, 'bob', 550), r(950, 0.30), s(480, 0.84, 'line', 500)] }]
    },
    {
      id: 'ca-den-sau', name: 'Cá đèn chấm ngọc', scientificName: 'Myctophum punctatum', zone: 2, rarity: 'rare',
      weightKg: [0.003,0.04], lengthCm: [4,11], strength: 1.14, stamina: 8, sellPrice: 80,
      description: 'Chuỗi chấm ngọc dưới sườn cứ chớp lên mỗi lần cá đảo mình.',
      patterns: [{ id: 'ca-den-sau-quay', segments: [r(1300, 0.28), s(951, 0.89, 'line', 550), r(950, 0.30), s(580, 0.84, 'line', 500)] }]
    },
    // Ban ngày (5 loài)
  ];
  for (const f of extra) {
    if (CV.data.fish.some(x => x.id === f.id)) continue;
    const [min, max] = f.weightKg, [short, long] = f.lengthCm;
    f.lengthAtKg = kg => Math.round(10 * (short + (long - short) *
      (Math.cbrt(kg) - Math.cbrt(min)) / (Math.cbrt(max) - Math.cbrt(min)))) / 10;
    CV.data.fish.push(f);
  }
  CV.data.previewFish = [];

  CV.data.mutants = {
    albino:     { id: 'albino',     name: 'Bạch tạng ánh ngọc', mult: 3, nightOnly: false },
    giant:      { id: 'giant',      name: 'Khổng lồ',           mult: 3, nightOnly: false },
    iridescent: { id: 'iridescent', name: 'Ánh kim bảy màu',    mult: 3, nightOnly: false },
    glow:       { id: 'glow',       name: 'Dạ quang',           mult: 3, nightOnly: true  }
  };

  // Bản dịch tiếng Anh đặt ngay trong fish.js (không sửa i18n.js của Sol)
  const enMap = {
    'Cá ngừ vây vàng': 'Yellowfin tuna',
    "Đôi vây vàng cong như lưỡi liềm rạch nước ngay sau ghe.": "Two yellow sickle fins cut the wake behind the boat.",
    'Cá nục heo cờ': 'Common dolphinfish',
    "Trán cao ló khỏi sóng, lưng xanh chớp vàng mỗi lần trở mình.": "A steep forehead breaks the swell and green flanks flash gold on the turn.",
    'Cá chuồn cánh dài': 'Flying fish',
    "Hai vây ngực xòe dài đưa con cá bạc lướt qua ngọn sóng.": "Long winglike fins carry this silver fish over the crests.",
    'Cá thu ngàng': 'Wahoo',
    "Những vạch lam lướt qua nhanh đến nỗi ông Tư tưởng nước vừa nứt đôi.": "Blue bars streak past so fast that Tư thinks the sea has split.",
    'Cá cam sọc': 'Greater amberjack',
    "Một vệt hổ phách chạy dọc sườn con cá đang ghì dây sát mạn.": "An amber band flashes along the fish as it pulls beside the hull.",
    'Cá tráo mắt to': 'Bigeye trevally',
    "Con mắt tròn ánh bạc dõi theo chiếc phao giữa đàn cá đang xoay vòng.": "A large silver eye follows the float as the school wheels around.",
    'Cá ngừ vằn': 'Skipjack tuna',
    "Những sọc mực chạy dài dưới bụng bạc khi con cá ngừ nghiêng mình.": "Dark ribbons appear along the silver belly as the tuna rolls.",
    'Cá ép đĩa': 'Common remora',
    "Chiếc đĩa dẹt trên đầu chú cá đi nhờ trông như đế dép tí hon.": "The hitchhiker’s flat head disc looks like the sole of a tiny shoe.",
    'Cá rìu bạc': 'Silvery hatchetfish',
    "Bụng dẹp như lưỡi rìu mang một hàng đèn xanh bé xíu.": "A row of tiny blue lamps lines a silver hatchet-shaped belly.",
    'Cá vây quạt': 'Fanfin angler',
    "Những tia vây dài đung đưa như nan quạt quanh thân tròn.": "Long fin rays drift like fan ribs around a round body.",
    'Cá rồng đen': 'Pacific blackdragon',
    "Hai hàng chấm sáng đánh dấu đường đi của thân cá mảnh như dải lụa.": "Twin rows of lights trace the passage of a ribbon-thin body.",
    'Cá tráp cam biển sâu': 'Orange roughy',
    "Chiếc đầu sần màu gạch nhô ra khỏi bóng nước trước đôi vây cam.": "A brick-red ridged head emerges from the dark ahead of orange fins.",
    'Cá đuôi chuột': 'Roundnose grenadier',
    "Đầu tròn lắc nhẹ rồi chiếc đuôi nhọn ngoắt mất trong tối.": "A blunt head tilts and a slender tapering tail slips into darkness.",
    'Cá mắt ống': 'Barreleye',
    "Hai mắt xanh hướng lên qua vòm đầu trong veo.": "Two green eyes peer upward through a transparent dome.",
    'Cá mái chèo': 'Giant oarfish',
    "Một chiếc mào đỏ lướt theo dải thân bạc dài hơn cả mái chèo.": "A scarlet crest ripples over a silver ribbon longer than an oar.",
    'Lươn miệng túi': 'Pelican eel',
    "Hàm dưới xòe như túi lưới và cuối đuôi lóe một đốm hồng.": "A netlike pouch opens under its jaw and its tail tip glimmers pink.",
    'Cá răng nanh': 'Common fangtooth',
    "Hai chiếc răng màu ngà nhô ra khi chú cá bé xíu ngoạm đầu dây.": "Two ivory teeth peek out as the little fish tugs the line.",
    'Cá đèn chấm ngọc': 'Spotted lanternfish',
    "Chuỗi chấm ngọc dưới sườn cứ chớp lên mỗi lần cá đảo mình.": "A string of pearly lights flashes beneath the flank at each turn.",
    'Cá nóc': 'Pufferfish',
    'Hễ nhấc khỏi nước là phồng tròn căng như quả bóng gai đầy cá tính.': 'Puffs straight into a cheeky spiky sphere the moment it leaves the water.',
    'Cá đuối': 'Blue-spotted Stingray',
    'Đôi cánh dẹt lượn êm như diều biển, kéo theo chiếc đuôi roi chấm xanh ngọc.': 'Flat wings glide like a sea kite, trailing a turquoise-spotted whip tail.',
    'Cá cờ mũi kiếm': 'Sailfish',
    'Mũi kiếm sắc lẹm và vây lưng xanh biếc dựng cao như cánh buồm lướt sóng.': 'A razor-sharp bill and towering cobalt dorsal sail built to slice the swell.',
    'Cá ngựa': 'Seahorse',
    'Thân cong chữ S cùng đuôi cuộn tròn, lững lờ trôi theo cành rong biển.': 'An S-curved armored body and curled tail drifting gently with the kelp.',
    'Cá bướm sọc': 'Striped Butterflyfish',
    'Thân dẹt vàng rực khoác sọc đen trắng nổi bật như cánh bướm rạn san hô.': 'A bright golden disc striped in black and white like a reef butterfly.',
    'Mực ống': 'Arrow Squid',
    'Thân ống hồng trong mờ ánh tím, phụt nước lao vút về phía ánh đèn đêm.': 'Translucent rose-violet mantle jetting silently toward the lantern at night.',
    'Bạch tuộc': 'Night Octopus',
    'Tám xúc tu uốn lượn ghì chắc tay câu, chỉ rời hang đá khi màn đêm buông.': 'Eight curling arms tug fiercely once darkness draws it from rocky crevices.',
    'Cá đèn lồng': 'Abyssal Anglerfish',
    'Sinh vật biển sâu treo ngọn đèn xanh lân tinh lơ lửng trước hàm răng nhọn.': 'A deep-sea marvel dangling a glowing cyan lantern ahead of jagged fangs.',
    'Hắc Ngư': 'Black Leviathan',
    'Quái ngư biển đen dài quá hai mét, vảy than ánh lửa ngọc cùng hào quang u tối chỉ hiện khi biển nổi giận.': 'A 2m+ black-sea apex predator with charcoal scales shimmering in ember and jade.',
    'Bạch tạng ánh ngọc': 'Pearl Albino',
    'Khổng lồ': 'Giant',
    'Ánh kim bảy màu': 'Iridescent',
    'Dạ quang': 'Bioluminescent',
    'Cua biển': 'Mud Crab',
    'Mai xanh rêu có hàng răng cưa hai bên, đôi càng lệch chắc khỏe và cặp chân bơi dẹt.': 'Olive-moss serrated carapace, powerful asymmetrical claws, and flat rear swimming paddles.',
    'Lươn biển': 'Conger Eel',
    'Thân trụ dài uốn lượn mềm dẻo, vây lưng và vây hậu môn chạy liền một dải tới tận chóp đuôi.': 'Long sinuous cylindrical body with continuous dorsal and anal fins wrapping to the tail tip.',
    'Cá Kiếm Ánh Kim': 'Gleaming Swordfish',
    'Thanh kiếm dẹt dài bằng một phần ba thân mình, vây lưng lưỡi liềm dựng sắc và lớp vảy ánh kim xanh tím rực sáng giữa khơi xa.': 'A flat bill a third of its length, a rigid sickle dorsal fin, and shimmering violet-blue metallic flanks.',
    'Cá mặt trăng': 'Ocean Sunfish',
    'Thân tròn dẹt như chiếc đĩa khổng lồ với đôi vây dựng cao đối xứng, trôi chậm giữa đại dương.': 'A giant disc-shaped body with tall symmetrical dorsal and anal paddles drifting slowly across the open sea.'
  };
  if (CV.i18n && CV.i18n.t) {
    const origT = CV.i18n.t;
    CV.i18n.t = function (key, vars) {
      if (CV.i18n.lang() === 'en' && Object.prototype.hasOwnProperty.call(enMap, key)) {
        const val = enMap[key];
        return vars ? val.replace(/\{(\w+)\}/g, (m, n) => vars[n] ?? m) : val;
      }
      return origT(key, vars);
    };
  }
})();
