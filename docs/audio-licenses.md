# Wish: giấy phép tiếng thu thật (`assets/audio/`)

Tất cả nguồn dưới đây đều phát hành theo **Creative Commons 0 (CC0 1.0, Public Domain Dedication)** trên Freesound. Giấy phép đã được kiểm tra trên từng trang âm thanh ngày 05/12/2026.

- CC0 cho phép dùng thương mại, sửa, cắt, trộn mà **không cần ghi công**. Ở đây vẫn ghi lại nguồn để tra cứu.
- Văn bản giấy phép: https://creativecommons.org/publicdomain/zero/1.0/
- File nào không chắc giấy phép thì không dùng.

## Cách xử lý chung

- Mỗi file được cắt đoạn, lọc cắt trầm 25–300 Hz (tùy file), rồi chuyển sang mono 22 050 Hz, mp3 CBR. Mức nén: 48 kbps cho file thường, 56 kbps cho `thunder`, 64 kbps cho `zither` và `flute`.
- **Vòng lặp nền** gồm `sea-*`, `deep`, `wind` và `rain`:
  - Đoạn được trộn chéo vòng: 2 giây đầu hòa công suất đều với phần nối tiếp, riêng `rain` là 1,5 giây.
  - Mức được chuẩn hóa về khoảng −19 đến −22 dBFS RMS.
  - Hai đầu file được đệm thêm 0,3 giây nội dung vòng.
  - Game chỉ phát đoạn giữa (`loopStart`/`loopEnd`), nên độ trễ của bộ mã hóa mp3 không làm lộ chỗ nối.
- **Tiếng lẻ** (sprite): nhiều đoạn được gộp trong một file, mỗi đoạn cách nhau 0,12 giây lặng. Vị trí từng đoạn ghi trong `REC_SPR` ở `src/tw/60-audio.js`.
- Mã xử lý nằm ngoài repo (script Python + ffmpeg). Có thể dựng lại từ các nguồn và đoạn thời gian ghi dưới đây.

## Danh sách file

