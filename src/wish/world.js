// LÕI (Fable). Thế chỗ 30-world.js của Tidewright: một vịnh nước sâu, chưa có đất liền.
// Biển, sóng và hiệu ứng của bản gốc đọc bản đồ thế giới qua TW.world; ở đây trả về "biển sâu ở mọi nơi".
// Khi thêm bờ và đảo (gói vùng biển), chỉ cần thay heightAt và mapTex, các module khác không đổi.
(function () {
  'use strict';
  const TW = window.TW;
  TW.world = {
    beacons: [],
    islands: [],
    vortex: null,
    mapTex: null,
    heightAt() { return -200; },
    init() {
      // 1 điểm ảnh: R = đáy biển -200 m, G = cách bờ 250 m (mức xa nhất mà shader biển coi là "không gần bờ").
      const float = TW.caps.floatRT;
      TW.world.mapTex = float
        ? TW.glx.texture({ w: 1, h: 1, internal: 'RGBA16F', format: 'RGBA', type: 'FLOAT', filter: 'NEAREST', data: new Float32Array([-200, 250, 0, 0]) })
        : null;
      const gl = TW.gl;
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, TW.world.mapTex); gl.activeTexture(gl.TEXTURE0);
    },
  };
})();
