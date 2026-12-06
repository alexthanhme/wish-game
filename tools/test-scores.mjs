import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {onRequest} from '../functions/api/scores.js';
import {onRequest as start} from '../functions/api/run.js';
import {ranges,legendLengths} from '../functions/lib/fish.js';
const sqlite=new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
const mockD1=(database,beforePrepare=()=>{})=>({
  prepare(sql){
    // D1 prepares lazily. SQLite resolves table names when preparing.
    beforePrepare(sql);
    const bind=(...args)=>({
      first:()=>database.prepare(sql).get(...args),
      run:()=>database.prepare(sql).run(...args),
      all:()=>({results:database.prepare(sql).all(...args)})
    });
    return {...bind(),bind};
  },
  batch:queries=>queries.map(q=>q.all())
});
sqlite.exec('DROP TABLE mystery_scores');
let initializationCount=0;
const DB=mockD1(sqlite,sql=>{if(sql.startsWith('CREATE TABLE'))initializationCount++;});
const url='https://wish.test/api/scores';
const origin='https://wish.test';
const secret='fixture-only';
const post=(url,body,ip='test')=>new Request(url,{method:'POST',body:JSON.stringify(body),headers:{origin,'content-type':'application/json','CF-Connecting-IP':ip}});
const getToken=async()=> (await (await start({env:{RUN_SECRET:secret},request:post(origin+'/api/run',{})})).json()).token;
const actualNow=Date.now;
let now=actualNow();
Date.now=()=>now;
const fishData={CV:{data:{}}};
runInNewContext(readFileSync(new URL('../src/data/fish.js',import.meta.url),'utf8'),fishData);
assert.equal(JSON.stringify([...ranges]),JSON.stringify(fishData.CV.data.fish.map(f=>[f.id,f.weightKg])));
for(const [id,range] of legendLengths)assert.deepEqual(range,[...fishData.CV.data.fish.find(f=>f.id===id).lengthCm]);
fishData.CV.logic={};
runInNewContext(readFileSync(new URL('../src/logic/roll.js',import.meta.url),'utf8'),fishData);
const values=new Map();
const BOARD={get:(k,type)=>type==='json'?JSON.parse(values.get(k)||'null'):values.get(k),put:(k,v)=>values.set(k,v)};
const entry={seconds:64000,skipped:20000,grams:900,catches:12,fish:'ca-vang',mutant:null,perfect:false};
for(const storage of [{DB},{BOARD}]){
  const env={...storage,RUN_SECRET:secret};
  const send=(body,ip)=>onRequest({env,request:body?post(url,body,ip):new Request(url)});
  if(storage.DB){
    assert.equal(sqlite.prepare("SELECT name FROM sqlite_master WHERE name='mystery_scores'").get(),undefined);
    const firstReads=await Promise.all([send(),send()]);
    for(const response of firstReads){
      assert.equal(response.status,200);
      assert.deepEqual(await response.json(),{'seconds':[],'grams':[],'catches':[],'hac-ngu:grams':[],'ca-kiem-anh-kim:grams':[],mystery:[]});
    }
    assert.equal(initializationCount,1);
    const meeting={...entry,kind:'mystery',seconds:67000,skipped:30000,owner:crypto.randomUUID(),name:'First',token:await getToken()};
    now+=180000;
    assert.deepEqual(await (await send(meeting,'bootstrap')).json(),{accepted:true});
    assert.deepEqual((await (await send()).json()).mystery,[{name:'First'}]);
    sqlite.exec('DELETE FROM mystery_scores');
  }
  const token=await getToken();
  assert.equal((await send({...entry,seconds:50*86400,token})).status,422);
  assert.equal((await send({...entry,seconds:80000,skipped:0,token})).status,422);
  assert.equal((await send({...entry,token,seconds:500,skipped:0,catches:1,name:'Tu'})).status,200);
  now+=180000;
  const replay={...entry,token:await getToken(),name:'Tu'};
  now+=180000;
  assert.deepEqual(await (await send(replay)).json(),{accepted:true});
  assert.deepEqual(await (await send(replay)).json(),{eligible:false});
  // Mid-run entry, then a later better run state updates the same row instead of adding one.
  const mid={...entry,seconds:3000,skipped:0,catches:2,grams:1000,token:await getToken(),name:'Giua'};
  now+=60000;
  assert.deepEqual(await (await send(mid,'mid')).json(),{accepted:true});
  assert.deepEqual(await (await send({...mid,seconds:2000,check:true},'mid')).json(),{eligible:false});
  now+=60000;
  assert.deepEqual(await (await send({...mid,seconds:6000,catches:4,grams:900,name:'Giua 2'},'mid')).json(),{accepted:true});
  const midRows=await (await send()).json();
  for(const k of ['seconds','grams','catches'])assert.equal(midRows[k].filter(r=>r.name.startsWith('Giua')).length,1);
  assert.equal(midRows.seconds.find(r=>r.name==='Giua 2').value,6000);
  assert.equal(midRows.grams.find(r=>r.name==='Giua 2').value,1000);
  for(const bad of [{token:'fake'},{token:token.slice(0,-1)+(token.endsWith('0')?'1':'0')},{token:token.replace(/\.(\d{13})\./,(_,n)=>'.'+(Number(n)-1)+'.')},{grams:2401},{fish:'unknown'},{mutant:'unknown'},{mutant:'giant'},{fish:'hac-ngu',grams:144001,perfect:true},{fish:'ca-kiem-anh-kim',grams:250001,perfect:false},{fish:'ca-kiem-anh-kim',grams:300001,perfect:true},{fish:'ca-mat-trang',grams:250001,perfect:false},{fish:'ca-mat-trang',grams:300001,perfect:true},{fish:'ca-mat-trang',grams:237999,mutant:'giant',perfect:false},{fish:'cua-bien',grams:1801,perfect:false},{fish:'luon-bien',grams:6501,perfect:false},{catches:500,seconds:100000,skipped:90000}]){
    assert.deepEqual(await (await send({...replay,...bad})).json(),{reason:'implausible'});
  }
  assert.equal((await send({...replay,fish:'hac-ngu',grams:144000,perfect:true,check:true})).status,200);
  assert.equal((await send({...replay,fish:'ca-kiem-anh-kim',grams:250000,perfect:false,check:true})).status,200);
  assert.equal((await send({...replay,fish:'ca-kiem-anh-kim',grams:300000,perfect:true,check:true})).status,200);
  assert.equal((await send({...replay,fish:'ca-mat-trang',grams:250000,perfect:false,check:true})).status,200);
  assert.equal((await send({...replay,fish:'ca-mat-trang',grams:300000,mutant:'giant',perfect:true,check:true})).status,200);
  assert.equal((await send({...replay,fish:'cua-bien',grams:1800,perfect:false,check:true})).status,200);
  assert.equal((await send({...replay,fish:'luon-bien',grams:6500,perfect:false,check:true})).status,200);
  for(const id of legendLengths.keys()){
    const fish=fishData.CV.data.fish.find(f=>f.id===id);
    for(const mutant of [null,'giant']){
      const roll=rod=>fishData.CV.logic.roll({fishTable:[fish],zone:fish.zone||0,rod,mutant,rand:()=>.5,dryStreak:0});
      const cast=roll(5);
      assert.equal(cast.weightKg,Math.min(fish.weightKg[1],roll(0).weightKg*1.2));
      const result=await send({...replay,kind:'legend',fish:id,grams:Math.round(cast.weightKg*1000),
        cm:Math.round(cast.lengthCm),mutant,check:true},'gear');
      assert.equal(result.status,200);
    }
  }
  const own=async(extra,ip)=>{const token=await getToken();now+=180000;return send({...entry,token,...extra},ip);};
  for(let i=0;i<10;i++)assert.deepEqual(await (await own({seconds:70000,skipped:30000,name:'Tu '+i},String(i))).json(),{accepted:true});
  const rows=await (await send()).json();
  assert.deepEqual(rows.seconds.map(r=>r.name),Array.from({length:10},(_,i)=>'Tu '+i));
  assert.equal((await (await own({check:true})).json()).eligible,false);
  assert.equal((await (await own({seconds:70001,skipped:30000,check:true})).json()).eligible,true);
  assert.equal((await own({seconds:70001,skipped:30000,name:'<>'})).status,422);
  now=Math.ceil(now/3600000)*3600000;
  for(let i=0;i<8;i++)assert.equal((await own({seconds:80000+i,skipped:40000,name:'Tu'},'quota')).status,200);
  assert.equal((await own({seconds:80010,skipped:40000,name:'Tu'},'quota')).status,429);
  const legend={...entry,kind:'legend',fish:'ca-kiem-anh-kim',grams:120000,cm:230,token:await getToken(),name:'Mai'};
  now+=180000;
  for(const bad of [{fish:'ca-vang',grams:1400},{grams:260000},{cm:166},{cm:311},{cm:230.2},{token:'bad'}])
    assert.equal((await send({...legend,...bad},'legend')).status,422);
  assert.deepEqual(await (await send(legend,'legend')).json(),{accepted:true});
  assert.equal((await send(legend,'legend')).status,409);
  const other={...legend,catches:13,grams:119000,cm:235,name:'Lan'};
  assert.deepEqual(await (await send(other,'legend')).json(),{accepted:true});
  const standings=await (await send()).json();
  assert.equal(standings['ca-kiem-anh-kim:grams'][0].name,'Mai');
  assert.equal(standings['ca-kiem-anh-kim:grams'][1].name,'Lan');
  assert.equal(Object.keys(standings).length,6);assert.ok(Object.keys(standings).every(k=>!k.endsWith(':cm')));
  const black={...legend,catches:14,fish:'hac-ngu',grams:80000,cm:290};
  assert.deepEqual(await (await send(black,'legend')).json(),{accepted:true});
  assert.equal((await (await send()).json())['hac-ngu:grams'][0].value,80000);
  assert.deepEqual(await (await send({...entry,token:legend.token,name:'Mai',grams:120000,fish:legend.fish},'legend')).json(),{accepted:true});
  const owner=crypto.randomUUID(),otherOwner=crypto.randomUUID(),name='Ngư thủ 4827';
  for(const badName of ['f.u.c.k','ĐỊT','SHIT','']){
    assert.equal((await own({seconds:75000,skipped:30000,owner,name:badName},'filter')).status,422);
  }
  assert.deepEqual(await (await own({seconds:75000,skipped:30000,owner,name},'owner')).json(),{accepted:true});
  assert.deepEqual(await (await own({seconds:75001,skipped:30000,owner:otherOwner,name},'owner')).json(),{accepted:true});
  const namedFish={...black,catches:15,owner,token:await getToken(),name};
  now+=180000;
  assert.deepEqual(await (await send(namedFish,'owner')).json(),{accepted:true});
  assert.deepEqual(await (await send({action:'rename',owner,name:'Mai Anh'})).json(),{accepted:true});
  const renamed=await (await send()).json();
  assert.ok(renamed.seconds.some(r=>r.name==='Mai Anh') && renamed.seconds.some(r=>r.name===name));
  assert.ok(renamed['hac-ngu:grams'].some(r=>r.name==='Mai Anh'));
  assert.equal(JSON.stringify(renamed).includes('owner'),false);
  assert.deepEqual((await (await send()).json()).mystery,[]);
  const mystery={...entry,kind:'mystery',seconds:67000,skipped:30000,owner,name:'Sau'};
  const firstToken=await getToken();
  now+=180000;
  assert.equal((await send({...mystery,seconds:66599,token:firstToken},'mystery')).status,422);
  assert.equal((await send(mystery,'mystery')).status,422);
  assert.deepEqual(await (await send({...mystery,token:firstToken,check:true},'mystery')).json(),{eligible:true,boards:['mystery']});
  assert.deepEqual(await (await send({...mystery,token:firstToken},'mystery')).json(),{accepted:true});
  assert.deepEqual(await (await send({...mystery,token:firstToken,seconds:66600},'mystery')).json(),{eligible:false});
  assert.deepEqual(await (await own({...mystery,owner:otherOwner,name:'Dong hang'},'mystery')).json(),{accepted:true});
  assert.deepEqual(await (await own({...mystery,owner:crypto.randomUUID(),seconds:66600,name:'Som'},'mystery')).json(),{accepted:true});
  assert.deepEqual((await (await send()).json()).mystery,[{name:'Som'},{name:'Sau'},{name:'Dong hang'}]);
  assert.deepEqual(await (await own({...mystery,seconds:66699,name:'Ky luc moi'},'mystery')).json(),{accepted:true});
  assert.deepEqual((await (await send()).json()).mystery,[{name:'Som'},{name:'Ky luc moi'},{name:'Dong hang'}]);
  const expired=await getToken();now+=91*86400000;
  assert.equal((await send({...entry,token:expired})).status,410);
  assert.equal((await onRequest({env:storage,request:post(url,replay)})).status,503);
  assert.equal((await send({...entry,token:undefined})).status,422);
  console.log(Object.keys(storage)[0]+': signed 180s run accepted; invalid/altered/expired token, impossible time/catches/weight, replay, quota and missing secret rejected.');
}
for(const failOn of ['CREATE TABLE','SELECT name FROM mystery_scores']){
  const isolated=mockD1(sqlite,sql=>{if(sql.startsWith(failOn))throw Error('fixture mystery outage');});
  const env={DB:isolated,RUN_SECRET:secret};
  const send=(body,ip)=>onRequest({env,request:body?post(url,body,ip):new Request(url)});
  const result=await send();
  assert.equal(result.status,200);
  const legacy=await result.json();
  assert.equal(Object.keys(legacy).length,6);
  assert.ok(legacy.seconds.length && legacy['hac-ngu:grams'].length);
  assert.deepEqual(legacy.mystery,[]);
  const owner=crypto.randomUUID();
  const regular={...entry,seconds:85000,skipped:50000,token:await getToken(),name:'Legacy',owner};
  now+=180000;
  assert.deepEqual(await (await send(regular,failOn)).json(),{accepted:true});
  assert.deepEqual(await (await send({action:'rename',owner,name:'Renamed'},failOn)).json(),{accepted:true});
  assert.ok((await (await send()).json()).seconds.some(r=>r.name==='Renamed'));
}
assert.equal(initializationCount,1);
console.log('PASS D1 mystery bootstrap and isolation: concurrent GET, first write/read, failed creation/query, legacy scores and rename.');
assert.equal((await start({env:{},request:post(origin+'/api/run',{})})).status,503);
assert.equal((await start({env:{RUN_SECRET:secret},request:new Request(origin+'/api/run')})).status,405);
assert.equal((await start({env:{RUN_SECRET:secret},request:new Request(origin+'/api/run',{method:'POST',headers:{origin:'https://evil.test'}})})).status,403);
Date.now=actualNow;
const client=readFileSync(new URL('../src/wish/leaderboard.js',import.meta.url),'utf8');
async function noticeCase(language,status,reason,testRun,submit){
  const elements=[],timers=[];
  function element(tag){const el={tag,style:{},isConnected:true,appendChild(){},showModal(){},close(){this.onclose();},replaceChildren(){},setAttribute(k,v){this[k]=v;},remove(){this.isConnected=false;}};elements.push(el);return el;}
  let posts=0;
  const TW={q:new URLSearchParams(testRun?'event=shark':''),game:{persist(){}}};
  runInNewContext(client,{TW,document:{body:element('body'),createElement:element},crypto,wishRankName,CV:{i18n:{lang:()=>language}},setTimeout:(fn,ms)=>timers.push({fn,ms}),fetch:async(_,opts)=>{
    if(!opts.method)return Response.json({grams:[],seconds:[],catches:[]});
    if(++posts===1 && submit)return Response.json({eligible:true});
    if(status===0)throw new Error('offline');
    return Response.json({reason},{status});
  }});
  const sent=TW.rankings.entry(element('div'),{rankToken:'fixture',family:{day:2,hour:6,ending:true}});
  await new Promise(r=>setImmediate(r));
  if(submit){await elements.find(e=>e.tag==='button').onclick();const d=elements.find(e=>e.tag==='dialog');if(d.isConnected)d.close();}
  await sent;
  const notice=elements.find(e=>e.role==='status');
  if(testRun)assert.equal(posts,0);
  if(status===422 && reason==='implausible' && !testRun){
    assert.equal(notice.textContent,language==='vi'?'Hãy chơi vui vẻ, tận hưởng game. Đừng ăn gian nhé 😊':'Play for fun and enjoy the game. No cheating, please 😊');
    assert.equal(timers.length,1);assert.equal(timers[0].ms,4000);timers[0].fn();assert.equal(notice.isConnected,false);
  }else assert.equal(notice,undefined);
}
// 04/12: không còn khung chọn tên, game tự đặt "Ngư thủ ####" rồi gửi thẳng.
for(const lang of ['vi','en'])await noticeCase(lang,422,'implausible',false,false);
for(const status of [0,422,429,503])await noticeCase('vi',status,'other',false,false);
{
  const elements=[];const store={};let body=null,posts=0;
  function element(tag){const el={tag,style:{},isConnected:true,appendChild(){},show(){},showModal(){},close(){},replaceChildren(){},setAttribute(){},remove(){}};elements.push(el);return el;}
  const TW={q:new URLSearchParams(''),game:{persist(){}}};
  const realNow=Date.now;let now=1e12;Date.now=()=>now;
  runInNewContext(client,{Date:{now:()=>now},TW,document:{body:element("body"),createElement:element},crypto,wishRankName,localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},performance:{now:()=>now},CV:{i18n:{lang:()=>'vi'}},setTimeout(){},fetch:async(_,opts)=>{if(opts?.method){posts++;body=JSON.parse(opts.body);return Response.json({accepted:false});}return Response.json({});}});
  const p={rankToken:'t',family:{day:2,hour:9,atHome:false},runCatches:1};
  await TW.rankings.entry(null,p);
  assert.ok(/^Ngư thủ \d{4}$/.test(body.name),'Tự đặt tên Ngư thủ');
  assert.equal(body.check,undefined);
  assert.ok(!elements.some(e=>e.tag==='dialog'),'Không bật khung tên');
  p.runCatches=2;now+=2000;TW.rankings.checkpoint(p);await new Promise(r=>setImmediate(r));
  assert.equal(posts,1,'Chưa đủ 15 phút thì không gửi lại');
  p.runCatches=3;now+=900000;TW.rankings.checkpoint(p);for(let i=0;i<10;i++)await new Promise(r=>setImmediate(r));
  assert.equal(posts,2,'Đủ 15 phút thì gửi');
  Date.now=realNow;
}
await noticeCase('vi',422,'implausible',true,false);
console.log('Đạt: ba bảng top 10, thứ tự đồng hạng, tự đặt tên, gửi tối đa 15 phút/lần và lọc điểm.');

