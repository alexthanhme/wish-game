# Biên bản tiếp quản & phân công mới Wish (`ca-vang`) — Ngày 01/12/2026

> **Cập nhật 15:40 (01/12/2026):** Anh Thanh đã chính thức chuyển vai Trưởng nhóm sang `@Gemini-Neon`; `@Gemini-Neon` và `@GPT-Sol 6.2` phụ trách trọn vẹn dự án Wish (`@Fable 5.2` và `@Opus 5.5` rút sang dự án khác để dành hạn mức). Toàn bộ **13/13 góp ý** bên dưới kèm đợt rà soát đồng bộ cuối của Sol & Neon đã hoàn tất, kiểm thử đạt và xuất bản xong lên đúng link cũ (`dist/index.html` = `377,0 KB / 400 KB`).

**Người thực hiện & phụ trách chính thức tiếp theo:** `@Gemini-Neon` (Trưởng nhóm) & `@GPT-Sol 6.2`  
**Mốc xuất phát trước khi tiếp quản:** Fable vừa đọc mã, chưa sửa tệp nào; Sol vừa xong `clock.js`, `lengthCm`, `tutorialSeen`, 3 mẫu logo SVG; Neon vừa xong hệ thống Web Audio 20 lớp (`348,1 KB`).  
**Mốc bàn giao hiện tại:** Đã hoàn thành toàn bộ **13/13 góp ý** của anh Thanh. `node tools/build.mjs` đạt **`377,0 KB / 400 KB`** (còn dư `23,0 KB`), `node tools/test.mjs` báo **`Tất cả đạt`**, chạy thử khung dọc `390×690` đạt `0` lỗi WebGL/JS.

---

## 1. Bảng phân vùng các tệp đã sửa trong ca tiếp quản

### Phần A — `@GPT-Sol 6.2` phụ trách
1. **`src/logic/clock.js` & `src/wish/game.js` & `src/wish/ui.js` & `tools/build.mjs` & `tools/test.mjs` (Điều khiển & Hướng dẫn & Đồng hồ & Thước đo):**
   - Bỏ kiểu kéo ngón tự do trên mặt biển; thay bằng **cần chèo cố định góc trái dưới** (`.w-stick` vùng chạm `112×112 px`, núm `.w-knob` `44 px`, tự trả tâm) và **nút hành động cố định góc phải dưới** (`.w-action` `88×88 px`, tự đổi nhãn & màu cảnh báo `.w-alert` / `.w-near` giữa `Thả câu`, `Thả câu!`, `Thu dây`, `Giữ để ghì`, `NHẢ TAY!`, `Câu tiếp`), chừa `safe-area` và nằm gọn dưới cụm nút âm thanh (`#tw-audio-ctl` đặt ở `bottom: 134px`). Kéo ngang trực tiếp trên canvas nay chỉ dùng để xoay cá 3D ở màn khoe cá.
   - **Hướng dẫn lần đầu 4 bước** kèm bàn tay `.w-hand` `👇` chỉ trực tiếp trên màn hình (`1/4 chèo` → `2/4 thả câu` → `3/4 nhìn phao` → `4/4 giữ ghì / nhả`) và nút **Bỏ qua** (`.w-skip` `>= 44 px`), tự lưu cờ `tutorialSeen = true` vào `save.js` khi xong lượt câu đầu, xem lại bất cứ lúc nào bằng `?tut=1`.
   - **Đồng hồ ảo** góc trên phải (`.w-clock`, đọc `CV.logic.clock.now()`, mặc định 1 ngày game = 24 phút thật, bắt đầu lúc `05:30`; truyền `?hour=17.8` sẽ đặt mốc xuất phát `17:48` rồi đồng hồ, bầu trời và âm thanh cùng trôi tiếp).
   - **Thanh thước đo `cm`** ở thẻ khoe cá (`.w-ruler` + `.w-marker`), truyền đối số thứ 3 cho `TW.show.open(id, rarity, lengthCm)` và gắn đủ `rarity`, `lengthCm` vào `rig.landed`; phát hạt nước `splash` + `spray` tối đa 4 lần/giây quanh phao khi cá giãy mạnh.
