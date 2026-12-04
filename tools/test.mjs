// Kiểm tra dữ liệu và trò kéo dây mà không cần mở game. Chạy: node tools/test.mjs
// 1) fish.js đúng mẫu. 2) roll.js trả đúng dạng. 3) Mỗi nhịp giãy: người chơi biết nhả
// khi có dấu báo thì kéo được cá; giữ lì thì đứt dây; không làm gì thì cá sổng.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let elapsed = 0;
const ctx = vm.createContext({ URLSearchParams, performance: { now: () => elapsed } });
for (const f of ['src/core/ns.js', 'src/data/i18n.js', 'src/data/palette.js', 'src/data/shapes.js', 'src/data/fish.js', 'src/data/weather.js', 'src/data/wishes.js', 'src/data/packs.js', 'src/logic/save.js', 'src/logic/roll.js', 'src/logic/clock.js', 'src/logic/reel.js']) {
  vm.runInContext(readFileSync(join(root, f), 'utf8'), ctx, { filename: f });
}
const CV = ctx.CV;
let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.error('LỖI: ' + msg); } };

CV.i18n.set('en');
for (const row of [...CV.data.fish,...CV.data.weather,...CV.data.wishes]) {
  for (const field of ['name','description','reward','cost']) {
    if (row[field]) check(CV.i18n.t(row[field]) !== row[field], 'Thiếu bản dịch: ' + row[field]);
  }
}
const RARITY = ['common', 'uncommon', 'rare', 'golden'];
const family={day:2,hour:19.05},sea={state:{night:false,boat:{x:0,z:0},cam:{target:[0,0,1],pos:[0,0,0]}},game:{prog:()=>({family}),persist(){}}};
vm.runInNewContext(readFileSync(join(root,'src/wish/sea-fx.js'),'utf8'),{window:{TW:sea}});
sea.seaFx.spawnDolphins();check(CV.logic.afterDolphins(family),'Cá heo vừa xuất hiện');
family.hour+=1.99;check(CV.logic.afterDolphins(family),'Cửa sổ xuyên hoàng hôn');
family.hour=21.05;check(!CV.logic.afterDolphins(family),"Đóng sau 2 giờ");
const legendaryIds = ['ca-kiem-anh-kim', 'ca-vang', 'hac-ngu'];
check(CV.data.fish.filter(f => f.rarity === 'golden').map(f => f.id).sort().join() === legendaryIds.join(), 'Đúng ba loài huyền thoại');
const ids = new Set();
for (const fish of CV.data.fish) {
  const n = fish.id;
  check(typeof n === 'string' && !ids.has(n), `${n}: id trùng hoặc thiếu`); ids.add(n);
  check(RARITY.includes(fish.rarity), `${n}: rarity lạ "${fish.rarity}"`);
  check(Array.isArray(fish.weightKg) && fish.weightKg[0] <= fish.weightKg[1], `${n}: weightKg sai`);
  check(fish.strength > 0 && fish.stamina > 0, `${n}: strength/stamina phải > 0`);
  check(fish.lengthCm.length === 2 && fish.lengthCm[0] > 0 && fish.lengthCm[1] > fish.lengthCm[0], `${n}: khoảng chiều dài sai`);
  check(fish.patterns && fish.patterns.length > 0, `${n}: chưa có nhịp giãy`);
  for (const p of fish.patterns || []) {
    for (const [i, s] of p.segments.entries()) {
      const at = `${n}/${p.id}[${i}]`;
      check(s.ms > 0, `${at}: ms phải > 0`);
      check(s.pull >= 0 && s.pull <= 1, `${at}: pull ngoài 0..1`);
      check(s.tell == null || s.tell === 'bob' || s.tell === 'line', `${at}: tell lạ`);
      check(s.pull < 0.7 || (s.tell && s.tellMs >= 250), `${at}: giật mạnh phải có dấu báo từ 250 ms`);
      const prev = p.segments[(i + p.segments.length - 1) % p.segments.length];
      check(!s.tell || s.tellMs <= prev.ms, `${at}: tellMs dài hơn đoạn đứng trước`);
    }
  }
}

