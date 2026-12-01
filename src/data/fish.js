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
for (const [id, name, rarity, min, max, short, long, description, scientificName] of [
  ["ca-moi","Cá mòi","common",0.04,0.22,12,23,"Một dải bạc lấp lánh theo đàn sát mặt nước.","Sardinella gibbosa"],
  ["ca-doi","Cá đối","common",0.15,1.6,20,46,"Chiếc đuôi khỏe quẫy tung nước lợ ngoài cửa vịnh.","Mugil cephalus"],
  ["ca-trich","Cá trích","common",0.08,0.5,16,33,"Vảy xanh bạc rơi lấp lánh trong lòng thúng.","Clupea pallasii"],
  ["ca-chim","Cá chim trắng","uncommon",0.25,2,17,39,"Thân cá dẹt như chiếc lá bạc giữa làn sóng.","Pampus argenteus"],
  ["ca-phen","Cá phèn","uncommon",0.08,0.65,14,30,"Đôi râu dưới cằm lần tìm mồi dưới đáy cát.","Upeneus moluccensis"],
  ["ca-mu","Cá mú","rare",1,8,34,72,"Những đốm cam nổi bật khi cá rời hốc đá.","Epinephelus coioides"],
  ["ca-hong","Cá hồng","rare",0.7,5,30,64,"Ánh hồng trên vảy vẫn rực khi mặt trời xuống thấp.","Lutjanus erythropterus"]
]) {
  const base = CV.data.fish.find(f => f.rarity === rarity);
  const lengthAtKg = kg => Math.round(10 * (short + (long - short) *
    (Math.cbrt(kg) - Math.cbrt(min)) / (Math.cbrt(max) - Math.cbrt(min)))) / 10;
  CV.data.fish.push({ ...base, id, name, scientificName, description, weightKg: [min, max],
    lengthCm: [short, long], lengthAtKg });
}
