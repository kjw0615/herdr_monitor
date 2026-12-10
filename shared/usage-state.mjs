export const USAGE_REFRESH='usage-refresh';
export const USAGE_PROVIDERS=['codex','claude','agy'];

// A partial observation or failed refresh must not erase the last known window.
export function mergeUsage(previous={},incoming={}){
 const out={};
 for(const name of USAGE_PROVIDERS){
  const old=previous?.[name]||{},next=incoming?.[name]||{},windows=new Map();
  for(const w of old.windows||[])windows.set(JSON.stringify([w.group||"",w.label]),{...w,observedAt:w.observedAt||old.observedAt||0});
  for(const w of next.windows||[]){
   if(!Number.isFinite(w.remainingPercent))continue;
   const observedAt=w.observedAt||next.observedAt||0,key=JSON.stringify([w.group||"",w.label]),prior=windows.get(key);
   if(!prior||observedAt>=(prior.observedAt||0))windows.set(key,{...w,observedAt});
  }
  const list=[...windows.values()];
  out[name]={source:next.source||old.source||'',observedAt:list.length?Math.max(...list.map(w=>w.observedAt||0)):0,windows:list};
  if(next.error)out[name].error=next.error;
 }
 return out;
}
