export const DASHBOARD_STALE_MS=60000;
export const DASHBOARD_EVENT_LIMIT=40;
const statusNames=new Map([
 ['working','working'],['running','working'],['blocked','waiting'],['waiting','waiting'],
 ['waiting_for_input','waiting'],['needs_input','waiting'],['error','error'],['failed','error'],
 ['done','done'],['starting','starting'],['connecting','starting'],['idle','idle'],
]);
export const dashboardStatus=s=>s.state==='live'?(statusNames.get(s.status)||'idle'):'finished';
const identity=s=>s.id+':'+s.createdMs;

export function dashboardEvents(previous,sessions,now){
 const old=previous?.sessions||[],before=new Map(old.map(s=>[identity(s),s]));
 const history=previous?.dashboardEvents||[],events=[];
 const ids=new Set(history.map(event=>event.id));
 const add=(type,s,status,at=now)=>{
  const id=type==='session_completed'?JSON.stringify([type,identity(s),s.completionId])
   :type==='project_offline'?'offline:'+at:JSON.stringify([at,type,s?identity(s):null,status]);
  if(ids.has(id))return;
  ids.add(id);
  events.push({id,at,type,...(s?{sessionLabel:s.label||s.name||s.id,agent:s.agent,status}:{})});
 };
 if(previous?.updatedAt&&now-previous.updatedAt>=DASHBOARD_STALE_MS){
  add('project_offline',null,null,previous.updatedAt+DASHBOARD_STALE_MS);
  add('project_reconnected');
 }
 for(const s of sessions){
  const prev=before.get(identity(s));
  before.delete(identity(s));
  const status=dashboardStatus(s);
  if(!prev)add('session_added',s,status);
  if(status==='done'&&s.completionId&&s.completionId!==prev?.completionId)add('session_completed',s,status);
  else if(prev&&status!==dashboardStatus(prev))add('session_status',s,status);
 }
 for(const s of before.values())add('session_removed',s,'finished');
 return [...history,...events].slice(-DASHBOARD_EVENT_LIMIT);
}

export const SYNC_REFRESH='sync-refresh';
