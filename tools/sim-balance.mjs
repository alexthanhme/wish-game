// Run from the repository root. The immutable comparison uses the live build of 5 December.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const baseline = '0f68c45';
function logic(path, before = false) {
  const source = before ? execFileSync('git', ['show', baseline + ':' + path], {encoding:'utf8'}) : readFileSync(path,'utf8');
  const CV = {logic:{},data:{}};
  Function('CV', source)(CV);
  return CV.logic;
}
function rng(seed) {
  return () => ((seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 4294967296);
}
const kinds = ['common','uncommon','rare','firstGold','repeatGold','ca-kiem-anh-kim','hac-ngu'];
function simulate(reel, kind, day, gear, sigma, trials) {
  const random = rng(123456789);
  const fish = {rarity:kinds.indexOf(kind) < 3 ? kind : 'golden', id:kind.endsWith('Gold') ? 'ca-vang' : kind};
  let caught = 0;
  for (let n = 0; n < trials; n++) {
    const s = reel.timing(fish, gear, gear, false, false, random, reel.comfort(day,1), day, 0, kind === 'repeatGold' ? 1 : 0);
    // At 60 fps, predict a centre crossing from the visible velocity. The tap
    // arrives with independent Gaussian motor error plus 70 ms input latency.
    let tapAt = Infinity;
    for (let frame = 0; !s.done; frame++) {
      const old = s.position, oldHits = s.hits;
      reel.advance(s,1/60);
      if (s.done) break;
      if (oldHits !== s.hits || s.elapsed === 0) tapAt = Infinity;
      const velocity = (s.position - old) * 60;
      const eta = ((s.hi+s.lo)/2-s.position) / velocity;
      if (tapAt === Infinity && eta > 0 && eta <= .14) {
        const error = Math.sqrt(-2*Math.log(1-random())) * Math.cos(2*Math.PI*random()) * sigma;
        tapAt = frame + Math.max(0, Math.round((eta + error + .070)*60));
      }
      if (frame >= tapAt) { reel.judge(s,false,.070); tapAt = Infinity; }
    }
    caught += s.done === 'landed';
  }
  return caught / trials;
}
const quick = process.argv.includes('--quick');
const trials = quick ? 1000 : 5000;
for (const before of quick ? [false] : [true,false]) {
  const reel = logic('src/logic/reel.js',before).reel;
  console.log(before ? baseline : 'working tree', '%,',trials,'fights/cell, calm, full stamina');
  console.log('sigma(ms) day gear '+kinds.join(' '));
  for (const sigma of quick ? [.060] : [.060,.035]) for (const day of quick ? [1,8] : [1,4,8,14]) for (const gear of [0,5]) {
    console.log(sigma*1000,day,gear,...kinds.map(kind=>(100*simulate(reel,kind,day,gear,sigma,trials)).toFixed(1)));
  }
}
const {planHalo,claimHalo} = logic('src/logic/roll.js');
for (const catchRate of [1,.65,.35]) {
  const random = rng(518312), totals = [], catches = [];
  let maxDaily = 0;
  for (let run=0;run<2000;run++) {
    const p = {goldenCaught:0,family:{}}, h = p.family;
    let encounters = 0;
    for (h.day=1;h.day<=21;h.day++) {
      planHalo(p,random);
      h.bitesDay=h.day;
      let daily=0;
      for(h.bites=1;h.bites<=12;h.bites++) {
        if (!claimHalo(h)) continue;
        daily++;
        if (!p.goldenCaught || random() < catchRate) {p.goldenCaught++;h.goldCatchDay=h.day;}
      }
      maxDaily=Math.max(maxDaily,daily); encounters+=daily;
    }
    totals.push(encounters); catches.push(p.goldenCaught);
  }
  const mean = a => (a.reduce((x,y)=>x+y)/a.length).toFixed(2);
  console.log('21 days, 12 bites/day, first landed, repeat catch',catchRate,'encounters mean/min/max',mean(totals),Math.min(...totals),Math.max(...totals),'max/day',maxDaily,'mean landed',mean(catches),'4+ catches %',100*catches.filter(n=>n>=4).length/catches.length, '5+ and 7+ catches %', ...[5,7].map(k=>100*catches.filter(n=>n>=k).length/catches.length));
}
