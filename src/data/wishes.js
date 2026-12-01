// Theo thứ tự nhận. effect ghi thay đổi thực tế, cost hiện trước khi xác nhận.
CV.data.wishes = [
  { id: 'tui-xu', name: 'Một túi xu', reward: 'Nhận 100 xu.', cost: 'Ngày đẹp còn 49%, bão lên 13%.', effect: { coins: 100 } },
  { id: 'can-moi', name: 'Chiếc cần mới', reward: 'Tăng một bậc cần.', cost: 'Ngày đẹp còn 43%, bão lên 19%.', effect: { rod: 1 } },
  { id: 'day-ben', name: 'Sợi dây bền', reward: 'Tăng một bậc dây.', cost: 'Ngày đẹp còn 37%, bão lên 25%.', effect: { line: 1 } },
  { id: 'thuyen-go', name: 'Thuyền gỗ', reward: 'Nhận một chiếc thuyền gỗ.', cost: 'Ngày đẹp còn 31%, bão lên 31%.', effect: { boat: 'thuyen-go' } },
  { id: 'lam-lai', name: 'Trở về vịnh nhà', reward: 'Giữ trọn sổ cá và bắt đầu chuyến biển mới.', cost: 'Mất xu, cần và dây nâng cấp. Thuyền gỗ trở về thuyền thúng.', effect: { reset: true } }
];
