const encoder=new TextEncoder();
export const lifetime=90*86400;
export const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const keyFor=secret=>crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
export async function issue(secret){
  const payload=['1',crypto.randomUUID(),Date.now()].join('.');
  const sig=await crypto.subtle.sign('HMAC',await keyFor(secret),encoder.encode(payload));
  return payload+'.'+Array.from(new Uint8Array(sig),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function verify(secret,token){
  if(typeof token!=='string')return null;
  const match=/^(1)\.([0-9a-f-]{36})\.(\d{13})\.([0-9a-f]{64})$/.exec(token);
  if(!match)return null;
  const [,version,id,start,hex]=match;
  const bytes=Uint8Array.from(hex.match(/../g),v=>parseInt(v,16));
  if(!await crypto.subtle.verify('HMAC',await keyFor(secret),bytes,encoder.encode([version,id,start].join('.'))))return null;
  const age=(Date.now()-Number(start))/1000;
  return {id,age};
}
