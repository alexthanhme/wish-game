// Gộp mọi file trong tools/files.json thành dist/index.html (một file, chơi được ngay)
// và sinh dev.html (nạp từng file, để sửa và soi lỗi). Chạy: node tools/build.mjs
// Cài công cụ dựng bằng npm ci --prefix tools.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { parse } from 'acorn';
import { simple } from 'acorn-walk';
import { minify } from 'terser';
import vm from 'node:vm';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const optionalStory = new Set(['src/data/events.js','src/data/endings.js']);
const files = JSON.parse(readFileSync(join(root, 'tools/files.json'), 'utf8'))
  .filter(file => !optionalStory.has(file) || existsSync(join(root,file)));


const logo = readFileSync(join(root, "docs/logo/wish-logo-c.svg"), "utf8").trim();
const sloganText = {
  vi: 'Ông lão đánh cá và người vợ đẹp',
  en: 'The Old Fisherman and His Beautiful Wife'
};
const context = {TW:{}};context.window = context;
vm.runInNewContext(readFileSync(join(root, 'src/wish/slogan-svg.js'), 'utf8'), context);
const slogan = lang => context.TW.sloganSVG({lang}).replace('<svg ', '<svg x="0" y="135" width="440" height="54" ');
const logoText = /<text\b[^>]*>[\s\S]*?<\/text>/;
const brand = logo.replace(logoText, slogan('vi'));
const brandEn = logo.replace(sloganText.vi, sloganText.en).replace(logoText, slogan('en'));
const startSlogan = lang => {
  const name = 'wish-slogan-' + lang;
  return slogan(lang).replace('<svg ', '<svg class="' + name + '" ')
    .replace(/<path d="([^"]+)" stroke="#103749"([^>]+)\/><path d="\1"([^>]+)\/>/,
      '<defs><path id="' + name + '" d="$1"/></defs><use href="#' + name + '" stroke="#103749"$2/><use href="#' + name + '"$3/>');
};
const startLogo = logo.replace('<svg ', '<svg class="w-launch-logo" ')
  .replace(/<title>.*?<\/title>/, '<title>Wish</title>')
  .replace(/(<path d="M160 120[^>]*\/><circle[^>]*\/>)/, '<g class="w-launch-fish">$1</g>')
  .replace(logoText, startSlogan('vi') + startSlogan('en'));
const startStyle = `
html,body{margin:0;height:100%;background:#0a1424;overflow:hidden;overscroll-behavior:none}
#tw-root{position:fixed;inset:0;overflow:hidden}
#tw-canvas,#tw-star-jelly{position:absolute;inset:0;width:100%;height:100%;display:block}
#tw-star-jelly{pointer-events:none}
[hidden]{display:none!important}
#tw-loading{position:absolute;inset:0;z-index:22;display:grid;place-items:center;box-sizing:border-box;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);text-align:center;background:linear-gradient(0deg,#14292866,transparent)}
#tw-loading::before{content:'';position:absolute;inset:0;z-index:-1;background:#0a1424;transition:opacity .4s ease}
#tw-loading.w-start::before{opacity:0}
#tw-loading:not(.w-start):not([hidden])~#tw-canvas{visibility:hidden}
.w-launch{--controls-space:186px;position:relative;width:min(84vw,440px);padding-bottom:var(--controls-space);opacity:0}
.w-loading-ready .w-launch{opacity:1}
.w-launch-logo{display:block;width:100%;height:auto}
.wish-slogan-en,:lang(en) .wish-slogan-vi{display:none}
:lang(en) .wish-slogan-en{display:inline}
.w-launch-controls{position:absolute;inset:calc(100% - var(--controls-space)) 0 auto;display:flex;flex-direction:column;align-items:center;opacity:0;visibility:hidden;transition:opacity .3s ease}
.w-start .w-launch-controls{visibility:visible;opacity:1}
.w-launch-art{position:relative}
.w-launch-water{position:absolute;inset:68% 22% auto;height:9px;overflow:hidden;transition:opacity .3s ease,visibility 0s .3s;pointer-events:none}
.w-launch-tide{display:block;width:200%;height:100%;color:#7fe3cf;will-change:transform;animation:w-launch-tide 2.8s linear infinite}
.w-launch-fish{transform-box:fill-box;transform-origin:center}
#tw-loading:not(.w-start) .w-launch-fish{will-change:transform;animation:w-launch-fish 2.8s ease-in-out infinite alternate}
.w-start .w-launch-fish{transition:transform .3s ease;transform:none}
@keyframes w-launch-tide{to{transform:translateX(-50%)}}
@keyframes w-launch-fish{from{transform:translateY(0) rotate(-2deg)}to{transform:translateY(-4px) rotate(3deg)}}
.w-launch-wait{position:absolute;inset:calc(100% - var(--controls-space) + 19px) 0 auto;color:#bce8df;font:600 13px/1.35 system-ui,sans-serif;transition:opacity .3s ease,visibility 0s .3s}
.w-launch-retry{min-height:44px;padding:6px 16px;border:1px solid #7fe3cf;border-radius:24px;background:#163b43;color:#e3fff6;font:inherit;cursor:pointer}
.w-start :is(.w-launch-wait,.w-launch-water){opacity:0;visibility:hidden;pointer-events:none}
#tw-loading:not(.w-slow) [data-load=slow],.w-slow [data-load=normal]{display:none}
@media(prefers-reduced-motion:reduce){
  .w-launch-tide{will-change:opacity;animation:w-launch-glow 2s ease-in-out infinite alternate}
  #tw-loading:not(.w-start) .w-launch-fish{animation:none}
  #tw-loading::before,.w-launch-controls,.w-launch-fish,.w-launch-wait,.w-launch-water{transition:none}
  @keyframes w-launch-glow{from{opacity:.53}to{opacity:.82}}
}
`;
const head = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<meta name="theme-color" content="#0a1424">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Wish">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="description" content="Wish · Ông lão đánh cá và người vợ đẹp (The Old Fisherman and His Beautiful Wife) — Free 3D sea fishing & survival web game (VI/EN).">
<link rel="canonical" href="https://wish.games.nine.vn/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Nine Games">
<meta property="og:url" content="https://wish.games.nine.vn/">
<meta property="og:title" content="Wish · Ông lão đánh cá và người vợ đẹp">
<meta property="og:description" content="Chèo thúng câu cá 3D ngoài biển, chăm Nhã và ước Cá Vàng · Free 3D Sea Fishing & Survival Web Game (VI/EN).">
<meta property="og:image" content="https://wish.games.nine.vn/og-wish.jpg?v=2">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Wish · The Old Fisherman and His Beautiful Wife">
<meta name="twitter:description" content="3D Sea Fishing & Survival Web Game · Play free on mobile & PC (English / Tiếng Việt).">
<meta name="twitter:image" content="https://wish.games.nine.vn/og-wish.jpg?v=2">
<title>Wish · Ông lão đánh cá và người vợ đẹp</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&amp;display=swap" media="print" onload="this.media='all'">
<style>${startStyle}</style>
<style id="wish-game-style">
#tw-root{--hud-edge:max(12px,calc(50vw - 310px));position:fixed;inset:0;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#tw-root.w-star-jelly #tw-ui{opacity:0;visibility:hidden;pointer-events:none}
#tw-root.w-star-jelly #tw-ui *{pointer-events:none}
.w-star-memory{display:flex;align-items:center;gap:.65rem;margin:.75rem 0;padding:.65rem .8rem;border:1px solid #7fe9d866;border-radius:12px;background:linear-gradient(110deg,#1e535ab8,#162c4acc);color:#c8fff4;font-weight:700;text-align:left;box-shadow:inset 0 0 18px #81ffe617,0 2px 9px #091b2b88}
.w-star-memory-icon{color:#ffe3a2;font-size:1.25em;text-shadow:0 0 10px #ffba56a8}
#tw-ui{position:absolute;inset:0;pointer-events:none;text-shadow:0 1px 3px rgba(3,6,12,.85),0 0 12px rgba(3,6,12,.5)}
#tw-nogl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#0a1424;color:#f0e6d2;font:600 20px system-ui,sans-serif;letter-spacing:.3em;text-align:center;padding:24px;transition:opacity .45s}
#tw-nogl{letter-spacing:0;font-weight:400;font-size:16px;z-index:60}
.w-mood{position:absolute;left:0;right:0;top:calc(62px + env(safe-area-inset-top,0px));text-align:center;font-size:13.5px;letter-spacing:.06em;opacity:0;transition:opacity .9s}
.w-mood.w-show{opacity:.9}
.w-hint{position:absolute;left:0;right:0;top:calc(86px + env(safe-area-inset-top,0px));text-align:center;font-weight:600;font-size:18px;padding:0 16px}
.w-hint.w-big{font-size:25px}
.w-sub{position:absolute;left:0;right:0;top:calc(120px + env(safe-area-inset-top,0px));text-align:center;font-size:14px;opacity:.9;padding:0 16px}
.w-clock{position:absolute;z-index:1;left:calc(var(--hud-edge) + env(safe-area-inset-left,0px));top:calc(10px + env(safe-area-inset-top,0px));box-sizing:border-box;min-height:44px;min-width:136px;padding:5px 12px 21px;border-radius:14px;background:rgba(8,18,28,.62);border:1px solid rgba(224,205,168,.38);font:600 13px/1.25 system-ui;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.w-clock.w-dusk{border-color:#ff9f5a;color:#ffd29d;box-shadow:0 0 12px rgba(255,140,66,.35)}
.w-nha{position:absolute;z-index:2;left:calc(var(--hud-edge) + env(safe-area-inset-left,0px));top:calc(62px + env(safe-area-inset-top,0px));width:48px;pointer-events:none}
.w-nha img{width:44px;height:44px;border-radius:50%;object-fit:cover;object-position:50% 22%;border:2px solid #f1cb88;display:block;background:#132a28;box-shadow:0 2px 8px rgba(0,0,0,.4)}
.w-nha-bar{margin:3px 2px 0;height:5px;border-radius:3px;background:rgba(0,0,0,.45);overflow:hidden}.w-nha-fill{height:100%;background:#ff8fb1;transition:width .6s}
.w-nha.w-low img{border-color:#ff5a4f;box-shadow:0 0 12px rgba(255,80,70,.7)}.w-nha.w-low .w-nha-fill{background:#ff5a4f}
.w-nha.w-shake{animation:wNhaShake .5s}@keyframes wNhaShake{20%,60%{transform:translateX(-4px)}40%,80%{transform:translateX(4px)}}
.w-news{position:absolute;z-index:6;left:50%;top:calc(150px + env(safe-area-inset-top,0px));width:min(88vw,420px);box-sizing:border-box;transform:translate(-50%,-24px);opacity:0;pointer-events:none;transition:transform .35s,opacity .35s;padding:9px 13px;border-radius:14px;background:rgba(255,246,228,.94);color:#2b2118;font:500 14px/1.4 "Be Vietnam Pro",system-ui;text-shadow:none;box-shadow:0 8px 22px rgba(0,0,0,.35)}
.w-news.w-show{transform:translate(-50%,0);opacity:1;pointer-events:auto}.w-news-who{color:#b0442b;margin-right:5px}
.w-news-ask{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}.w-news-ask:empty{display:none}.w-news-ask button{flex:1 1 40%;min-height:44px;border-radius:11px;border:1px solid #ae9366;background:#2b4438;color:#fff2d5;font:600 13px/1.2 "Be Vietnam Pro",system-ui;cursor:pointer;padding:6px 8px}
.w-showing .w-news,.w-showing .w-nha{visibility:hidden}
.w-count{position:absolute;z-index:2;left:calc(var(--hud-edge) + 12px + env(safe-area-inset-left,0px));top:calc(29px + env(safe-area-inset-top,0px));text-align:left;font:600 11.5px/1.2 system-ui;color:#ffe29a;opacity:.96;white-space:nowrap;text-shadow:none}
.w-stick,.w-action{position:absolute;pointer-events:auto;touch-action:none;box-sizing:border-box;border-radius:50%;background:rgba(8,22,34,.72);border:2px solid #dbd3b789;color:#fff;-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.w-stick{width:112px;height:112px;background-clip:padding-box;border:6px solid transparent;left:calc(var(--hud-edge) + env(safe-area-inset-left,0px));bottom:calc(68px + env(safe-area-inset-bottom,0px))}
.w-action{width:92px;height:92px;right:calc(var(--hud-edge) + env(safe-area-inset-right,0px));bottom:calc(74px + env(safe-area-inset-bottom,0px));font:700 15px system-ui;cursor:pointer;border-color:#edce86;transition:transform .1s,background .15s,border-color .15s,box-shadow .15s}
.w-skip{position:absolute;right:calc(var(--hud-edge) + env(safe-area-inset-right,0px));bottom:calc(176px + env(safe-area-inset-bottom,0px));display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 14px 0 18px;background:linear-gradient(180deg,rgba(22,46,58,.82),rgba(10,24,34,.86));-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);color:#f6e7c4;border:1px solid rgba(240,204,130,.55);border-radius:22px;box-shadow:0 4px 14px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.08);font:600 14px/1 "Be Vietnam Pro",system-ui,sans-serif;letter-spacing:.2px;pointer-events:auto;cursor:pointer;transition:background .2s,border-color .2s}.w-skip:after{content:'';width:7px;height:7px;border:solid #f0cc82;border-width:2px 2px 0 0;transform:rotate(45deg);margin-left:-1px;box-shadow:4px -4px 0 -2px transparent}.w-skip:hover,.w-skip:focus-visible{border-color:#f0cc82;background:linear-gradient(180deg,rgba(32,62,74,.9),rgba(14,32,44,.9))}
.w-boost{position:absolute;z-index:1;left:50%;top:calc(var(--head,10px) + 84px);transform:translateX(-50%);padding:5px 12px;border-radius:14px;background:rgba(40,30,8,.72);border:1px solid rgba(240,204,130,.6);color:#ffe29a;font:600 12px/1.2 system-ui;white-space:nowrap;pointer-events:none;box-shadow:0 0 12px rgba(255,210,120,.25)}.w-boost[hidden]{display:none}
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
.w-row{width:100%;box-sizing:border-box;text-align:left;color:inherit;border-top:0;border-right:0;border-bottom:0;pointer-events:auto;display:flex;align-items:center;justify-content:space-between;min-height:44px;padding:12px 14px;margin-bottom:8px;border-radius:12px;background:rgba(240,230,210,.08);border-left:3px solid var(--rc,#bfe6f2);cursor:pointer}
.w-row:hover:not(.w-unknown){background:rgba(240,230,210,.14)}
.w-unknown{opacity:.86;cursor:default;border-left-color:rgba(160,200,225,.24)}.w-unknown .w-rname,.w-unknown .w-rsub{opacity:.66}
.w-rico{flex:0 0 58px;height:36px;display:flex;align-items:center;justify-content:center;margin-right:10px}.w-silh{display:block;max-width:58px;max-height:36px}.w-silh-off{filter:drop-shadow(0 0 4px rgba(130,205,245,.34))}
.w-cannot{opacity:.55}
.w-rname{font-size:16.5px;font-weight:600}
.w-rsub{font-size:13px;opacity:.78;margin-top:2px}
.w-rprice{font-size:14px;font-weight:600;color:#ffd778;white-space:nowrap;margin-left:10px}
.w-pnote{font-size:13px;opacity:.75;margin-top:8px;margin-bottom:14px}
.w-home-foot{display:flex;gap:14px;justify-content:center;margin-top:26px;opacity:.55}
#tw-root .w-home .w-home-foot button{all:unset;cursor:pointer;pointer-events:auto;font:600 11px/1 "Be Vietnam Pro",sans-serif;color:#d8cdb8;padding:10px 4px;text-decoration:underline;text-underline-offset:3px}
#tw-root .w-home .w-home-foot button+button{color:#e9b4a6}
.w-wish{position:absolute;inset:0;z-index:25;pointer-events:auto;display:none;align-items:center;justify-content:center;background:rgba(10,6,2,.72);text-shadow:none;padding:20px}
.w-wish:not([hidden]){display:flex}
.w-wbox{max-width:420px;text-align:center;border:1px solid rgba(255,215,120,.5);border-radius:18px;padding:22px 20px;background:rgba(24,14,4,.88)}
.w-wlead{font:italic 17px/1.45 "Times New Roman",serif;opacity:.9}
.w-wname{font:700 30px "Times New Roman",Times,serif;color:#ffe29a;margin-top:14px}
.w-wline{font-size:16px;margin-top:6px}
.w-wcost{font-size:14px;color:#ff9f8a;margin-top:8px}
.w-wrow{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:1fr;gap:10px;margin-top:18px}.w-wrow button{width:100%;min-height:44px;box-sizing:border-box}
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
.w-lang{position:absolute;right:calc(var(--hud-edge) + env(safe-area-inset-right,0px));top:calc(10px + env(safe-area-inset-top,0px));height:24px;min-width:0;min-height:0;padding:0 8px;pointer-events:auto;color:#f0e6d2;opacity:.8;background:rgba(8,18,28,.45);border:1px solid rgba(224,205,168,.3);border-radius:12px;font:700 10px/1 "Be Vietnam Pro",sans-serif;cursor:pointer;text-shadow:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.w-lang::after{content:"";position:absolute;inset:-10px}
.w-lang:hover{background:rgba(20,38,54,.82);border-color:#e0cda8}
.w-home img,.w-home canvas{clear:both}
.w-dial{position:absolute;transform:translate(-50%,-50%);width:82px;height:82px;border:2.5px solid rgba(255,255,255,.92);border-radius:50%;background:conic-gradient(rgba(10,24,36,.88) 0 var(--lo),#35e88a var(--lo) var(--gold-lo),#ffcd34 var(--gold-lo) var(--gold-hi),#35e88a var(--gold-hi) var(--hi),rgba(10,24,36,.88) var(--hi) 1turn);box-shadow:0 4px 18px rgba(4,12,20,.85),0 0 14px rgba(53,232,138,.28);pointer-events:none}
.w-dial::after{content:'';position:absolute;inset:15px;border-radius:50%;background:rgba(8,20,30,.92);border:1px solid rgba(240,230,210,.25)}
.w-needle{position:absolute;z-index:2;inset:4px calc(50% - 2px) 50%;background:#fff;transform-origin:center bottom;border-radius:3px;box-shadow:0 0 6px #ffe082,0 0 2px #000}
.w-shop,.w-book,.w-housebtn{position:absolute;box-sizing:border-box;top:auto;bottom:auto;width:62px;min-height:52px;margin:0;padding:6px 4px;display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;text-align:center;border:1px solid rgba(224,205,168,.42);border-radius:14px;background:rgba(12,28,38,.7);color:#f5ebd6;font:600 11px/1.15 "Be Vietnam Pro",system-ui;white-space:normal;pointer-events:auto;cursor:pointer;text-shadow:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);transition:background .15s,border-color .15s,transform .1s}
.w-shop:hover,.w-book:hover,.w-housebtn:hover{background:rgba(22,46,62,.9);border-color:#e8d3a7}
.w-shop:active,.w-book:active,.w-housebtn:active{transform:scale(.94)}
.w-book{display:none}
.w-book.w-show{display:inline-flex}
.w-shop.w-affordable{border-color:#f5c851}
.w-housebtn.w-ready::after,.w-shop.w-affordable::after{content:'';position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:50%;background:#ffd24c;box-shadow:0 0 7px #ffd24c;flex:none}
.w-shop[hidden],.w-housebtn[hidden],.w-dial[hidden]{display:none!important}
@media(min-width:768px){.w-home{display:flex;align-items:flex-start;justify-content:center;padding-top:28px}.w-home article{width:100%;max-width:520px}}
.w-photo{position:absolute;top:calc(62px + env(safe-area-inset-top,0px));right:calc(var(--hud-edge) + env(safe-area-inset-right,0px));width:44px;height:44px;pointer-events:auto;border-radius:50%;border:1px solid #e0cda866;background:#08121c99;color:white;cursor:pointer}
.w-crown{position:absolute;right:calc(var(--hud-edge) + 88px);top:calc(var(--head) + 18px);width:44px;height:44px;padding:6px;border:6px solid transparent;background:#102c34ad;background-clip:padding-box;border-radius:50%;pointer-events:auto;cursor:pointer}.w-crown svg{width:100%;height:100%;filter:drop-shadow(0 1px 1px #35200b)}
@media(prefers-reduced-motion:no-preference){.w-crown svg>path:last-child{animation:wGlint 3s ease-in-out infinite}}@keyframes wGlint{50%{opacity:.35}}
.w-rank{box-sizing:border-box;position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;overflow:auto;color:#fbefce;background:radial-gradient(ellipse at top,#20545c,#0c2832 60%,#091f28);padding:calc(18px + env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) calc(18px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));font:15px/1.45 system-ui}.w-fish-head{display:flex;align-items:center;gap:8px}.w-fish-head:empty{display:none}.w-rank li:first-child:not(.w-empty){background:linear-gradient(90deg,#ad852536,transparent);color:#ffe2a2}.w-name{box-sizing:border-box;width:min(88vw,330px);padding:20px;color:#fff1cf;background:#173d46;border:1px solid #ceb575;border-radius:16px;font:16px system-ui}.w-name::backdrop{background:#06141ab8}.w-name strong,.w-name input,.w-name small{display:block;margin-bottom:8px}.w-name input{box-sizing:border-box;width:100%;min-height:44px;padding:8px}.w-name button{min-height:44px;padding:6px 14px;margin-right:5px;border-radius:8px}.w-rank-toast{position:fixed;z-index:999;top:calc(92px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 112px);box-sizing:border-box;margin:0;padding:9px 14px;border-radius:12px;background:#14353e;color:#ffe4a0;text-align:center;pointer-events:none}.w-rank article{max-width:540px;margin:auto}.w-rank header,.w-rank li{display:flex;align-items:center;justify-content:space-between;gap:10px}.w-rank h2{font:700 30px "Be Vietnam Pro",sans-serif;color:#ffe1a4}.w-rank h3{font:700 19px "Be Vietnam Pro",sans-serif;margin-bottom:5px}.w-rank nav,.w-entry{display:flex;flex-wrap:wrap;justify-content:center;gap:5px}.w-rank nav{justify-content:flex-start;margin-bottom:8px}.w-rank button,.w-entry :is(input,button){box-sizing:border-box;min-height:44px;border:1px solid #a0b5ae77;border-radius:10px;padding:5px 12px;color:inherit;background:#173942;font:inherit;cursor:pointer}.w-rank button[aria-pressed=true]{color:#312713;background:#edce87}.w-rank header button{font-size:24px;min-width:44px}.w-rank ol{padding:0}.w-rank li{padding:10px 8px;border-bottom:1px solid #ffffff22}.w-rank li span{flex:1;overflow-wrap:anywhere}.w-rank li strong{font-size:.88em}.w-rank p{color:#cee1d9}.w-record-slot{pointer-events:auto}.w-entry:empty{display:none}.w-entry strong{width:100%;color:#ffdf91}.w-entry input{width:9em;color:#fff;background:#15313e}.w-entry button{color:#fff}
.w-rank-name{box-sizing:border-box;position:fixed;z-index:1000;top:calc(14px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);margin:0;width:min(92vw,380px);display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;padding:14px 16px;border:1px solid #e8c56a88;border-radius:16px;background:linear-gradient(#173c45f2,#0c2832f2);color:#fbefce;font:15px/1.4 system-ui,sans-serif;box-shadow:0 10px 32px #0008;text-align:center}
.w-rank-name::backdrop{background:#0004}
.w-rank-name strong{width:100%;font-size:17px;color:#ffd77a}
.w-rank-name .w-rank-board{width:100%;font-style:normal;font-size:13px;opacity:.85}
.w-rank-name input{flex:1 1 100%;box-sizing:border-box;min-height:44px;border:1px solid #a0b5ae77;border-radius:10px;padding:6px 12px;background:#0b222a;color:inherit;font:inherit;text-align:center}
.w-rank-name small{width:100%;color:#ffb38a}.w-rank-name small:empty{display:none}
.w-rank-name button{flex:1 1 40%;min-height:44px;border:1px solid #a0b5ae77;border-radius:10px;background:#173942;color:inherit;font:inherit;font-weight:600;cursor:pointer}
.w-rank-name button:first-of-type{background:#2f7a5a;border-color:#7fd3a6}
.w-restore{display:none}
#tw-ui.w-photo-mode > :not(.w-restore){display:none!important}
#tw-ui.w-photo-mode .w-restore{display:block;position:absolute;inset:0;width:100%;height:100%;pointer-events:auto;opacity:0;touch-action:manipulation}

#tw-ui{--glass:rgba(18,39,45,.92);--rule:1px solid #afbaa96b;--head:calc(9px + env(safe-area-inset-top,0px))}
.w-clock{inset:var(--head) max(12px,env(safe-area-inset-right)) auto max(12px,env(safe-area-inset-left));height:58px;padding:9px 48px 0 62px;background:var(--glass);border:var(--rule);border-radius:15px;font-size:13px}
.w-count{left:calc(max(12px,env(safe-area-inset-left)) + 62px);top:calc(var(--head) + 32px)}
.w-nha{left:calc(max(12px,env(safe-area-inset-left)) + 10px);top:calc(var(--head) + 5px);width:38px}
.w-nha img{width:34px;height:34px}.w-nha-bar{height:4px}
.w-menu,.w-top-actions button{background:var(--glass);border:var(--rule);border-radius:11px;color:#fff4db;pointer-events:auto;cursor:pointer;min-height:44px}
.w-menu{position:absolute;z-index:8;right:calc(max(12px,env(safe-area-inset-right)) + 7px);top:calc(var(--head) + 7px);width:44px;font:700 20px system-ui}
.w-top-actions{position:absolute;z-index:9;top:calc(var(--head) + 62px);right:max(12px,env(safe-area-inset-right));width:min(245px,80vw);padding:6px;background:var(--glass);border:var(--rule);border-radius:14px;pointer-events:auto}
#tw-top-actions .w-actl{position:static;display:grid;transform:none;gap:0}
#tw-top-actions button{position:static;width:100%;height:auto;margin:0;padding:8px 12px;border:0;background:transparent;text-align:left;font:600 13px system-ui;display:flex;align-items:center;justify-content:flex-start;gap:10px;opacity:1}
#tw-top-actions .w-abtn:after{content:attr(title)}#tw-top-actions .w-lang:after{display:none}
#tw-top-actions button:hover{background:#34535a}
.w-shop,.w-book,.w-housebtn{top:calc(var(--head) + 84px);bottom:auto;right:auto;width:72px;height:48px;min-height:44px;background:var(--glass);border:var(--rule);border-radius:12px;gap:3px}
.w-housebtn,.w-shop,.w-book{left:auto;right:max(12px,env(safe-area-inset-right))}.w-housebtn{top:calc(var(--head) + 84px)}.w-shop{top:calc(var(--head) + 138px)}.w-book{top:calc(var(--head) + 192px)}
.w-sub{top:calc(var(--head) + 61px);font:600 12px system-ui}
.w-mood{top:calc(var(--head) + 141px)}.w-hint{top:calc(var(--head) + 166px)}.w-news{top:calc(var(--head) + 192px)}
.w-home summary{cursor:pointer;min-height:44px;line-height:44px}.w-home .locked{opacity:.7}.w-home>article>button.primary{width:100%;margin-bottom:10px}.w-count::after{content:'';display:block;width:46px;height:3px;border-radius:2px;background:linear-gradient(to right,#94d2ae var(--strength),#48605a var(--strength))}.w-home nav:empty{display:none}.w-home nav button{min-height:44px}
.w-housebtn:before,.w-shop:before,.w-book:before{content:'';width:18px;height:18px;background:currentColor;mask:var(--icon) center/contain no-repeat;-webkit-mask:var(--icon) center/contain no-repeat}
.w-housebtn{--icon:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 11l9-8 9 8 M5 10v11h5v-7h4v7h5V10'/%3E%3C/svg%3E")}
.w-shop{--icon:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 20l8-8 M9 5l2-2 10 10-2 2z M3 18l3 3'/%3E%3C/svg%3E")}
.w-book{--icon:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'/%3E%3C/svg%3E")}
.w-home-mood{display:flex;align-items:center;gap:9px;font-size:13px;margin:8px 0}.w-home .w-home-mood img{width:44px;height:44px;border-radius:50%;object-fit:cover;object-position:60% 25%}.w-home-mood strong{margin-left:auto;color:#ffd778}
@media(max-width:600px){
  .w-hint,.w-mood,.w-news{left:max(12px,env(safe-area-inset-left));right:calc(84px + max(12px,env(safe-area-inset-right)));width:auto;text-wrap:pretty}
  .w-news{top:calc(var(--head) + 250px);transform:translateY(-12px)}.w-news.w-show{transform:none}
  .w-hint:not(:empty),.w-mood:not(:empty),.w-sub:not(:empty){box-sizing:border-box;width:fit-content;margin-inline:auto;padding:4px 10px;border-radius:10px;background:rgba(9,27,35,.82);color:#fff4db;text-shadow:none}
  .w-hint,.w-mood{max-width:calc(100% - 114px);line-height:1.25}
  .w-sub{max-width:calc(100% - 24px)}
  .w-mood{top:calc(var(--head) + 135px)}
}
.w-home button:focus-visible,#tw-ui button:focus-visible{outline:2px solid #ffe29a;outline-offset:2px}

#tw-ui .w-clock{height:76px}
#tw-ui .w-sub:not(:empty){position:absolute;z-index:2;top:calc(var(--head) + 53px);left:calc(max(12px,env(safe-area-inset-left)) + 14px);right:calc(max(12px,env(safe-area-inset-right)) + 10px);width:auto;max-width:none;margin:0;padding:0;background:none;text-align:left;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font:500 12px/16px system-ui}
.w-menu{font-size:0;display:grid;place-items:center;padding:0}
.w-sheet-veil{position:absolute;inset:0;background:#06182080;border:0;z-index:8;pointer-events:auto}
#tw-top-actions,.w-news.w-show.w-ask{position:absolute;inset:auto max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));box-sizing:border-box;width:auto;max-width:460px;margin-inline:auto;border-radius:20px;transform:none;padding:16px;z-index:10;box-shadow:0 12px 40px #02131877}
#tw-top-actions{background:#153339;max-height:80%;overflow:auto}
#tw-root #tw-top-actions #tw-audio-ctl{inset:auto;position:static;display:flex;flex-direction:column;width:100%;max-width:none;align-items:stretch;transform:none}
#tw-top-actions button{min-width:0;white-space:nowrap;line-height:1.35;border-radius:6px;border-bottom:1px solid #ffffff19}
#tw-top-actions svg{flex:0 0 21px;width:21px;height:21px}
.w-news.w-ask{background:#fff3db;color:#223c37;text-shadow:none}
.w-news-ask{flex-direction:column}.w-news-ask button{flex:auto}
.w-question:before{content:'';position:absolute;inset:0;background:#06182060;pointer-events:auto;z-index:8}.w-circling:before{background:radial-gradient(ellipse at center,transparent 45%,#0a141c70)}
#tw-ui:is(.w-question,.w-options-open) :is(.w-stick,.w-action,.w-shop,.w-book,.w-housebtn,.w-hand,.w-skip,.w-hint,.w-menu){visibility:hidden}
#tw-ui.w-racing :is(.w-action,.w-shop,.w-book,.w-housebtn,.w-hand,.w-skip,.w-hint,.w-menu,.w-news){visibility:hidden}
.w-housebtn,.w-shop,.w-book{border:1px solid #c5d8c04d;border-radius:14px;background:#15363be8;color:#f5e9cc;box-shadow:0 2px 8px #001e2533}
.w-housebtn:before,.w-shop:before,.w-book:before{width:20px;height:20px}
#tw-root>[role=status],.w-news.w-show:not(.w-ask){position:absolute!important;inset:auto max(12px,env(safe-area-inset-right)) calc(158px + env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))!important;transform:none!important;width:fit-content!important;max-width:calc(100% - 26px)!important;box-sizing:border-box;margin:0 auto;overflow-wrap:anywhere}
#tw-root>[role=status]>svg{display:none}
.w-race{position:absolute;inset:auto 14px calc(158px + env(safe-area-inset-bottom));margin:auto;width:fit-content;max-width:90%;padding:10px 16px;border-radius:14px;color:#fff6db;background:#102c34e8;text-align:center;font:600 14px system-ui}
.w-arrow{font-size:26px}.w-distance{height:5px;background:#59696b;border-radius:4px;overflow:hidden}.w-distance-bar{height:100%;background:#acd9ab;transform-origin:left}
.w-rmain{flex:1;min-width:0;overflow-wrap:anywhere}.w-rprice{flex-shrink:0}

#tw-ui.w-dim :is(.w-menu,.w-photo,.w-book,.w-shop,.w-housebtn,.w-stick,.w-action,.w-count,.w-clock){opacity:.9}
#tw-ui .w-photo{display:grid;place-items:center;right:auto;left:calc(max(12px,env(safe-area-inset-left)) + 6px);top:calc(var(--head) + 6px);z-index:6}
#tw-ui [hidden]{display:none!important}
.w-encounter,.w-wbox{box-sizing:border-box;width:min(320px,calc(100vw - 32px));max-height:82dvh;overflow:auto;text-align:center}
.w-encounter{position:absolute;z-index:10;top:50%;left:50%;transform:translate(-50%,-50%);padding:14px;border:1px solid #acc7aa;border-radius:16px;background:#153636f5;color:#fff6df;pointer-events:auto;display:grid;gap:8px}
.w-encounter button,.w-wrow button,.w-home article button{min-height:44px;box-sizing:border-box;white-space:normal}
.w-encounter-choices{display:grid;grid-auto-rows:1fr;gap:8px}
.w-encounter button{background:#f8edcf;color:#183932;border:0;border-radius:10px;font:600 14px/1.3 system-ui;padding:6px 10px}
.w-comic-answer,.w-wlead{padding:9px 12px;line-height:1.35;border-radius:14px;background:#e8dbc3;color:#203b39;text-align:left;margin:0 18px 8px 0}
.w-comic-answer{background:#ffe6a4;margin:0 0 10px 18px}
.w-shore-note{position:absolute;top:calc(var(--head) + 122px);left:50%;transform:translateX(-50%);max-width:94%;width:max-content;box-sizing:border-box;font:500 12px/1.6 system-ui;color:#fff9de;background:#153637e8;border-radius:8px;padding:2px 8px;pointer-events:none;white-space:nowrap}
#tw-ui .w-clock{inset:var(--head) max(12px,env(safe-area-inset-right)) auto auto;min-height:0;height:auto;min-width:0;padding:2px;border:0;background:none;color:#fff;font:500 11px system-ui;text-shadow:0 1px 3px #172d37;box-shadow:none;backdrop-filter:none}
#tw-ui .w-nha{top:var(--head);left:var(--hud-edge);width:40px;height:40px;padding:2px;border-radius:50%;background:conic-gradient(#ff76a8 var(--love),#ffffff44 0)}
#tw-ui .w-nha img{width:100%;height:100%;box-sizing:border-box;border:1px solid #38212555}
.w-meters{position:absolute;pointer-events:auto;top:calc(var(--head) + 48px);left:var(--hud-edge);width:46px;height:48px;padding:4px;border:0;background:none;display:grid;align-content:space-around}
.w-meters span{width:38px;height:4px;background:#ffffff55;border-radius:3px;position:relative}.w-meters i{display:block;height:100%;border-radius:3px}.w-meters small{display:none;position:absolute;left:45px;top:-6px;background:#17272ac9;color:white;font:11px system-ui;border-radius:5px;padding:2px 5px;white-space:nowrap}.w-meters.labels small{display:block}
#tw-ui :is(.w-photo,.w-menu){inset:calc(var(--head) + 18px) var(--hud-edge) auto auto;width:44px;height:44px;border:8px solid transparent;box-sizing:border-box;border-radius:50%;background:#102c345e;background-clip:padding-box;box-shadow:none}#tw-ui .w-photo{right:calc(var(--hud-edge) + 44px)}.w-photo svg{width:16px}
#tw-ui .w-stick,#tw-ui .w-action:not(.w-alert){border:1px solid #fff7;background:#132d361f;backdrop-filter:none;box-shadow:none;font:500 13px system-ui;text-shadow:0 1px 3px #173036}
.w-knob{background:#ffffff1c;width:28px;height:28px;margin:-14px}.w-sheet-veil{background:transparent}
#tw-ui #tw-top-actions{inset:calc(var(--head) + 65px) var(--hud-edge) auto auto;width:164px;background:#17272be8;border:0;border-radius:13px;padding:5px}
#tw-ui.w-options-open #tw-top-actions :is(.w-housebtn,.w-book,.w-shop){visibility:visible;flex-direction:row;box-shadow:none;transform:none}#tw-top-actions :is(.w-housebtn,.w-book,.w-shop):before{width:20px;height:20px;flex:none}
#tw-top-actions summary{cursor:pointer;line-height:44px;padding-left:12px;font:500 14px/44px system-ui;list-style:none;border-bottom:1px solid #ffffff19}#tw-top-actions summary::-webkit-details-marker{display:none}#tw-top-actions details[open] summary{color:#ffe29a}#tw-top-actions details{border-radius:8px}#tw-top-actions details[open]{background:#ffffff0d}#tw-top-actions details button,#tw-top-actions .w-rename{white-space:normal;overflow-wrap:anywhere;font-size:13px;min-height:44px}#tw-root #tw-top-actions .w-reset.w-confirm{background:#a2452f;color:#fff}#tw-top-actions details button:last-child{border-bottom:0}#tw-ui #tw-top-actions .w-menu-done{display:none}
.w-brand{display:flex;align-items:center;justify-content:center;gap:8px}.w-brand>svg,.w-home .w-brand>svg{width:84px;height:auto}.w-domain{font:11px system-ui}
.w-start button{margin-top:20px;width:min(240px,72vw);min-height:48px;box-sizing:border-box;border:1px solid #fff8;border-radius:24px;padding:12px 20px;color:#fff;background:#163a40df;font:600 15px system-ui;cursor:pointer}
.w-langs{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:min(240px,72vw);margin-top:12px}.w-start .w-langs button{width:100%;margin:0;min-height:44px;box-sizing:border-box;padding:0 12px;font:500 13px system-ui;background:#163a4088;border-color:#fff5;opacity:.75}.w-start .w-langs button[aria-pressed=true]{opacity:1;background:#2b6a70e6;border-color:#fffc}
.w-home .w-logo,.w-brand .w-logo{width:78px;height:auto;display:block;margin:auto}.w-dialogue{white-space:pre-line;line-height:1.65}.w-gift-box{text-align:center;font-size:38px;color:#ffc55a;animation:wSpark 1.3s ease-out}.w-gift-box:before{content:'✧  ◇  ✧';display:block;animation:wLid 1.2s ease-out forwards}@keyframes wLid{from{transform:translateY(20px);opacity:0}to{transform:translateY(-4px);opacity:1}}@keyframes wSpark{50%{filter:drop-shadow(0 0 9px gold)}}.w-home .w-leaders{padding:12px;border-radius:10px;background:#0b232b}.w-leaders p{margin:4px 0}
.w-up-preview svg{height:72px;max-width:100%;display:block;margin:auto}.w-leaders input{min-height:44px;max-width:100%}
.w-home{background:#102522ef}.w-home article{overflow:hidden;background:#f3ecdc;color:#283a33;box-shadow:0 12px 48px #00120e66;border:1px solid #b3b09a;border-radius:18px;padding:14px}.w-home h2{font:600 24px 'Noto Serif','Times New Roman',serif;text-align:center}.w-home h3{font:500 15px Georgia,serif;letter-spacing:.035em;color:#735632;text-align:center}.w-home .w-home-mood{font:12px system-ui}.w-home details{border-top:1px solid #c6c2ab}.w-home summary{font:600 14px/44px system-ui}.w-home article>img:not(.w-logo){max-height:33dvh;object-fit:cover;object-position:center 25%}.w-home .w-dialogue{padding:12px;background:#fffaf0;border-left:2px solid #b99457;border-radius:4px;font:16px/1.65 'Noto Serif','Times New Roman',serif}.w-home .w-leaders{color:#fff2dc}.w-home .w-story-choice{width:100%;margin:3px 0;text-align:left}.w-home .w-gift-box{background:radial-gradient(ellipse,#eee1ac,transparent 70%)}.w-home button:disabled{color:#fff;background:#68776c}.w-home .w-home-foot{margin-top:14px}.w-home .w-home-hint{color:#8a5a1c;font-style:italic;font-size:13px}
.w-jewel{position:relative;width:70px;height:48px;margin:34px auto 12px;perspective:160px}.w-jewel i{position:absolute;inset:16px 4px 2px;background:linear-gradient(#786044,#483b30);border:2px solid #c59954;border-radius:3px 3px 9px 9px;box-shadow:0 5px 8px #38281435}.w-jewel i:before{content:'';position:absolute;left:-3px;right:-3px;height:17px;background:linear-gradient(#623c30,#ad8055);border:2px solid #d3a767;border-radius:6px;transform-origin:top;animation:openGift .7s ease-out forwards}.w-jewel b{position:absolute;top:-14px;left:27px;color:#d29d37;font:36px Georgia;animation:giftGlint 1.4s ease-in-out infinite alternate}@keyframes openGift{to{transform:rotateX(155deg)}}@keyframes giftGlint{from{opacity:.55;transform:scale(.75)}to{opacity:1;transform:scale(1.15);text-shadow:0 0 8px #ffd86a}}
.w-catch-photo{pointer-events:auto;border:1px solid #ffe4aa80;background:#102d32a8;color:#fff0cc;padding:5px 16px;min-height:44px;border-radius:22px;cursor:pointer}.w-brand{clear:both}.w-brand>.w-logo{margin:0}.w-home .w-logo{background:#153333;border-radius:8px;padding:3px 7px}
.w-home .w-leaders h3{color:#ffdfa3}#tw-root:has(#tw-loading:not([hidden])) #tw-ui{visibility:hidden}
.w-home article details{padding-block:12px}.w-home summary{line-height:1.4;min-height:44px;box-sizing:border-box;padding-block:12px}
.w-home article nav:not(:empty){display:grid;gap:8px;margin-block:12px}.w-home article nav button{width:100%;box-sizing:border-box}
.w-home article details button,.w-home article>button{display:block;width:100%;margin:8px 0 0}
.w-home article button+details{margin-top:12px}.w-home article details[open]>summary{margin-bottom:4px}
.w-home article details.w-dock{padding-block:0;margin-top:4px}.w-home article details.w-dock>summary{padding-block:8px}.w-home article details.w-records{margin-top:12px}
.w-home .w-leaders{display:grid;gap:8px;margin-block:12px}.w-home .w-leaders :is(p,h3,h4){margin:0;line-height:1.5;overflow-wrap:anywhere}.w-home .w-leaders h4{margin-top:8px}
#tw-ui :is(.w-menu,.w-photo){display:grid;place-items:center;padding:0}#tw-ui :is(.w-menu,.w-photo)>svg{display:block;width:18px;height:18px}
#tw-ui.w-options-open .w-menu,#tw-ui.w-options-open .w-photo{visibility:visible;z-index:9}
#tw-ui .w-action.w-hooked:not(.w-alert){background:#12464de8;border-color:#ffe3a4;color:#fff;box-shadow:0 0 9px #ffe5b352;font-weight:600}
.w-wrow button:nth-child(3){grid-column:1/-1}
#tw-ui button,#tw-top-actions summary,.w-home article,.w-news,.w-hint,.w-comic-answer,.w-wlead{text-align:center}
#tw-top-actions button,#tw-ui .w-row,.w-home-mood{justify-content:center}
#tw-top-actions summary{padding-inline:0}.w-home .w-home-mood strong{margin-left:0}
#tw-ui .w-home .w-home-foot button{flex:1;min-height:44px;text-align:center;box-sizing:border-box}
.w-home .w-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:14px 0 4px;position:sticky;top:-14px;z-index:2;background:#f3ecdc;padding-block:6px}#tw-root .w-home article .w-tabs button{margin:0;width:100%;min-height:44px;background:#e4dcc6;color:#3a4a40;border-color:#c6b48c;font-weight:600}#tw-root .w-home article .w-tabs button.on{background:#2b4438;color:#fff2d5;border-color:#2b4438}.w-home .w-tab-pane{min-height:120px}.w-home .w-tab-pane h4{margin:14px 0 4px;font:600 14px system-ui;color:#735632}.w-home article button.w-skipmeal{margin-top:14px;background:#5a4a3c}.w-home article button.w-confirm{background:#a2452f;color:#fff;border-color:#a2452f}
#tw-ui .w-mood{inset:calc(var(--head) + 72px) 0 auto;width:fit-content;max-width:calc(100% - 128px);margin:auto;padding:6px 10px;border-radius:10px;background:#112e36ed;pointer-events:none;transition:opacity .22s;z-index:3;text-shadow:none}
#tw-ui .w-hint{left:0;right:0;margin-inline:auto}
#tw-ui .w-halo-arrow{position:absolute;pointer-events:none;color:#ffd45d;font-size:22px;text-shadow:0 1px 4px #372400}
#tw-ui .w-sub:not(:empty){top:64%;left:9%;right:9%;width:fit-content;margin:auto;padding:5px 10px;border-radius:8px;white-space:normal;text-align:center;color:#fff6dd;background:#11232dde}
/* Wish record book and honours board */
.w-rank,.w-panel.w-journal{color:#eee9dc;background:radial-gradient(ellipse at 88% 0%,#264749 0%,transparent 44%),linear-gradient(150deg,#132e33,#0a1b24 73%);font-family:system-ui,sans-serif;text-align:left}
.w-rank article,.w-journal>*{max-width:480px}.w-rank header,.w-journal .w-phead{border-bottom:1px solid #ba9d685c;padding:10px 0 17px;margin-bottom:16px}
.w-rank h2,.w-journal .w-ptitle{color:#f8e7c1;font:normal clamp(29px,8vw,40px)/1.1 'Times New Roman',serif;letter-spacing:-.035em;margin:0}
.w-rank header button,.w-journal .w-phead button{position:static;min-height:44px;min-width:44px;background:#10292e;border:1px solid #829b9666;color:#eee5d2;border-radius:24px}
.w-rank nav,.w-catalog-filters{display:grid;justify-content:flex-start;margin-bottom:16px}
.w-rank nav button,.w-catalog-filters button,.w-catalog-pages button{border:1px solid #78938f55;background:#122d32;color:#c5d5d0;border-radius:9px;min-height:44px;min-width:44px;padding:0 10px;font:600 13px system-ui;cursor:pointer}
.w-rank nav button[aria-pressed=true],.w-catalog-filters button[aria-pressed=true]{background:#edd5a4;color:#233339;border-color:#edd5a4}
/* 04/12 anh Thanh: tab canh đều. Bảng xếp hạng: 3 bảng chung + 2 bảng huyền thoại; Sổ cá: 5 bộ lọc một hàng */
.w-rank nav{grid-template-columns:repeat(6,1fr);gap:6px}.w-rank nav button{grid-column:span 2;padding:0 4px;line-height:1.2}.w-rank nav button svg{display:block;margin:auto}
.w-catalog-filters{display:flex;flex-wrap:wrap;gap:5px}.w-catalog-filters button{flex:1 0 auto;padding:2px 2px;font-size:12px;line-height:1.2;white-space:nowrap}
.w-rank h3{font:normal 23px 'Times New Roman',serif;color:#eeddb8;margin:16px 0 10px}.w-rank ol{margin:0;list-style:none}
.w-rank .w-place{padding:9px 12px;min-height:34px;border-color:#bdd2c51a;font-size:14px;font-weight:600}
.w-rank .w-place strong,.w-standing strong{font-variant-numeric:tabular-nums;color:#f1e3c8}
.w-rank .w-place:nth-child(-n+3){--metal:#c5d4d9;--metal-dark:#475d65;border:1px solid #9bafb142;border-radius:12px;background:linear-gradient(110deg,#31464b,#152b33);margin:5px 0;padding:11px 12px}
.w-rank .w-place:first-child{--metal:#ffe4a3;--metal-dark:#78603a;border-color:#c9a45799;background:repeating-radial-gradient(circle at 97% 160%,transparent 0 7px,#d0aa5910 8px,transparent 9px),linear-gradient(115deg,#4e4430,#203238);padding:17px 12px;color:#fff0cb}
.w-rank .w-place:first-child span{font:600 22px/1.2 'Times New Roman',serif}.w-rank .w-place:first-child .w-medal{width:40px;height:40px;line-height:40px;font-size:23px}.w-rank .w-place:nth-child(3){--metal:#e4b494;--metal-dark:#714f42;background:linear-gradient(110deg,#3b3834,#192d33)}
.w-medal{width:32px;text-align:center;color:#bdcbc9;font:normal 17px Georgia,serif}
.w-place:nth-child(-n+3) .w-medal{height:32px;line-height:32px;border-radius:50%;background:linear-gradient(140deg,var(--metal),var(--metal-dark));color:#1b292c;outline:1px solid var(--metal);outline-offset:-4px;box-shadow:0 2px 6px #0005}
.w-standing,.w-collection{border:1px solid #bfa97762;border-radius:14px;padding:15px 16px;background:linear-gradient(120deg,#234344,#172e34)}
.w-standing{display:grid;grid-template-columns:1fr auto;gap:4px;margin:14px 0;color:#d7e5de}.w-standing:empty{display:none}.w-standing small{grid-column:1/-1;color:#c3d1cb}
.w-rank-help summary{min-height:44px;align-content:center;cursor:pointer;color:#d3c5a7}.w-rank-help p{font-size:14px}
.w-journal{padding-left:max(16px,env(safe-area-inset-left));padding-right:max(16px,env(safe-area-inset-right))}
.w-collection{display:grid;grid-template-columns:auto 1fr;align-items:baseline;gap:4px 12px;box-sizing:border-box;margin-bottom:14px}
.w-collection-count{font:normal 34px 'Times New Roman',serif;color:#f6dfaf}.w-collection-label,.w-ledger{font-size:13px;color:#ccdad4}.w-ledger,.w-collection progress{grid-column:1/-1}.w-collection progress{width:100%;height:5px;appearance:none;margin:5px 0 3px;border:0;background:#0c2227}.w-collection progress::-webkit-progress-bar{background:#0c2227}.w-collection progress::-webkit-progress-value{background:#d1b783}.w-collection progress::-moz-progress-bar{background:#d1b783}
.w-catalog-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.w-specimen{min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;text-align:center;padding:9px 4px;border:1px solid #95b4aa50;border-radius:12px;color:#f3ebd7;background:radial-gradient(ellipse at top,#355758,#193339 76%);font:inherit}.w-specimen-art{width:100%;display:grid;place-items:center}.w-specimen-art svg{width:80%;height:43px}.w-specimen-name{font:600 14px/1.2 Georgia,serif;overflow-wrap:anywhere}.w-specimen-meta{color:#bbd0c9;font:12px/1.3 system-ui}.w-undiscovered{background:#122930;border-color:#7b99952e}.w-undiscovered .w-specimen-name{color:#a7b8b6;font-size:12px;white-space:nowrap}
.w-catalog-pages{display:flex;align-items:center;justify-content:space-between;margin-top:12px;color:#c9d6cf;font-size:13px}.w-catalog-pages[hidden]{display:none}.w-catalog-pages button{font-size:22px}.w-catalog-pages button:disabled{opacity:.4}
/* Sol: kim */
.w-reel-tip{position:absolute;bottom:calc(154px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:max-content;max-width:84%;padding:6px 12px;border-radius:12px;background:#102b31ed;color:#ffefc9;text-align:center;pointer-events:none;font-size:14px}
/* 05/12 anh Thanh duyệt mẫu v2: bộ nút chung. Nút một lớp, không viền, không gờ, không bóng nặng. */
/* 05/12 hệ màu Wish (sơn mài trên biển đêm), khác hẳn kiểu thẻ kem: chỉ đổi màu ở đây */
:root{--c-glass:rgba(14,22,48,.72);--c-ink:#F4EFE6;--c-ink2:#A9B4D0;--c-gold:#F5A623;--c-on-gold:#141B3A;--c-red:#D9482B;--c-jade:#6FD3C7;--c-violet:#B79CFF;--c-soft:rgba(255,255,255,.10);--c-sea:rgba(14,22,48,.30);--c-sep:rgba(244,239,230,.22)}
#tw-root{font-family:"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.k-i{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none;display:block}
.k-i18{width:18px;height:18px}.k-i19{width:19px;height:19px}.k-heart{stroke:var(--c-red);fill:var(--c-red)}
#tw-root .k-btn{box-sizing:border-box;height:48px;min-height:48px;margin:0;padding:0 18px;border:0;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;gap:8px;font:600 16px/1 "Be Vietnam Pro",system-ui,sans-serif;letter-spacing:.01em;text-shadow:none;box-shadow:none;cursor:pointer;pointer-events:auto;transition:transform .1s,opacity .2s}
#tw-root .k-btn:active{transform:scale(.97)}#tw-root .k-btn:disabled{opacity:.6;cursor:default;transform:none}
#tw-root .k-pri{background:var(--c-gold);color:var(--c-on-gold)}
#tw-root .k-sec{background:var(--c-soft);color:var(--c-ink)}
#tw-root .k-glass{background:var(--c-soft);color:var(--c-ink);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.k-card{background:var(--c-glass);color:var(--c-ink);border-radius:22px;box-shadow:none;text-shadow:none;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
.k-pill{box-sizing:border-box;height:36px;padding:0 13px;border-radius:999px;display:inline-flex;align-items:center;gap:7px;background:var(--c-glass);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:var(--c-ink);font:600 15px/1 "Be Vietnam Pro",system-ui,sans-serif;font-variant-numeric:tabular-nums;text-shadow:none;white-space:nowrap}
.k-pill-sm{height:32px;font-size:14px}.k-pill[hidden]{display:none}
.k-sep{width:1px;height:14px;background:var(--c-sep);margin:0 4px}
#tw-root .k-rnd{position:relative;box-sizing:border-box;width:40px;height:40px;min-width:0;min-height:0;margin:0;padding:0;border:0;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:var(--c-sea);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);color:var(--c-ink);box-shadow:none;text-shadow:none;cursor:pointer;pointer-events:auto;font-size:0}
#tw-root .k-rnd[hidden]{display:none}#tw-root .k-rnd:active{transform:scale(.94)}
.k-tag{display:inline-block;padding:3px 10px;border-radius:999px;font:600 12px/1.35 "Be Vietnam Pro",system-ui,sans-serif;letter-spacing:0;text-transform:none;white-space:nowrap}
.k-com{background:rgba(169,180,208,.16);color:var(--c-ink2)}.k-unc{background:rgba(111,211,199,.16);color:var(--c-jade)}.k-rare{background:rgba(183,156,255,.18);color:var(--c-violet)}.k-gold{background:rgba(245,166,35,.18);color:var(--c-gold)}
.k-chip{display:inline-flex;align-items:center;gap:6px;font:500 14px/1.2 "Be Vietnam Pro",system-ui,sans-serif;color:var(--c-ink2);white-space:nowrap}
.k-chip.k-new{color:var(--c-jade);font-weight:600}.k-chip[hidden]{display:none}.k-chip:empty{display:none}
/* The even-odd path leaves the square hole transparent on both light and dark surfaces. */
.k-coin{display:inline-block;width:16px;height:16px;flex:none;background:center/contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M8 .8a7.2 7.2 0 1 0 0 14.4A7.2 7.2 0 0 0 8 .8ZM5.6 5.6h4.8v4.8H5.6Z' fill='%23efc45b' fill-rule='evenodd' stroke='%23593817' stroke-width='1.1'/%3E%3Ccircle cx='8' cy='8' r='5.7' fill='none' stroke='%23ffe3a2' stroke-width='.65'/%3E%3C/svg%3E")}
/* Màn cá câu được: thẻ gọn ở đáy, nút "i" và soi vảy ở góc */
#tw-root #tw-ui .w-card{position:absolute;left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));bottom:calc(14px + env(safe-area-inset-bottom,0px));max-width:440px;margin-inline:auto;box-sizing:border-box;padding:18px 18px 16px;text-align:left;opacity:0;transform:translateY(14px);transition:opacity .4s .3s,transform .5s .3s;z-index:6;pointer-events:auto}
#tw-root #tw-ui .w-card:not(.w-show){visibility:hidden;transition:none}
#tw-root #tw-ui .w-card.w-show{opacity:1;transform:none}
.w-chead{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}
.w-cname{font:700 28px/1.1 "Be Vietnam Pro",system-ui,sans-serif;letter-spacing:-.01em;color:var(--c-ink)}
.w-chead .k-new{margin-left:auto}
.w-crow{display:flex;align-items:center;gap:10px;margin:6px 0 16px}
.w-csize{font:500 16px/1.3 "Be Vietnam Pro",system-ui,sans-serif;color:var(--c-ink2);white-space:nowrap}
.w-crow .k-chip{margin-left:auto}
.w-cbtns{display:flex;gap:10px}#tw-root .w-cshare{flex:0 0 112px;padding:0 12px}#tw-root .w-cnext{flex:1}
.w-card .w-record-slot:empty{display:none}.w-card .w-record-slot{margin:-6px 0 12px;color:var(--c-jade)}
#tw-root #tw-ui .w-ccorner{position:absolute;top:calc(14px + env(safe-area-inset-top,0px));right:max(14px,env(safe-area-inset-right));display:flex;gap:8px;z-index:8}
#tw-root #tw-ui:not(.w-showing) .w-ccorner{display:none}
#tw-root #tw-ui .w-cinfo{position:absolute;left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));top:calc(66px + env(safe-area-inset-top,0px));max-width:440px;max-height:calc(100% - 290px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));margin-inline:auto;box-sizing:border-box;overflow:auto;padding:16px 18px;text-align:left;pointer-events:auto;z-index:7;display:none}
#tw-root #tw-ui.w-showing.w-info-open .w-cinfo{display:block}
#tw-root #tw-ui.w-info-open .w-cinfo-btn{background:var(--c-ink);color:var(--c-on-gold)}
.w-cinfo .w-sci{font:italic 500 15px/1.3 "Be Vietnam Pro",system-ui,sans-serif;color:var(--c-ink2);opacity:1;margin:0}
.w-cinfo .w-ruler{color:var(--c-ink2);margin:10px 0 22px;width:min(60%,200px)}.w-cinfo .w-marker{background:var(--c-gold);width:3px}
.w-cinfo .w-ruler:before,.w-cinfo .w-ruler:after,.w-cinfo .w-meter{font:500 11px "Be Vietnam Pro",system-ui,sans-serif;color:var(--c-ink2)}
.w-cinfo .w-badge{font:600 14px/1.3 "Be Vietnam Pro",system-ui,sans-serif;color:var(--c-gold);min-height:0;margin:0 0 8px}.w-cinfo .w-badge[hidden]{display:none}
.w-cinfo .w-desc{font:400 15px/1.55 "Be Vietnam Pro",system-ui,sans-serif;color:var(--c-ink);opacity:1;margin:0;max-width:none}
/* Màn biển (mẫu 1 phải) */
#tw-root #tw-ui {
  --hud-left:max(10px,env(safe-area-inset-left));
  --hud-right:max(10px,env(safe-area-inset-right));
  --hud-top:calc(10px + env(safe-area-inset-top,0px));
  --hud-height:36px;
  --hud-controls:calc(var(--hud-top) + var(--hud-height) + 8px);
  --hud-menu:calc(var(--hud-controls) + 4 * 44px + 3 * 4px + 6px);
}
#tw-root #tw-ui .w-hudr{
  position:absolute;inset:var(--hud-top) var(--hud-right) auto var(--hud-left);
  display:flex;align-items:center;gap:6px;box-sizing:border-box;
  min-height:var(--hud-height);padding:0 9px;border-radius:18px;
  background:var(--c-glass);color:var(--c-ink);pointer-events:none;z-index:4;
  font:600 13px/1.15 "Be Vietnam Pro",system-ui,sans-serif;font-variant-numeric:tabular-nums;
}
#tw-root #tw-ui .w-hudr[hidden],#tw-root #tw-ui .w-hudl[hidden]{display:none}
#tw-root #tw-ui .w-hudl{display:flex;align-items:center;gap:5px;flex:none}
#tw-root #tw-ui .w-hudr .k-pill {
  display:flex;align-items:center;gap:4px;min-height:28px;height:auto;padding:0 3px;
  background:none;backdrop-filter:none;-webkit-backdrop-filter:none;
  font:inherit;white-space:nowrap;
}
#tw-root #tw-ui .w-hudr .k-sep{height:14px;margin-inline:0}
#tw-root #tw-ui .w-hudr :is(.k-i,.k-coin){width:15px;height:15px}
#tw-root #tw-ui .w-hudr .w-clockpill{margin-inline-start:auto;padding-inline:0}
.w-day-short{display:none}
#tw-root #tw-ui .w-hudr .w-boost{
  position:static;display:flex;align-items:center;gap:3px;flex:none;
  margin-inline-start:auto;transform:none;min-height:24px;padding:0 3px;
  border:0;box-shadow:none;background:none;color:#ffe29a;font:inherit;
}
#tw-root #tw-ui .w-hudr .w-boost[hidden]{display:none}
#tw-root #tw-ui .w-boost:not([hidden]) + .w-clockpill{margin-inline-start:0}
#tw-root #tw-ui .w-hudr .w-moodpill.w-low{background:rgba(217,72,43,.62)}
#tw-root #tw-ui .w-hudc{
  position:absolute;top:var(--hud-controls);right:var(--hud-right);display:flex;
  flex-direction:column;gap:4px;z-index:9;pointer-events:none;
}
@media(max-width:410px){
  #tw-root #tw-ui .w-hudr{gap:4px;padding-inline:6px}
  #tw-root #tw-ui .w-hudl{gap:4px}
  #tw-root #tw-ui .w-hudr .k-pill{gap:3px;padding-inline:1px}
  #tw-root #tw-ui .w-boost:not([hidden]) + .w-clockpill .w-day-label{display:none}
  #tw-root #tw-ui .w-boost:not([hidden]) + .w-clockpill .w-day-short{display:block}
}
@media(max-width:380px){
  #tw-root #tw-ui .w-clockpill .w-day-label{display:none}
  #tw-root #tw-ui .w-clockpill .w-day-short{display:block}
}
#tw-root #tw-ui :is(.w-hint,.w-mood){
  left:var(--hud-left);right:calc(var(--hud-right) + 53px);
  max-width:min(420px,calc(100% - var(--hud-left) - var(--hud-right) - 53px));
}
#tw-root #tw-ui .w-hint{top:calc(var(--hud-controls) + 88px)}
#tw-root #tw-ui .w-mood{top:calc(var(--hud-controls) + 6px)}
#tw-root #tw-ui .w-rshop.w-affordable::before{content:'';position:absolute;top:5.5px;right:5.5px;width:9px;height:9px;border-radius:50%;background:var(--c-gold)}
#tw-root #tw-ui.w-showing :is(.w-hudr,.w-hudc,.w-hudl){visibility:hidden}
#tw-root #tw-ui:is(.w-question,.w-racing) .w-hudc{visibility:hidden}
#tw-root #tw-ui.w-options-open .w-rmenu{visibility:visible}
#tw-root #tw-ui :is(.w-hudl,.w-hudr,.w-hudc){transition:opacity .3s}
#tw-root #tw-ui.w-dim :is(.w-hudl,.w-hudr,.w-hudc){opacity:.9}
#tw-root #tw-ui .w-mood{top:calc(var(--head) + 96px)}
/* 05/12 (anh Thanh): nút tròn trên biển không nền như nút chèo: chỉ một nét tròn mảnh màu ngọc trai; chữ và biểu tượng có quầng chàm mỏng để đọc được trên trời sáng */
:root{--c-ring:rgba(244,239,230,.55);--c-halo:0 0 2px rgba(14,22,48,.85),0 1px 4px rgba(14,22,48,.55)}
#tw-root #tw-ui .k-rnd{background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none;border:1.5px solid var(--c-ring);box-shadow:0 0 3px rgba(14,22,48,.35),inset 0 0 3px rgba(14,22,48,.25)}
/* Keep the 36px ring centered inside the 44px HUD button. */
#tw-root #tw-ui :is(.w-hudr,.w-hudc) .k-rnd36{width:44px;height:44px;margin:0;flex:none;border:0;border-radius:0;box-shadow:none}
#tw-root #tw-ui :is(.w-hudr,.w-hudc) .k-rnd36::after{content:'';position:absolute;inset:4px;border-radius:50%;border:1.5px solid var(--c-ring);box-shadow:0 0 3px rgba(14,22,48,.35),inset 0 0 3px rgba(14,22,48,.25);pointer-events:none}
#tw-root #tw-ui .w-ccorner .k-rnd{width:44px;height:44px}
#tw-root #tw-ui .k-rnd svg{filter:drop-shadow(0 0 1.5px rgba(14,22,48,.85)) drop-shadow(0 1px 3px rgba(14,22,48,.5))}
#tw-root #tw-ui .w-stick{width:96px;height:96px;left:calc(24px + env(safe-area-inset-left,0px));bottom:calc(28px + env(safe-area-inset-bottom,0px));border:1.5px solid var(--c-ring);background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:0 0 3px rgba(14,22,48,.35),inset 0 0 3px rgba(14,22,48,.25)}
#tw-root #tw-ui .w-knob{width:40px;height:40px;margin:-20px 0 0 -20px;background:var(--c-ink);opacity:.9;box-shadow:0 1px 4px rgba(14,22,48,.5)}
#tw-root #tw-ui .w-action{width:96px;height:96px;padding:0 8px;border-radius:50%;right:calc(24px + env(safe-area-inset-right,0px));bottom:calc(28px + env(safe-area-inset-bottom,0px));border:1.5px solid var(--c-ring);background:rgba(8,20,34,.4);color:var(--c-ink);font:600 15px/1.15 "Be Vietnam Pro",system-ui,sans-serif;text-shadow:var(--c-halo);box-shadow:0 0 3px rgba(14,22,48,.35),inset 0 0 3px rgba(14,22,48,.25);-webkit-backdrop-filter:none;backdrop-filter:none}
#tw-root #tw-ui .w-action::before{content:'';display:block;width:22px;height:22px;margin:0 auto 3px;background:currentColor;filter:drop-shadow(0 0 1.5px rgba(14,22,48,.85));-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='14' cy='3.6' r='1.7'/%3E%3Cpath d='M14 5.4V15a4.5 4.5 0 0 1-9 0v-2.2l2.6 2.4'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='14' cy='3.6' r='1.7'/%3E%3Cpath d='M14 5.4V15a4.5 4.5 0 0 1-9 0v-2.2l2.6 2.4'/%3E%3C/svg%3E") center/contain no-repeat}
#tw-root #tw-ui .w-action.w-retract{background:transparent;color:var(--c-ink)}
#tw-root #tw-ui .w-action.w-hooked:not(.w-alert){background:transparent;border-color:var(--c-ink);color:var(--c-ink)}
#tw-root #tw-ui .w-action.w-alert{background:var(--c-jade);border-color:var(--c-jade);color:var(--c-on-gold);text-shadow:none;box-shadow:0 0 0 5px rgba(111,211,199,.28)}
#tw-root #tw-ui .w-action.w-alert::before{filter:none}
#tw-root #tw-ui .w-action.w-near:not(.w-alert){color:var(--c-gold);border-color:var(--c-gold);box-shadow:0 0 0 4px rgba(245,166,35,.22)}
#tw-root #tw-ui .w-action:active{transform:scale(.95);background:rgba(244,239,230,.14)}
#tw-root #tw-ui .w-hand[data-step="1"]{left:calc(72px + env(safe-area-inset-left,0px));bottom:calc(130px + env(safe-area-inset-bottom,0px))}
#tw-root #tw-ui .w-hand:is([data-step="2"],[data-step="4"]){right:calc(60px + env(safe-area-inset-right,0px));bottom:calc(130px + env(safe-area-inset-bottom,0px))}
/* Bảng xếp hạng, chụp cảnh nằm trong menu */
#tw-root #tw-ui #tw-top-actions{
  inset:var(--hud-menu) var(--hud-right) auto auto;
  width:min(248px,calc(100% - var(--hud-left) - var(--hud-right)));
  max-height:calc(100% - var(--hud-menu) - max(12px,env(safe-area-inset-bottom)));
  overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;
}
#tw-root #tw-top-actions :is(.w-sheet-item,.w-housebtn,.w-menu-row){
  position:static;inset:auto;display:flex;align-items:center;justify-content:flex-start;
  box-sizing:border-box;gap:10px;width:100%;height:auto;min-height:44px;margin:0;
  padding:7px 12px;border:0;border-bottom:1px solid #ffffff19;border-radius:6px;
  background:transparent;color:var(--c-ink);text-align:left;
  font:500 14px/1.3 "Be Vietnam Pro",system-ui,sans-serif;box-shadow:none;
}
#tw-root #tw-top-actions :is(.w-sheet-item,.w-housebtn,.w-menu-row):hover{background:#34535a}
#tw-root #tw-top-actions :is(.w-sheet-item,.w-housebtn,.w-menu-row)[hidden]{display:none}
#tw-root #tw-top-actions :is(.w-sheet-item,.w-menu-row) svg{width:24px;height:21px;flex:0 0 24px}
#tw-root #tw-top-actions .w-housebtn::before{width:24px;height:21px;flex:0 0 24px;margin:0}
#tw-root #tw-top-actions :is(.w-sheet-item,.w-menu-row) span{min-width:0;white-space:normal}
#tw-root #tw-top-actions details button{justify-content:flex-start;text-align:left;padding-left:46px}

/* Màn mở đầu */
#tw-loading.w-start .w-go{margin-top:20px;width:min(260px,74vw);height:52px;min-height:52px;padding:0 20px;font-size:17px;border:0;border-radius:999px}
#tw-loading.w-start .w-fs{margin-top:10px;width:min(260px,74vw);min-height:48px;padding:0 20px;border:0;border-radius:999px;font-size:15px}
#tw-loading.w-start .w-fs[hidden]{display:none}
#tw-loading.w-start .w-go:focus{outline:0;box-shadow:0 6px 18px rgba(0,0,0,.25)}
#tw-root #tw-ui .w-skip{border:0;box-shadow:none;background:var(--c-glass);color:var(--c-ink)}#tw-root #tw-ui .w-skip:after{border-color:var(--c-gold)}
#tw-loading.w-start .k-btn svg.k-i{width:20px;height:20px}
#tw-loading.w-start .w-langs button{border:0;background:rgba(255,255,255,.14);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);font:600 14px "Be Vietnam Pro",system-ui,sans-serif;color:var(--c-ink);opacity:.7}#tw-loading.w-start .w-langs button[aria-pressed=true]{opacity:1;background:rgba(255,255,255,.28)}
.w-a2hs{margin-top:12px;max-width:min(280px,80vw);font:500 13px/1.45 "Be Vietnam Pro",system-ui,sans-serif;color:var(--c-ink2);letter-spacing:0}
.k-ic{display:inline-flex;flex:none}
#tw-root #tw-ui .w-clockpill .w-clock{position:static;inset:auto;display:flex;align-items:center;gap:3px;min-width:0;min-height:0;height:auto;padding:0;margin:0;border:0;border-radius:0;background:none;box-shadow:none;color:inherit;font:inherit;text-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;opacity:1;visibility:inherit;white-space:nowrap}
</style>
</head>
<body>
<div id="tw-root">
<script>
(() => {
  const query = new URLSearchParams(location.search).get('lang');
  let saved;
  if (query !== 'vi' && query !== 'en') {
    try { saved = JSON.parse(localStorage.getItem('wish.progress'))?.lang; } catch {}
  }
  if ((query === 'vi' || query === 'en' ? query : saved) === 'en') document.documentElement.lang = 'en';
})();
</script>
<div id="tw-loading">
  <div class="w-launch">
    <div class="w-launch-art">
      ${startLogo}
      <div class="w-launch-water" aria-hidden="true"><svg class="w-launch-tide" viewBox="0 0 384 12" preserveAspectRatio="none">
        <defs><path id="w-tide-line" d="M0 6q12-8 24 0t24 0t24 0t24 0t24 0t24 0t24 0t24 0"/></defs>
        <g fill="none" stroke="currentColor" stroke-width="1.6"><use href="#w-tide-line"/><use href="#w-tide-line" x="192"/></g>
        <g transform="translate(-12 4)" fill="none" stroke="#4d998e" stroke-width="1"><use href="#w-tide-line"/><use href="#w-tide-line" x="192"/><use href="#w-tide-line" x="384"/></g>
      </svg></div>
    </div>
    <div class="w-launch-wait">
      <div role="status"><span data-load="normal">Đang ra khơi…</span><span data-load="slow">Mạng hơi chậm, chờ chút nhé…</span></div>
      <button type="button" class="w-launch-retry" hidden>Không tải được. Chạm để thử lại</button>
    </div>
    <div class="w-launch-controls"></div>
  </div>
</div>
<script>
(() => {
  const overlay = document.getElementById('tw-loading');
  const status = overlay.querySelector('[role=status]');
  const retry = overlay.querySelector('.w-launch-retry');
  if (document.documentElement.lang === 'en') {
    status.querySelector('[data-load=normal]').textContent = 'Setting sail…';
    status.querySelector('[data-load=slow]').textContent = 'Slow connection, hang on…';
    retry.textContent = "Couldn't load. Tap to retry";
  }
  overlay.classList.add('w-loading-ready');
  const timer = setTimeout(() => overlay.classList.add('w-slow'), 8000);
  const finish = () => { clearTimeout(timer); observer.disconnect(); window.removeEventListener('wish:boot-error', failed); };
  const failed = () => {
    finish();
    status.hidden = true;
    retry.hidden = false;
    retry.onclick = () => location.reload();
  };
  const observer = new MutationObserver(() => {
    if (overlay.hidden || overlay.classList.contains('w-start')) finish();
  });
  observer.observe(overlay, {attributes:true, attributeFilter:['class','hidden']});
  window.addEventListener('wish:boot-error', failed);
})();
</script>
<canvas id="tw-canvas"></canvas>
<canvas id="tw-star-jelly" aria-hidden="true" hidden></canvas>
<div id="tw-ui"></div>
<div id="tw-nogl" hidden>Máy này chưa bật WebGL2 nên chưa ra khơi được. Hãy thử trình duyệt Chrome hoặc Safari bản mới.</div>
</div>

`;
const tail = `</body>\n</html>\n`;

const dev = head + files.map(f => `<script src="${f}"></script>`).join('\n') + '\n' + tail;
writeFileSync(join(root, 'dev.html'), dev);

const raw = files.map(file => readFileSync(join(root, file), 'utf8'));
// Compact static GLSL literals only. Preserve line boundaries for #include and #define.
function compactShaders(source) {
  const edits = [];
  simple(parse(source, { ecmaVersion: 'latest' }), {
    TemplateLiteral(node) {
      if (node.expressions.length) return;
      const shader = node.quasis[0].value.cooked;
      if (!shader || !/^\s*(?:#include <|(?:uniform|precision|in|out)\s+|void main\s*\()/m.test(shader)) return;
      const clean = shader.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '')
        .split('\n').map(line => line.trim().replace(/[ \t]+/g, ' ').replace(/ *([,;]) */g, '$1')).filter(Boolean).join('\n');
      edits.push([node.start, node.end, JSON.stringify('\n' + clean + '\n')]);
    }
  });
  for (const [from, to, replacement] of edits.reverse()) {
    source = source.slice(0, from) + replacement + source.slice(to);
  }
  return source;
}
const { code: bundled } = await minify(raw.map(compactShaders).join('\n;\n'), {
  ecma: 2020,
  compress: { passes: 2 },
  format: { comments: /^!/ }
});
// Keep the standalone build usable offline, including browsers without DecompressionStream.
const inflater = readFileSync(join(root,'tools/vendor/fflate-0.8.2.js'),'utf8');
const license = readFileSync(join(root,'tools/vendor/fflate-LICENSE.txt'),'utf8');
const style = head.match(/<style id="wish-game-style">([\s\S]*?)<\/style>/)[1];
const compactHead = head.replace('<style id="wish-game-style">' + style, '<style id="wish-game-style">');
const cssBoot = 'document.getElementById("wish-game-style").textContent=' + JSON.stringify(style) + ';\n';
const packed = gzipSync(cssBoot + bundled, {level:9}).toString('base64');
// Let the browser paint the launch screen before inflating and evaluating the game.
const boot = `requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
  const onError = () => window.dispatchEvent(new Event('wish:boot-error'));
  try {
    const base64='${packed}';
    const bytes=typeof Uint8Array.fromBase64==='function' ? Uint8Array.fromBase64(base64) : decode(base64);
    const script=document.createElement('script');
    script.textContent=new TextDecoder().decode(WishGzip.gunzipSync(bytes));
    window.addEventListener('error', onError);
    try { document.body.appendChild(script); } finally { window.removeEventListener('error', onError); }
  } catch (error) {
    console.error(error);
    onError();
  }
  function decode(value) {
    const binary=atob(value);
    const data=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++) data[i]=binary.charCodeAt(i);
    return data;
  }
},0)));`;
const out = compactHead + '<script>/*' + license + '*/\n' + inflater + '\n' + boot + '\n</script>\n' + tail;
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/index.html'), out);

copyFileSync(join(root,'src/data/home-events.json'),join(root,'dist/home-events.json')); // Pending choices from older saves.
for (const asset of readdirSync(join(root,'assets'))) {
  if (asset.endsWith('.webp') || asset === 'home-events.json') {
    mkdirSync(join(root,'dist/assets'),{recursive:true});
    copyFileSync(join(root,'assets',asset),join(root,'dist/assets',asset));
  }
}
for(const folder of ['nha','events']){
  const source=join(root,'assets',folder);if(!existsSync(source))continue;
  const target=join(root,'dist/assets',folder);mkdirSync(target,{recursive:true});
  for(const file of readdirSync(source))if(file.endsWith('.webp'))copyFileSync(join(source,file),join(target,file));
}
{ // Tiếng thu thật: tải ngầm sau lần chạm đầu (xem docs/audio-licenses.md).
  const source=join(root,'assets/audio');
  if(existsSync(source)){const target=join(root,'dist/assets/audio');mkdirSync(target,{recursive:true});
    for(const file of readdirSync(source))if(file.endsWith('.mp3'))copyFileSync(join(source,file),join(target,file));}
}
// 05/12: biểu tượng và manifest để thêm vào Màn hình chính (iPhone mở không còn thanh trình duyệt, Android cài như ứng dụng).
for (const [from, to] of [['wish-icon-180.png','apple-touch-icon.png'],['wish-icon-192.png','icon-192.png'],['wish-icon-512.png','icon-512.png']])
  if (existsSync(join(root,'docs/logo',from))) copyFileSync(join(root,'docs/logo',from),join(root,'dist',to));
writeFileSync(join(root,'dist/manifest.webmanifest'),JSON.stringify({name:'Wish · Ông lão đánh cá và người vợ đẹp',short_name:'Wish',start_url:'/',scope:'/',display:'fullscreen',orientation:'portrait',background_color:'#0a1424',theme_color:'#0a1424',icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png'},{src:'/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any maskable'}]},null,1));
if (existsSync(join(root, 'docs/og-wish.jpg'))) {
  copyFileSync(join(root, 'docs/og-wish.jpg'), join(root, 'dist/og-wish.jpg'));
}

mkdirSync(join(root,'dist/functions/api'),{recursive:true});
mkdirSync(join(root,'dist/functions/lib'),{recursive:true});
for(const file of ['api/scores.js','api/run.js','api/event.js','lib/run.js','lib/fish.js','lib/name-rule.js'])
  copyFileSync(join(root,'functions',file),join(root,'dist/functions',file));
for(const assets of ['assets','dist/assets']){
  writeFileSync(join(root,assets,'wish-logo.svg'),brand);
  writeFileSync(join(root,assets,'wish-logo-en.svg'),brandEn);
}
const size = Buffer.byteLength(out), rawSize = raw.reduce((n, s) => n + Buffer.byteLength(s), 0);
console.log(`dist/index.html: ${(size / 1024).toFixed(1)} KB (${files.length} file, mã gốc ${(rawSize / 1024).toFixed(1)} KB)`);

