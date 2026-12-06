CV.data.fish = [
  { id: 'ca-nuc', name: 'Cá nục', rarity: 'common', weightKg: [0.2, 0.6] },
  { id: 'ca-com', name: 'Cá cơm', rarity: 'common', weightKg: [0.006, 0.025] },
  { id: 'ca-bac-ma', name: 'Cá bạc má', rarity: 'common', weightKg: [0.15, 0.55] },
  { id: 'ca-thu', name: 'Cá thu', rarity: 'uncommon', weightKg: [2, 9] },
  { id: 'ca-bop', name: 'Cá bớp', rarity: 'rare', weightKg: [3, 14] },
  { id: 'ca-vang', name: 'Cá vàng', rarity: 'golden', weightKg: [0.8, 2.4] }
];

// Hệ số FishBase (Bayesian length-weight): W gram = a × L(cm)^b.
// Giá bán cố định theo loài.
(function () {
  function profile(scientificName, a, b, sellPrice, description) {
    return { scientificName, a, b, sellPrice, description };
  }
  const profiles = {
    'ca-nuc': profile('Decapterus macarellus', 0.01202, 2.99, 6,
      'Lưng xanh vừa ló khỏi mạn thúng đã gợi nồi cá nục kho tiêu ở nhà.'),
    'ca-com': profile('Stolephorus indicus', 0.00468, 3.15, 6,
      'Một vệt bạc mảnh bằng ngón tay, cùng đàn cá theo ghe về bến mắm.'),
    'ca-bac-ma': profile('Rastrelliger kanagurta', 0.00871, 3.07, 6,
      'Bên mạn thúng, đôi má bạc lóe lên như nắng sớm ngoài cửa biển.'),
    'ca-thu': profile('Scomberomorus commerson', 0.00661, 3.01, 15,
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
for (const [id, name, rarity, min, max, short, long, description, scientificName, retired, sellPrice] of [
  ["ca-moi","Cá mòi","common",0.04,0.22,12,23,"Một dải bạc lấp lánh theo đàn sát mặt nước.","Sardinella gibbosa",true],
  ["ca-doi","Cá đối","common",0.15,1.6,20,46,"Chiếc đuôi khỏe quẫy tung nước lợ ngoài cửa vịnh.","Mugil cephalus"],
  ["ca-trich","Cá trích","common",0.08,0.5,16,33,"Vảy xanh bạc rơi lấp lánh trong lòng thúng.","Clupea pallasii",true],
  ["ca-chim","Cá chim trắng","common",0.25,2,17,39,"Thân cá dẹt như chiếc lá bạc giữa làn sóng.","Pampus argenteus"],
  ["ca-phen","Cá phèn","common",0.08,0.65,14,30,"Đôi râu dưới cằm lần tìm mồi dưới đáy cát.","Upeneus moluccensis"],
  ["ca-mu","Cá mú","rare",1,8,34,72,"Những đốm cam nổi bật khi cá rời hốc đá.","Epinephelus coioides"],
  ["ca-hong","Cá hồng","uncommon",0.7,5,30,64,"Ánh hồng trên vảy vẫn rực khi mặt trời xuống thấp.","Lutjanus erythropterus",false,15]
]) {
  const base = CV.data.fish.find(f => f.rarity === rarity);
  const lengthAtKg = kg => Math.round(10 * (short + (long - short) *
    (Math.cbrt(kg) - Math.cbrt(min)) / (Math.cbrt(max) - Math.cbrt(min)))) / 10;
  CV.data.fish.push({ ...base, id, name, scientificName, description, weightKg: [min, max],
    lengthCm: [short, long], lengthAtKg, ...(sellPrice === undefined ? {} : {sellPrice}), ...(retired ? { retired: true } : {}) });
}

// 8 loài mới (Neon): 5 loài ban ngày dáng độc đáo + 3 loài biển đêm (chỉ cắn khi trời tối, giá cao đáng tiền)
(function () {
  const extra = [
    {
      id: 'ca-noc', name: 'Cá nóc', scientificName: 'Takifugu rubripes',
      rarity: 'uncommon', weightKg: [0.25, 1.4], lengthCm: [15, 32],
      sellPrice: 14, biteTime: 'day',
      description: 'Hễ nhấc khỏi nước là phồng tròn căng như quả bóng gai đầy cá tính.',
    },
    {
      id: 'ca-duoi', name: 'Cá đuối', scientificName: 'Neotrygon orientalis',
      rarity: 'rare', weightKg: [1.8, 11.0], lengthCm: [36, 88],
      sellPrice: 34, biteTime: 'day',
      description: 'Đôi cánh dẹt lượn êm như diều biển, kéo theo chiếc đuôi roi chấm xanh ngọc.',
    },
    {
      id: 'ca-co', name: 'Cá cờ mũi kiếm', scientificName: 'Istiophorus platypterus',
      zone: 1, rarity: 'uncommon', weightKg: [6.0, 28.0], lengthCm: [75, 155],
      sellPrice: 43, biteTime: 'day',
      description: 'Mũi kiếm sắc lẹm và vây lưng xanh biếc dựng cao như cánh buồm lướt sóng.',
    },
    {
      id: 'ca-ngua', name: 'Cá ngựa', scientificName: 'Hippocampus kuda',
      rarity: 'uncommon', weightKg: [0.015, 0.08], lengthCm: [9, 20],
      sellPrice: 18, biteTime: 'day',
      description: 'Thân cong chữ S cùng đuôi cuộn tròn, lững lờ trôi theo cành rong biển.',
    },
    {
      id: 'ca-buom', name: 'Cá bướm sọc', scientificName: 'Chaetodon auriga',
      rarity: 'common', weightKg: [0.06, 0.32], lengthCm: [11, 22],
      sellPrice: 8, biteTime: 'day',
      description: 'Thân dẹt vàng rực khoác sọc đen trắng nổi bật như cánh bướm rạn san hô.',
    },
    // Ban đêm (3 loài — chỉ cắn khi trời tối, giá cao)
    {
      id: 'muc-ong', name: 'Mực ống', scientificName: 'Uroteuthis duvaucelii',
      rarity: 'uncommon', weightKg: [0.20, 1.2], lengthCm: [18, 42],
      sellPrice: 20, biteTime: 'night', nightOnly: true,
      description: 'Thân ống hồng trong mờ ánh tím, phụt nước lao vút về phía ánh đèn đêm.',
    },
    {
      id: 'bach-tuoc', name: 'Bạch tuộc', scientificName: 'Octopus cyanea',
      rarity: 'rare', weightKg: [0.80, 4.8], lengthCm: [28, 68],
      sellPrice: 42, biteTime: 'night', nightOnly: true,
      description: 'Tám xúc tu uốn lượn ghì chắc tay câu, chỉ rời hang đá khi màn đêm buông.',
    },
    {
      id: 'ca-den-long', name: 'Cá đèn lồng', scientificName: 'Himantolophus groenlandicus',
      rarity: 'rare', weightKg: [1.2, 7.5], lengthCm: [26, 62],
      sellPrice: 54, biteTime: 'night', nightOnly: true,
      description: 'Sinh vật biển sâu treo ngọn đèn xanh lân tinh lơ lửng trước hàm răng nhọn.',
    },
    {
      id: 'hac-ngu', name: 'Hắc Ngư', scientificName: 'Umbra abyssalis',
      rarity: 'golden', weightKg: [38, 120], lengthCm: [210, 340],
      sellPrice: 500, blackSeaOnly: true,
      description: 'Quái ngư biển đen dài quá hai mét, vảy than ánh lửa ngọc cùng hào quang u tối chỉ hiện khi biển nổi giận.',
    },
    {
      id: 'cua-bien', name: 'Cua biển', scientificName: 'Scylla serrata',
      rarity: 'uncommon', weightKg: [0.45, 1.8], lengthCm: [14, 24],
      sellPrice: 28, retired: true,
      description: 'Mai xanh rêu có hàng răng cưa hai bên, đôi càng lệch chắc khỏe và cặp chân bơi dẹt.',
    },
    {
      id: 'luon-bien', name: 'Lươn biển', scientificName: 'Conger cinereus',
      rarity: 'uncommon', weightKg: [1.2, 6.5], lengthCm: [68, 138],
      sellPrice: 17,
      description: 'Thân trụ dài uốn lượn mềm dẻo, vây lưng và vây hậu môn chạy liền một dải tới tận chóp đuôi.',
    },
    {
      id: 'ca-kiem-anh-kim', name: 'Cá Kiếm Ánh Kim', scientificName: 'Xiphias gladius',
      rarity: 'golden', weightKg: [60, 250], lengthCm: [165, 310],
      sellPrice: 400,
      description: 'Thanh kiếm dẹt dài bằng một phần ba thân mình, vây lưng lưỡi liềm dựng sắc và lớp vảy ánh kim xanh tím rực sáng giữa khơi xa.',
    },
    {
      id: 'ca-mat-trang', name: 'Cá mặt trăng', scientificName: 'Mola mola',
      zone: 1, rarity: 'rare', weightKg: [50, 250], lengthCm: [95, 220],
      sellPrice: 62,
      description: 'Thân tròn dẹt như chiếc đĩa khổng lồ với đôi vây dựng cao đối xứng, trôi chậm giữa đại dương.',
    },
    {
      id: 'ca-ngu-vay-vang', name: 'Cá ngừ vây vàng', scientificName: 'Thunnus albacares', zone: 1, rarity: 'rare',
      weightKg: [2,40], lengthCm: [50,145], sellPrice: 75,
      description: 'Đôi vây vàng cong như lưỡi liềm rạch nước ngay sau ghe.',
    },
    {
      id: 'ca-heo-co', name: 'Cá nục heo cờ', scientificName: 'Coryphaena hippurus', zone: 1, rarity: 'uncommon',
      weightKg: [1,18], lengthCm: [45,125], sellPrice: 41,
      description: 'Trán cao ló khỏi sóng, lưng xanh chớp vàng mỗi lần trở mình.',
    },
    {
      id: 'ca-chuon', name: 'Cá chuồn cánh dài', scientificName: 'Exocoetus volitans', zone: 1, rarity: 'common',
      weightKg: [0.08,0.9], lengthCm: [18,43], sellPrice: 10,
      description: 'Hai vây ngực xòe dài đưa con cá bạc lướt qua ngọn sóng.',
    },
    {
      id: 'ca-thu-ngang', name: 'Cá thu ngàng', scientificName: 'Acanthocybium solandri', zone: 1, rarity: 'rare',
      weightKg: [2,25], lengthCm: [60,150], sellPrice: 72,
      description: 'Những vạch lam lướt qua nhanh đến nỗi ông Tư tưởng nước vừa nứt đôi.',
    },
    {
      id: 'ca-cam', name: 'Cá cam sọc', scientificName: 'Seriola dumerili', zone: 1, rarity: 'uncommon',
      weightKg: [1,20], lengthCm: [40,110], sellPrice: 38,
      description: 'Một vệt hổ phách chạy dọc sườn con cá đang ghì dây sát mạn.',
    },
    {
      id: 'ca-mat-to', name: 'Cá tráo mắt to', scientificName: 'Caranx sexfasciatus', zone: 1, rarity: 'uncommon',
      weightKg: [0.4,9], lengthCm: [25,85], sellPrice: 29,
      description: 'Con mắt tròn ánh bạc dõi theo chiếc phao giữa đàn cá đang xoay vòng.',
    },
    {
      id: 'ca-ngu-soc', name: 'Cá ngừ vằn', scientificName: 'Katsuwonus pelamis', zone: 1, rarity: 'uncommon',
      weightKg: [0.8,8], lengthCm: [32,75], sellPrice: 32,
      description: 'Những sọc mực chạy dài dưới bụng bạc khi con cá ngừ nghiêng mình.',
    },
    {
      id: 'ca-nham', name: 'Cá ép đĩa', scientificName: 'Remora remora', zone: 1, rarity: 'common',
      weightKg: [0.2,2], lengthCm: [24,64], sellPrice: 10,
      description: 'Chiếc đĩa dẹt trên đầu chú cá đi nhờ trông như đế dép tí hon.',
    },
    {
      id: 'ca-riu', name: 'Cá rìu bạc', scientificName: 'Argyropelecus aculeatus', zone: 2, rarity: 'common',
      weightKg: [0.003,0.03], lengthCm: [3,8], sellPrice: 15,
      description: 'Bụng dẹp như lưỡi rìu mang một hàng đèn xanh bé xíu.',
    },
    {
      id: 'ca-vay-quat', name: 'Cá vây quạt', scientificName: 'Caulophryne jordani', zone: 2, rarity: 'rare',
      weightKg: [0.02,0.4], lengthCm: [7,20], sellPrice: 90,
      description: 'Những tia vây dài đung đưa như nan quạt quanh thân tròn.',
    },
    {
      id: 'ca-rong-den', name: 'Cá rồng đen', scientificName: 'Idiacanthus antrostomus', zone: 2, rarity: 'uncommon',
      weightKg: [0.01,0.3], lengthCm: [12,55], sellPrice: 49,
      description: 'Hai hàng chấm sáng đánh dấu đường đi của thân cá mảnh như dải lụa.',
    },
    {
      id: 'ca-mu-do', name: 'Cá tráp cam biển sâu', scientificName: 'Hoplostethus atlanticus', zone: 2, rarity: 'uncommon',
      weightKg: [0.5,5], lengthCm: [24,55], sellPrice: 52,
      description: 'Chiếc đầu sần màu gạch nhô ra khỏi bóng nước trước đôi vây cam.',
    },
    {
      id: 'ca-duoi-chuot', name: 'Cá đuôi chuột', scientificName: 'Coryphaenoides rupestris', zone: 2, rarity: 'uncommon',
      weightKg: [0.3,3], lengthCm: [35,95], sellPrice: 50,
      description: 'Đầu tròn lắc nhẹ rồi chiếc đuôi nhọn ngoắt mất trong tối.',
    },
    {
      id: 'ca-mat-ong', name: 'Cá mắt ống', scientificName: 'Macropinna microstoma', zone: 2, rarity: 'rare',
      weightKg: [0.015,0.15], lengthCm: [7,15], sellPrice: 96,
      description: 'Hai mắt xanh hướng lên qua vòm đầu trong veo.',
    },
    {
      id: 'ca-dai-bac', name: 'Cá mái chèo', scientificName: 'Regalecus glesne', zone: 2, rarity: 'rare',
      weightKg: [2,40], lengthCm: [110,370], sellPrice: 110,
      description: 'Một chiếc mào đỏ lướt theo dải thân bạc dài hơn cả mái chèo.',
    },
    {
      id: 'ca-mieng-tui', name: 'Lươn miệng túi', scientificName: 'Eurypharynx pelecanoides', zone: 2, rarity: 'uncommon',
      weightKg: [0.06,0.9], lengthCm: [28,85], sellPrice: 51,
      description: 'Hàm dưới xòe như túi lưới và cuối đuôi lóe một đốm hồng.',
    },
    {
      id: 'ca-rang-nanh', name: 'Cá răng nanh', scientificName: 'Anoplogaster cornuta', zone: 2, rarity: 'uncommon',
      weightKg: [0.03,0.25], lengthCm: [8,17], sellPrice: 48,
      description: 'Hai chiếc răng màu ngà nhô ra khi chú cá bé xíu ngoạm đầu dây.',
    },
    {
      id: 'ca-den-sau', name: 'Cá đèn chấm ngọc', scientificName: 'Myctophum punctatum', zone: 2, rarity: 'common',
      weightKg: [0.003,0.04], lengthCm: [4,11], sellPrice: 17,
      description: 'Chuỗi chấm ngọc dưới sườn cứ chớp lên mỗi lần cá đảo mình.',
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
