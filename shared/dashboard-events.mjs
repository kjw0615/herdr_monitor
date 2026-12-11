export const DASHBOARD_STALE_MS=60000;
export const DASHBOARD_EVENT_LIMIT=40;
const statusNames=new Map([
 ['working','working'],['running','working'],['blocked','waiting'],['waiting','waiting'],
 ['waiting_for_input','waiting'],['needs_input','waiting'],['error','error'],['failed','error'],
 ['done','done'],['starting','starting'],['connecting','starting'],['idle','idle'],
]);
export const dashboardStatus=s=>s.state==='live'?(statusNames.get(s.status)||'idle'):'finished';
const identity=s=>s.id+':'+s.createdMs;

const eventLabels={
 project_offline:'PC 끊김',project_reconnected:'PC 연결',
 session_added:'세션 시작',session_removed:'세션 종료',session_completed:'작업 완료',
};
const transitionLabels={working:'작업 시작',waiting:'승인 요청',error:'오류 발생',done:'작업 완료',finished:'세션 종료'};
export const dashboardEventLabel=event=>eventLabels[event.type]||
 (event.type==='session_status'?transitionLabels[event.status]||'세션 상태 변경':'');

const oneLine=value=>typeof value==='string'
 ?value.split(/\r?\n/).find(line=>line.trim())?.trim().slice(0,180)||'':'';
function eventSummary(session){
 const message=oneLine(session.statusMessage);
 if(message)return message;
 const lines=String(session.text||'').split(/\r?\n/);
 for(let i=lines.length-1;i>=0;i--){
  const answer=lines[i].match(/^\s*[•●]\s+(.+)/)?.[1];
  if(answer&&!/^(?:Working|Thinking|Ran|Running|Read|Searched|Edited|Explored|Called)\b/i.test(answer))return oneLine(answer);
 }
 return '';
}

export function dashboardEvents(previous,sessions,now){
 const old=previous?.sessions||[],before=new Map(old.map(s=>[identity(s),s]));
 const history=previous?.dashboardEvents||[],events=[];
 const ids=new Set(history.map(event=>event.id));
 const add=(type,s,status,at=now)=>{
  const id=type==='session_completed'?JSON.stringify([type,identity(s),s.completionId])
   :type==='project_offline'?'offline:'+at:JSON.stringify([at,type,s?identity(s):null,status]);
  if(ids.has(id))return;
  ids.add(id);
  const summary=s&&eventSummary(s);
  events.push({id,at,type,...(s?{sessionLabel:s.label||s.name||s.id,agent:s.agent,status}:{}),...(summary?{summary}:{})});
 };
 if(previous?.updatedAt&&now-previous.updatedAt>=DASHBOARD_STALE_MS){
  add('project_offline',null,null,previous.updatedAt+DASHBOARD_STALE_MS);
  add('project_reconnected');
 }else if(!previous?.updatedAt)add('project_reconnected');
 for(const s of sessions){
  const prev=before.get(identity(s));
  before.delete(identity(s));
  const status=dashboardStatus(s);
  if(!prev)add('session_added',s,status);
  if(status==='done'&&s.completionId&&s.completionId!==prev?.completionId)add('session_completed',s,status);
  else if(prev&&status!==dashboardStatus(prev)&&Object.hasOwn(transitionLabels,status))add('session_status',s,status);
 }
 for(const s of before.values())if(dashboardStatus(s)!=='finished')add('session_removed',s,'finished');
 return [...history,...events].slice(-DASHBOARD_EVENT_LIMIT);
}

export const SYNC_REFRESH='sync-refresh';