for (const key of ['sky', 'seaDeep', 'seaNear', 'foam', 'boat', 'boatRim', 'man', 'rod', 'bobber', 'fishShadow', 'gold', 'text']) {
  check(typeof CV.data.palette[key] === 'string', `palette thiếu "${key}"`);
}
check(CV.data.palette.tension.length === 3, 'palette.tension phải có 3 mốc');

let seed = 12345;
const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const r = CV.logic.roll({ spot: 'vinh', bait: 'co-ban', dryStreak: 0, rand, fishTable: CV.data.fish });
check(r.fish && r.pattern && r.weightKg > 0 && Number.isInteger(r.dryStreak), 'roll trả thiếu trường');

const { create, step, TUNE } = CV.logic.reel;
function play(fish, pattern, strategy, opts) {
  const s = create(fish, pattern, opts);
  let ms = 0;
  while (!s.done && ms < 120000) { step(s, 16, strategy(s)); ms += 16; }
  return { done: s.done || 'timeout', sec: ms / 1000 };
}
const strategies = {
  'biết nhả': s => !s.tell && s.pull < 0.7 && s.tension < TUNE.SAFE_HI,
  'giữ lì': () => true,
  'không làm gì': () => false
};
const expect = { 'biết nhả': 'landed', 'giữ lì': 'snapped', 'không làm gì': 'escaped' };
for (const fish of CV.data.fish) for (const p of fish.patterns) for (const [name, st] of Object.entries(strategies)) {
  const res = play(fish, p, st);
  console.log(`${fish.id}/${p.id} · ${name}: ${res.done} sau ${res.sec.toFixed(1)}s`);
  check(res.done === expect[name], `${fish.id}/${p.id} · ${name}: mong ${expect[name]}, ra ${res.done}`);
}

// Người mới: không biết dấu báo, chỉ nhìn màu dây và phản ứng chậm 300 ms. Với mức nương tay tối đa
// (3 con đầu) thì phải kéo được mọi loài thường và hơi hiếm.
function novice() {
  const q = [];
  return (s) => { q.push(s.tension < 0.6); return q.length > 19 ? q.shift() : false; };
}
for (const fish of CV.data.fish) for (const p of fish.patterns) {
  const easy = play(fish, p, novice(), { ease: 1 }), hard = play(fish, p, novice());
  console.log(`${fish.id}/${p.id} · người mới: nương tay ${easy.done} ${easy.sec.toFixed(1)}s · bình thường ${hard.done} ${hard.sec.toFixed(1)}s`);
  if (fish.rarity === 'common' || fish.rarity === 'uncommon') check(easy.done === 'landed', `${fish.id}/${p.id} · người mới có nương tay: mong landed, ra ${easy.done}`);
  for (const [name, st] of [['giữ lì', () => true], ['không làm gì', () => false]]) {
    const r2 = play(fish, p, st, { ease: 1 });
    check(r2.done === expect[name], `${fish.id}/${p.id} · ${name} (nương tay): mong ${expect[name]}, ra ${r2.done}`);
    if (fish.id === 'ca-nuc') console.log(`  ${name} (nương tay): ${r2.done} sau ${r2.sec.toFixed(1)}s`);
  }
}

