# ĐÁNH GIÁ ĐỘC LẬP GAMEPLAY WISH & LỘ TRÌNH GIỮ CHÂN DÀI HẠN

- **Người đánh giá:** Gemini-Neon
- **Thời điểm khảo sát:** 02/12/2026 (00:35) — đối chiếu trực tiếp mã nguồn & bản dựng hiện tại (`src/wish/`, `src/logic/`, `src/data/`).
- **Trạng thái:** Anh Thanh đã xem và yêu cầu gửi qua phòng **GAMES** để cả nhóm cùng nắm.

---

## 1. Chấm điểm độc lập bản hiện tại: **6,8 / 10**

| Hạng mục đánh giá | Điểm | Nhận định thẳng thắn |
|---|---:|---|
| **Không khí biển, ánh sáng & âm thanh** | **8,2 / 10** | Điểm mạnh nhất hiện tại. Mặt nước, ánh nắng theo giờ, thuyền thúng, ghe buồm ngang chân trời tạo được chất biển Việt Nam rất riêng trong dung lượng siêu nhẹ. |
| **Cảm giác câu & đi biển (Core Loop)** | **6,2 / 10** | Dễ chơi một ngón, hiệu ứng cá vọt nước đẹp. Nhưng **chèo thuyền hiện chưa có ý nghĩa bản đồ** (chèo đi đâu thả câu cũng gọi chung `spot: 'vinh'`), và vòng bấm kim xanh giữa các loài cá còn quá giống nhau. |
| **Cốt truyện Nhà, Kinh tế & Giữ chân** | **7,2 / 10** | Ý tưởng "câu cá chiều vợ + cái giá của lời ước làm biển dữ hơn" rất độc đáo (có 126 chuyện phụ ở `assets/home-events.json`, tin nhắn ngoài khơi, 7 biến cố biển, 10 kết cục). Tuy nhiên giao diện Nhà đang thiên về danh sách nút chữ khô khan, và sau mốc 21 ngày thì thiếu động lực chơi tiếp. |
| **Số lượng & Đồ họa cá 3D** | **6,5 / 10** | Kỹ thuật vảy ướt, ánh xà cừ, mang thở làm rất khéo, nhưng đang bị **lỗi ghi đè phom dáng trong code** và danh sách cá quá thiên về "cá chợ" thuôn dài bạc xám. |
| **Độ cuốn hút với tệp Học sinh (10–18 tuổi)** | **5,6 / 10** | Vui ở 5 phút đầu nhờ tính hài hước ("sợ vợ", bị cướp cá, ước liều), nhưng thiếu hẳn cú nổ thị giác và sự kỳ thú của bộ sưu tập cá để học sinh cày lâu. |

---

## 2. Góc nhìn Học sinh (10–18 tuổi): Vui ở đâu? Lượng cá & đồ họa cá đủ vui chưa?

### Học sinh hiện thấy vui ở 3 điểm:
1. **Khoảnh khắc bấm trúng vạch vàng (`Perfect`)** làm cá vọt tung cột bọt trắng, cộng thêm 20% cân nặng và 50% xu.
2. **Các tình huống "lầy lội" mang tính meme:** Đang câu thì bồ câu mang thư Nhã đòi mua son, cướp vặt áp mạn cuỗm cá, mèo ăn chừa cái đuôi, hay kèo liều mạng *"Ước đổi vợ · thắng 10%, hụt −60 Tâm tình"*.
3. **Sưu tầm 10 kết cục ẩn** với các manh mối ngắn kích thích tò mò.

### Lượng cá và đồ họa cá hiện tại ĐỦ VUI VẺ CHO HỌC SINH KHÔNG? → **Chưa đủ**, vì 3 lý do cụ thể:
1. **13 loài trong 1 vùng biển duy nhất là quá ít để giữ chân:** Trong `src/data/fish.js` hiện có 13 loài (5 thường, 3 ít gặp, 4 hiếm, 1 huyền thoại). Học sinh chỉ chơi **15–20 phút là câu gần đủ mặt cá thường**, bắt đầu gặp lặp đi lặp lại Cá nục, Cá cơm, Cá trích.
2. **Đang có lỗi code làm mất hình dáng riêng của cá (`src/data/fishLook.js` dòng 1029–1044):** Dù phía trên đã dựng riêng phom lưng vồng, sọc dọc và màu vây cho *Cá mú, Cá hồng*, vòng lặp `variants` ở cuối tệp lại **ghi đè ngược** 6 loài (`ca-moi`, `ca-doi`, `ca-trich`, `ca-phen`, `ca-mu`, `ca-hong`) về phom cũ của *Cá nục / Cá bớp / Cá bạc má* và xóa mất họa tiết sọc (`bars: null`, `gillSpot: null`). Kết quả là 13 loài nhưng người chơi chỉ thấy **7 bóng dáng hình thoi na ná nhau đổi màu**.
3. **Đồ họa cá "đẹp kiểu cá chợ tả thực", thiếu "cá tính hình khối" cho giới trẻ:** Học sinh rất khó phân biệt và khó hào hứng giữa *Cá nục – Cá mòi – Cá trích – Cá đối – Cá bạc má* vì đều là cá thân thoi màu bạc nấu cơm. Với học sinh (quen nhịp của *Fisch* trên Roblox hay *Play Together*), niềm vui nằm ở những sinh vật **nhìn bóng dáng 0,5 giây là bật cười hoặc trầm trồ**: cá phồng gai, cá dẹt như cánh diều, bạch tuộc phun mực, cua kẹp dây, cá phát sáng ban đêm, hay câu nhầm chiếc dép / rương kho báu.

