import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

class Element {
  children = [];
  set textContent(value) { this.children = []; this.text = value; }
  get textContent() { return this.text; }
  style = {setProperty(){}};
  dataset = {};
  classList = {toggle(){},add(){},remove(){}};
  addEventListener() {}
  appendChild(el) { this.children.push(el); }
  replaceChildren() { this.children = []; }
  setAttribute() {}
  getContext() { return null; }
  all() { return [this, ...this.children.flatMap(el => el.all())]; }
}
const saved = new Map();
const storage = {getItem:key=>saved.get(key) ?? null,setItem:(key,value)=>saved.set(key,value)};
const ctx = vm.createContext({ localStorage:storage,navigator:{language:'vi-VN'}, document: {createElement: () => new Element()}, URLSearchParams, performance });
ctx.window = ctx;
for (const file of ['core/ns','data/i18n','data/fish','logic/save','wish/game','wish/home']) {
  if (file === 'wish/game') {
    vm.runInContext(readFileSync(new URL('../src/logic/reel.js',import.meta.url),'utf8'),ctx);
    ctx.TW = {state:{},q:new URLSearchParams(),emit(){},boat:{rest:{}}};
    ctx.document.getElementById = () => ({addEventListener(){}});
    ctx.addEventListener = () => {};
    ctx.location = {hash:''};
  }
  vm.runInContext(readFileSync(new URL('../src/'+file+'.js',import.meta.url),'utf8'),ctx);
}
const {game,home} = ctx.TW;
game.init();
const ui=new Element(), wish=new Element();
home.init(ui,wish);
const press = prefix => {
  const button=ui.all().find(el=>el.textContent?.startsWith(prefix));
  assert.ok(button && !button.disabled,prefix);
  button.onclick();
};
const p=game.prog();
p.family.basket.push('ca-nuc','ca-nuc');
home.enter();
press('Bán ');assert.equal(p.coins,6);
press('Nấu cá');assert.equal(p.family.love,75);assert.equal(p.family.basket.length,0);
press('Sang ngày');assert.equal(p.family.day,2);
for(let i=0;i<3;i++){press('Nhịn');if(i<2)press('Sang ngày');}
assert.equal(p.family.ending,'Chiếc ghế trống');
press('Chơi lại');assert.equal(game.prog().bestDays,3);
assert.equal(game.prog().family.love,70);assert.equal(game.prog().endings.length,1);
game.state.state='wish';vm.runInContext('Math.random=()=>0',ctx);
wish.children[0].onclick();assert.equal(game.prog().family.ending,'Duyên mới bên bến nước');
press('Chơi lại');game.state.state='wish';vm.runInContext('Math.random=()=>0.99',ctx);
wish.children[0].onclick();assert.equal(game.prog().family.love,10);
press('Ra biển');game.state.state='wish';wish.children[0].onclick();
assert.equal(game.prog().family.ending,'Lời ước lọt tai Nhã');
console.log('Đạt: giỏ cá, bán, ăn tối, sang ngày, chơi lại, kỷ lục và ba kết cục.');

const i18n = ctx.CV.i18n;
assert.equal(i18n.lang(),'vi');
let changes=0;
const unsubscribe=i18n.onChange(()=>changes++);
press('VI / EN');
assert.equal(changes,1);
assert.equal(game.prog().lang,'en');
assert.equal(ctx.CV.logic.save.load(storage).lang,'en');
assert.ok(ui.all().some(el=>el.textContent?.startsWith('The Wish Nhã Overheard')));
const shareButton=ui.all().find(el=>el.textContent==='Share Record');
let shared;
ctx.navigator.share=async ({text})=>{shared=text;};
await shareButton.onclick();
assert.equal(shared,'I helped Old Tư survive 3 days with Nhã in Wish! How many days can you last? https://wish.games.nine.vn');
delete ctx.navigator.share;
ctx.navigator.clipboard={writeText:async text=>{shared=text;}};
press('VI / EN');
await ui.all().find(el=>el.textContent==='Khoe kỷ lục').onclick();
assert.equal(shared,'Tôi giúp ông Tư trụ được 3 ngày bên Nhã trong Wish! Bạn trụ được mấy ngày? https://wish.games.nine.vn');
assert.ok(ui.all().some(el=>el.textContent==='Đã chép kỷ lục'));
unsubscribe();
for (const [language,search,savedLang,expected] of [
  ['en-US','','vi','vi'],['vi-VN','?lang=en','vi','en'],['ja','?lang=vi','en','vi'],
  ['fr','?lang=x',null,'en'],['vi-VN','',null,'vi']
]) {
  const boot = vm.createContext({URLSearchParams,location:{search},navigator:{language},
    localStorage:{getItem:()=>savedLang?JSON.stringify({...game.prog(),lang:savedLang}):null}});
  for(const file of ['core/ns','data/i18n','logic/save']) {
    vm.runInContext(readFileSync(new URL('../src/'+file+'.js',import.meta.url),'utf8'),boot);
  }
  assert.equal(boot.CV.i18n.lang(),expected);
}
console.log('Đạt: chọn và lưu ngôn ngữ, đổi tại Nhà, chia sẻ và sao chép kỷ lục VI/EN.');

