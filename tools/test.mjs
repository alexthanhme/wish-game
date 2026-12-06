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
for (const f of ['src/core/ns.js', 'src/data/i18n.js', 'src/data/palette.js', 'src/data/shapes.js', 'src/data/fish.js', 'src/data/zones.js', 'src/data/weather.js', 'src/data/wishes.js', 'src/data/packs.js', 'src/logic/save.js', 'src/logic/roll.js', 'src/logic/clock.js', 'src/logic/reel.js']) {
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
family.hour+=2.99;check(CV.logic.afterDolphins(family),'Cửa sổ xuyên hoàng hôn');
family.hour=22.05;check(!CV.logic.afterDolphins(family),"Đóng sau 3 giờ");
const legendaryIds = ['ca-kiem-anh-kim', 'ca-vang', 'hac-ngu'];
check(CV.data.fish.filter(f => f.rarity === 'golden').map(f => f.id).sort().join() === legendaryIds.join(), 'Đúng ba loài huyền thoại');
const ids = new Set();
for (const fish of CV.data.fish) {
  const n = fish.id;
  check(typeof n === 'string' && !ids.has(n), `${n}: id trùng hoặc thiếu`); ids.add(n);
  check(RARITY.includes(fish.rarity), `${n}: rarity lạ "${fish.rarity}"`);
  check(Array.isArray(fish.weightKg) && fish.weightKg[0] <= fish.weightKg[1], `${n}: weightKg sai`);
  check(fish.lengthCm.length === 2 && fish.lengthCm[0] > 0 && fish.lengthCm[1] > fish.lengthCm[0], `${n}: khoảng chiều dài sai`);
}

for (const key of ['sky', 'seaDeep', 'seaNear', 'foam', 'boat', 'boatRim', 'man', 'rod', 'bobber', 'fishShadow', 'gold', 'text']) {
  check(typeof CV.data.palette[key] === 'string', `palette thiếu "${key}"`);
}
check(CV.data.palette.tension.length === 3, 'palette.tension phải có 3 mốc');

let seed = 12345;
const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const r = CV.logic.roll({ dryStreak: 0, rand, fishTable: CV.data.fish });
check(r.fish && r.lengthCm > 0 && r.weightKg > 0 && Number.isInteger(r.dryStreak), 'roll trả thiếu trường');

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
      weather:{id:mood,uncommonFactor:1},afterDolphins,dryStreak:0,rand});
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
  const tableFor = z => CV.logic.zones.fishTable({family:{seaZone:z,day:21},boat:'thuyen-go',line:2});
  const expectedByZone = [[[7,5,3],[7,6,5]], [[7,5,3],[7,5,3]], [[7,5,4],[7,5,4]]];
  const observed = new Set();
  for (const z of [0,1,2]) {
    const fishTable = tableFor(z);
    const homeTiers = new Set(fishTable.filter(f => (f.zone || 0) === z).map(f => f.rarity));
    check(RARITY.slice(0,3).every(tier => homeTiers.has(tier)), 'Ba hạng cá quê vùng '+z);
    for (const [index, hour] of [12,23].entries()) {
      const c = {common:0,uncommon:0,rare:0,golden:0};
      const seen = {common:new Set(),uncommon:new Set(),rare:new Set(),golden:new Set()};
      const input = {fishTable,zone:z,hour,weather:{id:'calm',uncommonFactor:1},dryStreak:0,rand};
      for (let i=0;i<20000;i++) {
        const {fish,tier} = CV.logic.roll(input);
        c[tier]++;
        seen[tier].add(fish.id);
        observed.add(fish.id);
      }
      const counts = RARITY.slice(0,3).map(tier => seen[tier].size);
      console.log('vùng',z,'giờ',hour,c,counts);
      check(counts.join() === expectedByZone[z][index].join(), 'Số loài mỗi hạng vùng '+z+' giờ '+hour);
      check(Math.abs(c.common/200-65)<2 && Math.abs(c.uncommon/200-27)<2 && Math.abs(c.rare/200-8)<1.2,'Hạng 65/27/8 vùng '+z+' giờ '+hour);
      check(seen.rare.has('ca-den-long') === (z === 2 || z === 0 && hour === 23), 'Khung giờ cá đèn lồng vùng '+z+' giờ '+hour);
      check(seen.common.size + seen.uncommon.size + seen.rare.size === fishTable.filter(f => f.rarity !== 'golden' && (!f.nightOnly || hour === 23 || z === 2)).length, 'Câu được toàn bộ loài đủ điều kiện vùng '+z+' giờ '+hour);
    }
  }
  for (const input of [
    {zone:0, hour:12, inHalo:true, rand:()=>0},
    {zone:1, hour:23, weather:{id:'storm',uncommonFactor:1.5}, rand:()=>0},
    {zone:2, hour:12, afterDolphins:true, rand:()=>0}
  ]) observed.add(CV.logic.roll({fishTable:tableFor(input.zone),dryStreak:0,...input}).fish.id);
  check(CV.data.fish.every(f => observed.has(f.id) === !f.retired), 'Mọi loài còn dùng đều câu được và loài đã ngừng luôn vắng');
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
    const low = {common:800,uncommon:590,rare:420,golden:580}[rarity];
    check(gear ? score>=950 : score>=low && score<=low+80,'Độ khó không bù trễ ' + rarity);

  }
}
check(simulateFight('common', 0, true) === 1000, 'Con hướng dẫn');
{ // 04/12: bù trễ — kim vừa rời vùng xanh 50 ms trước vẫn tính trúng khi bù 70 ms; không bù thì trượt
  const R = CV.logic.reel, mk = () => { const s = R.timing({rarity:'common'}, 0, 0, false, false, () => .5); s.speed = 1; s.changeIn = 99; s.direction = 1; s.position = s.lo + .001; s.lineSpeed = 1; return s; };
  const a = mk(); while (a.position <= a.hi) R.advance(a, 1/120); for (let k = 0; k < 6; k++) R.advance(a, 1/120);
  const b = JSON.parse(JSON.stringify(a)); b.random = () => .5;
  R.judge(a, false, .07); check(a.hits === 1 && a.freeze > 0, 'Bù trễ tính trúng');
  R.judge(b, false); check(b.hits === 0 && b.feedback === 'Muộn quá', 'Không bù thì muộn');
  // A hit before or after the compensated interval must not rescue a miss.
  for (const late of [false,true]) {
    const s = mk(), w = s.width;
    s.clock = 1; s.position = s.lo + (late ? .5*w : 2*w);
    s.hist = [.80,.5*w,.91,2*w,.95,2*w,1,s.position-s.lo];
    R.judge(s,false,.07);
    check(s.hits === 0 && s.retries === 0, 'Không chấm ngoài khoảng bù trễ');
  }
  const gold = (caught, gear) => R.timing({id:'ca-vang',rarity:'golden'},gear,gear,false,false,()=>.5,1,8,0,caught);
  check(gold(0,2).needed===3 && gold(0,2).retries===2 && gold(1,2).needed===3 &&
    gold(1,2).retries===1 && Math.abs(gold(1,0).width/gold(0,0).width-.5)<1e-9 && gold(1,5).width/gold(1,0).width < gold(0,5).width/gold(0,0).width,'Nhịp Cá Vàng từ lần hai');
  check(R.timing({rarity:'common'}, 0, 0, false).retries === 1, 'Dây bậc 0 có 1 lượt bấm lại');
}
{
  const R = CV.logic.reel;
  const fight = (rarity, zone, novice = false) =>
    R.timing({rarity}, 0, 0, novice, false, () => .5, 1, 8, zone);
  check(fight('common',0).style === 'classic' && fight('golden',2,true).style === 'classic', 'Kim hướng dẫn và Vịnh');
  const drifting = fight('common',1), start = drifting.lo;
  R.advance(drifting,.1);
  check(drifting.style === 'drift' && drifting.lo > start, 'Vùng xanh trôi ngoài khơi');
  check(fight('rare',1).style === 'return' && fight('golden',2).style === 'pulse', 'Nhịp cá hiếm và huyền thoại');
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
