(function () {
  'use strict';
  // Loài quê dùng hạng trong Sổ cá. Loài từ vùng trước chỉ theo ra nếu có tên ở đây.
  const zones = [
    { name: ['Vịnh nhà', 'Home Bay'], day: 1, visitors: {} },
    { name: ['Khơi xa', 'Open Sea'], day: 8, visitors: {
      'ca-nuc': 'common', 'ca-bac-ma': 'common', 'ca-phen': 'common', 'ca-buom': 'common', 'ca-chim': 'common'
    } },
    { name: ['Vực Sâu', 'Legendary Depths'], day: 15, visitors: {
      // 06/12 anh Thanh: Vực Sâu về khoảng 30–35 xu mỗi lượt cắn. Cá thường theo ra là loài rẻ của Khơi xa,
      // không còn cá hiếm Khơi xa (62–75 xu) đứng ở hạng thường.
      'ca-chuon': 'common', 'ca-nham': 'common', 'ca-mat-to': 'common', 'ca-den-long': 'rare'
    } }
  ];
  function available(p, zone) {
    return !!zones[zone] && p.family.day >= zones[zone].day &&
      (zone === 0 || ((p.boat === 'thuyen-go' || p.family.boatLevel >= 1) && p.line >= 2));
  }
  function current(p) {
    return zones[p?.family?.seaZone] ? p.family.seaZone : 0;
  }
  function enter(p, zone) {
    if (!available(p, zone)) return false;
    const h = p.family;
    h.leftZoneDay ||= {};
    for (let old = 0; old < zone; old++) h.leftZoneDay[old] ??= h.day;
    h.seaZone = zone;
    return true;
  }
  function fishTable(p) {
    const zone = current(p);
    return CV.data.fish.filter(f => !f.retired && CV.logic.tierAt(f, zone));
  }
  // Old saves contain only bay catches. The suffix preserves mutant and perfect markers.
  function saleFactor(h, basketId) {
    const zone = Number(/:z([012])$/.exec(basketId)?.[1] || 0);
    const left = h.leftZoneDay?.[zone];
    return left == null ? 1 : Math.pow(.95, Math.max(0, h.day - left));
  }
  function rent(h, day) {
    // 03/12: nhà gạch 12 xu (GĐ3 15), nhà ngói 25 xu (GĐ3 35), tính từ ngày 8.
    if (day < 8 || h.house < 2) return 0;
    return h.house >= 3 ? (day >= 15 ? 35 : 25) : (day >= 15 ? 15 : 12);
  }
  function settleRent(p, day) {
    const h = p.family;
    if (h.lastRentDay >= day) return;
    const due = (h.rentOwed || 0) + rent(h, day);
    const paid = Math.min(p.coins, due);
    p.coins -= paid;
    h.rentOwed = due - paid;
    h.lastRentDay = day;
  }
  CV.data.zones = zones;
  CV.logic.zones = { current, available, enter, fishTable, saleFactor, rent, settleRent, woodenBoatPrice: 60 };
})();
