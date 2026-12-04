import {json} from '../lib/run.js';

const kinds = new Set(['visit','start','debt_paid','first_choice','day_end']);
const rateLimit = 120;
const hourMs = 3600000;

function validEvent(e) {
  if (!e || !kinds.has(e.kind) || !['vi','en'].includes(e.lang) ||
      !['mobile','desktop'].includes(e.device)) return false;
  if (e.kind === 'visit' || e.kind === 'start') return e.value == null;
  if (e.kind === 'first_choice') return (e.value === 1 || e.value === 2) &&
    (e.choiceDay == null || Number.isInteger(e.choiceDay) && e.choiceDay>=1 && e.choiceDay<=999);
  return Number.isInteger(e.value) && e.value >= 1 && e.value <= 999;
}

// Only the current hour's keyed digest is used for throttling.
async function bucket(secret, hour, address) {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey('raw',bytes.encode(secret),
    {name:'HMAC',hash:'SHA-256'},false,['sign']);
  const signature = await crypto.subtle.sign('HMAC',key,bytes.encode('event/'+hour+'/'+address));
  return Array.from(new Uint8Array(signature), b=>b.toString(16).padStart(2,'0')).join('');
}

async function report(db) {
  const since = new Date(Date.now()-29*86400000).toISOString().slice(0,10);
  const queries = {};
  for (const column of ['day','country','lang','device','ref']) {
    queries[column] = `SELECT ${column},COUNT(*) AS visits FROM events WHERE kind='visit' AND day>=?
      GROUP BY ${column} ORDER BY ${column==='day'?'day':'visits DESC,'+column}`;
  }
  queries.totals = 'SELECT kind,COUNT(*) AS count FROM events WHERE day>=? GROUP BY kind';
  queries.distribution = 'SELECT kind,value,COUNT(*) AS count FROM events WHERE day>=? AND value IS NOT NULL GROUP BY kind,value ORDER BY kind,value';
  queries.averages = "SELECT kind,AVG(value) AS mean FROM events WHERE kind IN ('debt_paid','first_choice_day') AND day>=? GROUP BY kind";
  const results = await db.batch(Object.values(queries).map(sql=>db.prepare(sql).bind(since)));
  return json({since,...Object.fromEntries(Object.keys(queries).map((name,i)=>[name,results[i].results]))});
}

export async function onRequest({request,env}) {
  const url = new URL(request.url);
  if (request.method === 'GET') {
    if (!env.STATS_KEY) return json({},503);
    if (url.searchParams.get('key') !== env.STATS_KEY) return json({},403);
    return env.STATS ? report(env.STATS) : json({},503);
  }
  if (request.method !== 'POST') return json({},405);
  if (request.headers.get('origin') !== url.origin) return json({},403);
  if (!env.STATS || !env.RUN_SECRET) return json({},503);
  const e = await request.json().catch(()=>null);
  if (!validEvent(e)) return json({},400);
  const now = Date.now(), hour = Math.floor(now/hourMs);
  const id = await bucket(env.RUN_SECRET,hour,request.headers.get('CF-Connecting-IP') || 'unknown');
  const country = /^[A-Z]{2}$/.test(request.cf?.country) ? request.cf.country : 'XX';
  const ref = typeof e.ref === 'string' && /^[a-z0-9][a-z0-9._-]{0,63}$/.test(e.ref) ? e.ref : 'direct';
  const db = env.STATS;
  const insert = (kind,value)=>db.prepare('INSERT INTO events(day,kind,lang,country,device,ref,value) SELECT ?,?,?,?,?,?,? FROM event_limits WHERE bucket=? AND hits<=?')
    .bind(new Date(now).toISOString().slice(0,10),kind,e.lang,country,e.device,ref,value,id,rateLimit);
  const results = await db.batch([
    db.prepare('DELETE FROM event_limits WHERE hour < ?').bind(hour),
    db.prepare('INSERT INTO event_limits VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits').bind(id,hour),
    insert(e.kind,e.value??null),
    ...(e.kind==='first_choice' && e.choiceDay!=null ? [insert('first_choice_day',e.choiceDay)] : [])
  ]);
  return json({},results[1].results[0].hits > rateLimit ? 429 : 200);
}
