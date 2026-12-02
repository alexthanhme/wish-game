import {issue,json} from '../lib/run.js';
export async function onRequest({request,env}){
  if(request.method!=='POST')return json({},405);
  if(request.headers.get('origin')!==new URL(request.url).origin)return json({},403);
  if(!env.RUN_SECRET)return json({},503);
  return json({token:await issue(env.RUN_SECRET)});
}
