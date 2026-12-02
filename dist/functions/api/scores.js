const keys=['seconds','grams','catches'];
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequest({request,env}){
  const db=env.DB;
  if(!db)return json({error:'offline'},503);
  const queries=keys.map(k=>db.prepare('SELECT name,'+k+' AS value FROM scores WHERE '+k+'>0 ORDER BY '+k+' DESC,id ASC LIMIT 10'));
  if(request.method==='GET'){
    const boards=await db.batch(queries);
    return json(Object.fromEntries(keys.map((k,i)=>[k,boards[i].results])));
  }
  if(request.method!=='POST')return json({},405);
  if(request.headers.get('origin')!==new URL(request.url).origin)return json({},403);
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json({},415);
  const raw=await request.text();if(raw.length>600)return json({},413);
  let b;try{b=JSON.parse(raw);}catch{return json({},400);}
  if(!b || !keys.every((k,i)=>Number.isSafeInteger(b[k])&&b[k]>=0&&b[k]<=[22*86400,2000000,2500][i]) ||
     b.catches>Math.ceil(b.seconds/180)+2 || (!b.catches)!==(!b.grams))return json({},422);
  const boards=await db.batch(queries);
  if(!keys.some((k,i)=>b[k]>0&&(boards[i].results.length<10 || b[k]>boards[i].results[9].value)))return json({eligible:false});
  if(b.check===true)return json({eligible:true});
  const name=typeof b.name==='string'?b.name.normalize('NFKC').trim():'';
  if(!/^[\p{L}\p{N} ._-]{1,20}$/u.test(name)||/(fuck|shit|địt|đụ má|đéo|lồn)/iu.test(name)||!/^[-a-f0-9]{36}$/i.test(b.run||''))return json({error:'name'},422);
  const hour=Math.floor(Date.now()/3600000);
  const address=request.headers.get('CF-Connecting-IP')||'local';
  const limit=await db.prepare('INSERT INTO limits VALUES(?,?,1) ON CONFLICT(address) DO UPDATE SET hour=excluded.hour,hits=CASE WHEN limits.hour=excluded.hour THEN hits+1 ELSE 1 END RETURNING hits').bind(address,hour).first();
  if(limit.hits>8)return json({},429);
  await db.prepare('INSERT OR IGNORE INTO scores(run,name,seconds,grams,catches) VALUES(?,?,?,?,?)').bind(b.run,name,...keys.map(k=>b[k])).run();
  return json({accepted:true});
}