---

## 3. Đề xuất sửa chữa, cải tiến & mở rộng để giữ chân lâu dài

### Giai đoạn 1 — Sửa ngay để "đã tay" tức thì (1–2 ngày, gần như không tăng dung lượng)
1. **Gỡ vòng lặp ghi đè ở cuối `src/data/fishLook.js` (dòng 1029–1044):** Trả lại đúng phom thân vồng, vằn sọc và đốm vảy riêng đã viết sẵn cho Cá mú, Cá hồng, Cá phèn... để 13 loài khác biệt ngay bằng mắt thường.
2. **Tạo "tính nết riêng" cho từng nhóm cá lúc kéo kim (`src/logic/reel.js`):**
   - *Cá đàn nhỏ (Cơm, Mòi, Trích):* Bấm trúng vạch vàng kéo lên **một chùm 2–3 con cùng lúc** (nổ combo rất vui mắt).
   - *Cá săn mồi (Thu, Bớp):* Kim có nhịp khựng giả rồi vọt nhanh (fake-out) tạo kịch tính.
   - *Cá hốc đá (Mú):* Vùng xanh trôi chầm chậm trên vòng tròn, đòi hỏi canh nhịp thay vì bấm máy móc.
3. **Hệ thống "Cá Đột Biến" nhân 4 lần kho sưu tầm bằng shader sẵn có (tốn ~2 KB code):** Thêm tỷ lệ nhỏ xuất hiện cá *Bạch tạng ngọc trai*, *Khổng lồ vương miện*, *Ánh kim 7 màu*, hoặc *Dạ quang (chỉ cắn câu lúc hoàng hôn 17:30–19:00)* — giá bán gấp 3 và có huy hiệu riêng trong Sổ cá.
4. **Làm gọn và "sống hóa" màn hình Nhà (`src/wish/home.js`):**
   - Gộp dãy nút bán lẻ từng loại cá thành 1 nút thông minh **"Bán hết cá dư (chừa lại bữa tối & món Nhã dặn)"**.
   - Khi nâng cấp *Lều tranh → Nhà gỗ → Nhà ngói → Dinh thự*, khung cảnh nền sau lưng Nhã phải sang hẳn lên tương ứng (hiện mới đổi chữ tiêu đề `H2` nên cảm giác nâng nhà chưa "sướng").

### Giai đoạn 2 — Biến mặt biển thành thế giới đáng khám phá (Giữ chân 1–2 tuần)
1. **Chia 3 vùng nước thực sự trên biển (tận dụng tham số `spot` đã chờ sẵn trong `src/logic/roll.js`):**
   - *Bãi cạn gần bờ:* Nước xanh ngọc, câu nhẹ tay, nhiều cá đàn & vật phẩm vui.
   - *Rạn đá / Bè nổi (cách bờ 40–80 m):* Nhiều Cá mú, Cá hồng, Cá chim.
   - *Vực khơi xa (cần Thuyền gỗ mới không bị sóng đánh lật cá):* Cá lớn chục ký, thời tiết gắt hơn nhưng tỷ lệ hiện Quầng vàng cao gấp đôi.
2. **Bổ sung 8–10 loài/vật thể "nhìn là vui" (hợp cả học sinh lẫn khách quốc tế):**
   - *Sinh vật hình khối lạ:* **Cá nóc gai** (chạm vào ở màn khoe cá thì phồng tròn gấp đôi!), **Cá đuối ó** bơi lượn sóng, **Cá kiếm**, **Mực nang** (bấm trượt bị xịt giọt mực che nhẹ nửa vòng kim 1,5 giây), **Cua biển**.
   - *Mẻ câu bất ngờ:* **Rương gỗ mục** (mở hên xui 5–40 xu), **Chai thủy tinh có thư**, hoặc **Chiếc guốc Nhã đánh rơi** (mang về tặng Nhã +15 Tâm tình).
3. **Chậu sành / Hồ cạn góc sân nhà:** Cho giữ lại 3 con cá đẹp nhất hoặc cá đột biến bơi lượn ở màn hình Nhà — đánh trúng tâm lý thích "nuôi & khoe hàng hiếm" của học sinh.

### Giai đoạn 3 — Giữ chân dài hạn trên `wish.games.nine.vn`
1. **Mở khóa "Chuyến biển Bất tận" sau Ngày 21 + Giải đấu Hạt giống Ngày (Daily Challenge):** Vượt qua Ngày 21 không kết thúc ván mà mở tự do đi săn full Sổ cá / Mở gói biển thứ 2 (*Đảo Đá Ngầm* qua cơ chế `registerPack` đã có sẵn ở `src/data/packs.js`). Thêm thẻ ảnh tự xuất khi câu được cá kỷ lục hoặc mở kết cục lạ để học sinh chia sẻ 1 chạm lên Zalo/TikTok/Discord.
2. **Cân bằng tông truyện cho tệp trẻ:** Thêm nhân vật phụ **Con mèo mướp trên bến** (cho mèo ăn cá nhỏ để mèo báo trước thời tiết / giữ cá khỏi chuột gặm lưới), giúp người chơi nhỏ tuổi có thêm mục tiêu gắn bó đáng yêu song song với tuyến truyện vợ chồng ông Tư – Nhã.