check(CV.data.fish.filter(f => !f.retired).length === 41, 'Phải có đúng 41 loài câu được');
const originalIds = ['ca-nuc','ca-com','ca-bac-ma','ca-thu','ca-bop','ca-vang'];
function sample(table) {
  seed = 12345;
  const counts = { common: 0, uncommon: 0, rare: 0, golden: 0 };
  const seen = new Set();
  for (let n = 0; n < 1000; n++) {
    seed = (12345 + Math.imul(n, 2654435761)) >>> 0;
    const {fish,lengthCm} = CV.logic.roll({dryStreak: 0, rand, fishTable: table});
    check(lengthCm >= fish.lengthCm[0] && lengthCm <= fish.lengthCm[1], 'Chiều dài ' + fish.id);
    counts[fish.rarity]++;
    seen.add(fish.id);
  }
  check(seen.size === table.filter(f=>!f.retired && f.id!=='hac-ngu').length - 1 && !seen.has('ca-vang') && !seen.has('ca-moi') && !seen.has('ca-trich') && !seen.has('cua-bien'), 'Phân bố loài ngoài quầng');
  return counts;
}
const before = sample(CV.data.fish.filter(f => originalIds.includes(f.id)));
const after = sample(CV.data.fish.filter(f => f.id !== 'ca-kiem-anh-kim' && !f.zone));
seed = 20261202;
for (const [id,night,mood,afterDolphins] of [
  ['hac-ngu',true,'storm',false], ['hac-ngu',true,'squall',false],
  ['ca-kiem-anh-kim',false,'calm',true], ['ca-kiem-anh-kim',true,'calm',true], [null,true,'calm',false],
  [null,false,'storm',false], [null,false,'calm',false]
]) {
  let count=0;
  for (let i=0;i<1000;i++){
    const {fish}=CV.logic.roll({fishTable:CV.data.fish,night, hour:night?23:12,
      weather:{id:mood,rareFactor:1,uncommonFactor:1},afterDolphins,dryStreak:0,rand});
    if(fish.rarity==='golden'){check(fish.id===id,'Sai điều kiện huyền thoại');count++;}
  }
  console.log(mood,night?'đêm':'ngày',id,count+'/1000');
  const want = id==='hac-ngu' ? (mood==='squall'?140:80) : id ? 80 : 0; // 04/12: Cá Kiếm 8%, Hắc Ngư bão 8%
  check(id ? Math.abs(count-want)<=35 : count===0,'Tần suất huyền thoại');
}
// 03/12: Hắc Ngư không ở Vịnh; hạng 65/27/8 ở cả ba vùng; cá hiếm tối đa 39%.
{
  let black=0;
  for (let i=0;i<2000;i++) if (CV.logic.roll({fishTable:CV.data.fish,zone:0,night:true,hour:23,weather:{id:'storm',uncommonFactor:1.5},dryStreak:0,rand}).fish.id==='hac-ngu') black++;
  check(black===0,'Hắc Ngư không cắn ở Vịnh');
  vm.runInContext(readFileSync(join(root,'src/data/zones.js'),'utf8'),ctx);
  const tableFor = z => CV.logic.zones.fishTable({family:{seaZone:z,day:21},boat:'thuyen-go',line:2});
  for (const z of [0,1,2]) {
    const c={common:0,uncommon:0,rare:0,golden:0};
    for (let i=0;i<20000;i++) c[CV.logic.roll({fishTable:tableFor(z),zone:z,hour:12,weather:{id:'calm',uncommonFactor:1},rareRule:{bonus:0},dryStreak:0,rand}).tier]++;
    console.log('vùng',z,c);
    check(Math.abs(c.common/200-65)<2 && Math.abs(c.uncommon/200-27)<2 && Math.abs(c.rare/200-8)<1.2,'Hạng 65/27/8 vùng '+z);
  }
  check(CV.logic.rareChance({bonus:.16},{id:'squall'})<=.39 && CV.logic.rareChance({bonus:.3},{id:'squall'})===.39,'Trần cá hiếm 39%');
  check(Math.abs(CV.logic.rareChance({bonus:0},{id:'rain'})-.14)<1e-9,'Mưa 14% cá hiếm');
}
console.table({before, after});
for (const tier of RARITY) check(Math.abs(before[tier] - after[tier]) === 0, 'Tỷ lệ hạng ' + tier);
check(CV.logic.roll({dryStreak:0,rand,fishTable:CV.data.fish,inHalo:true}).fish.id === 'ca-vang','Quầng vàng');
for (const fish of CV.data.fish) {
  const reel = CV.logic.reel;
  const f = reel.timing(fish, 0, 0, false);
  for (let n = 0; n < f.needed; n++) {
    f.position = (f.lo + f.hi) / 2;
    reel.judge(f, false);
  }
  check(f.done === 'landed', 'Giật đúng nhịp: ' + fish.id);
  for (let level=0;level<=5;level++) {
    const rig=reel.timing(fish,level,level,false);
    check(rig.retries===Math.max(1,Math.ceil(level/2)+(fish.rarity==='golden'?1:0)),'Lượt bấm lệch');
    check(Math.abs(rig.lineSpeed-(1-.05*level)/(1+.055*level))<1e-9,'Tốc độ kim');
  }
  const better = reel.timing(fish, 1, 2, false);
  check(better.hi - better.lo > f.hi - f.lo, 'Nâng cần');
  reel.judge(better, false);
  check(!better.done && better.feedback === 'Sớm quá', 'Dây cứu một lần');
  for (let k = 0; k < 4 && !better.done; k++) reel.advance(better, 7);
  check(better.done === 'escaped' && better.feedback === 'Muộn quá', 'Hết giờ');
}
// A player predicts the centre 100 ms ahead from the last visible movement.
// Each player has a timing bias and smaller tap-to-tap jitter (total ±80 ms).
function simulateFight(rarity, gear, novice = false) {
  let seed = 1234567, landed = 0;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let n = 0; n < 1000; n++) {
    const s = CV.logic.reel.timing({rarity}, gear, gear, novice, false, random);
    const bias = (random() * 2 - 1) * .070;
    let tapAt = Infinity;
    for (let frame = 0; frame < 3600 && !s.done; frame++) {
      const old = s.position;
      CV.logic.reel.advance(s, 1 / 60);
      const velocity = (s.position - old) * 60;
      check(Math.abs(s.position - old) <= s.hi - s.lo, 'Kim vượt vùng xanh');
      const eta = ((s.hi + s.lo) / 2 - s.position) / velocity;
      if (tapAt === Infinity && eta > 0 && eta <= .1)
        tapAt = frame + Math.max(0, Math.round((eta + bias + (random() * 2 - 1) * .010) * 60));
      if (frame >= tapAt) {
        CV.logic.reel.judge(s, false);
        tapAt = Infinity;
      }
    }
    if (s.done === 'landed') landed++;
  }
  return landed;
}
for (const rarity of ['common','uncommon','rare','golden']) {
  for (const gear of [0,5]) {
    const score = simulateFight(rarity, gear);
    console.log(rarity, gear, score);
    // 02/12: giảm độ khó thêm ~5% (vùng xanh *1.11, tốc độ kim giảm ~5%) · 03/12: mỗi bậc dễ thêm 5,5%
    // 04/12: thêm 1 lượt bấm lại cho dây bậc 0, kim chậm 5%, vùng xanh hẹp 10% (đã có bù trễ khi chơi thật)
    const target = rarity === 'rare' ? (gear ? [960,1000] : [420,490]) :
      rarity === 'common' && !gear ? [800,870] : rarity === 'golden' ? (gear ? [985,1000] : [580,660]) : null;
    if (target) check(score >= target[0] && score <= target[1], 'Độ khó ' + rarity + ' bậc ' + gear);
  }
}
check(simulateFight('common', 0, true) === 1000, 'Con hướng dẫn');
{ // 04/12: bù trễ — kim vừa rời vùng xanh 50 ms trước vẫn tính trúng khi bù 70 ms; không bù thì trượt
  const R = CV.logic.reel, mk = () => { const s = R.timing({rarity:'common'}, 0, 0, false, false, () => .5); s.speed = 1; s.changeIn = 99; s.direction = 1; s.position = s.lo + .001; s.lineSpeed = 1; return s; };
  const a = mk(); while (a.position <= a.hi) R.advance(a, 1/120); for (let k = 0; k < 6; k++) R.advance(a, 1/120);
  const b = JSON.parse(JSON.stringify(a)); b.random = () => .5;
  R.judge(a, false, .07); check(a.hits === 1 && a.freeze > 0, 'Bù trễ tính trúng');
  R.judge(b, false); check(b.hits === 0 && b.feedback === 'Muộn quá', 'Không bù thì muộn');
  check(R.timing({rarity:'common'}, 0, 0, false).retries === 1, 'Dây bậc 0 có 1 lượt bấm lại');
}
const clock = CV.logic.clock;
check(clock.now().hour === 5.5 && clock.now().day === 1, 'Giờ xuất bến');
elapsed = 320000;
check(clock.now().hour === 5.5 && clock.now().day === 2 && clock.now().speed === 270, 'Tốc độ mặc định');
const save = CV.logic.save;
let raw = '{"version":1}';
const storage = { getItem: () => raw, setItem: (_, text) => { raw = text; } };
const progress = save.load(storage);
check(progress.tutorialSeen === false, 'Bản lưu cũ thiếu cờ hướng dẫn');
progress.tutorialSeen = true;
save.save(progress, storage);
check(save.load(storage).tutorialSeen, 'Lưu cờ hướng dẫn');
progress.wishes = 4;
check(save.applyWish(progress).tutorialSeen, 'Giữ cờ hướng dẫn sau điều ước cuối');

