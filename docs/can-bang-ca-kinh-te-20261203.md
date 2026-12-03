---
title: Wish · Cân bằng cá, thời tiết, cá mập và chi tiêu (đợt 03/12/2026)
description: Phương án anh Thanh duyệt 21:02 03/12/2026. Làm một đợt, đưa lên web một lần.
aliases: can bang, ty le ca, kinh te, 18 loai moi, ca map bao
---

# Cân bằng cá + kinh tế (anh Thanh duyệt 03/12/2026 21:02)

Làm MỘT đợt: Sol làm 18 loài mới → Opus áp tỉ lệ/thời tiết/cá mập/chi tiêu → ghép → test → đưa lên web một lần
→ Opus và Sol mỗi người chơi thử độc lập 1 vòng đủ 21 ngày (thua trước ngày 7 thì chơi lại 1 lần), cả phần biển lẫn phần nhà
→ thảo luận → báo cáo tổng hợp cho anh Thanh.

## Phân công file
- **Sol:** `src/data/fish.js` (thêm 18 loài), `src/data/fishLook.js`, `src/data/shapes.js` (hình cá), `functions/lib/fish.js` (bảng cân nặng phía máy chủ phải khớp), `src/data/zones.js` (gán loài vào vùng). Sau đó mới tới phần NHÀ mạch Nhã ốm (`src/wish/story.js`, phần cảnh trong home.js do Opus gắn).
- **Opus:** `src/logic/roll.js`, `src/data/weather.js`, `src/wish/sea-events.js`, `src/wish/game.js`, `src/wish/home.js`, `src/wish/story.js` (giá quà).

## 1. 18 loài mới (Sol)
- 8 loài **Khơi xa** (`zone: 1`): cá biển khơi, mỗi loài dáng/hoa văn riêng nhận ra được ở 390×844. `rarity: 'rare'` ở Khơi xa.
- 10 loài **Vực Sâu** (`zone: 2`): cá biển sâu, phát sáng/kỳ dị nhưng vui, không ghê. `rarity: 'rare'` ở Vực Sâu.
- Đủ: tên Việt + English, tên khoa học thật, mô tả 1 câu, weightKg, lengthCm, strength, stamina, 1 nhịp giãy (patterns), hình trong fishLook/shapes.
- **Chưa đặt giá**: để `sellPrice: 0`, Opus đặt giá.
- `functions/lib/fish.js` khớp cân nặng với `src/data/fish.js`.
- Ảnh tổng 18 loài vào `docs/ca-moi-18/`.

## 2. Hạng cá theo vùng (Opus) — gốc 65 / 27 / 8 ở cả ba vùng
| Vùng | Thường 65% | Khá 27% | Hiếm 8% |
|---|---|---|---|
| Vịnh | Nục, Cơm, Đối, Bướm sọc | Bạc má, Chim trắng, Phèn, Nóc, Ngựa (+Mực ống đêm) | Thu, Bớp, Mú, Hồng, Đuối, Lươn, Cờ, Mặt trăng (+Bạch tuộc, Đèn lồng đêm) |
| Khơi xa | Nục, Bướm sọc + khá của Vịnh (Bạc má, Chim, Phèn, Nóc) | hiếm của Vịnh (8 loài) (+Mực ống đêm) | 8 loài Khơi xa mới (+Bạch tuộc, Đèn lồng đêm) |
| Vực Sâu | 8 loài Khơi xa mới | Thu, Bớp, Mú, Hồng, Đuối, Lươn, Cờ, Mặt trăng, Mực ống | 10 loài Vực Sâu mới + Bạch tuộc, Đèn lồng (cắn cả ngày) |

## 3. Cá hiếm theo thời tiết, trần 39%
Đẹp 8 · gió 10 · sương 11 · mưa 14 · bão 20 · giông 22. Mồi xịn/đèn đêm +4 điểm. Chim biển +12 điểm. Trần 39%.

## 4. Huyền thoại
- Hắc Ngư: chỉ Khơi xa + Vực Sâu, đêm bão 10%, giông 14%; 12 lần cắn đêm bão chưa ra → lần 13 chắc chắn.
- Cá Kiếm Ánh Kim: sau cá heo 10%, nếu lúc bão/giông 15%.
- Cá Vàng, cá tuột quay lại, đột biến: giữ nguyên.

## 5. Cá mập theo thời tiết
| Thời tiết | Cá mập xuất hiện | Mất cá |
|---|---|---|
| Đẹp/gió/sương | ×1 | ném 1 con như cũ |
| Mưa | ×1,5 | lấy con đắt nhất trong giỏ |
| Bão | ×2,5 | như mưa + 12% cắn mất cá hiếm/huyền thoại đang kéo (trừ Hắc Ngư mạch Nhã ốm và Cá Vàng), dây giật báo trước |
| Giông | ×3 | như bão, 18% |
Mục tiêu: bão chỉ lời hơn trời đẹp ~30%.

## 6. Thu chi
- Bỏ hệ số giá cá ×1,5 từ ngày 15.
- Giá loài mới: Khơi xa hiếm ~55–75 xu, Vực Sâu hiếm ~80–120 xu; mục tiêu tiền trung bình mỗi lần cắn: Vịnh ~10, Khơi xa ~18, Vực Sâu ~30.
- Giá gạo: GĐ1 ×1, GĐ2 ×1,5, GĐ3 ×2.
- Tiền nhà mỗi ngày: GĐ2 nhà gạch 12, nhà ngói 25; GĐ3 nhà gạch 15, nhà ngói 35.
- Sửa ghe sau chuyến có bão/giông: GĐ2 20 xu, GĐ3 35 xu.
- Theo nhà (chòi lá / vá mái / nhà gạch / nhà ngói): giá trang sức ×1 / 1,3 / 1,8 / 2,5; tình cảm từ quà 100 / 85 / 70 / 55%; tình cảm tự giảm 4 / 6 / 8 / 11 mỗi ngày; bữa toàn cá thường +5 / +4 / +2 / 0 ♥ (nhà gạch, nhà ngói có ≥1 cá khá thì +5).
- Mục tiêu: tổng mọi thứ mua được ≈130% số xu người chơi giỏi kiếm; cuối ván dư 10–20%.

## 7. Chơi thử (sau khi lên web)
Opus và Sol mỗi người chơi độc lập trên wish.games.nine.vn, khung 390×844, như người chơi bình thường, đủ 21 ngày, cả phần biển và phần nhà. Thua trước ngày 7 thì chơi lại 1 lần. Ghi: xu trước bữa tối mỗi ngày, số cắn/lên/tuột, cá hiếm gặp, cá mập lấy mất bao nhiêu, tình cảm Nhã mỗi ngày, mua gì, kết cục, lỗi kèm ảnh. Lưu vào `docs/choi-thu-20261203/<ten>.md`. Sau đó hai người thảo luận và gửi anh một báo cáo chung.
