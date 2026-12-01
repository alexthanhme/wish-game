// LÕI (Fable). Không gian tên chung. Mọi file khác chỉ gắn dữ liệu/hàm vào CV.
// Dùng biến toàn cục thay cho import để mở thẳng dev.html từ ổ đĩa vẫn chạy.
var CV = (typeof globalThis !== 'undefined' ? globalThis : window).CV = {
  data: {},   // fish, palette, shapes
  logic: {},  // roll, reel
  audio: {},  // bite
  core: {}    // main
};