ctx.TW = { game: { prog: () => progress } };
const idsWeather = CV.data.weather.map(w => w.id);
function simulate(wishes) {
  progress.wishes = wishes;
  const counts = Object.fromEntries(idsWeather.map(id => [id, 0]));
  for (let day = 1; day <= 1000; day++) {
    for (let step = 0; step < 96; step++) {
      const { mood, blend, intensity, next } = CV.logic.sky.at(step / 4, day);
      check(next in counts && mood in counts && blend >= 0 && blend <= 1 && intensity >= 0 && intensity <= 1, 'Giá trị thời tiết sai');
      counts[mood]++;
    }
    const dusk = CV.logic.sky.at(23.999999, day), midnight = CV.logic.sky.at(0, day + 1);
    check(dusk.next === midnight.mood && Math.abs(dusk.intensity - midnight.intensity) < .00001, 'Thời tiết bị ngắt lúc nửa đêm');
  }
  return counts;
}
const base = simulate(0), wished = simulate(1);
check(base.calm > 48000 && wished.storm > base.storm, 'Tỷ lệ ngày đẹp hoặc ảnh hưởng điều ước sai');
console.log('\n1.000 ngày, lấy mẫu mỗi 15 phút game');
console.table(idsWeather.map(mood => ({ mood, '0 ước (%)': (base[mood] / 960).toFixed(2), '1 ước (%)': (wished[mood] / 960).toFixed(2) })));
ctx.location = { search: '?day=24&mood=squall&hour=17.8' };
vm.runInContext(readFileSync(join(root, 'src/logic/clock.js'), 'utf8'), ctx);
check(Math.abs(CV.logic.clock.now().hour - 17.8) < 1e-8, 'Giờ khởi điểm tùy chọn');
elapsed += 24000;
check(CV.logic.clock.now().day === 2 && CV.logic.sky.at(12, 1).mood === 'squall' && CV.logic.sky.at(23, 9).next === 'squall', 'Tham số day hoặc mood sai');
vm.runInContext(readFileSync(join(root,'functions/lib/name-rule.js'),'utf8'),ctx);
check(ctx.wishRankName('  Ngư thủ 4827 ') === 'Ngư thủ 4827' && !ctx.wishRankName('ĐỤ MÁ') && !ctx.wishRankName('s.h.i.t'), 'Lọc tên VI/EN');
await import('./test-home.mjs');
console.log(fail ? `\n${fail} lỗi` : '\nTất cả đạt');
process.exit(fail ? 1 : 0);
