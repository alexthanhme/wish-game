# Wish — Kịch bản đợt 2a (Opus 5.5, 01/12/2026)

Phần chữ cho vòng "biển ↔ nhà". Các con số chỉ để chơi thử; Sol cân lại theo giá trong `src/data/fish.js`.
Hiệu ứng ghi theo dạng: `lòng ±n`, `xu ±n`, `cờ:<tên>` (biến cố hẹn ngày sau).

## 1. Bối cảnh & nhân vật

- **Ông lão (Tư Lưới)**: nghèo, ít nói, thương vợ. Không hiện hình; chỉ có thoại, chữ nghiêng, ngắn.
- **Vợ (Nhã)**: 25 tuổi, đẹp, biết mình đẹp. Váy lụa hai dây, tóc xõa, môi đỏ. Gợi cảm, tinh nghịch, không hở hang (không 18+). Nói chuyện ngọt nhưng sắc, hay so bì.
  - 5 biểu cảm tranh: `vui` · `hờn` · `giận` · `mừng-quà` · `xách-túi` (bỏ đi).
- **Cá Vàng**: giọng trịch thượng, hài, luôn nói rõ tỷ lệ và cái giá.
- **Tiên cá (2b)**: dịu dàng, bí ẩn, chỉ hiện đêm trăng.

## 2. Cảnh nhà (tranh 2D, cùng một căn, đổi ánh sáng)

| Cảnh | Khi nào | Thoại mẫu |
|---|---|---|
| Sáng bên cửa | Đầu ngày | Nhã: "Dậy rồi hả ông? Hôm nay nhớ mang cá to về nghe." |
| Bữa tối đèn dầu | Đủ bữa | Nhã: "Cá kho nay ngon ghê. Ông cũng được việc đó chớ." |
| Bếp nguội | Thiếu bữa | Nhã (hờn): "Nồi không. Tui lấy chồng chớ đâu phải đi tu." |
| Quà trên bàn | Tặng quà | Nhã (mừng-quà): "Trời… ông mua cho tui hả? Lại đây coi." |
| Ghế trống | Vợ bỏ đi | (Không người. Đèn dầu tắt dần.) |

Ông lão về muộn (trời tối mới về): Nhã: "Đi đâu giờ này? Ngoài biển có ai đợi ông hả?" → `lòng −5`.

## 3. Lời thúc giục ngoài biển (góc trên, highlight)

Màu theo Lòng vợ: xanh ≥ 60 · vàng 30–59 · đỏ < 30.

- Xanh: "Nhà còn gạo. Câu thong thả." / "Nhã dặn: cá to thì về sớm."
- Vàng: "Còn thiếu {n} xu tiền cơm tối." / "Mai {lý do}, cần {n} xu." / "Trời sắp tối. Giỏ còn nhẹ quá."
- Đỏ: "Nhã đang xếp đồ vào túi…" / "Về tay không tối nay là hết chuyện." / "Lái buôn lại ghé nhà hôm qua."

## 4. Thẻ biến cố ở nhà (25 thẻ, chọn 1)

Biến cố cần tiền luôn báo trước 1 ngày (`cờ`), hôm sau mới tính.

1. **Lái buôn tặng lược bạc** — "Gã lái buôn ghé, tặng Nhã cái lược bạc." → Đuổi đi (`lòng −5`) / Mua lược khác cho vợ (`xu −8`, `lòng +8`) / Kệ (`lòng −10`)
2. **Giỗ mẹ vợ** — "Mai giỗ má, cần 10 xu mua lễ." → Hứa (`cờ:gio 10`; mai đủ `lòng +10`, thiếu `lòng −20`) / Bảo làm đơn giản (`lòng −8`)
3. **Áo mới** — "Con Lài bên xóm mới may áo lụa." → Hứa mua (`cờ:ao 12`) / "Em mặc gì cũng đẹp" (50%: `lòng +5` / `lòng −10`)
4. **Mái dột** — "Mưa đêm qua dột ướt giường." → Sửa (`xu −6`) / Để đó (`lòng −6`, mưa lần sau `lòng −6` nữa)
5. **Hàng xóm mượn gạo** → Cho (`xu −3`, vợ không vui `lòng −3`, 30% sau trả 8 xu) / Từ chối (không đổi)
6. **Nhã muốn đi chợ phiên** → Cho đi + 5 xu (`lòng +8`) / Không (`lòng −6`)
7. **Thầy bói ghé** — "Cô này số sang, ở đây phí." → Đuổi (không đổi) / Trả 3 xu xem cho ông (`xu −3`, gợi ý tỷ lệ cá vàng mai +5%)
8. **Nhã ốm** → Mua thuốc (`xu −7`, `lòng +10`) / Tự nấu cháo (`lòng +3`, 40% ốm thêm 1 ngày)
9. **Nồi bể** → Mua nồi (`xu −4`) / Nấu tạm (mai bữa chỉ tính khi giữ 2 cá)
10. **Thư em trai Nhã xin tiền** → Gửi 10 xu (`lòng +12`) / Không (`lòng −8`)
11. **Gương nứt** — Nhã soi gương: "Già đi mất rồi…" → Khen (`lòng +4`) / Mua gương (`xu −6`, `lòng +8`)
12. **Lễ hội làng** → Dẫn đi (mất buổi sáng câu, `lòng +10`) / Ở nhà (`lòng −5`)
13. **Trộm ghé** → (chỉ ở nhà gỗ trở lên) mất 20% xu, hoặc mua khóa trước đó thì không
14. **Quan thu thuế** (nhà ngói trở lên) → Nộp (`xu −15`) / Trốn (50%: thoát / phạt 30 xu)
15. **Nhã nấu món mới** — "Ông nếm thử coi." → Khen (`lòng +5`) / Chê mặn (`lòng −5`, 10% Nhã cười, `lòng +3`)
16. **Cậu ấm nhà giàu đi ngang** → Kéo vợ vào nhà (`lòng −3`) / Kệ (`lòng −8`, `cờ:cau-am` tăng 5% biến cố)
17. **Mèo hoang** → Nuôi (`xu −1/ngày`, Nhã vui `lòng +2/ngày`) / Đuổi
18. **Nhã muốn trang điểm** → Mua phấn (`xu −5`, `lòng +6`) / Không (`lòng −4`)
19. **Ông lão say ngủ quên** (ngẫu nhiên sáng) → ra biển muộn 2 giờ
20. **Cá kho cháy** → mất bữa nếu chỉ giữ 1 cá (`lòng −5`)
21. **Nhã hát bên cửa** → Ngồi nghe (ra biển muộn 1 giờ, `lòng +6`) / Đi biển ngay
22. **Bạn cũ của Nhã về làng** → Mời cơm (`xu −6`, `lòng +8`) / Không (`lòng −6`)
23. **Ghe hàng xóm chìm** → Giúp sửa (`xu −5`, sau 1 tuần được tặng mồi tốt) / Không
24. **Nhã mơ thấy cá vàng** — "Ông ước cho tui cái nhà ngói đi." → Hứa (`cờ:hua-nha` 7 ngày: không nâng nhà thì `lòng −15`) / Lảng
25. **Mùa gió chướng** (sau ngày 10) → 3 ngày tới bão nhiều hơn, cá đắt hơn 20%

