// Tỷ lệ theo ngày. Sau mỗi lần ước, chuyển 6 điểm % từ ngày đẹp sang bão.
CV.data.weather = [
  { id: 'calm', name: 'Ngày đẹp', base: 55, perWish: -6, uncommonFactor: 1, reelFactor: 1 },
  { id: 'wind', name: 'Gió nhẹ', base: 20, perWish: 0, uncommonFactor: 1.25, reelFactor: 1.06 },
  { id: 'rain', name: 'Mưa', base: 10, perWish: 0, uncommonFactor: 1.4, reelFactor: 1.12 },
  { id: 'fog', name: 'Sương mù', base: 6, perWish: 0, uncommonFactor: 1.3, reelFactor: 1.04 },
  { id: 'squall', name: 'Giông giật', base: 2, perWish: 0, uncommonFactor: 1.6, reelFactor: 1.25 },
  { id: 'storm', name: 'Bão', base: 7, perWish: 6, uncommonFactor: 1.5, reelFactor: 1.2 }
];