| File | Dung lượng | Dùng cho | Nguồn (Freesound) | Tác giả | Giấy phép | Đoạn lấy |
|---|---:|---|---|---|---|---|
| `sea-bay.mp3` | 124 159 B | Nền Vịnh nhà: sóng nhỏ lăn tăn sát bờ | [Seawash (calm)](https://freesound.org/people/craiggroshek/sounds/176617/) #176617 | craiggroshek | CC0 1.0 | 20–42 s, lặp 20 s |
| `sea-open.mp3` | 136 227 B | Nền Khơi xa: sóng dài, nặng, kèm gió | [Wind-sea 04-091007.wav](https://freesound.org/people/ra_gun/sounds/82271/) #82271 | ra_gun | CC0 1.0 | 20–44 s, lặp 22 s |
| `sea-storm.mp3` | 136 227 B | Nền bão (cả 3 vùng) | [Storm at Sea](https://freesound.org/people/Codeine/sounds/331435/) #331435 | Codeine | CC0 1.0 | 4,2–28,2 s, lặp 22 s |
| `deep.mp3` | 136 227 B | Nền Vực Sâu: rền trầm, vọng như dưới nước | [Deep Sea Ambience](https://freesound.org/people/jhumbucker/sounds/193822/) #193822 | jhumbucker | CC0 1.0 | 14–38 s, lặp 22 s |
| `wind.mp3` | 136 227 B | Gió (theo gió giật, bão, Khơi xa) | [winter wind 01c.aiff](https://freesound.org/people/klangfabrik/sounds/117513/) #117513 | klangfabrik | CC0 1.0 | 20–44 s, lặp 22 s |
| `rain.mp3` | 88 110 B | Mưa | [Heavy Rain Sound - Inu Etc.mp3](https://freesound.org/people/inuetc/sounds/507902/) #507902 | inuetc | CC0 1.0 | 10–25,5 s, lặp 14 s |
| `gull.mp3` | 67 107 B | Hải âu (chỉ ban ngày, chủ yếu Vịnh nhà), 3 đoạn | [Seagull on beach](https://freesound.org/people/squashy555/sounds/353416/) #353416 + [Seagulls_short.wav](https://freesound.org/people/Lydmakeren/sounds/510917/) #510917 | squashy555; Lydmakeren | CC0 1.0 | 0,42–3,32 s, 3,33–5,78 s (#353416); 3,9–9,2 s (#510917) |
| `thunder.mp3` | 170 787 B | Sấm xa và sấm gần, 2 đoạn | [Thunder Clap OWB KY 441x16.wav](https://freesound.org/s/194364/) #194364 + [Heavy Thunder Strike - no Rain - QUADRO.wav](https://freesound.org/people/BlueDelta/sounds/446753/) #446753 | Dave Welsh; BlueDelta | CC0 1.0 | 13,5–26,5 s (#194364); 1,1–12,1 s (#446753) |
| `oar.mp3` | 28 551 B | Mái chèo khua nước, 4 nhịp | [Paddles rowing on a calm water stream](https://freesound.org/people/brunoboselli/sounds/249707/) #249707 | brunoboselli | CC0 1.0 | 3,0 s; 5,38 s; 16,95 s; 24,18 s (mỗi nhịp ~1 s) |
| `reel.mp3` | 20 557 B | Máy câu nhả và cuốn dây, dây căng, 2 đoạn | [reel.wav](https://freesound.org/people/j1987/sounds/95564/) #95564 | j1987 | CC0 1.0 | 0,08–1,53 s; 14,62–16,17 s |
| `creak.mp3` | 34 663 B | Thúng / dây buộc kẽo kẹt, 3 đoạn | [Mooring Rope.wav](https://freesound.org/people/Rmutt/sounds/145721/) #145721 + [080101-rowing boat various paddles creak6-M.wav](https://freesound.org/people/martian/sounds/234361/) #234361 | Rmutt; martian | CC0 1.0 | 31,55–33,6 s, 36,3–37,5 s (#145721); 18,3–20,3 s (#234361) |
| `splash.mp3` | 31 842 B | Cá quẫy, cá lên thúng, cá sổng | [Fish Jumping Splash 2.wav](https://freesound.org/people/paulprit/sounds/507091/) #507091 + [Fish Splashing Release 1.wav](https://freesound.org/people/paulprit/sounds/507094/) #507094 | paulprit | CC0 1.0 | 0,98–4,88 s (#507091); 0,55–1,55 s (#507094) |
| `whale.mp3` | 38 425 B | Tiếng cá voi rất xa ở Vực Sâu, 2 đoạn | [Diving with whales.wav](https://freesound.org/people/KEVOY/sounds/82325/) #82325 | KEVOY | CC0 1.0 | 22,6–26,2 s; 7,7–10,1 s (lọc 90–1400 Hz) |
| `zither.mp3` | 59 349 B | Màu đàn tranh trong nhạc nền (nốt A3 và C4, đổi cao độ khi phát) | [GUZHENG - instrument- Single Note - Sound](https://freesound.org/people/nanliu_music/sounds/847157/) #847157 + [Koto C4.wav](https://freesound.org/s/223958/) #223958 | nanliu_music; tài khoản đã xóa trên Freesound | CC0 1.0 | 0–3,6 s (#847157); 0–3,4 s (#223958) |
| `flute.mp3` | 51 199 B | Màu sáo trúc trong nhạc nền (nốt ≈G3 và ≈E4) | [Low Bamboo Flute.wav](https://freesound.org/people/PanPiper5/sounds/659915/) #659915 + [bamboo flute](https://freesound.org/people/iluppai/sounds/148845/) #148845 | PanPiper5; iluppai | CC0 1.0 | 0,05–3,45 s (#659915); 0,42–3,02 s (#148845) |

**Tổng: 15 file, 1 259 657 byte (≈1,26 MB).** Trần cho phép là 1,5 MB.

## Ghi chú

- **Đàn bầu:** không tìm được bản thu CC0 sạch (một nốt đơn), nên đàn bầu được tổng hợp trong `src/audio/music.js` (`playBau`). Cách làm: âm bội tròn, luyến từ dưới lên, rung dần.
- **Đàn tranh:** chưa có nốt đơn CC0 của đàn tranh Việt. File `zither.mp3` dùng guzheng (cùng họ đàn tranh) và koto (CC0). Hai nhạc cụ này được dùng để tạo màu gảy dây.
- **Không dùng:** Freesound #497060 (“traditional Vietnamese instruments”). File này là cả dàn nhạc, không có nốt đơn sạch.
- **Không dùng tiếng thu:** “ting” thưởng, tiếng cá cắn câu (`bite`) và phao rơi. Các tiếng này vẫn tổng hợp như cũ.
