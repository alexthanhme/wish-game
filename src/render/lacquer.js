// CHỦ FILE: Gemini-Neon (phối cùng Fable phần hậu kỳ src/wish/post.js).
//
// Lớp màu Sơn Mài Vàng Son 1 lượt xử lý (single-pass fullscreen post-process),
// thay thế hoàn toàn bộ lọc sơn dầu Kuwahara 5 lượt + bloom nặng của Tidewright:
//   - Giữ đúng 1 lượt vẽ toàn màn hình (không tạo thêm FBO phụ, không tạo mipmap mỗi khung).
//   - Chỉ 5 mẫu đọc uScene + 5 mẫu đọc uDepth + 1 mẫu đọc uNoiseTex tĩnh -> nhẹ cho Android tầm trung 30fps+.
//   - Tuân thủ nghiêm luật màu 80-15-5:
//       * 80% Nền biển & trời: san phẳng vi nhiễu thành mảng sơn then / ngọc bích bóng mịn, giữ sắc nét dây câu & phao.
//       * 15% Chủ thể: ấm sắc cánh gián / đỏ son / vỏ trứng.
//       *  5% Viền thếp vàng kim (#f2c549): lọc theo bước nhảy độ sâu gần camera + độ ấm sắc độ,
//             CHỈ bắt nhẹ vào gờ thuyền, cần câu, phao và quầng cá vàng — tuyệt đối không viền lên gợn sóng biển.
//       * Vân vóc sơn tĩnh rất mảnh trong vùng tối-trung, không nhấp nháy khi lắc camera.
//
// Cách Fable ghép vào src/wish/post.js (chọn 1 trong 2):
//   Cách A (1 dòng, không cần sửa post.js): nạp file này sau src/wish/post.js và gọi `CV.data.lacquer.install(window.TW)`.
//   Cách B (gộp thẳng shader): lấy `CV.data.lacquer.FS` làm chuỗi FS trong post.js và truyền `uniformsFor(mood, wishes)`.
(function () {
  var GLSL_CHUNK = `
const vec3 CV_GOLD = vec3(0.949, 0.773, 0.286); // #f2c549 vàng lá thếp (5%)
const vec3 CV_LACQUER_BLACK = vec3(0.012, 0.020, 0.038); // nền vóc sơn then sâu

float cvLinDepth(sampler2D depthTex, vec2 uv){
  float d = texture(depthTex, uv).r * 2.0 - 1.0;
  return abs(uProj[3][2]) / max(abs(d + uProj[2][2]), 1e-4);
}

// San phẳng mảng màu kiểu sơn mài mài bóng nhưng bảo toàn biên sắc (dây câu, phao, mạn thuyền)
vec3 cvLacquerPool(sampler2D sceneTex, vec2 uv, vec2 px, float strength, out float warmEdge){
  vec3 c0 = texture(sceneTex, uv).rgb;
  c0 = (c0 == c0) ? max(c0, vec3(0.0)) : vec3(0.0);
  vec2 d = px * 1.25;
  vec3 cL = max(texture(sceneTex, uv - vec2(d.x, 0.0)).rgb, vec3(0.0));
  vec3 cR = max(texture(sceneTex, uv + vec2(d.x, 0.0)).rgb, vec3(0.0));
  vec3 cD = max(texture(sceneTex, uv - vec2(0.0, d.y)).rgb, vec3(0.0));
  vec3 cU = max(texture(sceneTex, uv + vec2(0.0, d.y)).rgb, vec3(0.0));

  vec3 s0 = sqrt(min(c0, vec3(16.0)));
  vec3 sL = sqrt(min(cL, vec3(16.0))), sR = sqrt(min(cR, vec3(16.0)));
  vec3 sD = sqrt(min(cD, vec3(16.0))), sU = sqrt(min(cU, vec3(16.0)));

  vec3 dL = sL - s0, dR = sR - s0, dD = sD - s0, dU = sU - s0;
  float wL = exp(-dot(dL, dL) * 16.0);
  float wR = exp(-dot(dR, dR) * 16.0);
  float wD = exp(-dot(dD, dD) * 16.0);
  float wU = exp(-dot(dU, dU) * 16.0);
  vec3 pooled = (s0 * 1.6 + sL * wL + sR * wR + sD * wD + sU * wU) / (1.6 + wL + wR + wD + wU);
  pooled *= pooled;

  // Độ biến thiên sắc ấm quanh điểm ảnh (đèn mũi thuyền, phao đỏ son, quầng cá vàng)
  vec2 grad = vec2(dot(sR - sL, vec3(0.299, 0.587, 0.114)), dot(sU - sD, vec3(0.299, 0.587, 0.114)));
  float edgeMag = length(grad);
  float warmness = max(s0.r - s0.b, max(sR.r - sR.b, sU.r - sU.b));
  warmEdge = smoothstep(0.05, 0.20, edgeMag) * smoothstep(0.06, 0.22, warmness);

  vec3 base = mix(c0, pooled, clamp(strength, 0.0, 1.0));
  // Subpixel resolve across high-contrast stair steps using the existing cross taps.
  vec3 across = abs(grad.x)>abs(grad.y) ? (cL+cR)*.5 : (cD+cU)*.5;
  base = mix(base, across, .16*smoothstep(.10,.55,edgeMag));
  if (uBloom > .5) {
    vec3 glow = max(cL-1.0,0.) + max(cR-1.0,0.) + max(cU-1.0,0.) + max(cD-1.0,0.);
    base += min(glow,vec3(10.))*.024;
  }
  return base;
}

// Hoàn thiện bề mặt sơn mài ở không gian hiển thị (sau tonemap + grade):
//   uLacquer = (x: độ phẳng sơn mài, y: viền vàng kim, z: vân vóc sơn tĩnh, w: độ tươi bình minh ngày đẹp)
//   uWishTint = (rgb: sắc trời theo điều ước ở gamma space, w: trọng số ám màu 0..1)
vec3 cvLacquerFinish(vec3 g, sampler2D depthTex, vec2 uv, vec2 px, float warmEdge, vec4 uLacquer, vec4 uWishTint){
  const vec3 LW = vec3(0.2126, 0.7152, 0.0722);
  float lum = dot(g, LW);

  // 1. Ám sắc điều ước (chàm -> lục sẫm -> đồng hun -> đỏ bầm) vào vùng tối và trung sắc của trời/biển
  if (uWishTint.w > 0.001) {
    float skyBand = smoothstep(0.35, 0.92, uv.y) * 0.55 + (1.0 - smoothstep(0.38, 0.78, lum)) * 0.45;
    vec3 tinted = mix(g, g * (0.55 + 0.95 * uWishTint.rgb) + uWishTint.rgb * 0.08, uWishTint.w * skyBand);
    // Bảo toàn màu vàng kim và đỏ son của chủ thể để không bị xỉn
    float keepWarm = smoothstep(0.08, 0.28, g.r - g.b);
    g = mix(tinted, g, keepWarm * 0.75);
  }

  // 2. Ngày đẹp (uLacquer.w > 0): nâng nhẹ sắc ngọc bích mặt nước và ánh cam hồng chân trời
  if (uLacquer.w > 0.001) {
    float seaMids = smoothstep(0.06, 0.28, lum) * (1.0 - smoothstep(0.48, 0.80, lum));
    g += vec3(-0.008, 0.022, 0.026) * (seaMids * uLacquer.w);
  }

  // 3. Độ sâu bóng sơn then (nền tối sâu mịn, tương phản nhẹ chữ S kiểu sơn mài mài bóng)
  vec3 gloss = g + 0.14 * uLacquer.x * (g - 0.34) * g * (1.0 - g);
  g = mix(g, max(gloss, CV_LACQUER_BLACK * (1.0 - uDawn * 0.4)), clamp(uLacquer.x, 0.0, 1.0));

  // 4. Viền thếp vàng kim 5%: CHỈ bám biên vật thể gần (thuyền, ông lão, cần, phao) hoặc biên quầng sáng ấm
  if (uLacquer.y > 0.001) {
    float z0 = cvLinDepth(depthTex, uv);
    float zR = cvLinDepth(depthTex, uv + vec2(px.x * 1.4, 0.0));
    float zU = cvLinDepth(depthTex, uv + vec2(0.0, px.y * 1.4));
    float dz = max(abs(zR - z0), abs(zU - z0)) / max(min(z0, min(zR, zU)), 0.6);
    float nearObj = 1.0 - smoothstep(14.0, 42.0, z0);
    float silEdge = smoothstep(0.14, 0.38, dz) * nearObj;
    float goldMask = max(silEdge * 0.42, warmEdge * 0.63 * nearObj) * uLacquer.y;
    g = mix(g, mix(g, CV_GOLD, 0.72) + CV_GOLD * 0.18, clamp(goldMask, 0.0, 0.65));
  }

  // 5. Vân vóc sơn mài tĩnh rất mảnh trong vùng tối-trung (không xuất hiện trên nền trời sáng hay điểm chói)
  if (uLacquer.z > 0.001) {
    vec2 luv = mat2(0.9945, -0.1045, 0.1045, 0.9945) * gl_FragCoord.xy * vec2(0.0028, 0.013);
    float grain = texture(uNoiseTex, luv).r - 0.5;
    float body = smoothstep(0.03, 0.12, lum) * (1.0 - smoothstep(0.32, 0.56, lum));
    g += grain * (0.024 * uLacquer.z * body);
  }

  return clamp(g, 0.0, 1.0);
}
`;

  // Shader hậu kỳ 1 lượt hoàn chỉnh (tương thích 100% với chữ ký của src/wish/post.js)
  var FS = `
#include <env>
#include <noise>
in vec2 vUV; out vec4 o;
uniform sampler2D uScene;
uniform sampler2D uDepth;
uniform float uBloom;
uniform vec4 uP;        // exposure, vignette, fade, grade
uniform vec4 uLacquer;  // poolStrength, goldRim, staticGrain, calmJadeLift
uniform vec4 uWishTint; // rgb (sRGB wish sky tint), w (weight 0..1)
const vec3 LW = vec3(0.2126, 0.7152, 0.0722);

vec3 aces(vec3 x){ return clamp((x*(2.51*x + 0.03))/(x*(2.43*x + 0.59) + 0.14), 0.0, 1.0); }
vec3 tonemap(vec3 c){
  vec3 a = aces(c);
  float pk = max(c.r, max(c.g, c.b));
  vec3 h = c*(aces(vec3(pk)).x/max(pk, 1e-5));
  float keep = 0.60*smoothstep(0.35, 1.6, pk)*(1.0 - 0.75*smoothstep(8.0, 70.0, pk));
  vec3 t = mix(a, h, keep);
  float po = max(t.r, max(t.g, t.b));
  float roll = clamp(0.60*smoothstep(0.70, 1.0, po) + 0.30*smoothstep(2.0, 14.0, pk), 0.0, 0.9)*(1.0 - 0.45*uDawn);
  return mix(t, po*vec3(1.0, 0.955, 0.87), roll);
}
vec3 grade(vec3 g, float dawn){
  float l = dot(g, LW);
  vec3 sh = mix(vec3(0.86, 1.00, 1.14), vec3(0.80, 1.00, 1.07), dawn);
  float warm = clamp((g.r - g.b)*2.5, 0.0, 1.0);
  vec3 hi = mix(vec3(1.0), mix(vec3(1.10, 1.00, 0.86), vec3(1.09, 0.985, 0.87), dawn), max(warm, dawn*0.65));
  vec3 c = g*mix(sh, hi, smoothstep(0.06, mix(0.62, 0.78, dawn), l));
  c *= l/max(dot(c, LW), 1e-4);
  float k = mix(0.15, 0.46, dawn), pv = mix(0.30, 0.50, dawn);
  c += k*2.4*(c - pv)*c*(1.0 - c);
  float l2 = dot(c, LW);
  c = mix(vec3(l2), c, mix((1.16 + 0.18*warm)*(1.0 - 0.14*smoothstep(0.62, 0.95, l2)), 1.14, dawn));
  vec3 fl = mix(vec3(0.009, 0.013, 0.022), vec3(0.020, 0.022, 0.030), dawn);
  c = c*(1.0 - fl) + fl;
  return clamp(c, 0.0, 1.0);
}
` + GLSL_CHUNK + `
void main(){
  float warmEdge = 0.0;
  vec3 c = cvLacquerPool(uScene, vUV, uScreen.zw, uLacquer.x, warmEdge);
  c = tonemap(c * uP.x);
  c = mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
  c = mix(c, grade(c, uDawn), uP.w);
  c = cvLacquerFinish(c, uDepth, vUV, uScreen.zw, warmEdge, uLacquer, uWishTint);
  vec2 q = vUV - 0.5;
  c *= 1.0 - uP.y * 0.14 * smoothstep(0.25, 0.85, dot(q, q) * 1.9);
  c *= 1.0 - uP.z;
  c += (twHash(gl_FragCoord.xy * 0.731) - 0.5) / 255.0;
  o = vec4(c, 1.0);
}`;

  // Tính bộ tham số uniform 1 lượt từ palette.js theo tâm trạng biển và số điều ước
  function uniformsFor(moodId, wishCount) {
    var pal = CV.data.palette;
    var res = pal && pal.resolve ? pal.resolve(moodId || 'calm', wishCount || 0) : null;
    var ws = pal && pal.wishStageFor ? pal.wishStageFor(wishCount || 0) : { sky: '#1b2a4a' };
    var rgb = pal && pal.hexToRgb01 ? pal.hexToRgb01(ws.sky) : [0.106, 0.165, 0.290];
    var isCalm = (moodId || 'calm') === 'calm';
    var isStorm = moodId === 'storm';
    return {
      // [poolStrength, goldRim, staticGrain, calmJadeLift]
      uLacquer: [
        0.72,
        isStorm ? 0.52 : 0.40,
        0.65,
        isCalm ? 0.85 : moodId === 'wind' ? 0.35 : 0.0
      ],
      // [r, g, b, tintWeight]
      uWishTint: [
        rgb[0],
        rgb[1],
        rgb[2],
        res ? res.tintWeight : 0.0
      ],
      exposure: res && res.tw ? res.tw.exposure : 1.58
    };
  }

  // Nâng cấp tại chỗ TW.post (src/wish/post.js) sang shader sơn mài 1 lượt, tự lùi về post-lite nếu GPU lỗi
  function install(TW) {
    if (!TW || !TW.post || TW.post._lacquerInstalled) return false;
    TW.post._lacquerInstalled = true;
    if (TW.glsl) TW.glsl.lacquer = GLSL_CHUNK;

    var post = TW.post;
    var origInit = post.init;
    var origEnd = post.end;
    var lacquerProg = null;
    var savedLevel = 0, lastFramePoll = -999;
    post.params.lacquer = 1;
    post.params.goldRim = 1;
    post.params.grain = 1;

    post.init = function () {
      origInit.call(post);
      if (TW.glx && TW.glsl) {
        lacquerProg = TW.glx.program(TW.glsl.fsvs, FS, 'post-lacquer');
      }
    };
    // Trường hợp TW.post.init đã chạy trước khi gọi install()
    if (post.scene && TW.gl && TW.glx && TW.glsl && !lacquerProg) {
      lacquerProg = TW.glx.program(TW.glsl.fsvs, FS, 'post-lacquer');
    }

    post.end = function () {
      if (!lacquerProg || !lacquerProg.ok || post.params.lacquer <= 0 || !post.scene) {
        return origEnd.call(post);
      }
      var gl = TW.gl, S = TW.state || {}, P = post.params;
      var progress = TW.game?.prog?.();
      if (!progress && (S.frame | 0) - lastFramePoll > 120) {
        lastFramePoll = S.frame | 0;
        savedLevel = CV.logic.save.seaLevel(CV.logic.save.load());
      }
      var moodId = (TW.weather && TW.weather.mood && TW.weather.mood.id) || S.mood ||
        (S.storm >= 0.72 ? 'storm' : S.rain >= 0.35 ? 'rain' : S.storm >= 0.22 ? 'wind' : 'calm');
      var u = uniformsFor(moodId, progress ? CV.logic.save.seaLevel(progress) : savedLevel);
      var k = P.lacquer;
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, TW.canvas.width, TW.canvas.height);
      lacquerProg.use()
        .set1f('uBloom', TW.quality.bloom ? 1 : 0)
        .setTex('uScene', 0, post.scene.tex)
        .setTex('uDepth', 1, post.depthTex || post.scene.tex)
        .set4f('uP', P.exposure, P.vignette, P.fade, P.grade)
        .set4f('uLacquer', u.uLacquer[0] * k, u.uLacquer[1] * (P.goldRim === undefined ? 1 : P.goldRim) * k, u.uLacquer[2] * (P.grain === undefined ? 1 : P.grain) * k, u.uLacquer[3] * k)
        .set4f('uWishTint', u.uWishTint[0], u.uWishTint[1], u.uWishTint[2], u.uWishTint[3] * k);
      TW.glx.drawFS();
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    };
    return true;
  }

  var api = {
    chunk: GLSL_CHUNK,
    FS: FS,
    uniformsFor: uniformsFor,
    install: install
  };

  CV.render = CV.render || {};
  CV.render.lacquer = api;
  CV.data.lacquer = api;
  if (typeof globalThis !== 'undefined' && globalThis.TW && globalThis.TW.post) {
    api.install(globalThis.TW);
  }
})();
