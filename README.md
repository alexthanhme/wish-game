# Wish · Ông lão đánh cá và người vợ đẹp

Game câu cá WebGL2 cho điện thoại màn hình dọc. Ông Tư bắt đầu với 8 xu và phải trả 113 xu trước khi hết ngày 7. Chèo ra biển, thả câu, rồi chạm khi kim vào vùng xanh để kéo cá. Mang cá về nhà bán hoặc dành cho bữa tối với Nhã. Sổ cá lưu các loài đã gặp và kỷ lục.

## Chạy bản phát triển

Từ thư mục dự án, cài công cụ dựng bằng `npm ci --prefix tools`, chạy `node tools/build.mjs`, rồi chạy `python -m http.server 8000`. Mở `http://localhost:8000/dev.html` để dùng mã nguồn, hoặc `http://localhost:8000/dist/` để xem bản đã đóng gói. Thêm `?lang=en` để xem tiếng Anh. Máy chủ tệp tĩnh phục vụ phần chơi cục bộ. Bảng xếp hạng trực tuyến dùng Cloudflare Pages Functions và cơ sở dữ liệu D1.

## Kiểm thử

```sh
node tools/test.mjs
node tools/test-home.mjs
node tools/test-scores.mjs
```

## Cấu trúc

- `src/data/` chứa cá, vùng biển, nội dung và bản dịch. `src/logic/` xử lý lượt câu, nhịp bấm, đồng hồ và tiến trình.
- `src/wish/` kết nối cảnh biển, vòng chơi, màn Nhà, Sổ cá và bảng xếp hạng. `assets/` chứa hình và nội dung tải riêng.
- `src/tw/` chứa nền đồ họa và âm thanh dựa trên Tidewright. Trước khi công khai mã nguồn, cần xác minh quyền phân phối phần Tidewright với tác giả.
- `tools/files.json` quy định thứ tự nạp. `tools/build.mjs` sinh trang phát triển và bản phát hành trong `dist/`.
- `functions/` chứa phần xử lý lượt chơi và điểm trực tuyến. `schema.sql` mô tả cấu trúc cơ sở dữ liệu.