const hud = new Element();
ctx.document.getElementById = () => hud;
ctx.TW.on = () => {};
ctx.TW.boat.rest = {px:0,pz:0};
ctx.TW.state.hour = 6;
ctx.TW.state.day = 1;
ctx.TW.state.weatherMood = 'calm';
for (const file of ['data/palette','data/weather','data/wishes','data/packs','logic/reel','wish/ui']) {
  vm.runInContext(readFileSync(new URL('../src/'+file+'.js',import.meta.url),'utf8'),ctx);
}
game.restart();
game.state.tutStep = 1;
ctx.TW.ui.init();
ctx.TW.ui.update(0);
const label = cls => hud.all().find(el=>el.className===cls)?.textContent;
assert.equal(label('w-action'),'Thả câu');
hud.all().find(el=>el.className==='w-lang').onclick({stopPropagation(){}});
assert.equal(label('w-action'),'Cast');
assert.equal(label('w-hint'),'1/3 · Use the arrow keys to paddle');
assert.match(label('w-clock'),/Day 1/);
game.state.panel = true;
i18n.set('vi'); i18n.set('en');
assert.equal(label('w-ptitle'),'Journal · Home Bay');
game.panel('shop');
i18n.set('vi'); i18n.set('en');
assert.equal(label('w-ptitle'),'Upgrades');
assert.ok(hud.all().some(el => el.textContent === 'Green zone widens by 10% per level'));
game.panel(false);
game.state.state='wish';
game.state.wish=ctx.CV.data.wishes[0];
ctx.TW.ui.update(0);
assert.equal(label('w-wname'),'A purse of coins');
assert.equal(label('w-wline'),'Receive 100 coins.');
i18n.set('vi');
assert.equal(label('w-wname'),'Một túi xu');
console.log('Đạt: nút đổi tiếng ngoài biển, hướng dẫn, đồng hồ, Sổ cá và Điều ước đang mở.');

game.restart();
Object.assign(ctx.TW, {saturate: v => Math.max(0, Math.min(1,v)), damp: v => v,
  show: {open(){},close(){}}, safe: (_, fn) => fn(), clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v))});
Object.assign(ctx.TW.boat.rest, {heading:0,px:0,pz:0});
ctx.TW.boat.bobber = {wx:0,wy:0,wz:0};
ctx.setTimeout = () => {};
for (const file of ['logic/roll','logic/clock']) {
  vm.runInContext(readFileSync(new URL('../src/'+file+'.js',import.meta.url),'utf8'),ctx);
}
game.panel('shop');
const h = game.prog().family;
game.update(1);
assert.equal(h.hour,5.5);
game.panel(false);
game.finishTutorial();
ctx.TW.ui.update(0);
assert.equal(label('w-hint') || '', '');
h.hour = 18.9;
game.state.photo = true;
game.update(3); game.actionDown();
assert.equal(h.hour,18.9);
assert.equal(game.state.state,'sail');
game.state.photo = false;
game.actionDown(); game.actionUp();
assert.equal(h.hour,19);
game.update(.71); game.update(5);
assert.equal(game.state.state,'fight');
const fight = game.state.fight;
for (let beat = 0; beat < fight.needed; beat++) {
  game.update(fight.period * (fight.lo + fight.hi) / 2 - fight.elapsed);
  game.actionDown(); game.actionUp(); game.update(.016);
}
assert.equal(game.state.state,'result');
assert.equal(h.basket.length,1);
game.update(1.1);
assert.equal(game.state.state,'show');
const showHour = h.hour;
game.update(4);
assert.equal(h.hour,showHour);
assert.equal(h.atHome,false);
game.actionDown(); game.update(.016);
assert.equal(h.atHome,true);
console.log('Đạt: mở Nâng cấp, thả câu, bấm đúng nhịp, ghi cá vào giỏ và dừng giờ khi ngắm cá.');
