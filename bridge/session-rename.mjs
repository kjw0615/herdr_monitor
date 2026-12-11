import {matchesSession} from './discovery.mjs';
import {renameOptions} from '../shared/session-create.mjs';

export async function renameSession({request,target,workspace,hcCall}){
 const options=renameOptions(request);
 if(!options||target?.id!==options.terminal||target.createdMs!==options.createdMs)
  return {status:'failed',detail:'대상 세션 또는 이름을 확인해 주세요.'};
 const {terminal,displayName}=options;

 try{
  const current=JSON.parse(await hcCall(['get',terminal]));
  if(current.address!==terminal||!matchesSession(current,target,workspace))
   return {status:'failed',detail:'대상 세션이 변경되었습니다.'};
 }catch{return {status:'failed',detail:'Herdr Core에서 대상 세션을 확인하지 못했습니다.'};}

 try{
  const updated=JSON.parse(await hcCall(['label','--json',terminal,'display-name='+displayName]));
  if(updated?.error)return {status:'failed',terminal,detail:'Herdr Core가 이름 변경을 거부했습니다.'};
  if(updated?.address===terminal&&matchesSession(updated,target,workspace)&&updated.labels?.['display-name']===displayName)
   return {status:'accepted',terminal};
 }catch{/* The label may already have been written. */}
 return {status:'uncertain',terminal,detail:'이름 변경 여부를 확인하지 못했습니다. Herdr에서 확인해 주세요.'};
}
