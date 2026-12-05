import '../lib/name-rule.js';
import {verify,lifetime} from '../lib/run.js';
import {ranges,legendLengths,validLength} from '../lib/fish.js';
const keys=['seconds','grams','catches'];
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequest(ctx){
  const {env}=ctx;
  if(!env.DB&&env.BOARD)return kvRequest(ctx);
  return d1Request(ctx);
}
// Validates a POST body; returns [body, errorResponse].
function validWeight(b){
  if(!b.catches)return b.grams===0 && !b.fish && !b.mutant && !b.perfect;
  const range=ranges.get(b.fish);
  if(!range || typeof b.perfect!=='boolean' || ![null,'giant','glow','albino','iridescent'].includes(b.mutant))return false;
  const [lo,hi]=range, factor=b.perfect?1200:1000;
  const min=b.mutant==='giant'?lo+.94*(hi-lo):lo;
  return b.grams>=Math.round(min*factor) && b.grams<=Math.round(hi*factor);
}
async function readScore(request,env){
  if(request.headers.get('origin')!==new URL(request.url).origin)return [null,json({},403)];
  if(!request.headers.get('content-type')?.startsWith('application/json'))return [null,json({},415)];
  const raw=await request.text();if(raw.length>600)return [null,json({},413)];
  let b;try{b=JSON.parse(raw);}catch{return [null,json({},400)];}
  if(b?.owner!==undefined){
    if(typeof b.owner!=='string'||!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(b.owner))return [null,json({},400)];
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(b.owner));
    b.owner=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
  }
  if(b?.action==='rename'){
    if(!b.owner || !wishRankName(b.name))return [null,json({error:'name'},422)];
    const run=b.token && env.RUN_SECRET && await verify(env.RUN_SECRET,b.token);
    b.run=run?.id||null;
    return [b,null];
  }
  if(!b || !keys.every((k,i)=>Number.isSafeInteger(b[k])&&b[k]>=0&&b[k]<=[22*86400,2000000,2500][i]) ||
     b.catches>Math.ceil(b.seconds/180)+2 || (!b.catches)!==(!b.grams))return [null,json({reason:'implausible'},422)];
  const invalid=()=>[null,json({reason:'implausible'},422)];
  if(!env.RUN_SECRET)return [null,json({},503)];
  const run=await verify(env.RUN_SECRET,b.token);
  if(!run)return invalid();
  if(run.age>lifetime)return [null,json({reason:'expired'},410)];
  const grace=Math.max(0,run.age)+15;
  // Dinner and sleep can advance a full day instantly. Permit a generous two seconds
  // per menu cycle plus three immediate nights. Sea time advances at 270x.
  const maxSkip=Math.min(21,3+Math.floor(grace/2))*86400;
  if(run.age<-5 || !Number.isSafeInteger(b.skipped) || b.skipped<0 || b.skipped>maxSkip ||
     b.seconds>21*86400 || b.seconds>grace*270+b.skipped ||
     b.catches>Math.floor(grace)+2 || !validWeight(b))return invalid();
  if(b.kind==='mystery'){
    // Elapsed time starts at 05:30 on day 1; day 2 starts at midnight.
    if(!b.owner || !b.catches || b.seconds<66600)return invalid();
  }else if(b.kind!==undefined && (b.kind!=='legend' || !validLength(b.fish,b.grams,b.cm)))return invalid();
  b.run=run.id;
  return [b,null];
}
const nameOf=b=>wishRankName(b.name);
const legendKeys=[...legendLengths.keys()].map(fish=>({key:fish+':grams',fish,metric:'grams'}));
const boards=[...keys.map(key=>({key,metric:key})),...legendKeys];
const mystery='mystery';
const mysteryReady=new WeakMap();
function ensureMystery(db){
  let ready=mysteryReady.get(db);
  if(!ready){
    ready=Promise.resolve().then(()=>db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS mystery_scores (
        id INTEGER PRIMARY KEY, run TEXT UNIQUE NOT NULL, owner TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL, seconds INTEGER NOT NULL, submitted_at INTEGER NOT NULL
      )`),
      db.prepare('CREATE INDEX IF NOT EXISTS mystery_earliest ON mystery_scores(seconds,submitted_at,id)')
    ])).catch(err=>{mysteryReady.delete(db);throw err;});
    mysteryReady.set(db,ready);
  }
  return ready;
}
function mysteryReply(rows,b,mine){
  if(mine?.run===b.run || (mine && b.seconds>=mine.value) ||
     (rows.length===10 && b.seconds>=rows[9].value))return json({eligible:false});
  if(b.check===true)return json({eligible:true,boards:[mystery]});
  if(!nameOf(b))return json({error:'name'},422);
  return null;
}
function fits(board,rows,b){
  return (b.kind==='legend'?board.fish===b.fish:!board.fish) && b[board.metric]>0 &&
    (rows.length<10 || b[board.metric]>rows[9].value);
}
// Overall boards keep one row per run: a run can enter at any time and later
// submissions only raise its own row, so mid-run entries cannot stack duplicates.
const improves=(board,rows,b,old)=>fits(board,rows,b) && (b.kind==='legend' || b[board.metric]>(old||0));
// KV: one JSON key holds every top-10 board; per-IP hourly counter expires on its own.
async function kvRequest({request,env}){
  const kv=env.BOARD;
  const load=async()=>{const v=await kv.get('boards','json');return Object.fromEntries([...boards.map(b=>b.key),mystery].map(key=>[key,v?.[key]||[]]));};
  const pub=all=>({...Object.fromEntries(boards.map(({key})=>[key,all[key].map(({name,value,grams})=>({name,value,grams}))])),[mystery]:all[mystery].map(({name})=>({name}))});
  if(request.method==='GET')return json(pub(await load()));
  if(request.method!=='POST')return json({},405);
  const [b,err]=await readScore(request,env);if(err)return err;
  const all=await load();
  async function takeSlot(){
  const address=request.headers.get('CF-Connecting-IP')||'local';
  const rk='rl:'+address+':'+Math.floor(Date.now()/3600000);
  const hits=(parseInt(await kv.get(rk),10)||0)+1;
  if(hits>8)return false;
  await kv.put(rk,String(hits),{expirationTtl:7200});
    return true;
  }
  const rows=Object.values(all).flat();
  if(rows.some(r=>r.run===b.run && r.owner && r.owner!==b.owner))return json({},403);
  if(b.action==='rename'){
    const name=nameOf(b);
    const mine=rows.filter(r=>r.owner===b.owner || (!r.owner && r.run===b.run));
    if(mine.some(r=>r.name!==name || !r.owner)){
      if(!await takeSlot())return json({},429);
      for(const r of mine){r.name=name;r.owner=b.owner;}
      await kv.put('boards',JSON.stringify(all));
    }
    return json({accepted:true});
  }
  if(b.kind===mystery){
    const rows=all[mystery], mine=rows.find(r=>r.owner===b.owner);
    const reply=mysteryReply(rows,b,mine);if(reply)return reply;
    if(!await takeSlot())return json({},429);
    const next=rows.filter(row=>row!==mine);
    next.push({name:nameOf(b),value:b.seconds,owner:b.owner,run:b.run,at:Date.now()});
    all[mystery]=next.sort((a,b)=>a.value-b.value||a.at-b.at).slice(0,10);
    await kv.put('boards',JSON.stringify(all));
    return json({accepted:true});
  }
  const prior=b.kind==='legend'?{}:Object.fromEntries(keys.map(k=>[k,all[k].find(r=>r.run===b.run)]));
  const qualified=boards.filter(board=>improves(board,all[board.key],b,prior[board.key]?.value));
  if(!qualified.length)return json({eligible:false});
  if(b.check===true)return json({eligible:true,boards:qualified.map(q=>q.key)});
  const name=nameOf(b);if(!name)return json({error:'name'},422);
  if(!await takeSlot())return json({},429);
  const receipt='legend:'+b.run+':'+b.catches;
  if(b.kind==='legend' && await kv.get(receipt))return json({reason:'duplicate'},409);
  const at=Date.now();
  const place=k=>{all[k].sort((x,y)=>y.value-x.value||x.at-y.at);all[k]=all[k].slice(0,10);};
  if(b.kind==='legend')for(const {key:k,metric} of qualified){
    all[k].push({name,value:b[metric],run:b.run,at,grams:b.grams,owner:b.owner});place(k);
  }else for(const k of keys){
    const old=prior[k];all[k]=all[k].filter(r=>r.run!==b.run);
    const value=Math.max(old?.value||0,b[k]);
    if(value>0)all[k].push({name,value,run:b.run,owner:b.owner,at:old&&old.value>=b[k]?old.at:at});
    place(k);
  }
  await kv.put('boards',JSON.stringify(all));
  if(b.kind==='legend')await kv.put(receipt,'1',{expirationTtl:lifetime+60});
  return json({accepted:true});
}
async function d1Request({request,env}){
  const db=env.DB;
  if(!db)return json({error:'offline'},503);
  const query=({fish,metric})=>fish
    ?db.prepare('SELECT name,grams,'+metric+' AS value FROM legend_scores WHERE fish=? ORDER BY '+metric+' DESC,id LIMIT 10').bind(fish)
    :db.prepare('SELECT name,'+metric+' AS value FROM scores WHERE '+metric+'>0 ORDER BY '+metric+' DESC,id LIMIT 10');
  const mysteryQuery=columns=>db.prepare('SELECT '+columns+' FROM mystery_scores ORDER BY seconds,submitted_at,id LIMIT 10');
  if(request.method==='GET'){
    const mysteryRows=ensureMystery(db)
      .then(()=>mysteryQuery('name').all()).then(result=>result.results)
      .catch(()=>[]);
    const [data,names]=await Promise.all([db.batch(boards.map(query)),mysteryRows]);
    return json({...Object.fromEntries(boards.map(({key},i)=>[key,data[i].results])),[mystery]:names});
  }
  if(request.method!=='POST')return json({},405);
  const [b,err]=await readScore(request,env);if(err)return err;
  async function takeSlot(){
  const hour=Math.floor(Date.now()/3600000);
  const address=request.headers.get('CF-Connecting-IP')||'local';
  const limit=await db.prepare('INSERT INTO limits VALUES(?,?,1) ON CONFLICT(address) DO UPDATE SET hour=excluded.hour,hits=CASE WHEN limits.hour=excluded.hour THEN hits+1 ELSE 1 END RETURNING hits').bind(address,hour).first();
  return limit.hits<=8;
  }
  const owner=b.run && await db.prepare('SELECT owner FROM rank_owners WHERE run=?').bind(b.run).first();
  if(owner && owner.owner!==b.owner)return json({},403);
  if(b.action==='rename'){
    if(!await takeSlot())return json({},429);
    const statements=[];
    if(b.run)statements.push(db.prepare('INSERT OR IGNORE INTO rank_owners VALUES(?,?)').bind(b.run,b.owner));
    for(const table of ['scores','legend_scores'])statements.push(db.prepare('UPDATE '+table+' SET name=? WHERE run IN (SELECT run FROM rank_owners WHERE owner=?)').bind(nameOf(b),b.owner));
    await db.batch(statements);
    try{
      await ensureMystery(db);
      await db.prepare('UPDATE mystery_scores SET name=? WHERE owner=?').bind(nameOf(b),b.owner).run();
    }catch{ /* Keep legacy renames available if the mystery board is unavailable. */ }
    return json({accepted:true});
  }
  if(b.kind===mystery){
    try{
      await ensureMystery(db);
      return await writeMystery();
    }catch{return json({error:'offline'},503);}
  }
  async function writeMystery(){
    const mine=await db.prepare('SELECT seconds AS value,run FROM mystery_scores WHERE owner=?').bind(b.owner).first();
    const [top]=await db.batch([mysteryQuery('seconds AS value')]);
    const reply=mysteryReply(top.results,b,mine);if(reply)return reply;
    if(!await takeSlot())return json({},429);
    const sql='INSERT INTO mystery_scores(run,owner,name,seconds,submitted_at) VALUES(?,?,?,?,?) '+
      'ON CONFLICT(owner) DO UPDATE SET run=excluded.run,name=excluded.name,seconds=excluded.seconds,'+
      'submitted_at=excluded.submitted_at,id=(SELECT max(id)+1 FROM mystery_scores) '+
      'WHERE excluded.seconds<mystery_scores.seconds AND NOT EXISTS(SELECT 1 FROM mystery_scores WHERE run=excluded.run) '+
      'ON CONFLICT(run) DO NOTHING RETURNING id';
    const [saved]=await db.batch([db.prepare(sql).bind(b.run,b.owner,nameOf(b),b.seconds,Date.now())]);
    return json(saved.results.length?{accepted:true}:{eligible:false});
  }
  const relevant=boards.filter(board=>b.kind==='legend'?board.fish===b.fish:!board.fish);
  const data=await db.batch(relevant.map(query));
  const mine=b.kind==='legend'?null:await db.prepare('SELECT seconds,grams,catches FROM scores WHERE run=?').bind(b.run).first();
  const better=relevant.filter((board,i)=>improves(board,data[i].results,b,mine?.[board.metric]));
  if(!better.length)return json({eligible:false});
  if(b.check===true)return json({eligible:true,boards:better.map(q=>q.key)});
  const name=nameOf(b);if(!name)return json({error:'name'},422);
  if(!await takeSlot())return json({},429);
  const sql=b.kind==='legend'
    ?'INSERT OR IGNORE INTO legend_scores(run,catches,name,fish,grams,cm) VALUES(?,?,?,?,?,?)'
    :'INSERT INTO scores(run,name,seconds,grams,catches) VALUES(?,?,?,?,?) ON CONFLICT(run) DO UPDATE SET name=excluded.name,seconds=max(seconds,excluded.seconds),grams=max(grams,excluded.grams),catches=max(catches,excluded.catches)';
  const args=b.kind==='legend'?[b.run,b.catches,name,b.fish,b.grams,b.cm]:[b.run,name,...keys.map(k=>b[k])];
  const writes=[db.prepare(sql+' RETURNING id').bind(...args)];
  if(b.owner)writes.push(db.prepare('INSERT OR IGNORE INTO rank_owners VALUES(?,?)').bind(b.run,b.owner));
  const [inserted]=await db.batch(writes);
  if(!inserted.results.length)return json({reason:'duplicate'},409);
  return json({accepted:true});
}