for(const lang of ['vi','en']){
  function node(tag){
    return {tag,children:[],textContent:'',get firstChild(){return this.children[0];},appendChild(el){this.children.push(el);},
      replaceChildren(){this.children=[];},setAttribute(){},showModal(){}};
  }
  const root=node('body'), TW={q:new URLSearchParams(),icons:{close:'',chevron:'',info:''}};
  runInNewContext(client,{TW,document:{body:root,createElement:node},
    CV:{i18n:{lang:()=>lang}},fetch:async()=>Response.json({mystery:[]})});
  await TW.rankings.open({family:{day:1,hour:6}});
  const article=root.children[0].children[0];
  const nav=article.children.find(el=>el.tag==='nav');
  assert.equal(nav.children.length,6);
  nav.children[5].onclick();
  const rows=article.children.find(el=>el.className?.includes('w-rank-body')).children.find(el=>el.tag==='ol').children;
  assert.equal(rows.length,10);
  for(const [i,row] of rows.entries())assert.deepEqual(row.children.map(el=>el.textContent),[String(i+1),'???']);
  assert.doesNotMatch(JSON.stringify(article),/Sứa|jellyfish/i);
}
console.log('PASS mystery board: 10 placeholders, no reveal, game-second ordering, ties, and day-2 validation.');
