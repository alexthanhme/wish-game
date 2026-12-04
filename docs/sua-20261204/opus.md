# Sửa phần kéo cá — Opus, 04/12/2026 (anh Thanh duyệt)

File sửa: src/logic/reel.js, src/wish/game.js, src/wish/ui.js, dev.html (CSS .w-lag), tools/test.mjs.

1. Lần chạm khi giao diện mờ không còn bị nuốt (ui.js): chạm vừa làm sáng vừa thả câu. Thử thật trên bản local: mờ → bấm 1 lần → state 'cast'.
2. Bù trễ (reel.js seen/judge, game.js lagMs): lưu vị trí kim 0,3 s; chấm theo vị trí lùi `lag` (mặc định 70 ms + thời gian sự kiện chờ),
   dung sai 30 ms. Cài đặt có "Chỉnh độ trễ" 0–160 ms (localStorage wish.lag).
3. Dây bậc 0 có ít nhất 1 lượt bấm lại (retries = max(1, …)).
4. Đang kéo cá, chạm mặt biển (canvas) cũng tính. Thử thật: chạm canvas → 0/2 lên 1/2.
5. Kim đứng 0,15 s ở chỗ đã chấm (s.freeze).
+ Kim chậm 5% (×0.95, yêu cầu anh Thanh). Vùng xanh hẹp 10% (×0.9) vì có bù trễ.

Mô phỏng (docs/do-tre/opus-sim2.cjs, LAGP=0.07), tỉ lệ kéo được cá, máy 60/30 hình/giây, trời êm:
| Hạng | trễ thật 50 ms | 100 ms | 150 ms |
|---|---|---|---|
| Thường | 100 / 100% | 99 / 92% | 70 / 33% |
| Khá | 100 / 99% | 95 / 68% | 30 / 7% |
| Hiếm | 100 / 97% | 84 / 45% | 13 / 2% |
Trước khi sửa (trễ 100 ms): Thường 24/10%, Khá 2/1%, Hiếm 0/0%.

Kiểm: tools/test.mjs "Tất cả đạt" (thêm test bù trễ, lượt bấm lại; cập nhật ngưỡng độ khó), test-home.mjs đạt, build 288,6 KB.
