// Gộp mọi file trong tools/files.json thành dist/index.html (một file, chơi được ngay)
// và sinh dev.html (nạp từng file, để sửa và soi lỗi). Chạy: node tools/build.mjs
// Khi gộp: bỏ dấu BOM đầu file, bỏ dòng chú thích và thụt đầu dòng của mã JS (không đụng vào trong chuỗi shader).
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = JSON.parse(readFileSync(join(root, 'tools/files.json'), 'utf8'));


const logo = readFileSync(join(root, "docs/logo/wish-logo-c.svg"), "utf8").trim();
const head = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<meta name="theme-color" content="#0a1424">
<meta name="description" content="Wish · Ông lão đánh cá và người vợ đẹp (The Old Fisherman and His Beautiful Wife) — Free 3D sea fishing & survival web game (VI/EN).">
<link rel="canonical" href="https://wish.games.nine.vn/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Nine Games">
<meta property="og:url" content="https://wish.games.nine.vn/">
<meta property="og:title" content="Wish · Ông lão đánh cá và người vợ đẹp">
<meta property="og:description" content="Chèo thúng câu cá 3D ngoài biển, chăm Nhã và ước Cá Vàng · Free 3D Sea Fishing & Survival Web Game (VI/EN).">
<meta property="og:image" content="https://wish.games.nine.vn/og-wish.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Wish · The Old Fisherman and His Beautiful Wife">
<meta name="twitter:description" content="3D Sea Fishing & Survival Web Game · Play free on mobile & PC (English / Tiếng Việt).">
<meta name="twitter:image" content="https://wish.games.nine.vn/og-wish.jpg">
<title>Wish · Ông lão đánh cá và người vợ đẹp</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600;700&amp;display=swap" media="print" onload="this.media='all'">
<style>
html,body{margin:0;height:100%;background:#0a1424;overflow:hidden;overscroll-behavior:none}
#tw-root{--hud-edge:max(12px,calc(50vw - 310px));position:fixed;inset:0;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#tw-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#tw-ui{position:absolute;inset:0;pointer-events:none;text-shadow:0 1px 3px rgba(3,6,12,.85),0 0 12px rgba(3,6,12,.5)}
#tw-loading,#tw-nogl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#0a1424;color:#f0e6d2;font:600 20px system-ui,sans-serif;letter-spacing:.3em;text-align:center;padding:24px;transition:opacity .45s}
#tw-nogl{letter-spacing:0;font-weight:400;font-size:16px;z-index:60}
#tw-loading svg{width:min(84vw,440px);height:auto;letter-spacing:normal}
#tw-loading.tw-done{opacity:0}
[hidden]{display:none!important}
.w-mood{position:absolute;left:0;right:0;top:calc(62px + env(safe-area-inset-top,0px));text-align:center;font-size:13.5px;letter-spacing:.06em;opacity:0;transition:opacity .9s}
.w-mood.w-show{opacity:.9}
.w-hint{position:absolute;left:0;right:0;top:calc(86px + env(safe-area-inset-top,0px));text-align:center;font-weight:600;font-size:18px;padding:0 16px}
.w-hint.w-big{font-size:25px}
.w-sub{position:absolute;left:0;right:0;top:calc(120px + env(safe-area-inset-top,0px));text-align:center;font-size:14px;opacity:.9;padding:0 16px}
.w-clock{position:absolute;z-index:1;left:calc(var(--hud-edge) + env(safe-area-inset-left,0px));top:calc(10px + env(safe-area-inset-top,0px));box-sizing:border-box;min-height:44px;min-width:136px;padding:5px 12px 21px;border-radius:14px;background:rgba(8,18,28,.62);border:1px solid rgba(224,205,168,.38);font:600 13px/1.25 system-ui;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.w-clock.w-dusk{border-color:#ff9f5a;color:#ffd29d;box-shadow:0 0 12px rgba(255,140,66,.35)}
.w-count{position:absolute;z-index:2;left:calc(var(--hud-edge) + 12px + env(safe-area-inset-left,0px));top:calc(29px + env(safe-area-inset-top,0px));text-align:left;font:600 11.5px/1.2 system-ui;color:#ffe29a;opacity:.96;white-space:nowrap;text-shadow:none}
.w-bar{position:absolute;right:14px;top:32%;height:36%;width:10px;border-radius:6px;background:rgba(3,6,12,.55);outline:1px solid rgba(240,230,210,.35);opacity:0;transition:opacity .25s;overflow:hidden}
.w-bar.w-show{opacity:1}
.w-safe{position:absolute;left:0;right:0;background:rgba(240,230,210,.22)}
.w-fill{position:absolute;left:0;right:0;bottom:0;height:0}
.w-stick,.w-action{position:absolute;pointer-events:auto;touch-action:none;box-sizing:border-box;border-radius:50%;background:rgba(8,22,34,.72);border:2px solid #dbd3b789;color:#fff;-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.w-stick{width:112px;height:112px;background-clip:padding-box;border:6px solid transparent;left:calc(var(--hud-edge) + env(safe-area-inset-left,0px));bottom:calc(68px + env(safe-area-inset-bottom,0px))}
.w-action{width:92px;height:92px;right:calc(var(--hud-edge) + env(safe-area-inset-right,0px));bottom:calc(74px + env(safe-area-inset-bottom,0px));font:700 15px system-ui;cursor:pointer;border-color:#edce86;transition:transform .1s,background .15s,border-color .15s,box-shadow .15s}
.w-skip{position:absolute;right:calc(var(--hud-edge) + env(safe-area-inset-right,0px));bottom:calc(176px + env(safe-area-inset-bottom,0px));min-height:44px;min-width:72px;padding:0 14px;background:rgba(12,28,40,.78);color:#f0e6d2;border:1px solid rgba(224,205,168,.42);border-radius:22px;font-weight:600;pointer-events:auto;cursor:pointer}
.w-action.w-near{color:#ffdb7a;border-color:#efc45c;box-shadow:0 0 16px rgba(255,215,120,.35)}
@media(prefers-reduced-motion:no-preference){.w-hand{animation:w-point .9s ease-in-out infinite alternate}@keyframes w-point{to{translate:0 5px}}}
.w-action:active{background:#355260;transform:scale(.94)}
#tw-root .w-showing .w-actl,#tw-root .w-showing .w-lang{visibility:hidden}
.w-hand{position:absolute;pointer-events:none;font-size:28px;line-height:1;transform:translate(-50%,-100%)}
.w-hand[data-step="1"]{left:calc(var(--hud-edge) + 56px + env(safe-area-inset-left,0px));bottom:calc(126px + env(safe-area-inset-bottom,0px));transform:translateX(-50%)}
.w-hand[data-step="2"],.w-hand[data-step="4"]{right:calc(var(--hud-edge) + 46px + env(safe-area-inset-right,0px));bottom:calc(126px + env(safe-area-inset-bottom,0px));transform:translateX(50%)}
.w-hand[data-step="3"]{left:var(--x);top:var(--y)}
.w-showing .w-clock{visibility:hidden}
.w-ruler{position:relative;margin:6px auto 18px;width:min(42vw,160px);height:7px;color:var(--rc);border-bottom:1px solid;background:repeating-linear-gradient(to right,currentColor 0 1px,transparent 1px 10%)}
.w-ruler:before,.w-ruler:after{position:absolute;top:9px;font:10px system-ui}
.w-ruler:before{content:'0';left:0}.w-ruler:after{content:attr(data-end);right:0}
.w-marker{position:absolute;bottom:0;width:2px;height:10px;background:#ffd778}
.w-knob{position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(240,230,210,.45)}
.w-goldtxt{color:#ffd778}
.w-showing .w-hint,.w-showing .w-sub,.w-showing .w-count,.w-showing .w-mood{visibility:hidden}
.w-btn{pointer-events:auto;cursor:pointer;display:inline-block;box-sizing:border-box;min-height:46px;line-height:20px;padding:12px 18px;border-radius:23px;border:1px solid rgba(240,230,210,.45);background:rgba(8,14,24,.55);color:#f0e6d2;font-size:15px;font-weight:600;text-shadow:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.w-btn:active{background:rgba(240,230,210,.25)}
.w-gold{border-color:#ffd778;color:#ffd778}
.w-card{position:absolute;left:0;right:0;bottom:calc(5% + env(safe-area-inset-bottom,0px));text-align:center;padding:0 22px;opacity:0;transform:translateY(14px);transition:opacity .5s .35s,transform .6s .35s;--rc:#bfe6f2}
.w-card.w-show{opacity:1;transform:none}
.w-r-uncommon{--rc:#9fe6c4}.w-r-rare{--rc:#b9b6ff}.w-r-golden{--rc:#ffd778}
.w-tag{display:inline-block;font-size:12px;letter-spacing:.22em;text-transform:uppercase;color:var(--rc);border:1px solid var(--rc);border-radius:12px;padding:3px 12px 3px 14px;margin-bottom:10px}
.w-name{font:700 40px/1.1 "Times New Roman",Times,serif;letter-spacing:.01em}
.w-r-golden .w-name{color:#ffe29a}
.w-sci{font:italic 15px "Times New Roman",serif;opacity:.75;margin-top:4px}
.w-size{font-size:24px;font-weight:600;margin-top:10px;font-variant-numeric:tabular-nums}
.w-badge{font-size:15px;font-weight:600;color:var(--rc);margin-top:6px;min-height:20px}
.w-desc{font-size:14px;line-height:1.45;opacity:.85;max-width:440px;margin:8px auto 0}
.w-tap{font-size:13px;margin-top:14px;opacity:0;transition:opacity .5s}
.w-panel{position:absolute;inset:0;z-index:18;pointer-events:auto;display:none;overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;background:rgba(6,13,22,.88);text-shadow:none;padding:calc(16px + env(safe-area-inset-top,0px)) 16px calc(28px + env(safe-area-inset-bottom,0px));box-sizing:border-box;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.w-panel.w-show{display:block}
.w-panel>*{max-width:520px;margin-left:auto;margin-right:auto}
.w-phead{display:flex;justify-content:space-between;align-items:center}
.w-ptitle{font:700 24px "Times New Roman",Times,serif}
.w-pstat{font-size:14px;opacity:.85;margin-top:8px;margin-bottom:12px}
.w-row{width:100%;box-sizing:border-box;text-align:left;color:inherit;border-top:0;border-right:0;border-bottom:0;pointer-events:auto;display:flex;align-items:center;justify-content:space-between;padding:12px 14px;margin-bottom:8px;border-radius:12px;background:rgba(240,230,210,.08);border-left:3px solid var(--rc,#bfe6f2);cursor:pointer}
.w-row:hover:not(.w-unknown){background:rgba(240,230,210,.14)}
.w-unknown{opacity:.45;cursor:default;border-left-color:transparent}
.w-cannot{opacity:.55}
.w-rname{font-size:16.5px;font-weight:600}
.w-rsub{font-size:13px;opacity:.78;margin-top:2px}
.w-rprice{font-size:14px;font-weight:600;color:#ffd778;white-space:nowrap;margin-left:10px}
.w-pnote{font-size:13px;opacity:.75;margin-top:8px;margin-bottom:14px}
.w-wish{position:absolute;inset:0;z-index:25;pointer-events:auto;display:none;align-items:center;justify-content:center;background:rgba(10,6,2,.72);text-shadow:none;padding:20px}
.w-wish.w-show{display:flex}
.w-wbox{max-width:420px;text-align:center;border:1px solid rgba(255,215,120,.5);border-radius:18px;padding:22px 20px;background:rgba(24,14,4,.88)}
.w-wlead{font:italic 17px/1.45 "Times New Roman",serif;opacity:.9}
.w-wname{font:700 30px "Times New Roman",Times,serif;color:#ffe29a;margin-top:14px}
.w-wline{font-size:16px;margin-top:6px}
.w-wcost{font-size:14px;color:#ff9f8a;margin-top:8px}
.w-wrow{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:18px}
.w-fps{position:absolute;left:50%;top:calc(56px + env(safe-area-inset-top,0px));transform:translateX(-50%);opacity:.75;font:11px ui-monospace,Menlo,Consolas,monospace;white-space:nowrap}
.w-probe{position:absolute;left:50%;bottom:calc(62px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:70;pointer-events:none;font:12px/1.4 ui-monospace,Menlo,Consolas,monospace;color:#f0e6d2;background:rgba(3,6,12,.72);padding:6px 10px;border-radius:4px;white-space:pre;text-align:center;max-width:94%;overflow:hidden}
.w-action.w-retract{border-color:#abb8bb}
.w-action.w-alert{background:#198754;border-color:#6bf5b0;color:#fff;box-shadow:0 0 20px rgba(88,222,132,.6)}
.w-pulse{outline:2px solid #ffdc94;outline-offset:2px}
@media(prefers-reduced-motion:no-preference){.w-pulse{animation:w-ring 1.2s ease-out infinite}@keyframes w-ring{to{box-shadow:0 0 0 12px transparent}from{box-shadow:0 0 0 0 #ffd778aa}}}
.w-meter{position:absolute;left:var(--meter);top:9px;transform:translateX(-50%);font:10px system-ui}
.w-ruler{background-size:var(--meter) 100%}
.w-ruler[data-end]:not([data-end="1 m"]){border-right:1px solid}
.w-ruler:not([data-end="1 m"]){background-image:linear-gradient(to right,currentColor 2px,transparent 2px),repeating-linear-gradient(to right,currentColor 0 1px,transparent 1px 10%)}
#tw-root,#tw-ui *,#tw-root button{font-family:"Be Vietnam Pro",sans-serif}
.w-home{position:absolute;inset:0;z-index:20;background:rgba(8,22,22,.86);color:#fff3dd;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;pointer-events:auto;text-shadow:none;padding:max(14px,env(safe-area-inset-top)) 14px max(20px,env(safe-area-inset-bottom));box-sizing:border-box;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.w-home article{max-width:500px;margin:0 auto;background:#132a28;border:1px solid rgba(224,205,168,.32);border-radius:18px;padding:16px 18px 20px;box-shadow:0 16px 42px rgba(0,0,0,.45)}.w-home canvas,.w-home img{width:100%;height:auto;border-radius:12px;display:block}.w-home h2{font-size:22px;margin:8px 0 8px}.w-home p{font-size:14px;line-height:1.5;margin:10px 0}.w-home nav{display:flex;gap:8px;flex-wrap:wrap}.w-home button{padding:8px 14px;min-height:44px;border:1px solid #ae9366;border-radius:12px;color:#fff2d5;background:#2b4438;cursor:pointer;font-weight:600}.w-home button:hover:not(:disabled){background:#385748}.w-home button:disabled{opacity:.48;cursor:default}.w-home .primary{background:#f1cb88;color:#282417;font-weight:700}.w-home .primary:hover:not(:disabled){background:#f7da9e}
.w-lang{position:absolute;right:calc(var(--hud-edge) + env(safe-area-inset-right,0px));top:calc(10px + env(safe-area-inset-top,0px));height:44px;min-width:62px;min-height:44px;padding:0 12px;pointer-events:auto;color:#f0e6d2;background:rgba(8,18,28,.62);border:1px solid rgba(224,205,168,.44);border-radius:22px;font:700 13px/1 "Be Vietnam Pro",sans-serif;cursor:pointer;text-shadow:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.w-lang:hover{background:rgba(20,38,54,.82);border-color:#e0cda8}
.w-home .w-home-lang{float:right;margin-top:2px;min-width:58px}
.w-home img,.w-home canvas{clear:both}
.w-dial{position:absolute;transform:translate(-50%,-50%);width:82px;height:82px;border:2.5px solid rgba(255,255,255,.92);border-radius:50%;background:conic-gradient(rgba(10,24,36,.88) 0 var(--lo),#35e88a var(--lo) var(--gold-lo),#ffcd34 var(--gold-lo) var(--gold-hi),#35e88a var(--gold-hi) var(--hi),rgba(10,24,36,.88) var(--hi) 1turn);box-shadow:0 4px 18px rgba(4,12,20,.85),0 0 14px rgba(53,232,138,.28);pointer-events:none}
.w-dial::after{content:'';position:absolute;inset:15px;border-radius:50%;background:rgba(8,20,30,.92);border:1px solid rgba(240,230,210,.25)}
.w-needle{position:absolute;z-index:2;inset:4px calc(50% - 2px) 50%;background:#fff;transform-origin:center bottom;border-radius:3px;box-shadow:0 0 6px #ffe082,0 0 2px #000}
.w-shop,.w-book,.w-housebtn{position:absolute;box-sizing:border-box;top:auto;bottom:calc(10px + env(safe-area-inset-bottom,0px));width:min(30.5vw,142px);height:46px;min-height:46px;margin:0;padding:0 6px;display:inline-flex;align-items:center;justify-content:center;gap:5px;text-align:center;border:1px solid rgba(224,205,168,.48);border-radius:14px;background:rgba(12,28,38,.78);color:#f5ebd6;font:600 13.5px/1.1 "Be Vietnam Pro",system-ui;white-space:nowrap;pointer-events:auto;cursor:pointer;text-shadow:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);transition:background .15s,border-color .15s,transform .1s}
.w-shop:hover,.w-book:hover,.w-housebtn:hover{background:rgba(22,46,62,.9);border-color:#e8d3a7}
.w-shop:active,.w-book:active,.w-housebtn:active{transform:scale(.96)}
.w-shop{left:50%;transform:translateX(-50%)}.w-shop:active{transform:translateX(-50%) scale(.96)}
.w-book{left:calc(50% + min(15.25vw,71px) + 7px);display:none}
.w-book.w-show{display:inline-flex}
.w-housebtn{left:auto;right:calc(50% + min(15.25vw,71px) + 7px)}
.w-shop.w-affordable{border-color:#f5c851}
.w-housebtn.w-ready::after,.w-shop.w-affordable::after{content:'';width:8px;height:8px;border-radius:50%;background:#ffd24c;box-shadow:0 0 7px #ffd24c;flex:none}
.w-shop[hidden],.w-housebtn[hidden],.w-dial[hidden]{display:none!important}
@media(min-width:768px){.w-home{display:flex;align-items:flex-start;justify-content:center;padding-top:28px}.w-home article{width:100%;max-width:520px}}
.w-photo{position:absolute;top:calc(62px + env(safe-area-inset-top,0px));right:calc(var(--hud-edge) + env(safe-area-inset-right,0px));width:44px;height:44px;pointer-events:auto;border-radius:50%;border:1px solid #e0cda866;background:#08121c99;color:white;cursor:pointer}
.w-restore{display:none}
#tw-ui.w-photo-mode > :not(.w-restore){display:none!important}
#tw-ui.w-photo-mode .w-restore{display:block;position:absolute;inset:0;width:100%;height:100%;pointer-events:auto;opacity:0;touch-action:manipulation}
</style>
</head>
<body>
<div id="tw-root">
<canvas id="tw-canvas"></canvas>
<div id="tw-ui"></div>
<div id="tw-loading">${logo}</div>
<div id="tw-nogl" hidden>Máy này chưa bật WebGL2 nên chưa ra khơi được. Hãy thử trình duyệt Chrome hoặc Safari bản mới.</div>
</div>
`;
const tail = `</body>\n</html>\n`;

const dev = head + files.map(f => `<script src="${f}"></script>`).join('\n') + '\n' + tail;
writeFileSync(join(root, 'dev.html'), dev);

// Thu gọn an toàn: chỉ bỏ dòng trống, dòng chỉ có chú thích // và khoảng trắng đầu dòng.
// Bên trong chuỗi shader (giữa hai dấu \`), dòng chú thích cũng bỏ được vì GLSL dùng cùng kiểu chú thích;
// riêng dòng bắt đầu bằng # (lệnh tiền xử lý) phải đứng đầu dòng riêng nên vẫn giữ nguyên xuống dòng.
function slim(src) {
  return src.replace(/^﻿/, '').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('//')).join('\n');
}
const raw = files.map(f => readFileSync(join(root, f), 'utf8'));
const js = files.map((f, i) => `// ---- ${f}\n` + slim(raw[i])).join('\n');
if (js.includes('</script')) throw new Error('Mã nguồn chứa "</script", sẽ làm hỏng file gộp.');
const portrait = readFileSync(join(root, 'assets/nha.webp')).toString('base64');
const bundled = js.replace("'assets/nha.webp'", "'data:image/webp;base64," + portrait + "'");
const out = head + '<script>\n' + bundled + '\n</script>\n' + tail;
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/index.html'), out);
if (existsSync(join(root, 'docs/og-wish.jpg'))) {
  copyFileSync(join(root, 'docs/og-wish.jpg'), join(root, 'dist/og-wish.jpg'));
}

const size = Buffer.byteLength(out), rawSize = raw.reduce((n, s) => n + Buffer.byteLength(s), 0);
console.log(`dist/index.html: ${(size / 1024).toFixed(1)} KB (${files.length} file, mã gốc ${(rawSize / 1024).toFixed(1)} KB)`);