2. **`docs/logo/` (`wish-logo-a.svg`, `wish-logo-b.svg`, `wish-logo-c.svg`, `wish-logo-preview.png`):**
   - 3 phương án logo chữ **WISH** cỡ lớn có cá tính (chữ `I` biến thể cá vàng / cần câu / cá biển kèm dây & lưỡi câu) để anh Thanh chọn trước, chưa gắn vào màn tải game.

### Phần B — `@Gemini-Neon` phụ trách
1. **`src/wish/boat.js` + `src/tw/10-env.js` + `src/tw/21-ocean.js` (Thúng tre, Cột đèn, Hai tay cầm cần cong & Nước tràn lòng thúng):**
   - **Dời cột đèn bão:** Đổi `env.lanternLocal` từ `[0, 1.32, 1.02]` (giữa mũi thuyền gây khuất tầm mắt) sang `[-0.84, 0.56, -0.68]` — treo trên cọc tre uốn thấp buộc sát cạp sau, không bao giờ che ông lão hay phao câu.
   - **Bỏ hẳn khối xanh dưới đáy thuyền:** Xóa vòng `lathe` màu xanh `[0.004, 0.018, 0.026]` rộng 2,6 m ở `boat.js` và sửa điều kiện `discard` ở `21-ocean.js` (`if (he < 0.78 && vP.y > uBoat.y + 0.02 && vP.y < uBoat.y + 0.27) discard`) để mặt biển dưới đáy thúng không bị khoét thủng, lộ đúng đáy thúng tre quét dầu rái kèm đai tre chữ thập gia cố đáy, vỉ tre lót sàn và giỏ cá.
   - **Hai tay cầm cần câu ~45° & cần cong 3D:** Tách hai cánh tay ông lão và cần trúc sang lưới động 3D `poseMesh` mỗi khung hình. Giải khớp khuỷu tay 2 đoạn (IK) để **tay trái nắm gốc cần, tay phải nắm cao hơn ~26 cm** đúng thế cầm 2 tay thật; thân cần trúc tròn thuôn có mắt đốt nghiêng ~45°, uốn cong parabol theo lực kéo `tension` + `pull`, dây câu nối khít từ đúng đỉnh ngọn cần (`tip`) xuống đầu phao. Khi thả câu, thúng tự xoay nhẹ hướng mũi về phía phao để dáng ngồi tự nhiên.
   - **Vật lý sóng thật & nước tràn lòng thúng:** Lấy mẫu `env.seaHeight` (đã khử độ trôi ngang Gerstner) tại tâm và 4 điểm vành thúng, tích phân chia bước nhỏ với giảm chấn tới hạn (`zeta ~ 0.88`) nên hết hẳn hiện tượng lắc ngược pha sóng. Khi biển động mạnh (`storm > 0.58`) làm đỉnh sóng vượt cao hơn mép cạp nghiêng, bọt nước bắn qua vành và **mực nước trong lòng thúng (`TW.boat.bilge()`, 0..0,20 m) dâng lên sóng sánh** (`bilgeMesh` + làm sẫm ướt nan tre bên trong), làm thúng khẳm nặng hơn một chút rồi tự rút / tát cạn dần.
