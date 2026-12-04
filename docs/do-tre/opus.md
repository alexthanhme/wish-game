# Độ trễ bấm kéo cá — phần Opus (đọc mã + mô phỏng), 04/12/2026

Mô phỏng: docs/do-tre/opus-sim.cjs (dùng đúng src/logic/reel.js). Người chơi giả lập bấm khi thấy kim vào giữa vùng xanh;
trễ hệ thống L ms + run tay ±35 ms. Đây là mô hình phản xạ (bi quan), người thật còn đoán trước được một phần.

## Nguyên nhân trong mã
1. reel.judge() chấm theo vị trí kim TẠI LÚC xử lý sự kiện, không bù trễ cảm ứng + hiển thị (điện thoại thường 50–100 ms).
2. Kim chỉ nằm trong vùng xanh ~70–150 ms (cá thường ~130, hiếm ~70–100, bão ×1.15 nhanh hơn). Cửa sổ này ngang với trễ máy.
3. Tốc độ kim đổi ngẫu nhiên mỗi 0,2–0,9 s, có khi đảo chiều/khựng → khó đoán trước để bù tay.
4. Trong màn kéo chỉ nút tròn 92 px nhận chạm; chạm mặt biển bị bỏ qua (root pointerdown chỉ cho màn 'show').
5. dt bị chặn 0,05 s; máy < 20 fps thì kim nhảy cục, vẽ không khớp vị trí thật.

## Kết quả (tỉ lệ kéo được cá, 60 fps / 30 fps)
| Hạng, trời | trễ 0 ms | 50 ms | 100 ms |
|---|---|---|---|
| Thường, êm | 98 / 93% | 72 / 50% | 15 / 7% |
| Khá, êm | 90 / 74% | 33 / 15% | 1 / 0% |
| Hiếm, êm | 74 / 37% | 12 / 4% | 0 / 0% |
| Hiếm, bão | 65 / 19% | 8 / 2% | 0 / 0% |

## Đề xuất
A. Bù trễ: lưu vị trí kim 200 ms gần nhất kèm mốc thời gian; khi bấm, chấm theo vị trí tại (ev.timeStamp − 70 ms). Có mục "Chỉnh độ trễ" trong cài đặt (0–150 ms) hoặc tự đo qua 5 lần bấm theo nhịp.
B. Dung sai: tính trúng nếu kim nằm trong vùng xanh ở bất kỳ lúc nào trong 60 ms trước lần bấm.
C. Màn kéo nhận chạm toàn màn hình (trừ nút menu), không chỉ nút 92 px.
D. Phản hồi: khi bấm, đóng băng kim 150 ms tại vị trí đã chấm để người chơi thấy mình sớm/muộn bao nhiêu.
E. Sau khi bù trễ, cân lại độ rộng vùng xanh (có thể hẹp lại ~10%) để độ khó không tụt quá.
