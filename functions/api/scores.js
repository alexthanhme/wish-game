import {verify,lifetime} from '../lib/run.js';
import {ranges} from '../lib/fish.js';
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
  if(!b || !keys.every((k,i)=>Number.isSafeInteger(b[k])&&b[k]>=0&&b[k]<=[22*86400,2000000,2500][i]) ||
     b.catches>Math.ceil(b.seconds/180)+2 || (!b.catches)!==(!b.grams))return [null,json({reason:'implausible'},422)];
  const invalid=()=>[null,json({reason:'implausible'},422)];
  if(!env.RUN_SECRET)return [null,json({},503)];
  const run=await verify(env.RUN_SECRET,b.token);
  if(!run)return invalid();
  if(run.age>lifetime)return [null,json({reason:'expired'},410)];
  const grace=run.age+15;
  // Dinner and sleep can advance a full day instantly. Permit a generous two seconds
  // per menu cycle plus three immediate nights. Sea time advances at 270x.
  const maxSkip=Math.min(21,3+Math.floor(grace/2))*86400;
  if(run.age<0 || !Number.isSafeInteger(b.skipped) || b.skipped<0 || b.skipped>maxSkip ||
     b.seconds>21*86400 || b.seconds>grace*270+b.skipped ||
     b.catches>Math.floor(grace)+2 || !validWeight(b))return invalid();
  b.run=run.id;
  return [b,null];
}
const nameOf=b=>{
  const name=typeof b.name==='string'?b.name.normalize('NFKC').trim():'';
  if(!/^[\p{L}\p{N} ._-]{1,20}$/u.test(name)||/(fuck|shit|địt|đụ má|đéo|lồn)/iu.test(name)||!/^[-a-f0-9]{36}$/i.test(b.run||''))return null;
  return name;
};
// KV fallback: one JSON key holds the three top-10 boards; per-IP hourly counter expires on its own.
async function kvRequest({request,env}){
  const kv=env.BOARD;
  const load=async()=>{const v=await kv.get('boards','json');return Object.fromEntries(keys.map(k=>[k,(v&&v[k])||[]]));};
  const pub=all=>Object.fromEntries(keys.map(k=>[k,all[k].map(r=>({name:r.name,value:r.value}))]));
  if(request.method==='GET')return json(pub(await load()));
  if(request.method!=='POST')return json({},405);
  const [b,err]=await readScore(request,env);if(err)return err;
  const all=await load();
  const fits=k=>b[k]>0&&(all[k].length<10||b[k]>all[k][9].value);
  if(!keys.some(fits))return json({eligible:false});
  if(b.check===true)return json({eligible:true});
  const name=nameOf(b);if(!name)return json({error:'name'},422);
  const address=request.headers.get('CF-Connecting-IP')||'local';
  const rk='rl:'+address+':'+Math.floor(Date.now()/3600000);
  const hits=(parseInt(await kv.get(rk),10)||0)+1;
  if(hits>8)return json({},429);
  await kv.put(rk,String(hits),{expirationTtl:7200});
  const receipt='run:'+b.run;
  if(await kv.get(receipt) || keys.some(k=>all[k].some(r=>r.run===b.run)))return json({reason:'duplicate'},409);
  const at=Date.now();
  for(const k of keys)if(fits(k)){
    all[k].push({name,value:b[k],run:b.run,at});
    all[k].sort((x,y)=>y.value-x.value||x.at-y.at);all[k]=all[k].slice(0,10);
  }
  await kv.put('boards',JSON.stringify(all));
  await kv.put(receipt,'1',{expirationTtl:lifetime+60});
  return json({accepted:true});
}
async function d1Request({request,env}){
  const db=env.DB;
  if(!db)return json({error:'offline'},503);
  const queries=keys.map(k=>db.prepare('SELECT name,'+k+' AS value FROM scores WHERE '+k+'>0 ORDER BY '+k+' DESC,id ASC LIMIT 10'));
  if(request.method==='GET'){
    const boards=await db.batch(queries);
    return json(Object.fromEntries(keys.map((k,i)=>[k,boards[i].results])));
  }
  if(request.method!=='POST')return json({},405);
  const [b,err]=await readScore(request,env);if(err)return err;
  const boards=await db.batch(queries);
  if(!keys.some((k,i)=>b[k]>0&&(boards[i].results.length<10 || b[k]>boards[i].results[9].value)))return json({eligible:false});
  if(b.check===true)return json({eligible:true});
  const name=typeof b.name==='string'?b.name.normalize('NFKC').trim():'';
  if(!/^[\p{L}\p{N} ._-]{1,20}$/u.test(name)||/(fuck|shit|địt|đụ má|đéo|lồn)/iu.test(name)||!/^[-a-f0-9]{36}$/i.test(b.run||''))return json({error:'name'},422);
  const hour=Math.floor(Date.now()/3600000);
  const address=request.headers.get('CF-Connecting-IP')||'local';
  const limit=await db.prepare('INSERT INTO limits VALUES(?,?,1) ON CONFLICT(address) DO UPDATE SET hour=excluded.hour,hits=CASE WHEN limits.hour=excluded.hour THEN hits+1 ELSE 1 END RETURNING hits').bind(address,hour).first();
  if(limit.hits>8)return json({},429);
  const inserted=await db.prepare('INSERT OR IGNORE INTO scores(run,name,seconds,grams,catches) VALUES(?,?,?,?,?)').bind(b.run,name,...keys.map(k=>b[k])).run();
  if((inserted.meta?.changes ?? inserted.changes)===0)return json({reason:'duplicate'},409);
  return json({accepted:true});
}