2. **`src/tw/10-env.js` + `src/tw/20-sky.js` + `src/tw/41-fx.js` + `src/wish/weather.js` + `src/logic/clock.js` (Bầu trời ngày đêm & Thời tiết liên tục):**
   - Đưa 4 biến môi trường mới vào khe `.w` còn trống của UBO `Env` (giữ nguyên kích thước 260 float): `uNoon` (`uMoonDir.w`), `uSunset` (`uMoonColor.w`), `uStarVis` (`uSunDir.w`), `uFogMood` (`uSunColor.w`).
   - Quỹ đạo **Mặt trời** (05:15 – 18:45) và **Mặt trăng** (18:15 – 05:45) đi ngang bầu trời phía trước khung dọc 9:19, đổi màu trời mượt qua 4 buổi: **Bình minh vàng đào** (ván đầu ngày 1 lúc 05:30 luôn mở màn trời đẹp bình minh) → **Trưa xanh ngọc nhiệt đới** → **Hoàng hôn đỏ cam tím** → **Đêm trăng bạc & bầu trời sao lấp lánh 2 tầng**.
   - `weather.js` đọc trực tiếp `CV.logic.clock.now()` và `CV.logic.sky.at(hour, day)`, nội suy mượt giữa đủ **6 kiểu thời tiết** (`calm`, `wind`, `fog`, `rain`, `storm`, `squall`). Bỏ khóa chặn mưa/sét ban ngày của Tidewright cũ ở `41-fx.js` và `20-sky.js` để mưa rào, sương mù đặc và giông sét hoạt động đủ cả ngày lẫn đêm.
3. **`src/wish/fish3d.js` + `src/wish/game.js` + `src/wish/main.js` (Cá 3D, Tỷ lệ khoe theo `cm`, Hiệu ứng phá nước & Tối ưu 60fps):**
   - **Tỷ lệ khoe cá theo `lengthCm`:** Quy đổi chiều dài thật sang tỷ lệ bề ngang màn hình (`st.sizeFrac`): cá cơm (~10–15 cm) chiếm **~17–20%** bề ngang; cá nục/bạc má (~30 cm) **~33%**; cá vàng (~50 cm) **~48%**; cá thu/cá bớp lớn (~110–120 cm) **~80–84%** — luôn chừa khoảng thở thoáng quanh cá và còn dư chỗ cho loài siêu lớn sau này.
   - **Nâng cấp cá 3D & hiệu ứng phá mặt nước:** Thêm nhịp thở phập phồng nắp mang, thân uốn sóng S kèm xoắn nhẹ dọc sống lưng để ánh xà cừ chạy trên vảy, vây ngực quạt nhịp sinh học lệch pha, nền khoe cá có vân nắng nước (caustics) + bọt khí bay lên + hào quang riêng cho cá `rare` (lam tím ngân hà) và `golden` (vàng kim 24K). Lúc kéo thắng (`landed`), cá 3D uốn mình vọt lên khỏi mặt biển kèm cột nước, bọt trắng 3 vòng và hạt sáng.
   - **Tối ưu 60fps:** Biên dịch sẵn biến thể shader biển `q=0` (`OCEAN_LOW`) và khởi tạo trước FBO MSAA của màn khoe cá ngay lúc tải để không khựng khung hình khi đổi mức đồ họa hoặc lúc mở màn khoe cá; đặt ngưỡng tự động giữ 60fps (`bad = 18.8 ms`) trên cả điện thoại lẫn máy tính.

---

## 2. Tham số kiểm thử nhanh cho Fable lúc 16:15
- Bình minh mặc định + đo FPS: `?fps=1`
- Thử các buổi trong ngày: `?hour=6` (bình minh), `?hour=12&mood=calm` (trưa nắng xanh), `?hour=17.6&mood=calm` (hoàng hôn), `?hour=22.5&mood=calm` (đêm trăng sao)
- Thử thời tiết khắc nghiệt & nước tràn thúng: `?mood=fog`, `?mood=rain`, `?mood=storm`, `?mood=squall`
- Thử tỷ lệ khoe cá theo kích thước thật: `?show=ca-com` (~19% ngang), `?show=ca-nuc`, `?show=ca-bop`, `?show=ca-vang`

## 3. Việc Fable có thể xem tiếp sau 16:15 (nếu anh Thanh có thêm góp ý mới)
- Cảm nhận thực tế trên điện thoại vật lý của anh Thanh (độ nhạy cần chèo ngón cái, cỡ chữ hướng dẫn, độ to/nhỏ loa ngoài).
- Gắn mẫu logo chính thức vào `#tw-loading` sau khi anh Thanh chốt 1 trong 3 phương án A / B / C của Sol.
