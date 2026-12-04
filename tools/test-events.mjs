import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {onRequest} from '../functions/api/event.js';

const read = path=>readFileSync(new URL(path,import.meta.url),'utf8');
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(read('../schema.sql'));
sqlite.exec(read('../schema.sql'));
const STATS={
  prepare:sql=>({bind:(...params)=>()=>sqlite.prepare(sql).all(...params)}),
  batch(queries){
    sqlite.exec('BEGIN');
    try{
      const result=queries.map(run=>({results:run()}));
      sqlite.exec('COMMIT');
      return result;
    }catch(error){sqlite.exec('ROLLBACK');throw error;}
  }
};
const env={STATS,STATS_KEY:'test-key',RUN_SECRET:'test-secret'};
const origin='https://wish.test', url=origin+'/api/event';
const visit={kind:'visit',lang:'vi',device:'mobile',ref:'reddit'};
function post(body,source=origin){
  const request=new Request(url,{method:'POST',headers:{origin:source,'CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(body)});
  request.cf={country:'VN'};
  return onRequest({request,env});
}
const get=(suffix='',settings=env)=>onRequest({request:new Request(url+suffix),env:settings});
assert.equal((await get('',{STATS})).status,503);
for(const q of ['','?key=no'])assert.equal((await get(q)).status,403);
assert.equal((await post(visit,'https://elsewhere.test')).status,403);
for(const bad of [{kind:'other'},{kind:'first_choice',value:3},{kind:'day_end',value:1.5},
  {kind:'debt_paid',value:1000},{lang:'xx'},{device:'unknown'}]){
  assert.equal((await post({...visit,...bad})).status,400);
}
for(const event of [visit,{...visit,kind:'debt_paid',value:4},{...visit,kind:'first_choice',value:2,choiceDay:3}]){
  assert.equal((await post(event)).status,200);
}
sqlite.exec("INSERT INTO events(day,kind,lang,country,device,ref) VALUES(date('now','-30 days'),'visit','en','US','desktop','old')");
const report=await (await get('?key=test-key')).json();
for(const [key,val] of Object.entries({day:new Date().toISOString().slice(0,10),country:'VN',lang:'vi',ref:'reddit',device:'mobile'}))
  assert.deepEqual(report[key],[{[key]:val,visits:1}]);
assert.deepEqual(report.averages,[{kind:'debt_paid',mean:4},{kind:'first_choice_day',mean:3}]);
assert.ok(report.distribution.some(row=>row.kind==='first_choice'&&row.value===2&&row.count===1));
for(let i=3;i<120;i++)assert.equal((await post(visit)).status,200);
assert.equal((await post(visit)).status,429);
assert.equal(sqlite.prepare("SELECT count(*) n FROM events WHERE ref='reddit' AND kind='visit'").get().n,118);
assert.match(sqlite.prepare('SELECT bucket FROM event_limits').get().bucket,/^[a-f0-9]{64}$/);

const sent=[],storage=new Map();
const TW={q:new URLSearchParams('utm_source=Reddit'),rankings:{isTest:()=>false},
  home:{mealCost:()=>14},game:{price:k=>k==='line'?40:60}};
const ctx={window:{},document:{referrer:''},location:{protocol:'https:',hash:''},navigator:{userAgent:'Mobile'},
  sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},TW,CV:{i18n:{lang:()=>'en'}},
  fetch:async(_,req)=>{sent.push(JSON.parse(req.body));}};
runInNewContext(read('../src/wish/analytics.js'),ctx);
const a=TW.analytics,p={family:{atHome:true,day:3},coins:39};
a.visit();a.visit();a.mark(p,'start');a.mark(p,'start');a.choice(p,1);
p.coins++;a.choice(p,2);a.choice(structuredClone(p),1);
a.mark(p,'day_end',1);a.mark(p,'day_end',1);a.mark(p,'day_end',2);
TW.rankings.isTest=()=>true;a.mark({},'start');
assert.deepEqual(sent.map(e=>e.kind),['visit','start','first_choice','day_end','day_end']);
assert.equal(sent[2].choiceDay,3);assert.equal(sent[2].value,2);
assert.equal(sent[0].ref,'reddit');assert.equal(sent[0].device,'mobile');
console.log('PASS event API, reports, rate limits and browser milestone checks');
