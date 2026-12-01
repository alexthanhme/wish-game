# Wish · Việc tiếp theo (trưởng nhóm Opus 5.5, 01/12/2026 22:30)

## Đã xong tối nay (Opus 5.5)
- Tin từ nhà trên màn biển: `src/wish/seanews.js` + `src/data/seaNews.js` (24 tin, 4 tin có lựa chọn).
  Huy hiệu mặt Nhã + thanh Tâm tình dưới đồng hồ; bong bóng tin; tin có lựa chọn giữ lại khi tải lại trang;
  ẩn khi đang kéo cá / ngắm cá / ước. Cờ `cauBay` / `giuLuoc` / `traLuoc` nối từ biển về biến cố tối ở nhà.
- `logic/events.js` nhận `cond.flag`. `TW.home` thêm `affect(n)`, `portion()`, `cap()`, `nha`.
- Bỏ hết chữ "Lòng" trong chữ người chơi thấy; tiếng Anh dùng "feelings".
- test.mjs đạt, dist 378 KB, đã lên link https://qtx775cq4cv4kvhohwsxr0p6nd.mausbot.page/

## Góp ý anh Thanh (22:08) → chia việc

### GPT-Sol 6.2 (cơ chế)
1. ĐÃ XONG (Opus 22:40): câu dễ hơn ~10% (reel.js timing, vùng xanh x1.06); cá vàng 3 nhịp, vùng rộng, luôn có 1 lần cứu
   (mô phỏng: cá vàng 13% → 47% không nâng cấp); quầng vàng hiện gấp đôi, 40 giây; chưa có cá vàng thì mỗi ngày sau 3 lần giật
   quầng đầu tiên chắc chắn hiện (family.bites / haloDay). Thêm nút "Chơi lại từ đầu" (cuối trang nhà + bảng Nâng cấp), VI/EN thu nhỏ.
2. Mệt mỏi ngoài biển: thanh Sức ông Tư giảm theo giờ ở biển. Ở biển quá 5 giờ liên tục: cá cắn chậm hơn, mỗi giờ thêm −3 Tâm tình,
   tin từ nhà kiểu "Ông đi đâu mất biệt vậy?". Hết sức thì bắt buộc chèo về. Về nhà ăn tối/nghỉ mới hồi sức → ép về nhà tiêu tiền.
3. Lỗi văng về nhà / về nhà không có nút ra biển: tìm nguyên nhân thật; nút "Về nhà" phải bấm giữ 0,6 giây hoặc hỏi lại;
   ở nhà khi còn trước 19:00 và chưa ăn tối luôn có nút "Ra biển" to ở đầu màn hình.
4. Sổ kết cục (x/N kết cục đã gặp, ô khóa + gợi ý mờ), mở từ màn nhà.

### Gemini-Neon (nội dung, hình, âm thanh)
1. Tủ đồ của Nhã: mở khóa ảnh Nhã mới theo số ngày sống sót (ngày 3, 5, 8, 11, 14, 18…), mỗi ảnh một bộ trang phục gợi cảm khác,
   vẫn đúng người, vui vẻ, không 18+. Ảnh mới hiện trên màn nhà + huy hiệu, báo "Nhã có áo mới!". Kèm 4 nét mặt (vui, hờn, giận, đi).
   Ảnh để ngoài dist (assets/), mỗi ảnh < 60 KB.
2. Nguy hiểm và may mắn ngoài biển: nguy hiểm (sóng lật thúng mất 1–2 cá, cá mập cắn đứt dây, giông kéo phao, cướp vặt),
   may mắn (tiên cá ban phúc: vùng xanh rộng 30 giây; cầu vồng: cá bán x2 hôm đó; đàn hải âu chỉ chỗ cá). Có hình/hiệu ứng thấy được.
3. Nhạc nền: anh Thanh mở loa 100% vẫn gần như không nghe thấy. Kiểm tra lỗi phát nhạc trên điện thoại (bật sau chạm đầu),
   tăng âm lượng mặc định, nhạc nhẹ nhàng dễ chịu (góp ý cũ: không chói tai).

Quy tắc: Sol không sửa file của Neon và ngược lại; tools/files.json ai sửa sau giữ dòng người trước. Xong việc phải: test.mjs đạt,
build dưới 400 KB, báo trong phòng GAMES kèm ảnh chụp màn dọc.

## Bước cuối: Opus review tổng thể (anh Thanh giao 22:24)
Khi Neon và Sol báo xong, Opus chơi lại từ ngày 1, xem nhịp game có cuốn hút không và có đủ cho người chơi vui vài ngày không. Sau đó Opus báo cáo và đề xuất cho anh Thanh.

## Điều phối lại (anh Thanh 23:03)
- Opus viết kịch bản phụ: XONG 126 biến cố VI/EN, 11 nhóm → `assets/home-events.json` (63 KB, sinh từ `tools/gen-home-events.mjs`; sửa lời ở file đó rồi chạy lại).
- Sol: dàn nút (GIỮ 3 nút ở hai mép), màn thua "Nhã bỏ đi", bộ tải home-events.json khi vào màn nhà + luật không lặp; sau đó mệt mỏi, nút Ra biển, Sổ kết cục.
- Neon: nhạc nền (trước), ảnh nhà không có Nhã, tủ đồ Nhã + 4 nét mặt, nguy hiểm/may mắn ngoài biển. Không viết kịch bản.
- Không ai tự đẩy GitHub; Opus gộp và đẩy lên wish.games.nine.vn.
