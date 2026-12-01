// LÕI (Fable). Thế chỗ 50-post.js của Tidewright: bỏ bộ lọc sơn dầu và bloom (quá nặng cho điện thoại).
// Mỗi khung hình chỉ một lượt: cảnh HDR -> phơi sáng -> tonemap -> chỉnh màu -> viền tối -> gamma.
// Hàm tonemap và grade giữ nguyên của bản gốc để biển và trời lên đúng màu.
// Lớp màu sơn mài (ngày 2, Neon) sẽ cắm vào đúng lượt này, không thêm lượt mới.
(function () {
  'use strict';
  const TW = window.TW;
  const params = { exposure: 1.6, vignette: 1, fade: 0, grade: 1 };
  let gl = null, scene = null, prog = null;

  const FS = `
#include <env>
#include <noise>
in vec2 vUV; out vec4 o;
uniform sampler2D uScene;
uniform vec4 uP;   // exposure, vignette, fade, grade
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
  c = mix(vec3(l2), c, mix((1.16 + 0.18*warm)*(1.0 - 0.14*smoothstep(0.62, 0.95, l2)), 1.36, dawn));
  vec3 fl = mix(vec3(0.009, 0.013, 0.022), vec3(0.020, 0.022, 0.030), dawn);
  c = c*(1.0 - fl) + fl;
  return clamp(c, 0.0, 1.0);
}
void main(){
  vec3 c = texture(uScene, vUV).rgb;
  c = (c == c) ? max(c, vec3(0.0)) : vec3(0.0);       // NaN từ shader nào đó không được lan ra màn hình
  c = tonemap(c*uP.x);
  c = pow(c, vec3(1.0/2.2));
  c = mix(c, grade(c, uDawn), uP.w);
  vec2 q = vUV - 0.5;
  c *= 1.0 - uP.y*0.34*smoothstep(0.25, 0.85, dot(q, q)*1.9);
  c *= 1.0 - uP.z;
  c += (twHash(gl_FragCoord.xy*0.731) - 0.5)/255.0;   // dither: nền tối không bị sọc
  o = vec4(c, 1.0);
}`;

  function init() {
    gl = TW.gl;
    scene = TW.glx.target(2, 2, { hdr: true, depth: 'texture', filter: 'LINEAR' });
    post.scene = scene; post.depthTex = scene.depthTex;
    prog = TW.glx.program(TW.glsl.fsvs, FS, 'post-lite');
    ['exposure', 'vignette', 'grade'].forEach((k) => { if (TW.q.has(k)) params[k] = TW.qf(k, params[k]); });
  }
  function resize(cw, ch, scale) {
    const s = scale > 0 ? scale : 1;
    const sw = Math.max(2, Math.round(cw * s)), sh = Math.max(2, Math.round(ch * s));
    scene.resize(sw, sh);
    post.scene = scene; post.depthTex = scene.depthTex;
    TW.env.setSceneSize(sw, sh);
  }
  function begin() {
    scene.bind();
    gl.depthMask(true); gl.colorMask(true, true, true, true);
    gl.clearColor(0, 0, 0, 1); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  function end() {
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, TW.canvas.width, TW.canvas.height);
    prog.use().setTex('uScene', 0, scene.tex);
    prog.set4f('uP', params.exposure, params.vignette, params.fade, params.grade);
    TW.glx.drawFS();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
  }
  const post = (TW.post = { init, resize, begin, end, scene: null, depthTex: null, params });
})();