Tần suất: lều 5% → nhà gỗ 10% → nhà ngói 18% → dinh thự 30% mỗi ngày, cộng thêm 1%/ngày sống sót (trần +15%).

## 5. Cá Vàng

- Gặp: "Lại là ông. Muốn gì thì nói lẹ, tui còn bơi."
- Ước đổi vợ (hiện trước khi bấm): "Đổi vợ hả? Tỷ lệ **{p}%**. Hỏng thì Nhã biết, mất **60 Lòng vợ**. Lòng vợ đang **{x}**." → Ước / Thôi
- Thành công: "Xong. Đừng hối hận đó."
- Thất bại: "Ui, trượt. Mà… Nhã đứng sau lưng ông nãy giờ."
- Từ chối ước (giữ ván kỷ lục): "Khôn đó. Lần sau gặp."

## 6. Kết cục thua (vợ bỏ đi) — 7 cảnh

1. **Theo lái buôn** — Ghe lái buôn rời bến lúc sáng sớm. Trên bàn còn cái lược bạc.
2. **Về nhà mẹ đẻ** — "Tui về má ít bữa." Ít bữa thành mãi mãi.
3. **Theo cậu ấm** — Kiệu đỏ đi qua đầu làng. Nhã không ngoái lại.
4. **Ước hỏng** — Nhã nghe hết. Bà ném luôn con cá kho vào mặt ông rồi đi.
5. **Đói quá** — "Đẹp mà đói thì đẹp làm gì." Bếp nguội ba ngày.
6. **Giàu quá hóa chán** (dinh thự) — "Nhà to mà ông thì ở ngoài biển suốt."
7. **Bị Cá Vàng biến mất** (hiếm, khi ước đổi vợ lúc lòng < 20) — Chỉ còn cái váy hai dây vắt trên ghế.

Màn thua: tranh ghế trống + "**Ông Tư sống sót {n} ngày.** Kỷ lục: {k}." + nút *Ra biển lại*.

## 7. Kết cục thắng — 3 cảnh

1. **Vợ đẹp hơn** — Cửa mở, một cô gái váy lụa đỏ cười: "Ông là chồng em hả?"
2. **Vợ hiền** — Cơm đã dọn sẵn, đèn đã thắp. "Ông về rồi. Ăn cơm đi kẻo nguội."
3. **Nhã đổi tính** (hiếm, khi lòng = 100 lúc ước) — Cá Vàng: "Đổi gì nữa? Bả thương ông nhất rồi." Nhã ôm ông từ phía sau.

Màn thắng: tranh kết + "**Thắng sau {n} ngày.**" Các kết cục đã gặp lưu vào *Sổ kết cục* qua mọi ván.

## 8. Ghi chú cân độ khó (theo ý anh Thanh)

- Khó ngay từ đầu kiểu "chơi vì khó": chỉ **lượt thả đầu tiên** có chỉ tay hỗ trợ; từ lượt 2 là luật thật. Lòng vợ khởi đầu 70.
- Cá hiếm / huyền thoại: **hụt là bỏ chạy**, lần sau xuất hiện theo tỷ lệ gốc của bảng cá, không đứng chờ để câu mãi.
