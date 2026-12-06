import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

class Element {
  children = [];
  get firstChild(){return this.children[0];} get lastChild(){return this.children.at(-1);}
  querySelector(selector){return this.all().find(el=>el.className===selector.slice(1));}
  set textContent(value) { this.children = []; this.text = value; }
  get textContent() { return this.text; }
  style = {setProperty(){}};
  dataset = {};
  classList = {toggle(){},add(){},remove(){}};
  showModal() {}
  close(){this.onclose();}
  remove(){}
  animate() {}
  addEventListener() {}
  appendChild(el) { el.parentNode = this; this.children.push(el); }
  replaceChildren(...children) { this.children = children; }
  setAttribute() {}
  getContext() { return null; }
  all() { return [this, ...this.children.flatMap(el => el.all())]; }
}
const saved = new Map();
const storage = {getItem:key=>saved.get(key) ?? null,setItem:(key,value)=>saved.set(key,value)};
const ctx = vm.createContext({ crypto, setTimeout, clearTimeout, localStorage:storage,navigator:{language:'vi-VN'}, document: {body:new Element(),querySelector:()=>new Element(),createElement: () => new Element()}, URLSearchParams, performance });
vm.runInContext(readFileSync(new URL('../functions/lib/name-rule.js',import.meta.url),'utf8'),ctx);
ctx.window = ctx;
for (const file of ['core/ns','data/i18n','data/fish','data/zones','logic/roll','logic/save','wish/game','wish/star-jelly','wish/sea-events','logic/events','wish/art','wish/story','wish/leaderboard','wish/stages','wish/home','data/palette','wish/ui']) {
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
const journey=ctx.CV.logic.save.fresh();
const jelly = ctx.TW.starJelly;
assert.equal(jelly.shouldAppear(journey, () => assert.fail('Day one must not roll')), false);
journey.family.day = 2;
assert.equal(jelly.shouldAppear(journey, () => .007999), true);
assert.equal(jelly.shouldAppear(journey, () => .008), false);
Object.assign(journey, {rod: 5, line: 5, dryStreak: 100});
Object.assign(journey.family, {baitActive: true, boosts: {bite: 10, price: 10}});
assert.equal(jelly.shouldAppear(journey, () => .007999), true);
assert.equal(jelly.shouldAppear(journey, () => .008), false);
journey.starJellySeen = true;
ctx.CV.logic.save.save(journey, storage);
assert.equal(jelly.shouldAppear(ctx.CV.logic.save.load(storage), () => assert.fail('Already seen must not roll')), false);
storage.setItem('wish.progress', JSON.stringify({version: 1}));
assert.equal(ctx.CV.logic.save.load(storage).starJellySeen, false);
saved.clear();
assert.equal(ctx.TW.story.act(journey),1);journey.goldenCaught=1;assert.equal(ctx.TW.story.act(journey),2);
journey.family.day=15;assert.equal(ctx.TW.story.act(journey),3);
journey.family.flags.temple=true;assert.equal(ctx.TW.story.conclusion(journey,'village'),'ca-xom');
journey.wishes=4;assert.equal(ctx.TW.story.conclusion(journey,'wish'),'choi-la');
const legacyDebt={...journey,family:{...journey.family}};delete legacyDebt.family.debt;
storage.setItem('wish.progress',JSON.stringify(legacyDebt));assert.equal(ctx.CV.logic.save.load(storage).family.debt,0);saved.clear();
await import('./test-scores.mjs');
for (const name of ['events','endings']) {
  const path=new URL('../src/data/'+name+'.js',import.meta.url);
  if (existsSync(path)) vm.runInContext(readFileSync(path,'utf8'),ctx);
}
const catalogue=Object.keys(ctx.TW.data.endings).filter(id=>id!=='theo-cau-bay');
const arcCtx=vm.createContext({TW:{}});
vm.runInContext(readFileSync(new URL('../src/wish/arc-nha-om.js',import.meta.url),'utf8'),arcCtx);
assert.equal(catalogue.length+Object.keys(arcCtx.TW.arcNhaOm.endings).length,14);
const oldGame=ctx.CV.logic.save.fresh();
delete oldGame.calm;
delete oldGame.family.interestDay;
Object.assign(oldGame.family,{day:4,hour:8,debt:37,ending:'Lời ước lọt tai Nhã'});
oldGame.endings=['ca-xom','Duyên mới bên bến nước','Lời ước lọt tai Nhã'];
storage.setItem('wish.progress',JSON.stringify(oldGame));
const migrated=ctx.CV.logic.save.load(storage);
assert.deepEqual([...migrated.endings],['ca-xom']);
assert.equal(migrated.family.ending,'Ván cũ đã kết thúc');
assert.equal(migrated.calm,0);
assert.equal(migrated.family.debt,37);
assert.equal(migrated.family.interestDay,4);
saved.clear();
for(const [over,id] of [
  [{love:0},'Chiếc ghế trống'],[{lastCalendar:7,debt:30,love:25},'lai-buon'],[{lastCalendar:7,debt:1,love:90},'lai-buon'],
  [{love:15,coldDays:2},'ve-ngoai'],[{scene:'hungry',hungryDays:1},'doi']
]){
  const p=ctx.CV.logic.save.fresh();p.coins=0;Object.assign(p.family,over);assert.equal(ctx.TW.story.dayEnd(p),id);
}
for(const [wishes,love,house,action,id] of [[4,78,2,'wish','choi-la'],[3,62,3,'wish','dinh-vang'],[1,42,0,'village','ca-xom'],[0,83,3,'home','nha-o-lai'],[0,70,2,'home','bua-com'],[0,40,1,'home','mot-mai']]){
  const p=ctx.CV.logic.save.fresh();p.wishes=wishes;Object.assign(p.family,{love,house});p.family.flags.temple=true;assert.equal(ctx.TW.story.conclusion(p,action),id);
}
const livePack=JSON.parse(readFileSync(new URL('../assets/home-events.json',import.meta.url),'utf8'));
assert.equal(new Set(livePack.map(e=>e.id)).size,livePack.length);
assert.ok(livePack.every(e=>e.text.vi && e.text.en && e.choices.length===2));
const sideStories=JSON.parse(readFileSync(new URL('../src/data/home-events.json',import.meta.url),'utf8'));
const storyEvents=[...ctx.TW.data.events,...sideStories];
const cycle={day:10,house:1,love:50,flags:{},seen:{}};
ctx.TW.data.events=sideStories;
for(let i=0;i<sideStories.length;i++){ctx.CV.logic.events.draw(cycle,0);cycle.day++;}
assert.equal(Object.keys(cycle.seen).length,sideStories.length);
// A newly eligible story takes priority. A small eligible pool may repeat immediately.
const two=[{id:'a',cond:{},choices:[{}],weight:1},{id:'b',cond:{dayMin:3},choices:[{}],weight:1}];
ctx.TW.data.events=two;
const sample=ctx.CV.logic.save.fresh();
for(const [day,id] of [[1,'a'],[2,'a'],[3,'b'],[4,'a']]){
  sample.family.day=day;ctx.CV.logic.events.draw(sample.family,0,()=>0);
  assert.equal(sample.family.pendingEvent,id);
  ctx.CV.logic.save.save(sample,storage);sample.family=ctx.CV.logic.save.load(storage).family;
}
saved.clear();
ctx.TW.data.events=[];
game.init();
game.prog().starJellySeen = true;
game.restart();
assert.equal(ctx.CV.logic.save.load(storage).starJellySeen, false);
const ui=new Element(), wish=new Element();
const overlay=new Element();
home.init(ui,wish,overlay);
let currentUI=ui;
const press = prefix => {
  if(prefix==='Sang ngày' && game.prog().family.storyPending){
    const id=game.prog().family.storyPending;
    const available=ctx.TW.story.scenes[id][2].find(([label])=>currentUI.all().some(el=>el.textContent?.startsWith(label+' (') && !el.disabled));
    if(available)press(available[0]+' (');
  }
  const find=()=>currentUI.all().find(el=>typeof el.onclick==="function" && el.textContent?.startsWith(prefix));
  let button=find();
  // 04/12: màn Nhà chia thẻ Bữa tối · Chợ · Sổ, nút có thể nằm ở thẻ khác.
  if(!button)for(const tab of currentUI.all().filter(el=>el._tab)){const label=tab.textContent;currentUI.all().find(el=>el._tab&&el.textContent===label)?.onclick();if(button=find())break;}
  assert.ok(button && !button.disabled,prefix);
  button.onclick();
  if(button._confirm)button.onclick(); // Nhịn bữa phải bấm hai lần
};
const showTab=label=>currentUI.all().find(el=>el._tab&&el.textContent.startsWith(label))?.onclick();
const p=game.prog();
p.family.request={fish:'ca-nuc'};
p.family.basket.push('ca-nuc:gold','ca-nuc','ca-com');
home.enter();
press('Bán ');assert.equal(p.coins,17);
press('Nấu ');assert.equal(p.family.love,80);assert.equal(p.family.basket.length,0);
press('Sang ngày');assert.equal(p.family.day,2);assert.equal(p.family.love,71);
press('Nhịn');assert.equal(p.family.love,51);
press('Sang ngày');assert.equal(p.family.stamina,1);
const beforeSecond=p.family.love;
press('Nhịn');assert.equal(p.family.love,beforeSecond-30);
assert.equal(ctx.CV.logic.save.load(storage).family.skippedMeals,2);
press('Sang ngày');assert.equal(p.family.stamina,.7);
assert.ok(!ui.all().some(el=>el.textContent?.includes('Tui gói cơm cho ông')));
press('Nhịn');assert.equal(p.family.ending,'ve-ngoai');
const best=p.bestDays;
press('Chơi lại');assert.equal(game.prog().bestDays,best);
assert.equal(game.prog().family.love,70);assert.equal(game.prog().endings.length,1);
const gp=game.prog(), family=gp.family;
assert.equal(family.debt,160);
family.day=2;home.update();assert.equal(family.debt,160);
family.day=3;family.hour=5;home.update();assert.equal(family.debt,160);
family.hour=5.5;home.update();assert.equal(family.debt,165);
Object.assign(family,ctx.CV.logic.save.load(storage).family);
home.update();assert.equal(family.debt,165);
family.day++;home.update();assert.equal(family.debt,170);
family.debt=0;family.day++;home.update();assert.equal(family.debt,0);
ctx.TW.show={close(){}};
function meetFish(){
  family.atHome=false;
  Object.assign(game.state,{state:'show',menu:false,t:2,show:{fish:{id:'ca-vang'}}});
  game.tap();home.update();
  assert.equal(game.state.state,'wish');
}
gp.goldenCaught=1;gp.wishes=1;meetFish();assert.equal(wish.firstChild.hidden,true);
gp.goldenCaught=2;gp.wishes=0;meetFish();assert.equal(wish.firstChild.hidden,true);
gp.wishes=3;family.love=60;meetFish();
assert.match(game.state.wish.cost,/sóng sẽ cuốn ông đi/);
assert.equal(wish.firstChild.hidden,false);
assert.match(wish.firstChild.textContent,/Xin biển yên/);
// Isolate the weather roll so a one-level change is visible in the same forecast slot.
const forecastContext = vm.createContext({URLSearchParams, performance, TW:ctx.TW, CV:{
  data:{weather:[], packs:{'vinh-nha':{}}},
  logic:{save:ctx.CV.logic.save, rollWeather:(_pack, level)=>({id:['calm','wind','rain','storm'][level]})}
}});
vm.runInContext(readFileSync(new URL('../src/logic/clock.js',import.meta.url),'utf8'),forecastContext);
const forecast = () => forecastContext.CV.logic.sky.at(12, 6);
assert.equal(forecast().mood,'storm');
wish.firstChild.onclick();wish.firstChild.onclick();
assert.equal(forecast().mood,'rain');
assert.equal(forecast().intensity,.6);
assert.equal(gp.wishes,3);assert.equal(gp.calm,1);assert.equal(family.love,68);
assert.equal(gp.lastWish,'Xin biển yên');
assert.equal(ctx.CV.logic.save.seaLevel(gp),2);assert.equal(game.state.state,'sail');
meetFish();assert.equal(game.state.wish.name,'Làm bà lớn');
assert.doesNotMatch(game.state.wish.cost,/cuốn/);
game.answerWish(true);assert.equal(gp.wishes,4);assert.equal(family.ending,null);
meetFish();assert.match(game.state.wish.cost,/cuốn/);
game.answerWish(false);assert.equal(family.ending,null);
meetFish();wish.firstChild.onclick();meetFish();assert.match(game.state.wish.cost,/chòi lá/);
game.answerWish(true);assert.equal(family.ending,'choi-la');assert.equal(family.debt,160);
game.restart();game.prog().wishes=3;game.prog().goldenCaught=4;
game.state.state='wish';game.state.wish={name:'Làm bà lớn'};
game.answerWish(true);home.update();assert.equal(game.prog().family.ending,'mat-bong');
const keepBest=game.prog().bestDays;
const refresh=()=>{const f=game.prog().family;f.pendingEvent=null;f.atHome=false;home.update();f.atHome=true;home.update();};
// At low affection the unspent penalty becomes fatigue. A meal breaks the streak.
press('Chơi lại');
{
  const f=game.prog().family;f.love=2;game.prog().coins=100;refresh();
  assert.ok(ui.all().some(el=>el.textContent?.includes('−2 ♥, −18% sức mai')));
  press('Nhịn');assert.equal(f.love,0);assert.equal(game.prog().coins,100);
  press('Sang ngày');assert.ok(Math.abs(f.stamina-.82)<1e-8);
  f.request={coins:1};press('Mua cơm');press('Sang ngày');
  assert.equal(f.skippedMeals,0);assert.equal(f.stamina,1);
  home.finish('ve-ngoai');refresh();
}
const lastDay=(house,love,starved)=>{press('Chơi lại');const f=game.prog().family;f.day=21;refresh();press('Nhịn');
  Object.assign(f,{house,love});f.flags.starved=starved;refresh();press('Không ước, về nhà');return f.ending;};
assert.equal(lastDay(3,100,true),'nha-o-lai');
assert.equal(lastDay(0,80,false),'bua-com');
assert.equal(lastDay(0,55,true),'mot-mai');
game.prog().bestDays=keepBest;
console.log('Đạt: giỏ cá, bán, ăn tối, sang ngày, chơi lại, kỷ lục và sáu kết cục.');

const i18n = ctx.CV.i18n;
assert.equal(i18n.lang(),'vi');
let changes=0;
const unsubscribe=i18n.onChange(()=>changes++);
press('VI / EN');
assert.equal(changes,1);
assert.equal(game.prog().lang,'en');
assert.equal(ctx.CV.logic.save.load(storage).lang,'en');
assert.ok(ui.all().some(el=>el.textContent?.startsWith('Two under one roof')));
const boards=ui.all().find(el=>el.textContent==='Leaderboard');
assert.ok(boards);await boards.onclick();
assert.ok(ctx.document.body.all().some(el=>el.textContent==='Rankings are currently offline.'));
ctx.document.body.firstChild.close();
press('VI / EN');
assert.ok(ui.all().some(el=>el.textContent==='Bảng xếp hạng'));
unsubscribe();
for (const [language,search,savedLang,expected] of [
  ['en-US','','vi','vi'],['vi-VN','?lang=en','vi','en'],['ja','?lang=vi','en','vi'],
  ['fr','?lang=x',null,'vi'],['en-US','',null,'vi'],['vi-VN','',null,'vi']
]) {
  const boot = vm.createContext({URLSearchParams,location:{search},navigator:{language},
    localStorage:{getItem:()=>savedLang?JSON.stringify({...game.prog(),lang:savedLang}):null}});
  for(const file of ['core/ns','data/i18n','logic/save']) {
    vm.runInContext(readFileSync(new URL('../src/'+file+'.js',import.meta.url),'utf8'),boot);
  }
  assert.equal(boot.CV.i18n.lang(),expected);
}
console.log('Đạt: chọn và lưu ngôn ngữ, đổi tại Nhà, bảng xếp hạng VI/EN và trải nghiệm khi mất mạng.');

const hud = new Element();
ctx.document.getElementById = id => ['tw-ui','tw-root'].includes(id) ? hud : hud.all().find(el=>el.id===id);
const listeners=new Map();
ctx.TW.on=(name,listener)=>listeners.set(name,listener);
ctx.TW.boat.rest = {px:0,pz:0};
ctx.TW.state.hour = 6;
ctx.TW.state.day = 1;
ctx.TW.state.weatherMood = 'calm';
for (const file of ['data/weather','data/wishes','data/packs','logic/reel','logic/roll','data/seaNews','wish/seanews','wish/hud']) {
  vm.runInContext(readFileSync(new URL('../src/'+file+'.js',import.meta.url),'utf8'),ctx);
}
game.restart();
game.state.tutStep = 1;
ctx.TW.ui.init();
ctx.TW.ui.update(0);
// Weather and fatigue can arrive together. Each message gets its own reading time.
const clock=ctx.performance;
let now=0;
ctx.performance={now:()=>now};
const mood=hud.querySelector('.w-mood');
listeners.get('mood')({id:'storm'});
listeners.get('mood')({id:'storm'});
game.prog().family.stamina=.19;
ctx.TW.ui.update(0);
assert.match(mood.textContent,/Bão tới/);
now=2999;ctx.TW.ui.update(0);assert.match(mood.textContent,/Bão tới/);
now=3000;ctx.TW.ui.update(0);
now=3221;ctx.TW.ui.update(0);assert.match(mood.textContent,/Sức ông Tư/);
game.prog().family.stamina=1;
ctx.performance=clock;
const label = cls => hud.all().find(el=>el.className===cls)?.textContent;
assert.equal(label('w-action'),'Thả câu');
hud.all().find(el=>el.className==='w-lang').onclick({stopPropagation(){}});
assert.equal(label('w-action'),'Cast');
assert.equal(label('w-hint'),'1/3 · Use the arrow keys to paddle');
assert.equal(label('w-day-label'),'Day 1');
game.state.panel = true;
i18n.set('vi'); i18n.set('en');
assert.equal(label('w-sheet-title'),'Journal · Home Bay');
game.panel('shop');
i18n.set('vi'); i18n.set('en');
assert.equal(label('w-sheet-title'),'Upgrades');
assert.ok(hud.all().some(el => el.textContent === 'Level 1: green zone +16%, fish 4% heavier'));
assert.ok(hud.all().some(el => el.textContent === 'Level 1: needle 10% slower, +1 miss allowed'));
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
// Chơi lại từ đầu giờ mở lại hướng dẫn; phần này kiểm màn biển khi đã qua hướng dẫn.
assert.equal(game.state.tutStep,1);game.state.tutStep=0;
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
assert.equal(h.hour,19.15);
game.update(.71); game.update(5);
assert.equal(game.state.state,'fight');
const fight = game.state.fight;
for (let beat = 0; beat < fight.needed; beat++) {
  fight.position = (fight.lo + fight.hi) / 2;
  fight.clock += .20;
  fight.hist = [fight.clock-.10, fight.position-fight.lo, fight.clock, fight.position-fight.lo];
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
assert.equal(h.atHome,false);
h.hour=23.75;game.spendSeaTime(1.25);
assert.equal(h.day,2);assert.equal(h.hour,1);
{
  const get = ctx.document.getElementById;
  const overlay = new Element();
  overlay.parentElement = new Element();
  const hudElement = new Element();
  ctx.document.getElementById = id => id === 'tw-star-jelly' ? overlay : id === 'tw-ui' ? hudElement : get(id);
  ctx.matchMedia = () => ({matches: false});
  const shouldAppear = jelly.shouldAppear;
  jelly.shouldAppear = progress => shouldAppear(progress, () => 0);
  // Complete an ordinary catch through the same result path used by the game.
  game.state.state = 'fight';
  game.state.fight = {...fight, done: 'landed', perfect: false, legend: false};
  game.state.cast = {fish: ctx.CV.data.fish.find(f => f.id === 'ca-nuc'), weightKg: .6};
  const coins = game.prog().coins, basketSize = h.basket.length;
  game.update(.016);
  assert.equal(game.state.state, 'star-jelly');
  assert.equal(ctx.CV.logic.save.load(storage).starJellySeen, true);
  assert.equal(hudElement.inert, true);
  assert.equal(h.basket.length, basketSize + 1);
  assert.equal(game.prog().coins, coins);
  const time = h.hour;
  game.actionDown();
  game.setStick(1, 1, true);
  game.update(6.4);
  game.setStick(0, 0, false);
  assert.equal(game.state.state, 'show');
  assert.equal(game.state.show.fish.id, 'ca-nuc');
  assert.equal(h.hour, time);
  assert.equal(hudElement.inert, false);
  ctx.document.getElementById = get;
  jelly.shouldAppear = shouldAppear;
  game.update(.95);
  game.actionDown();
}
home.enter();currentUI=hud;press('Nhịn');press('Sang ngày');
assert.equal(h.day,2);assert.equal(h.hour,5.5);
game.restart();game.depart();game.state.tutStep=0;
Object.assign(game.prog().family,{hour:12,seaHours:35.99,stamina:.01/36,forecastDay:1,badDay:false,love:60});
game.update(2);
assert.equal(game.prog().family.atHome,true);
assert.equal(game.prog().family.love,59);
assert.equal(game.prog().family.seaHours,36);
assert.ok(hud.all().some(el=>el.textContent?.startsWith('Ra biển') && el.disabled));
showTab('Sổ');assert.ok(hud.all().some(el=>el.textContent?.startsWith('Sổ kết cục')));
console.log('Đạt: mở Nâng cấp, thả câu, bấm đúng nhịp, ghi cá vào giỏ và dừng giờ khi ngắm cá.');
{ // 04/12: thẻ Nhà, Nhịn bữa hai lần, sắm sửa cuối mùa
  game.restart(); home.update(); home.enter(); currentUI=hud; i18n.set('vi');
  const p=game.prog(), h=p.family;
  const skip=()=>hud.all().find(el=>el._confirm);
  showTab('Bữa tối'); const love0=h.love; skip().onclick(); assert.equal(h.meal,false); assert.equal(h.love,love0); assert.ok(skip().textContent.startsWith('Bấm lần nữa'));
  showTab('Chợ'); assert.ok(hud.all().some(el=>el.textContent?.startsWith('Đèn lồng hiên nhà')&&el.disabled),'khóa trước ngày 10');
  h.day=10; p.coins=2000; const rice0=home.mealCost(h); home.update(); showTab('Chợ');
  press('Xe đạp cho Nhã'); assert.equal(h.decor['xe-dap'],true); assert.equal(h.giftScene,'dc:xe-dap'); assert.equal(home.mealCost(h),Math.round(rice0*.75));
  press('Đóng'); press('Áo dài lụa'); press('Đóng'); assert.equal(home.cap(),90);
  showTab('Sổ'); assert.ok(hud.all().some(el=>el.textContent?.startsWith('Nhà mình · 2/')));
  console.log('Đạt: ba thẻ ở Nhà, Nhịn bữa bấm hai lần, sắm sửa cuối mùa và tác dụng.');
}

currentUI=hud; i18n.set('vi');
ctx.TW.data.events=storyEvents;
vm.runInContext('let seed=19; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)',ctx);
for(const attentive of [true,false]){
  game.restart(); home.update(); home.enter();
  const p=game.prog(), h=p.family, seen=new Map();
  for(let day=1;day<=15 && !h.ending;day++){
    assert.equal(h.day,day);
    if(attentive){
      // Six ordinary landings per day, drawn from the same species table as sea fishing.
      for(let i=0;i<6;i++){
        const catchInfo=ctx.CV.logic.roll({fishTable:game.fishTable(),dryStreak:0,rand:()=>vm.runInContext('Math.random()',ctx)});
        h.basket.push(catchInfo.fish.id);
      }
      press('Ra biển');home.enter();
      const portions=[2,3,4,5][h.house];
      const targetUpgrade=([5,12,20][h.house]??Infinity)<=day;
      while(h.basket.length>portions+(targetUpgrade?1:0)){
        const spare=h.basket.find(id=>id!==h.request.fish) || h.basket[0];
        press('Bán '+ctx.CV.data.fish.find(f=>f.id===spare).name+' ·');
      }
      if(h.debt && p.coins)press('Trả nợ ·');
      const upgrade=currentUI.all().find(el=>el.textContent?.startsWith('Nâng nhà') && !el.disabled);
      if(upgrade && [5,12,20][h.house]<=day && h.basket.length>portions)upgrade.onclick();
      if(h.love<50 && p.coins>=8)press('Tặng quà');
      press('Nấu ');
    } else press('Nhịn');
    const event=ctx.CV.logic.events.pending(h);
    if(event){
      assert.ok(day-(seen.get(event.id)??-Infinity)>=3);
      seen.set(event.id,day);
      const choice=event.choices.filter(c=>p.coins+(c.coin||0)>=0 && !c.ending).sort((a,b)=>(b.love||0)-(a.love||0))[0];
      assert.ok(choice,event.id);
      press(choice.label.vi || choice.label);
    }
    if(!h.ending)press('Sang ngày');
  }
  if(attentive){assert.equal(h.day,16);assert.equal(h.ending,null);assert.ok(Object.keys(h.storySeen).length);}
  else {assert.ok(h.ending);assert.ok(h.day>=2&&h.day<=4);}
  console.log(attentive?'Chăm đều':'Bỏ bê','· ngày',h.day,'· lòng',h.love,'· xu',p.coins,'· nhà',h.house,'·',h.ending || 'còn sống');
}

// Real-time event cadence and conditional choices.
{
  game.restart(); game.depart();
  const h=game.prog().family, g=game.state, events=ctx.TW.seaEvents;
  assert.equal(g.tutStep,1);g.tutStep=0;
  const tick=dt=>events.tick(h,g,dt,0,()=>{});
  tick(0);assert.ok(h.encounters.remaining>=45 && h.encounters.remaining<=90);
  const remaining=h.encounters.remaining;
  g.state='fight';tick(60);assert.equal(h.encounters.remaining,remaining);
  g.state='sail';tick(remaining);assert.equal(ctx.TW.seaEvent.phase,'warn');
  tick(3);assert.equal(ctx.TW.seaEvent.phase,h.encounters.last==='shark'?'warn':'active');
  tick(3.5);assert.equal(ctx.TW.seaEvent.phase,'active');
  assert.ok(h.encounters.remaining>=90 && h.encounters.remaining<=180);
  events.hide();
  // Buff theo số lần câu: chỉ trừ khi đúng loại được dùng, hết 3 lượt thì mất.
  h.encounters.boost={kind:'wide',left:3};
  assert.equal(events.useBoost(h,'slow'),false);assert.equal(h.encounters.boost.left,3);
  assert.ok(events.boostLabel(h).includes('×3'));
  assert.equal(events.useBoost(h,'wide'),true);assert.equal(events.useBoost(h,'wide'),true);assert.equal(events.useBoost(h,'wide'),true);
  assert.equal(events.useBoost(h,'wide'),false);assert.equal(h.encounters.boost,undefined);assert.equal(events.boostLabel(h),'');
  const comfort=ctx.CV.logic.reel.comfort;
  assert.equal(comfort(1,1)/comfort(7,1),1.25);
  assert.ok(comfort(7,.08)>comfort(7,.05));assert.equal(comfort(7,.01),comfort(7,.05));
  Object.assign(h,{bitesDay:h.day,bites:3,atHome:false});
  game.update(.016);assert.equal(ctx.TW.goldGlow.on,false);
  h.bites++;game.update(.016);assert.equal(ctx.TW.goldGlow.on,true);
  assert.equal(ctx.CV.logic.save.load(storage).family.haloDay,h.day);
  const halo=game.halo,b=ctx.TW.boat.rest;
  const distance=Math.hypot(halo.x-b.px,halo.z-b.pz);
  assert.ok(distance>=14 && distance<=16);
  const x=halo.x,z=halo.z;
  b.px=x;b.pz=z-7;g.state='sail';game.actionDown();
  assert.equal(halo.x,x);assert.equal(halo.z,z);assert.equal(g.inHalo,true);
  assert.equal(ctx.CV.logic.roll({fishTable:ctx.CV.data.fish,inHalo:g.inHalo,dryStreak:0,rand:()=>.5}).fish.rarity,'golden');
  game.dock();game.depart();game.update(.016);
  assert.equal(ctx.TW.goldGlow.on,false);
  const {planHalo,claimHalo}=ctx.CV.logic;
  const progress=ctx.CV.logic.save.load(storage), family=progress.family;
  planHalo(progress);assert.equal(claimHalo(family),false);
  progress.goldenCaught=1;family.goldCatchDay=family.day;
  const landed=family.day;
  for (const [gap,draw,bite] of [[1,0,0],[2,0,0],[3,.35,0],[4,.60,0],[5,.99,10]]) {
    family.day=landed+gap; planHalo(progress,()=>draw);assert.equal(family.haloBite,bite);
    planHalo(progress,()=>{throw Error('Lịch bị bốc hai lần');});
  }
  family.bitesDay=family.day;family.bites=10;assert.equal(claimHalo(family),true);
  family.day++;planHalo(progress,()=>0);assert.equal(family.haloBite,4);
  for (const [gap,draw,expected] of [[3,.349,6],[4,.599,8]]) {
    const p={goldenCaught:1,family:{day:landed+gap,goldCatchDay:landed}};
    planHalo(p,()=>draw);assert.equal(p.family.haloBite,expected);
  }

  for (const key of ['halo','goldglow']) {
    ctx.TW.q.set(key,'1');game.dock();game.depart();
    game.update(key==='halo'?1.6:.016);
    assert.equal(ctx.TW.goldGlow.on,true);
    ctx.TW.q.delete(key);
  }

}

{
  const old=game.prog();
  const legacy={...old,family:{...old.family,seaHours:2,hour:15,basket:['ca-nuc']}};
  delete legacy.family.stamina;
  storage.setItem('wish.progress',JSON.stringify(legacy));
  const loaded=ctx.CV.logic.save.load(storage).family;
  assert.equal(loaded.stamina,.75);assert.equal(loaded.hour,15);assert.deepEqual([...loaded.basket],['ca-nuc']);
  for(const badDay of [true,false]){
    game.restart();game.depart();
    const f=game.prog().family, capacity=badDay?30.6:36;
    Object.assign(f,{badDay,forecastDay:1});
    game.spendSeaTime(capacity-.1);
    assert.equal(f.day,2);assert.equal(f.atHome,false);assert.ok(f.stamina>0);
    game.spendSeaTime(.11);assert.equal(f.atHome,true);assert.equal(f.stamina,0);
  }
  game.restart();game.depart();
  const f=game.prog().family;
  ctx.TW.seaEvent.phase='active';game.actionDown();assert.equal(game.state.state,'sail');ctx.TW.seaEvents.hide();
  f.news=null;
  const beforeSale=game.prog().coins;
  f.basket=['ca-nuc::giant:3'];home.enter();press('Bán ');assert.equal(game.prog().coins-beforeSale,18);
  press('Ra biển');game.state.tutStep=0;
  const r=ctx.TW.tornado;
  Object.assign(r,{phase:'warn',t:4.99,dur:5,dist01:.65,angle:0,weak:false});
  vm.runInContext('Math.random=()=>.6',ctx);
  game.update(.02);assert.equal(r.phase,'chase');assert.ok(r.dur>=10 && r.dur<=24);
  f.basket=['ca-nuc'];f.news=null;
  for(let i=0;i<3000 && r.phase==='chase';i++)game.update(.016);
  assert.equal(r.phase,'lose');assert.equal(f.basket.length,0);assert.ok(f.stamina<.5);
  Object.assign(r,{phase:'chase',t:11.98,dur:12,dist01:.8,angle:0,weak:false,gust:true});
  game.update(.03);assert.equal(r.phase,'win');assert.equal(game.prog().escapedTornado,true);
  Object.assign(r,{phase:'chase',t:11.98,dur:12,dist01:0,angle:0,weak:true,gust:true});
  game.prog().wishes=4;vm.runInContext('Math.random=()=>.04',ctx);game.update(.03);
  assert.equal(f.ending,'lat-thuyen');assert.ok(game.prog().endings.includes('lat-thuyen'));
  console.log('Đạt: sức 36/30,6 giờ, bản lưu cũ, khóa Thả câu, giá x3 và ba kết quả vòi rồng.');
}

{
  // Route the real client through both Pages handlers, with only the clock and KV in memory.
  const {onRequest:start}=await import('../functions/api/run.js');
  const {onRequest:score}=await import('../functions/api/scores.js');
  const origin='https://wish.test',data=new Map();
  const env={RUN_SECRET:'fixture-only',BOARD:{get:(k,type)=>type==='json'?JSON.parse(data.get(k)||'null'):data.get(k),put:(k,v)=>data.set(k,v)}};
  const actualNow=Date.now;let now=actualNow(), posts=0;
  Date.now=()=>now;
  ctx.location.pathname="/";
  ctx.fetch=async(path,opts={})=>{
    if(!path.startsWith("/api/"))return Response.json([]);
    const request=new Request(origin+path,{...opts,headers:{...opts.headers,origin}});
    if(path==='/api/run')return start({request,env});
    if(opts.body && !JSON.parse(opts.body).check)posts++;
    return score({request,env});
  };
  try{
    const begin=ctx.TW.rankings.begin;let started;
    ctx.TW.rankings.begin=p=>(started=begin(p));
    game.restart();ctx.TW.rankings.begin=begin;await started;
    const p=game.prog();assert.ok(p.rankToken);assert.equal(ctx.CV.logic.save.load(storage).rankToken,p.rankToken);
    ctx.TW.data.events=[];game.depart();
    for(let second=0;second<180;second++){
      if(second===30)home.enter();
      now+=1000;game.update(1);
    }
    assert.ok(p.family.atHome);
    for(let night=0;night<3;night++){
      press('Nhịn');if(!p.family.ending)press('Sang ngày');
    }
    assert.equal(p.family.ending,'ve-ngoai');
    const panel=new Element();Element.prototype.isConnected=true;
    ctx.document.body=panel;
    const turn=()=>new Promise(r=>setImmediate(r));
    ctx.TW.rankings.checkpoint(p);
    // 04/12: không còn khung nhập tên; game tự đặt "Ngư thủ ####" và gửi thẳng.
    const scoreDeadline=performance.now()+3000;
    while(!data.has('boards') && performance.now()<scoreDeadline) {
      await new Promise(resolve=>setTimeout(resolve,5));
    }
    assert.ok(data.has('boards'),'Checkpoint must write the signed score');
    await turn();
    assert.equal(posts,1);assert.match(p.rankName,/^Ngư thủ \d{4}$/);
    assert.ok(!panel.all().some(e=>e.placeholder),'Không bật khung tên');
    const auto=p.rankName;
    assert.equal(JSON.parse(data.get('boards')).seconds[0].value,ctx.TW.rankings.seconds(p.family));
    ctx.TW.rankings.begin=p=>(started=begin(p));game.restart();ctx.TW.rankings.begin=begin;await started;
    const newRun=game.prog();now+=180000;newRun.family.hour=8;
    await ctx.TW.rankings.entry(null,newRun);
    assert.equal(posts,2);assert.equal(panel.all().filter(e=>e.placeholder).length,0);
    assert.equal(JSON.parse(data.get('boards')).seconds.filter(r=>r.name===auto).length,2);
    const rename=ctx.TW.rankings.rename(newRun);
    panel.all().filter(e=>e.placeholder).at(-1).value='Tu Moi';
    await panel.all().find(e=>e.textContent==='Lưu tên').onclick();await rename;
    assert.equal(JSON.parse(storage.getItem('wish.ranking.player')).name,'Tu Moi');
    assert.ok(JSON.parse(data.get('boards')).seconds.every(r=>r.name==='Tu Moi'));
    { // 04/12: nhịn bữa rồi thì không mở cảnh có lựa chọn ăn (đèn dầu "Ăn hết mâm")
      const fam=scene=>({goldenCaught:false,wishes:0,family:{day:9,debt:0,storySeen:{roof:1,trader:1,ba:1},flags:{helpedBa:true},scene,hour:22,wasLate:true}});
      assert.equal(ctx.TW.story.chapter(fam('hungry')),null);
      assert.equal(ctx.TW.story.chapter(fam('supper')),'lamp');
    }
    console.log('180s: real game, three dinners, saved signed token and leaderboard submit passed.');
  }finally{Date.now=actualNow;delete Element.prototype.isConnected;}
}
